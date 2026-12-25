# Desenvolvimento, Testes e CI

Este guia descreve o fluxo diário de desenvolvimento, a arquitetura da suíte de testes automatizados, o pipeline de Integração Contínua e as convenções técnicas do projeto.

---

## Ambiente de Desenvolvimento

### Pré-requisitos

- **Rust:** `1.99+` (`rustfmt` e `clippy` incluídos)
- **Node.js:** `22.18+`, `24.11+` ou `26+` (conforme `engines` em `package.json`)
- **Python 3:** usado por `scripts/publicar.sh` para cópia consistente de SQLite na publicação local
- **Laravel CLI (opcional):** `laravel <comando>` — caso não esteja instalada globalmente, qualquer comando funciona via `cargo run -- <comando>`

### Fluxo local (`npm run dev`)

O comando `npm run dev` utiliza `concurrently --kill-others` para orquestrar três processos em paralelo:

| Processo | Comando interno | Papel |
| --- | --- | --- |
| `server` (azul) | `nodemon ... --exec "cargo run"` | Recompila e reinicia o servidor HTTP Rust (`http://localhost:8001`) sempre que arquivos em `src/`, `database/`, `Cargo.toml`, `Cargo.lock` ou `.env` mudam |
| `queue` (verde) | `nodemon ... --exec "cargo run --quiet -- queue:work"` | Mantém o worker de fila sincronizado com o código mais recente |
| `vite` (magenta) | `vp dev` | Servidor de desenvolvimento Vite Plus com HMR para React, TypeScript e Tailwind CSS v4 |

No cliente (`resources/js/app.tsx`), o listener `document.addEventListener('laravel:restarted', ...)` recarrega os dados Inertia automaticamente quando o servidor Rust reinicia em modo desenvolvimento.

### Comandos do dia a dia

```bash
# Servidor + fila + Vite
npm run dev

# Build de produção (e opcionalmente SSR)
npm run build
npm run build:ssr
npm run ssr

# Verificação de qualidade — Frontend
npm run types:check        # tsc --noEmit
npm run check              # Lint + verificação de formatação (Vite Plus)
npm run check:fix          # Corrige lint e formatação automaticamente

# Verificação de qualidade — Rust
cargo fmt --check
cargo fmt
cargo clippy --all-targets -- -D warnings
cargo test

# Comandos da aplicação (via cargo ou CLI `laravel`)
cargo run -- list
cargo run -- route:list
cargo run -- migrate
cargo run -- db:seed
cargo run -- box:backup
```

---

## Suíte de Testes Automatizados

### Ambiente de teste (`src/testing.rs`)

Cada teste usa o atributo `#[laravel::test]` e instancia uma aplicação completamente isolada via `app::testing::configure()`:

- **Banco:** `DATABASE_URL=sqlite::memory:` + `.refresh_database()` (executa todas as 23 migrations em memória sem gerar contenção de arquivos entre testes paralelos)
- **Performance:** `BCRYPT_ROUNDS=4` para acelerar testes de autenticação
- **Subsistema em memória / síncrono:** `SESSION_DRIVER=memory`, `CACHE_STORE=memory`, `QUEUE_CONNECTION=sync`, `MAIL_MAILER=log`, `BROADCAST_CONNECTION=discard`, `FEATURE_STORE=memory`, `WORKFLOW_STORE=memory`, `INERTIA_SSR=false`, `OTEL_SDK_DISABLED=true`

### Executando testes

```bash
# Rodar toda a suíte (148 testes)
cargo test

# Filtrar por arquivo de teste
cargo test --test lixeira
cargo test --test anexos

# Filtrar por nome do teste
cargo test bateria
```

### Catálogo das 23 Suítes (148 testes)

