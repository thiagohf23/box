# Configuração do Projeto (Rust, Laravel, Trusted Proxies e Frontend)

Este documento reúne todas as configurações técnicas do **box**, cobrindo o toolchain **Rust / Cargo**, o bootstrap do **Laravel for Rust**, a configuração de **Trusted Proxies (`trust_proxies`)**, as variáveis de ambiente (`.env`), o pipeline **Vite Plus / TypeScript / Tailwind v4 / shadcn/ui** e os servidores **MCP** de desenvolvimento.

---

## Configuração do Rust e Cargo

### `Cargo.toml`

O pacote principal é definido em [`Cargo.toml`](../Cargo.toml):

```toml
[package]
name = "box"
version = "0.1.0"
edition = "2024"
rust-version = "1.99"
publish = false

[lib]
name = "app"
```

Principais decisões de configuração Rust:

- **Rust Edition 2024 & MSRV `1.99`:** utiliza recursos modernos da linguagem (como *let chains* e ergonomia assíncrona da edition 2024).
- **Biblioteca `app` + binário `box`:** a lógica da aplicação fica na crate de biblioteca `app` ([`src/lib.rs`](../src/lib.rs)), enquanto [`src/main.rs`](../src/main.rs) apenas instala o alocador global e executa `app::configure().run()`. Isso permite que os testes em `tests/*.rs` importem `app::testing` diretamente sem recompilar o binário principal.
- **Alocador global `mimalloc` (`src/main.rs`):**
  ```rust
  #[global_allocator]
  static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;
  ```
  O `mimalloc` substitui o alocador padrão do sistema operacional para reduzir latência e contenção de memória nas muitas alocações curtas e concorrentes de um servidor HTTP multi-thread.
- **Perfil de desenvolvimento otimizado para compilação rápida (`[profile.dev]`):**
  ```toml
  [profile.dev]
  debug = "line-tables-only"

  [profile.dev.package."*"]
  debug = false
  ```
  Mantém números de linha em *backtraces* e *panics* do código da aplicação, mas desativa símbolos completos de debug nas dependências — acelerando o ciclo de recompilação (`cargo run` / `cargo test`) e diminuindo drasticamente o tamanho da pasta `target/`.

### Crates Rust utilizadas

| Crate | Versão | Papel no projeto |
| --- | --- | --- |
| `laravel-rust` | `0.4` (`database-sqlite`, `redis`, `sqs`) | Framework web full-stack: roteamento, ORM/modelos, migrations, validação, auth/sessão, Inertia, policies, filas, agendador, storage, mail, notificações, rate limit e CLI |
| `mimalloc` | `0.1` | Alocador global de alta performance em `src/main.rs` |
| `tokio` | `1` (`fs`, `io-util`, `macros`) | Runtime assíncrono e `spawn_blocking` para processamento pesado de imagens, ZIP e tar.gz |
| `serde` / `serde_json` | `1` | Serialização de props Inertia, payloads de exportação JSON, credenciais WebAuthn e estados de sessão |
| `image` | `0.25.10` (`jpeg`, `png`, `webp`, `gif`) | Decodificação real, correção de orientação EXIF, redimensionamento (`Lanczos3` / `Triangle`), remoção de EXIF e geração de miniaturas JPEG |
| `webauthn-rs` / `webauthn-rs-proto` | `0.6.3` (`danger-allow-state-serialisation`, `conditional-ui`) | Registro e login sem senha com Passkeys (FIDO2 / WebAuthn discoverable credentials) |
| `totp-rs` | `6.0.0` (`gen_secret`, `qr`, `otpauth`) | Geração de segredo Base32, QR Code base64 e validação TOTP (RFC 6238) para autenticação em duas etapas |
| `zip` | `9.10.1` (`deflate`) | Exportação completa de Ambiente em `.zip` (Deflate para texto/JSON/CSV e Stored para JPEG/PDF já comprimidos) |
| `tar` + `flate2` | `0.4.47` / `1.1.11` | Empacotamento atômico `.tar.gz` do comando `box:backup` (SQLite + mídia privada) |
| `uuid` | `1.29.3` (`v4`, `serde`) | Nomes únicos aleatórios para arquivos privados no storage, tags temporárias de backup e handle WebAuthn |
| `url` | `2.5.9` | Parse seguro de URLs (origem WebAuthn e validação de redirecionamentos) |
| `thiserror` | `2` | Definição ergonômica de erros tipados |
| `tracing` | `0.1` | Logging estruturado (avisos de seeder e diagnósticos) |

