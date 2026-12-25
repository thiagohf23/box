# Arquitetura do box

O **box** é uma aplicação monolítica moderna full-stack escrita em **Rust** com o framework **Laravel for Rust** (`laravel-rust 0.4`), acoplada a um frontend SPA-like com **Inertia v3**, **React 19**, **TypeScript** e **Tailwind CSS v4**, empacotada pelo **Vite Plus** e persistida em um único banco **SQLite** em modo WAL acompanhado de armazenamento privado em disco local.

O foco arquitetural é **soberania de dados**, **simplicidade operacional** (um único binário compilado em Rust + banco em arquivo) e **fluidez mobile-first** sem depender de serviços externos na nuvem.

---

## Visão geral da arquitetura

```mermaid
flowchart LR
    Client["Navegador / PWA\n(React 19 + Inertia v3 + Tailwind v4)"]
    Proxy["Proxy Reverso HTTPS\n(Tailscale Serve em 127.0.0.1 / ::1)"]

    subgraph Runtime["Processos do box (mesmo binário Rust)"]
        Web["box serve\n(HTTP + Inertia + Auth + Policies)"]
        Queue["box queue:work\n(Processamento de Jobs e E-mails)"]
        Sched["box schedule:work\n(Agendador em UTC)"]
    end

    subgraph Storage["Persistência Local"]
        DB[("SQLite (WAL)\nstorage/app/database.sqlite")]
        Disk[("Disco Privado\nstorage/app/private/\n(itens/ e anexos/)")]
    end

    Client -- "HTTPS (X-Forwarded-Proto)" --> Proxy
    Proxy -- "HTTP local (trust_proxies)" --> Web
    Web --> DB
    Web --> Disk
    Sched -- "Enfileira jobs" --> DB
    Queue -- "Consome jobs" --> DB
    Queue -- "Limpa mídias expiradas" --> Disk
```

### Os três processos em produção local

Em produção (`~/.local/share/box`), o mesmo binário compilado `./box` roda em três serviços `systemd` de usuário (definidos em [`scripts/servicos/`](../scripts/servicos/)):

1. **`box-web.service` (`./box serve --port 8000`)** — Servidor HTTP principal que entrega HTML inicial, respostas JSON do Inertia, uploads/downloads autenticados de mídia e exportações ZIP.
2. **`box-fila.service` (`./box queue:work`)** — Worker assíncrono que processa a tabela `jobs` no SQLite (notificações de bateria atrasada, limpeza de lixeira e envio de e-mails).
3. **`box-agenda.service` (`./box schedule:work`)** — Agendador que dispara tarefas recorrentes em UTC (`VerificarBaterias` diariamente às 11:00 UTC / 08:00 BRT e `LimparLixeira` de hora em hora).

No ambiente de desenvolvimento (`npm run dev`), o `concurrently` sobe em paralelo o servidor Rust (porta `8001` via `nodemon`), o worker de fila (`queue:work`) e o servidor Vite Plus (`vp dev`).

---

## Estrutura de diretórios

