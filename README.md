<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/identidade-visual/box-logo-dark-animada.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/identidade-visual/box-logo-light-animada.svg" />
  <img src="docs/identidade-visual/box-logo-light-animada.svg" width="240" alt="box" />
</picture>

<h3>Saiba onde está cada coisa.</h3>

Inventário visual, privado e self-hosted para casa, garagem, cozinha, escritório ou ateliê.<br />
Feito para usar no celular e no desktop.

[![CI](https://github.com/thiagohf23/box/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thiagohf23/box/actions/workflows/ci.yml)
&nbsp;
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-22C55E)](LICENSE.md)

<table>
  <tr>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/rust/CE422B" width="36" height="36" alt="" /></div><div align="center"><sub><b>Rust</b><br />2024</sub></div></td>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/laravel/FF2D20" width="36" height="36" alt="" /></div><div align="center"><sub><b>Laravel</b><br />for&nbsp;Rust&nbsp;0.4</sub></div></td>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/inertia/9553E9" width="36" height="36" alt="" /></div><div align="center"><sub><b>Inertia</b><br />v3</sub></div></td>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/react/149ECA" width="36" height="36" alt="" /></div><div align="center"><sub><b>React</b><br />19</sub></div></td>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/typescript/3178C6" width="36" height="36" alt="" /></div><div align="center"><sub><b>TypeScript</b><br />5.9</sub></div></td>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/tailwindcss/06B6D4" width="36" height="36" alt="" /></div><div align="center"><sub><b>Tailwind</b><br />v4</sub></div></td>
    <td align="center" width="104"><div align="center"><img src="https://cdn.simpleicons.org/sqlite/0F80CC" width="36" height="36" alt="" /></div><div align="center"><sub><b>SQLite</b><br />WAL</sub></div></td>
  </tr>
</table>