### Script de build (`build.rs`)

[`build.rs`](../build.rs) instrui o Cargo a recompilar a biblioteca sempre que houver alterações em migrations ou arquivos de schema:

```rust
fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
    println!("cargo::rerun-if-changed=database/schema");
}
```

### Configuração local do Cargo (`.cargo/config.toml`)

[`.cargo/config.toml`](../.cargo/config.toml) carrega opcionalmente um arquivo local ignorado pelo Git (`.cargo/config.local.toml`):

```toml
include = [{ path = "config.local.toml", optional = true }]
```

Isso permite personalizar linker rápido (como `mold` ou `lld`), `build-dir` compartilhado ou flags locais de compilação sem poluir o repositório. No CI (`.github/workflows/ci.yml`), `CARGO_BUILD_BUILD_DIR: '{workspace-root}/target'` sobrescreve qualquer diretório local para compatibilidade com `Swatinem/rust-cache`.

### Formatação e estilo (`rustfmt.toml` e `.editorconfig`)

- [`rustfmt.toml`](../rustfmt.toml): define `max_width = 120`.
- [`.editorconfig`](../.editorconfig): UTF-8, quebras de linha `LF`, indentação de **4 espaços**, nova linha no fim do arquivo e remoção de espaços sobrando (exceto em `*.md`).

---

## Configuração de Trusted Proxies (`trust_proxies`)

Em [`src/app.rs`](../src/app.rs), o middleware de proxies confiáveis é configurado explicitamente na inicialização da aplicação:

```rust
.with_middleware(|middleware, _| {
    // The local HTTPS proxy runs on this machine and tells us that the browser used HTTPS...
    middleware.trust_proxies(["127.0.0.1", "::1"]);
    middleware.web(|web| {
        web.append(inertia::middleware(HandleInertiaRequests));
    });
})
```

### Por que o `trust_proxies` é essencial no box

Em produção local, o servidor Rust (`box-web`) escuta em HTTP simples na porta local `127.0.0.1:8000`, enquanto o **Tailscale Serve** (ou um proxy reverso como Nginx / Caddy) termina o TLS/HTTPS na frente e encaminha as requisições pela interface de loopback (`127.0.0.1` / `::1`) com os cabeçalhos `X-Forwarded-Proto`, `X-Forwarded-Host` e `X-Forwarded-For`.

Sem `trust_proxies`, o framework ignoraria esses cabeçalhos por segurança e acreditaria que a conexão chegou em `http://`, causando diversos problemas:

1. **Cookies de sessão e CSRF (`Secure`):** o navegador pode recusar ou inconsistir cookies de sessão quando há divergência entre esquema detectado e HTTPS real.
2. **Passkeys (WebAuthn):** o navegador exige contexto seguro (`https://`) e a validação do Relying Party compara a origem com `APP_URL`.
3. **Redirects e URLs do Inertia:** `route!()` e redirecionamentos precisam respeitar o esquema HTTPS e o host público (`https://box.<sua-rede>.ts.net`).
4. **Rate limiting por IP:** `request.ip()` precisa resolver o IP real do cliente encaminhado pelo proxy (e não sempre `127.0.0.1`), evitando que vários usuários compartilhem a mesma cota de tentativas de login.

### Regras de segurança e customização

- **Escopo mínimo por padrão:** apenas `127.0.0.1` (IPv4 loopback) e `::1` (IPv6 loopback) são confiáveis. Assim, nenhum cliente externo consegue forjar cabeçalhos `X-Forwarded-*` diretamente contra a porta da aplicação.
- **Outro proxy reverso em rede externa / Docker:** se você hospedar o **box** atrás de um Nginx, Caddy, Traefik ou Load Balancer em outro IP ou sub-rede, atualize o array em `middleware.trust_proxies([...])` em [`src/app.rs`](../src/app.rs) para incluir exatamente o IP ou CIDR do seu proxy (por exemplo, `"172.18.0.0/16"` ou o IP estático do proxy) — **evite confiar em todos os endereços** se a porta da aplicação puder ser alcançada diretamente fora do proxy.
- **Alinhamento com `APP_URL`:** mantenha `APP_URL` no `.env` com o mesmo esquema e domínio servidos pelo proxy (`https://box.<sua-rede>.ts.net`), pois `src/support/webauthn.rs` lê `APP_URL` para construir o `WebauthnBuilder` (Relying Party ID e Origin).