```text
box/
├── src/
│   ├── main.rs                  # Ponto de entrada + alocador global mimalloc
│   ├── lib.rs                   # Biblioteca `app` (reexporta configure/create)
│   ├── app.rs                   # Application::configure() (migrations, auth, rotas, middlewares, trust_proxies)
│   ├── testing.rs               # Configuração de app isolada para testes (SQLite :memory:)
│   ├── notifications.rs         # Notificação e Mailable `CargaAtrasada`
│   ├── config/                  # Seções de configuração tipadas (database, cors, seed, services)
│   ├── console/                 # Agendamento (`#[schedule::tasks]`) e comando CLI `box:backup`
│   ├── events/ & listeners/     # Pontos de extensão para eventos e listeners da aplicação
│   ├── http/
│   │   ├── middleware/          # `HandleInertiaRequests` (props globais, encrypt_history, Error page)
│   │   └── handlers/            # 29 módulos de handlers orientados a recurso e sub-recurso
│   ├── jobs/                    # `VerificarBaterias` e `LimparLixeira`
│   ├── models/                  # 8 módulos de modelos + Policies + UserFactory
│   ├── routes/                  # `web.rs`, `api.rs` e `channels.rs`
│   └── support/                 # Helpers coesos: `cor`, `foto`, `lixeira`, `toast`, `two_factor`, `webauthn`
├── database/
│   ├── migrations/              # 23 migrations forward-only escritas em Rust
│   ├── schema/                  # Diretório de schema SQL compilado via `build.rs`
│   └── seeders/                 # Seeder idempotente do primeiro usuário (`FirstUser`)
├── resources/
│   ├── css/app.css              # Tailwind v4, tokens OKLCH (light/dark), fontes e animações da logo
│   ├── views/
│   │   ├── app.html             # Template raiz HTML/Tera (anti-FOUC de tema, PWA, Vite, Inertia)
│   │   └── mail/                # Template de e-mail `carga-atrasada-email.html`
│   └── js/
│       ├── app.tsx              # Bootstrap Inertia v3 + recarga automática em dev (`laravel:restarted`)
│       ├── layouts/             # `AppLayout.tsx` (sidebar desktop + bottom bar mobile + atalho ⌘K/Ctrl+K)
│       ├── pages/               # 13 páginas Inertia (Welcome, Error, auth/* e app/*)
│       ├── components/          # 23 componentes de domínio + 8 primitivos shadcn/ui (`components/ui/`)
│       ├── lib/                 # Utilitários cliente (`color`, `http`, `passkey`, `theme`, `trash`, `utils`)
│       └── types/               # Tipagens TypeScript compartilhadas com os payloads Rust
├── public/                      # `manifest.webmanifest`, `icon.svg`, `favicon.ico`, `robots.txt` e `build/`
├── scripts/
│   ├── publicar.sh              # Script de teste, build, backup, deploy atômico e rollback
│   └── servicos/                # Units `systemd` (`box-web`, `box-fila`, `box-agenda`)
├── tests/                       # 23 arquivos de testes de integração e componentes (148 testes)
├── docs/                        # Documentação técnica, identidade visual (SVGs) e histórico
└── .github/workflows/ci.yml     # Pipeline CI (Rust + Frontend)
```

---

## Camada Backend (Laravel for Rust)

### Configuração central (`src/app.rs`)

A função `configure()` registra todos os blocos fundamentais do framework de forma declarativa:

- **Migrations embutidas:** `laravel::db::migrations!(fn migrations = "database/migrations")` compila a lista de migrations dentro do binário e acompanha mudanças via `build.rs`.
- **Autenticação por sessão:** `auth.session::<model::Users<User>>()` utiliza cookies de sessão criptografados armazenados na tabela `sessions`.
- **Roteamento:** registra `routes::web::routes`, `routes::api::routes`, `routes::channels::routes` e o endpoint de healthcheck `GET /up`.
- **Middlewares:**
  - `middleware.trust_proxies(["127.0.0.1", "::1"])` — reconhece cabeçalhos `X-Forwarded-*` vindos do proxy HTTPS local (ver [docs/configuracao.md](configuracao.md#configuração-de-trusted-proxies-trust_proxies)).
  - `inertia::middleware(HandleInertiaRequests)` — anexa o protocolo Inertia ao grupo `web`.

### Padrão de Handlers e Sub-recursos

Os handlers em `src/http/handlers/` seguem disciplina estritamente orientada a recurso (verbos `index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). Ações especializadas não poluem o handler principal com verbos customizados — elas ganham módulos de sub-recurso dedicados:

- `item_fotos.rs` — entrega autenticada da foto de capa e sua miniatura
- `item_anexos.rs` e `item_anexo_capas.rs` — cofre de múltiplas fotos, documentos PDF e definição de capa
- `item_quantidades.rs` — ajuste rápido de quantidade com verificação otimista
- `item_movimentacoes.rs` e `organizador_movimentacoes.rs` — movimentação atômica entre lugares, organizadores e Ambientes
- `item_cargas.rs` e `item_usos.rs` — registro em um toque de recarga e uso de itens com bateria
- `item_exclusoes.rs` e `item_restauracoes.rs` — remoção definitiva e restauração de exclusões da lixeira
- `ambiente_exportacoes.rs`, `ambiente_restauracoes.rs` e `ambientes_excluidos.rs` — exportação ZIP e ciclo de vida da lixeira de Ambientes