[Recursos](#recursos) · [Como começar](#como-começar) · [Servidor local](#servidor-local-com-https) · [Tecnologias](#tecnologias) · [Documentação](#documentação)

</div>

---

## O que é o box

O **box** cataloga tudo o que você guarda em caixas, gavetas, estantes e depósitos, sem planilhas e sem nuvem de terceiros. Ele roda no seu próprio servidor, com banco SQLite e arquivos em armazenamento local privado.

```text
Ambiente (Casa, Garagem, Ateliê)
 └── Lugar (Estante da sala, Bancada)
      └── Organizador (Caixa transparente 01)
           └── Item (fotos, PDFs, quantidade, categoria, estado e bateria)
```

## Recursos

Clique em um recurso para ver os detalhes.

<details>
<summary><b>Ambientes separados</b>: cada espaço com seus lugares, categorias e cor</summary>
<br />

- Cor própria por Ambiente (`#RRGGBB`) e troca rápida pelo seletor.
- Cada usuário só acessa os Ambientes de que é dono ou membro ativo.
- O banco já prevê membros, mas ainda não há tela para convidar pessoas.

</details>

<details>
<summary><b>Fotos e documentos</b>: até 8 fotos e 10 PDFs por item</summary>
<br />

- Fotos pela câmera ou pela galeria, com escolha de capa e visualização ampliada.
- Redimensionamento automático para 1600 px, miniatura de 400 px e remoção dos metadados EXIF.
- PDFs para manuais, notas fiscais e garantias.

</details>

<details>
<summary><b>Busca e filtros</b>: encontre um item em qualquer Ambiente com <kbd>Ctrl</kbd> + <kbd>K</kbd></summary>
<br />

- Busca global com `Ctrl+K` ou `⌘K`.
- Filtros por lugar, organizador, categoria, estado, bateria e itens sem classificação.
- Ordenação por data, nome, quantidade ou próxima carga, em Lista ou Grade.

</details>

<details>
<summary><b>Movimentação</b>: mude itens e caixas inteiras de lugar</summary>
<br />

- Itens podem ir para outro lugar, organizador ou Ambiente.
- Organizadores mudam de lugar com todo o conteúdo, em uma única transação.
- A quantidade é ajustada direto na lista, com proteção contra edições simultâneas.

</details>

<details>
<summary><b>Controle de baterias</b>: registre uso e recarga em um toque</summary>
<br />

- Intervalo de recarga definido por item.
- Verificação diária de cargas vencidas, com alerta por e-mail.
- Por padrão, o alerta vai só para o log. Para receber e-mails, configure `MAIL_MAILER` no `.env`.

</details>

<details>
<summary><b>Lixeira de 30 dias</b>: exclua sem medo e desfaça quando precisar</summary>
<br />

- Exclusão do item inteiro ou de parte das unidades.
- Motivo registrado: `Usei`, `Quebrou`, `Não funciona mais` ou `Cadastrei errado`.
- Após 30 dias, uma limpeza de hora em hora apaga os registros e os arquivos.

</details>

<details>
<summary><b>Exportação e backup</b>: seus dados saem do app quando você quiser</summary>
<br />

- Exportação de cada Ambiente em `.zip`, com JSON, CSV, fotos e PDFs.
- Backup completo em `.tar.gz` com o comando `box:backup`, incluindo banco e arquivos privados.

</details>

<details>
<summary><b>Segurança</b>: acesso fechado, passkeys e autenticação em duas etapas</summary>
<br />

- Sem cadastro público: o primeiro usuário é criado pelo terminal.
- Login por passkey (biometria ou Face ID) ou por senha.
- Autenticação em duas etapas (TOTP) com 8 códigos de recuperação cifrados.
- Limite de tentativas de login e encerramento das outras sessões pelo Perfil.

</details>

O app também tem tema claro e escuro, que segue o do aparelho até você escolher, e pode ser instalado na tela inicial do celular.

## Como começar

**Pré-requisitos:** Rust `1.99+`, Node.js `22.18+`, `24.11+` ou `26+` e um compilador C.

<details>
<summary><b>Instalar com ajuda de IA</b>: peça para o Claude Code, Codex ou outro assistente</summary>
<br />

Clone o projeto, abra a pasta no assistente e envie:

```text
Instale e inicie este projeto seguindo a seção "First-Time Setup" do AGENTS.md.
```

O [`AGENTS.md`](AGENTS.md#first-time-setup) traz o passo a passo, os comandos e as convenções do projeto. Digite a senha do primeiro usuário direto no `.env`, não na conversa.

</details>

1. Baixe o projeto, instale as dependências e gere a chave da aplicação:

   ```bash
   git clone https://github.com/thiagohf23/box.git
   cd box
   npm install
   cp .env.example .env
   cargo run -- key:generate
   ```

2. No `.env`, preencha os dados do primeiro usuário. A senha precisa de 8 caracteres ou mais:

   ```ini
   SEED_USER_NAME=
   SEED_USER_EMAIL=
   SEED_USER_PASSWORD=
   ```

3. Crie o banco e o usuário, depois inicie o app:

   ```bash
   cargo run -- migrate
   cargo run -- db:seed
   npm run dev
   ```

O app abre em `http://localhost:8001`. O `npm run dev` inicia juntos o servidor Rust, a fila e o Vite.

<details>
<summary><b>Comandos úteis</b></summary>
<br />

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Inicia servidor, fila e Vite |
| `npm run build` | Compila o frontend para produção |
| `npm run types:check` | Verifica os tipos do TypeScript |
| `npm run check` | Verifica lint e formatação do frontend |
| `npm run check:fix` | Corrige lint e formatação do frontend |
| `cargo test` | Roda os testes com SQLite em memória |
| `cargo clippy --all-targets -- -D warnings` | Verifica o lint do Rust |
| `cargo fmt --check` | Verifica a formatação do Rust |
| `cargo run -- route:list` | Lista as rotas |
| `cargo run -- box:backup` | Gera um backup completo |
| `npm run publicar` | Testa, compila e publica no servidor local |

</details>

## Servidor local com HTTPS

O box pode rodar o tempo todo no seu computador Linux e abrir no celular de qualquer lugar, por uma rede privada do Tailscale. O HTTPS é necessário para a câmera e as passkeys funcionarem fora do `localhost`.

Siga o passo a passo em **[Servidor local com HTTPS](docs/servidor-local.md)**.

<details>
<summary><b>Vai usar outro proxy reverso?</b></summary>
<br />

O app só confia nos cabeçalhos `X-Forwarded-*` enviados pela própria máquina, conforme [`src/app.rs`](src/app.rs):

```rust
middleware.trust_proxies(["127.0.0.1", "::1"]);
```

Se o Nginx, Caddy ou Traefik rodar em outro IP ou container, inclua o endereço dele nessa lista. Não libere todos os endereços: isso permitiria falsificar o IP e burlar o limite de tentativas de login.

Mantenha o `APP_URL` igual ao endereço público, porque as passkeys dependem dele. Mais detalhes em [Configuração](docs/configuracao.md#configuração-de-trusted-proxies-trust_proxies).

</details>

## Tecnologias

<details>
<summary><b>Backend</b>: Rust, Laravel for Rust e SQLite</summary>
<br />

| Área | Tecnologias |
| --- | --- |
| Framework | [Laravel for Rust](https://laravel.com/rust) `0.4` |
| Banco de dados | SQLite em modo WAL |
| Execução | `tokio` e `mimalloc` |
| Autenticação | `webauthn-rs` (passkeys) e `totp-rs` (duas etapas) |
| Imagens | `image` |
| Exportação e backup | `zip`, `tar` e `flate2` |

</details>

<details>
<summary><b>Frontend</b>: Inertia, React, TypeScript e Tailwind CSS</summary>
<br />

| Área | Tecnologias |
| --- | --- |
| Páginas | Inertia v3, React 19 e TypeScript 5.9 em modo estrito |
| Interface | Tailwind CSS v4, shadcn/ui, Radix UI, Lucide e Motion |
| Build e lint | Vite Plus |
| Fontes | Geist e Bricolage Grotesque, servidas pelo próprio app |

</details>

<details>
<summary><b>Qualidade</b>: testes, CI e ferramentas</summary>
<br />

| Área | Tecnologias |
| --- | --- |
| Testes | Testes de integração em [`tests/`](tests), com SQLite em memória |
| CI | [GitHub Actions](.github/workflows/ci.yml) com formatação, lint, tipos, testes e build |
| Dependências do CI | Dependabot semanal para as GitHub Actions |
| Desenvolvimento com IA | Servidores MCP em [`.mcp.json`](.mcp.json) |

</details>

## Documentação

| Guia | Conteúdo |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Processos, fluxo do Inertia, mídia e jobs |
| [Configuração](docs/configuracao.md) | Cargo, variáveis do `.env`, proxies e frontend |
| [Banco de dados](docs/banco-de-dados.md) | Tabelas, relacionamentos, migrations e seeder |
| [Rotas e funcionalidades](docs/rotas-e-funcionalidades.md) | Rotas HTTP, regras de negócio e telas |
| [Segurança](docs/seguranca.md) | Login, permissões e privacidade dos arquivos |
| [Desenvolvimento e testes](docs/desenvolvimento-e-testes.md) | Fluxo local, suíte de testes e CI |
| [Servidor local](docs/servidor-local.md) | Instalação, publicação e backups |

O [índice da documentação](docs/README.md) reúne também os documentos históricos do projeto.

<details>
<summary><b>Identidade visual</b>: logos e ícones em SVG</summary>
<br />

| Arquivo | Claro | Escuro |
| --- | --- | --- |
| Logo | [SVG](docs/identidade-visual/box-logo-light.svg) | [SVG](docs/identidade-visual/box-logo-dark.svg) |
| Logo animada | [SVG](docs/identidade-visual/box-logo-light-animada.svg) | [SVG](docs/identidade-visual/box-logo-dark-animada.svg) |
| Ícone | [SVG](docs/identidade-visual/box-icone-light.svg) | [SVG](docs/identidade-visual/box-icone-dark.svg) |

</details>

## Licença

Distribuído sob a [licença MIT](LICENSE.md).