---

## Configuração da Aplicação (`src/app.rs` e `src/config/`)

### Bootstrap (`src/app.rs`)

`Application::configure()` declara:

- **Migrations:** `migrations()` carregadas de `database/migrations`
- **Schema:** `laravel::db::schema!("database/schema")`
- **Auth:** `auth.session::<model::Users<User>>()`
- **Rotas:** `web` (`src/routes/web.rs`), `api` (`src/routes/api.rs`), `channels` (`src/routes/channels.rs`) e `health("/up")`
- **Middleware:** `trust_proxies(["127.0.0.1", "::1"])` e `HandleInertiaRequests` no grupo `web`

### Seções de configuração (`src/config/`)

| Arquivo | Seção | Comportamento |
| --- | --- | --- |
| [`src/config/database.rs`](../src/config/database.rs) | `Database` | Registra a conexão `"sqlite"` apontando por padrão para `sqlite://storage/app/database.sqlite?mode=rwc` e aplica sobrescritas do `.env` (`DATABASE_URL`, `DB_CONNECTION`) |
| [`src/config/cors.rs`](../src/config/cors.rs) | `Cors` | Habilita CORS apenas para `api/*`, com `methods/origins/headers: Any`, `max_age: 0s`, `credentials: false` |
| [`src/config/seed.rs`](../src/config/seed.rs) | `FirstUser` | Mapeia `SEED_USER_NAME`, `SEED_USER_EMAIL` e `SEED_USER_PASSWORD` para o seeder inicial |
| [`src/config/services.rs`](../src/config/services.rs) | `Sentry` | Mapeia `SENTRY_DSN` para integração opcional de observabilidade |

---

## Variáveis de Ambiente (`.env.example`)

O arquivo [`.env.example`](../.env.example) traz os padrões para desenvolvimento local. Em produção (`~/.local/share/box/.env`), proteja o arquivo com `chmod 600`.

### Aplicação e servidor

| Variável | Padrão (`.env.example`) | Descrição |
| --- | --- | --- |
| `APP_NAME` | `Laravel` | Nome exibido nos e-mails e compartilhado nas props Inertia (`name`) |
| `APP_ENV` | `local` | Ambiente (`local`, `testing`, `production`) |
| `APP_KEY` | *(vazio — gerar com `key:generate`)* | Chave simétrica usada para criptografar sessões, cookies e colunas `Encrypted<T>` (segredo e códigos 2FA) |
| `APP_DEBUG` | `true` | Exibe detalhes de erro em desenvolvimento; **use `false` em produção** |
| `APP_URL` | `http://localhost:8001` | URL canônica da aplicação; **define o domínio/origem das Passkeys (WebAuthn)** |
| `SERVER_PORT` | `8001` | Porta padrão do servidor em dev (em produção o unit systemd passa `--port 8000` e essa variável deve ser removida) |
| `LOG_CHANNEL` / `LOG_LEVEL` | `stderr` / `info` | Destino e verbosidade dos logs |

### Banco de dados, sessão, cache e filas

| Variável | Padrão (`.env.example`) | Descrição |
| --- | --- | --- |
| `DB_CONNECTION` | `sqlite` | Driver de banco ativo |
| `DATABASE_URL` | `sqlite://storage/app/database.sqlite?mode=rwc&journal_mode=wal&busy_timeout=5000` | String de conexão SQLite com criação automática (`rwc`), modo **WAL** e timeout de contenção de 5 s |
| `SESSION_DRIVER` | `database` | Armazena sessões na tabela `sessions` |
| `SESSION_LIFETIME` | `120` | Duração da sessão em minutos |
| `SESSION_ENCRYPT` | `true` | Criptografa o payload das sessões em repouso |
| `CACHE_STORE` | `database` | Cache e locks (incluindo o lock de 2FA) nas tabelas `cache` / `cache_locks` |
| `QUEUE_CONNECTION` | `database` | Fila persistente nas tabelas `jobs` e `failed_jobs` |
| `BCRYPT_ROUNDS` | `12` | Custo do hash bcrypt de senhas (reduzido para `4` nos testes) |