| Arquivo | Testes | Cobertura |
| --- | ---: | --- |
| [`tests/ambientes.rs`](../tests/ambientes.rs) | 8 | CRUD de Ambientes, unicidade de nome, controle de dono e soft delete |
| [`tests/ambientes_excluidos.rs`](../tests/ambientes_excluidos.rs) | 6 | Lixeira de Ambientes, restauração, exclusão definitiva e reserva de nome |
| [`tests/anexos.rs`](../tests/anexos.rs) | 3 | Cofre de fotos/PDFs, definição de capa, limites, download e remoção |
| [`tests/api.rs`](../tests/api.rs) | 1 | Healthcheck `/up` e comportamento base de rotas |
| [`tests/auth.rs`](../tests/auth.rs) | 12 | Login, logout, rate limit, troca de senha e encerrar outras sessões |
| [`tests/backup.rs`](../tests/backup.rs) | 1 | Comando `box:backup`, snapshot `VACUUM INTO`, `.tar.gz` e rotação |
| [`tests/baterias.rs`](../tests/baterias.rs) | 8 | Registro de carga/uso, atraso, job `VerificarBaterias` e notificação por e-mail |
| [`tests/busca.rs`](../tests/busca.rs) | 5 | Busca global por nome, observações, lugar e organizador respeitando isolamento |
| [`tests/categorias.rs`](../tests/categorias.rs) | 7 | CRUD de categorias, unicidade e vínculo nulo ao excluir |
| [`tests/cores.rs`](../tests/cores.rs) | 3 | Normalização e validação hexadecimal `#RRGGBB` |
| [`tests/exportacao.rs`](../tests/exportacao.rs) | 2 | Exportação `.zip` (JSON, CSV com BOM UTF-8, fotos e PDFs) |
| [`tests/fotos.rs`](../tests/fotos.rs) | 14 | Upload, processamento JPEG, miniatura, remoção de EXIF, cache e troca/remoção |
| [`tests/inventario.rs`](../tests/inventario.rs) | 7 | Filtros combináveis, ordenações, paginação e contadores |
| [`tests/isolamento.rs`](../tests/isolamento.rs) | 4 | Policies 404 entre usuários/Ambientes e bloqueio de vínculos cruzados |
| [`tests/itens.rs`](../tests/itens.rs) | 12 | CRUD de itens, validações, quantidade e regras de negócio |
| [`tests/limpar_lixeira.rs`](../tests/limpar_lixeira.rs) | 6 | Job horário `LimparLixeira` (expiração de 30 dias em itens, Ambientes e disco) |
| [`tests/lixeira.rs`](../tests/lixeira.rs) | 18 | Exclusão parcial/total, motivos, concorrência otimista, restauração e esvaziar |
| [`tests/lugares.rs`](../tests/lugares.rs) | 9 | CRUD de lugares e organizadores e cascatas |
| [`tests/movimentacoes.rs`](../tests/movimentacoes.rs) | 5 | Movimentação atômica de itens (inclusive entre Ambientes) e de organizadores |
| [`tests/passkeys.rs`](../tests/passkeys.rs) | 5 | Fluxo WebAuthn de registro, login e remoção de passkeys |
| [`tests/perfil.rs`](../tests/perfil.rs) | 2 | Atualização de perfil (nome e timezone) |
| [`tests/two_factor.rs`](../tests/two_factor.rs) | 9 | Setup TOTP, anti-replay, códigos de recuperação, rate limit e cancelamento |
| [`tests/welcome.rs`](../tests/welcome.rs) | 1 | Landing page pública e redirecionamento de usuários autenticados |

---

## Integração Contínua (CI)

O workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) executa em pushes nas branches `main`, `master`, `0.x` e em todos os Pull Requests, com dois jobs paralelos em `ubuntu-latest`:

1. **Job `Rust`:**
   - Instala toolchain stable com `rustfmt` e `clippy`
   - `cargo fmt --check`
   - Cache via `Swatinem/rust-cache@v2` (com `CARGO_BUILD_BUILD_DIR: '{workspace-root}/target'`)
   - `cargo clippy --all-targets -- -D warnings`
   - `cargo test`
2. **Job `Frontend`:**
   - Node.js 24 com cache de `npm`
   - `npm ci`
   - `npm run types:check`
   - `npm run check`
   - `npm run build`

O repositório também conta com [`.github/dependabot.yml`](../.github/dependabot.yml) para manter GitHub Actions atualizadas semanalmente.

---

## Convenções de Código

Conforme documentado em [`AGENTS.md`](../AGENTS.md):

- **Documentação da versão instalada:** sempre consultar a documentação do `laravel-rust` instalado (ou via MCP `laravel-rust-boost`) em vez de supor APIs do Laravel PHP.
- **Organização coesa:** manter `Model`, `Policy` e `Factory` no mesmo arquivo sob `src/models/`; manter handlers enxutos com ações CRUD padrão (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`) e criar módulos de sub-recurso para ações específicas.
- **Rust idiomático e direto:** evitar camadas especulativas de abstração; usar transações `db::transaction` em escritas compostas; usar comentários apenas para explicar *por quês* não óbvios.
- **Frontend consistente:** usar TypeScript estrito, tokens CSS OKLCH de `resources/css/app.css`, primitivos shadcn/ui em `resources/js/components/ui/` e respeitar acessibilidade e `prefers-reduced-motion`.
