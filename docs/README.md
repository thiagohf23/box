# Documentação do box

Bem-vindo à documentação técnica completa do **box** — inventário visual, privado e self-hosted construído com **Laravel for Rust**, **Inertia v3**, **React 19**, **TypeScript**, **Tailwind CSS v4** e **SQLite**.

## Mapa da documentação

| Documento | O que cobre |
| --- | --- |
| [Arquitetura](arquitetura.md) | Visão geral full-stack, diagrama de componentes, estrutura de diretórios, fluxo Inertia, cofre de mídia/PDF, filas e agendador |
| [Configuração (Rust, Laravel, Frontend e Trust)](configuracao.md) | `Cargo.toml`, Edition 2024, `mimalloc`, `build.rs`, `.cargo/config.toml`, `rustfmt.toml`, **Trusted Proxies (`trust_proxies`)**, `src/app.rs`, variáveis `.env`, Vite Plus, TypeScript, shadcn/ui e MCP |
| [Banco de Dados e Migrations](banco-de-dados.md) | Diagrama ER, esquema completo das tabelas SQLite (modo WAL), relacionamentos, enums, soft delete, índices de performance, migrations e seeder |
| [Rotas, Funcionalidades e Telas](rotas-e-funcionalidades.md) | Tabela completa de rotas HTTP, handlers, validações, regras de negócio (baterias, lixeira de 30 dias, movimentações atômicas, exportação ZIP, `box:backup`) e mapa de páginas React/Inertia |
| [Segurança e Autorização](seguranca.md) | Login fechado, Passkeys (WebAuthn), 2FA (TOTP + códigos de recuperação cifrados), matriz de Policies, rate limiting, privacidade de mídia e proteção de sessões |
| [Desenvolvimento, Testes e CI](desenvolvimento-e-testes.md) | Fluxo local (`npm run dev`), ambiente de testes em memória, catálogo das 23 suítes (148 testes), pipeline de CI (GitHub Actions) e convenções do projeto |
| [Servidor Local com HTTPS](servidor-local.md) | Instalação em produção local no Linux com `systemd`, proxy HTTPS privado via Tailscale, publicação automatizada (`npm run publicar`) e backups |

## Identidade visual

Os arquivos vetoriais oficiais (com tipografia convertida em curvas) estão em [`identidade-visual/`](identidade-visual/):

- **Logo estática:** [`box-logo-light.svg`](identidade-visual/box-logo-light.svg) · [`box-logo-dark.svg`](identidade-visual/box-logo-dark.svg)
- **Logo animada (SVG self-contained):** [`box-logo-light-animada.svg`](identidade-visual/box-logo-light-animada.svg) · [`box-logo-dark-animada.svg`](identidade-visual/box-logo-dark-animada.svg)
- **Ícone quadrado (app / avatar):** [`box-icone-light.svg`](identidade-visual/box-icone-light.svg) · [`box-icone-dark.svg`](identidade-visual/box-icone-dark.svg)

## Documentos históricos e de planejamento

Estes arquivos registram decisões tomadas durante o nascimento e a evolução do projeto e são mantidos como referência histórica:

- [`2026-12-19-box-laravel.md`](2026-12-19-box-laravel.md) — PRD original da migração do protótipo React + Supabase para Laravel for Rust
- [`2026-12-19-box-planejamento.md`](2026-12-19-box-planejamento.md) — Planejamento inicial por fatias verticais e decisões de stack
- [`superpowers/specs/2026-12-24-lixeira-design.md`](superpowers/specs/2026-12-24-lixeira-design.md) — Especificação de design da lixeira com motivo, quantidade e retenção de 30 dias
- [`superpowers/plans/2026-12-24-lixeira.md`](superpowers/plans/2026-12-24-lixeira.md) — Plano de implementação detalhado da lixeira