### Storage, e-mail, SSR e seeder

| Variável | Padrão (`.env.example`) | Descrição |
| --- | --- | --- |
| `FILESYSTEM_DISK` | `local` | Disco local privado (`storage/app/private/`) para fotos, miniaturas e PDFs |
| `MAIL_MAILER` | `log` | Driver de envio de e-mail (`log` registra no log; configurar provedor como Resend via `RESEND_API_KEY` para alertas reais de bateria) |
| `MAIL_FROM_ADDRESS` / `MAIL_FROM_NAME` | `hello@example.com` / `${APP_NAME}` | Remetente dos e-mails |
| `INERTIA_SSR` | `false` | Habilita renderização server-side do Inertia (quando `true`, exige `npm run build:ssr` e `npm run ssr`) |
| `SEED_USER_NAME` / `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` | *(vazios)* | Dados do primeiro usuário criado por `db:seed` (senha >= 8 caracteres; recomenda-se apagar após criar o usuário em produção) |

### Integrações opcionais pré-configuradas pelo framework

O `.env.example` também inclui chaves opcionais do ecossistema `laravel-rust` para Redis (`REDIS_*`), Broadcasting/Reverb (`BROADCAST_CONNECTION`, `REVERB_*`, `VITE_REVERB_*`), SMS/Telnyx (`SMS_*`, `TELNYX_*`), Slack (`SLACK_*`), AWS S3/SQS (`AWS_*`, `SQS_*`), OpenTelemetry (`OTEL_EXPORTER_OTLP_TRACES_*`) e `SENTRY_DSN`.

---

## Configuração do Frontend e Ferramentas

### Vite Plus (`vite.config.ts`)

[`vite.config.ts`](../vite.config.ts) usa **Vite Plus** (`vite-plus 1.8.0` com `vite` sobrescrito para `npm:@voidzero-dev/vite-plus-core@8.3.8001` no `package.json`), unificando dev server, bundler, linter e formatter:

- **Plugins carregados sob demanda (`lazyPlugins`):**
  - `laravel-vite-plugin` (entrada `resources/js/app.tsx`, refresh em `resources/views/**`, `detectTls: false`)
  - `@inertiajs/vite`
  - `@vitejs/plugin-react`
  - `@tailwindcss/vite` (Tailwind CSS v4)
- **Lint (`npm run check`):** `denyWarnings: true`, `typeAware: true`, `typeCheck: true`, ignorando `public/**`, `bootstrap/ssr/**`, `storage/**`, `target/**`.
- **Formatação (`npm run check:fix`):** `printWidth: 120`, `tabWidth: 4`, `singleQuote: true` (ignorando `**/*.md` e `resources/views/**`).
- **SSR:** `noExternal: true` durante `npm run build:ssr`.
- **Dev server:** `host: 'localhost'`, ignorando alterações em `**/storage/**` e `**/target/**`.

### TypeScript (`tsconfig.json`)

[`tsconfig.json`](../tsconfig.json) opera em modo estrito (`strict: true`, `noEmit: true`, `isolatedModules: true`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`) com alias `@/*` apontando para `./resources/js/*`.

### shadcn/ui (`components.json`)

[`components.json`](../components.json) configura o estilo `radix-nova` (sem RSC), CSS principal em `resources/css/app.css`, paleta base `neutral`, CSS variables ativadas e biblioteca de ícones `lucide-react`.

### Servidores MCP (`.mcp.json`)

Para desenvolvimento assistido por IA, [`.mcp.json`](../.mcp.json) registra quatro servidores MCP:

- `laravel-rust-boost` (`laravel-rust-boost mcp`) — introspecção da aplicação, documentação da versão instalada do `laravel-rust`, rotas, schema, logs e diagnósticos do compilador
- `context7` — consulta de documentação atualizada de bibliotecas
- `chrome-devtools` — inspeção e depuração em navegador real
- `shadcn` — consulta e geração de componentes shadcn/ui