---

## Camada Frontend (Inertia v3 + React 19 + Tailwind CSS v4)

### Protocolo Inertia e Props Compartilhadas

O middleware [`HandleInertiaRequests`](../src/http/middleware/handle_inertia_requests.rs) injeta em todas as respostas Inertia:

| Prop | Conteúdo |
| --- | --- |
| `user` | `{ name, email, timezone, ultimo_ambiente_id }` ou `null` quando deslogado |
| `ambientes_resumo` | Lista dos Ambientes acessíveis ao usuário com contadores agregados (`itens_count`, `alertas_bateria_count`, `lixeira_count`) |
| `name` | Nome da aplicação (`APP_NAME`) |
| `status` | Mensagem flash de sessão (ex.: confirmações de ação) |

Além disso:
- **`config.encrypt_history(true)`:** criptografa o estado de histórico do navegador gerenciado pelo Inertia; no logout (`sessions::destroy`), `inertia.clear_history()` limpa dados sensíveis do histórico.
- **Página de erro dedicada:** `error_page()` aponta para `resources/js/pages/Error.tsx`.
- **Toasts com Desfazer:** o helper [`src/support/toast.rs`](../src/support/toast.rs) envia via `inertia::flash("toast", ...)` mensagens efêmeras com ação opcional `undo` (exibidas por `ToastRegion.tsx`), permitindo restaurar exclusões em um toque.

### Sistema Visual, Tipografia, Tema e PWA

- **Design Tokens OKLCH:** definidos em [`resources/css/app.css`](../resources/css/app.css) com paleta neutra quente no tema claro (`#fbf8f1`) e escuro (`#0a0a0a`), cor de marca amarela (`--brand`) e cores semânticas (`--ok`, `--warn`, `--alert`).
- **Tipografia self-hosted (sem Google Fonts externas):**
  - `@fontsource-variable/geist` (`Geist Variable`) para toda a interface, com `font-variant-numeric: tabular-nums`.
  - `@fontsource/bricolage-grotesque` (peso 800) para o wordmark **box**.
- **Tema Claro / Escuro / Sistema sem FOUC:** um script inline síncrono em [`resources/views/app.html`](../resources/views/app.html) lê `localStorage['box:theme']` antes da renderização, aplica a classe `.dark` e atualiza `<meta name="theme-color">`. O módulo [`resources/js/lib/theme.ts`](../resources/js/lib/theme.ts) sincroniza mudanças entre abas e com `prefers-color-scheme`.
- **PWA:** [`public/manifest.webmanifest`](../public/manifest.webmanifest) configura `display: standalone`, `start_url: /app`, ícone vetorial adaptativo `/icon.svg` e suporte a `viewport-fit=cover` / `safe-area-inset-bottom`.
- **Navegação responsiva (`AppLayout.tsx`):**
  - **Desktop (`>= lg`):** barra lateral fixa de 256px com seletor de Ambiente, botão de busca global (`⌘K` / `Ctrl+K`, exibido quando o usuário acessa 2+ Ambientes), navegação do Ambiente (incluindo badge da Lixeira), perfil e alternador de tema.
  - **Mobile (`< lg`):** cabeçalho fixo compacto + barra inferior fixa com 4 abas (`Inventário`, `Lugares`, `Categorias`, `Ambiente`).
- **Acessibilidade:** link "Pular para o conteúdo", `aria-current`, foco visível (`focus-visible:ring-3`), respeito integral a `prefers-reduced-motion` nas animações da logo SVG e componentes baseados em Radix UI / shadcn.

---

## Fluxo de Mídia, Documentos e Exportação

### Processamento de Fotos (`src/support/foto.rs`)

Toda imagem enviada (seja na criação/edição do item ou no cofre de anexos) passa pelo mesmo pipeline seguro executado em thread bloqueante (`tokio::task::spawn_blocking`) para não travar o runtime assíncrono:

1. Decodificação com detecção real de formato via crate `image` (JPEG, PNG, WebP ou GIF).
2. Aplicação automática da orientação EXIF (`apply_orientation`).
3. Redimensionamento proporcional preservando aspecto:
   - **Foto principal:** lado máximo de **1600 px** (filtro `Lanczos3`), codificada em JPEG qualidade **88%**.
   - **Miniatura:** lado máximo de **400 px** (filtro `Triangle`), codificada em JPEG qualidade **82%**.
4. Composição de canal alfa (transparência de PNG/WebP/GIF) sobre fundo branco sólido (`to_rgb8_on_white`).
5. Re-codificação limpa em JPEG — **remove automaticamente todos os metadados EXIF** (GPS, modelo de câmera, data original).
6. Gravação no disco privado sob `storage/app/private/itens/{uuid}.jpg` e `storage/app/private/itens/{uuid}_thumb.jpg`.

### Documentos PDF (`src/http/handlers/item_anexos.rs`)

- Armazenados em `storage/app/private/anexos/{uuid}.pdf` com limite de **10 MB** por arquivo (limite global de upload da rota: **16 MB** via `LimitUploads::megabytes(16)`).
- Sanitização estrita de nomes originais (remove separadores de diretório, caracteres de controle e limita a 120 caracteres).
- Limites por item: até **8 fotos** e **10 documentos PDF**.

### Entrega e Cache de Arquivos Privados

Arquivos nunca são expostos diretamente em `public/`. São servidos pelas rotas autenticadas `/app/itens/{item}/foto` e `/app/anexos/{item_anexo}`, sempre após checagem de Policy (`ItemPolicy::view` / `ItemAnexoPolicy::view`):

- Com parâmetro de versão `?v=<caminho>`: retorna `Cache-Control: private, max-age=31536000, immutable` (como o UUID muda a cada upload, o navegador faz cache imediato e invalida automaticamente ao trocar a foto).
- Sem `?v`: retorna `Cache-Control: private, max-age=3600`.
- Suporta `?tamanho=thumb` para miniaturas e `?download=true` para forçar download com nome amigável.

---

## Jobs em Fila e Tarefas Agendadas

Declarados em [`src/console/mod.rs`](../src/console/mod.rs) e implementados em [`src/jobs/`](../src/jobs/):

| Job | Agendamento | Retentativas | O que faz |
| --- | --- | --- | --- |
| `VerificarBaterias` | Diariamente às `11:00` UTC (`08:00` BRT) | 3 tentativas (`backoff`: 1 min, 5 min) | Busca itens ativos com `usa_bateria = true` cuja carga venceu e ainda não alertaram neste ciclo (`ultimo_alerta_em < proxima_carga_em`); enfileira notificação `CargaAtrasada` (e-mail) para dono e membros ativos do Ambiente e atualiza `ultimo_alerta_em`. |
| `LimparLixeira` | A cada hora (`hourly`) | Padrão da fila | Remove definitivamente registros em `item_exclusoes` e `ambientes` expirados há mais de **30 dias**, apaga os itens órfãos sem exclusões pendentes e remove do disco todas as fotos, miniaturas e PDFs correspondentes. |

---

## Concorrência e Atomicidade

- **Transações de banco:** operações compostas (criar/editar item com capa em `item_anexos`, movimentar organizador + seus itens, excluir/restaurar item, apagar da lixeira e limpar anexos) rodam dentro de `db::transaction`.
- **Limpeza de arquivos após falha:** se a gravação no banco falhar após o upload em disco, os arquivos novos são descartados via `foto::discard`. Em exclusões definitivas, os arquivos só são removidos do disco depois que a transação do banco confirma.
- **Concorrência otimista em quantidades (`quantidade_original`):** ao alterar quantidade ou excluir unidades, o cliente envia a quantidade que estava vendo; se outra aba ou membro mudou o estoque nesse meio tempo, a operação é recusada sem sobrescrever silenciosamente.
- **Lock de 2FA:** o consumo de códigos TOTP e de recuperação usa `cache::lock("two-factor:{user_id}", 10.seconds())` impedindo uso duplicado em requisições simultâneas.
