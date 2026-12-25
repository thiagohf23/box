# Segurança e Autorização

O **box** foi desenhado para ser privado e self-hosted, com defesa em profundidade na camada de autenticação, autorização por Policies no servidor, isolamento estrito entre Ambientes, proteção de mídia privada e mitigação de força bruta.

---

## Autenticação

### Modelo de acesso fechado

Não existe rota de auto-cadastro público. O primeiro usuário é criado pelo seeder (`SEED_USER_*` em `database/seeders/mod.rs`), e a tela `/login` exibe apenas entrada para contas existentes.

### Senhas e Sessões

- **Hash de senhas:** bcrypt com `BCRYPT_ROUNDS=12` em produção (mínimo de 8 caracteres exigido na validação).
- **Sessões criptografadas:** `SESSION_DRIVER=database` com `SESSION_ENCRYPT=true`, protegidas pela `APP_KEY`.
- **Histórico Inertia criptografado:** `HandleInertiaRequests` ativa `config.encrypt_history(true)` e o logout (`sessions::destroy`) chama `inertia.clear_history()`, evitando vazamento de telas privadas pelo botão "Voltar" do navegador.
- **Encerrar outros dispositivos:** `DELETE /app/perfil/sessoes` exige a senha atual e re-gera o hash da senha (`auth.update_password`), invalidando todas as demais sessões e cookies *remember*.

### Passkeys (WebAuthn / FIDO2)

Implementado em [`src/support/webauthn.rs`](../src/support/webauthn.rs) e nos handlers `passkey*.rs` com `webauthn-rs 0.6.3`:

- **Vínculo ao domínio (`APP_URL`):** o *Relying Party* (`rp_name("box")`) deriva domínio e origem diretamente de `APP_URL`, exigindo HTTPS (ou `localhost`) no navegador.
- **Desafios efêmeros e de uso único:** cada desafio de registro ou autenticação é salvo na sessão com timestamp e consumido via `session.pull` (uso único) com validade estrita de **5 minutos**.
- **Credenciais descobríveis (discoverable / passwordless):** no login, o servidor verifica tanto a assinatura criptográfica (`finish_discoverable_authentication_v2`) quanto a correspondência do `user_handle` (`Uuid::from_u128(user.id)`), impedindo confusão de conta.
- **Proteção no gerenciamento:** iniciar cadastro ou remover uma Passkey exige confirmação da senha atual e passa por rate limit.

### Autenticação em Duas Etapas (2FA / TOTP)

Implementado em [`src/support/two_factor.rs`](../src/support/two_factor.rs), `two_factor.rs` e `two_factor_challenges.rs` com `totp-rs 6.0.0`:

- **Armazenamento cifrado:** `two_factor_secret` e `two_factor_recovery_codes` (8 códigos aleatórios de 12 caracteres) usam `Encrypted<T>` do `laravel-rust` e `#[serde(skip)]` no modelo `User`.
- **Segredo restrito ao fluxo de setup:** o QR Code e o segredo Base32 só são expostos na sessão que iniciou a configuração antes da confirmação do primeiro código.
- **Anti-replay:** `two_factor_last_step` grava o último intervalo TOTP aceito, impedindo que o mesmo código de 6 dígitos seja reutilizado na janela de 30 segundos.
- **Lock contra corrida:** `two_factor::consume` adquire `cache::lock("two-factor:{user_id}", 10.seconds())` antes de validar e consumir um código TOTP ou de recuperação, bloqueando gasto duplo em requisições paralelas.
- **Cancelamento automático de desafio pendente:** o estado temporário de login (`login.two_factor`, válido por 5 minutos) guarda `user_updated_at`; se a senha for trocada ou os outros dispositivos forem desconectados nesse intervalo, o desafio pendente é invalidado imediatamente.

---

## Autorização (Policies no Servidor)

Todas as ações autenticadas sobre recursos passam por Policies declaradas com `#[policy]` no mesmo arquivo do modelo. Quando um usuário não tem acesso, as Policies retornam `Access::deny_as_not_found()` (**HTTP 404** em vez de `403`), evitando que terceiros descubram se um ID pertence a outro Ambiente.

| Policy | Ação | Quem tem acesso |
| --- | --- | --- |
| `AmbientePolicy` | `view` | Dono ou membro com `status = ativo`, apenas se `deleted_at IS NULL` |
| `AmbientePolicy` | `update` / `delete` | Apenas o **dono** (`owner_id == user.id`) em Ambiente ativo |
| `AmbientePolicy` | `restore` | Apenas o **dono** em Ambiente na lixeira (`deleted_at IS NOT NULL`) |
| `ItemPolicy` | `view` | Quem passa em `AmbientePolicy::view` do Ambiente do item |
| `ItemPolicy` | `update` / `delete` | Quem passa em `ItemPolicy::view` **e** o item não está na lixeira (`deleted_at IS NULL`) |
| `ItemAnexoPolicy` | `view` / `manage` | Delega para `ItemPolicy::view` / `ItemPolicy::update` |
| `ItemExclusaoPolicy` | `manage` | Delega para `ItemPolicy::view` (somente em Ambiente ativo) |
| `LugarPolicy` | `manage` | Delega para `AmbientePolicy::view` |
| `OrganizadorPolicy` | `manage` | Delega para `AmbientePolicy::view` |
| `CategoriaPolicy` | `manage` | Delega para `AmbientePolicy::view` |

Além das Policies, todos os vínculos entre entidades validam no servidor que Lugar, Organizador e Categoria pertencem ao mesmo Ambiente do Item (coberto em [`tests/isolamento.rs`](../tests/isolamento.rs)).

---

## Rate Limiting

| Fluxo / Rotas | Limite | Escopo / Bucket |
| --- | --- | --- |
| Login (`POST /login`) | 5/min por `e-mail + IP` e 20/min por `IP` | `login:{email}\|{ip}`, `login-ip:{ip}` |
| Desafio 2FA (`POST /login/2fa`) | 5/min e 30/hora | `two-factor:{user_id}`, `two-factor-hour:{user_id}` |
| Login com Passkey (`/login/passkey*`) | 20/min | `Throttle::per_minute(20).bucket("passkey")` |
| Confirmação de setup 2FA (`PUT /app/perfil/2fa`) | 10/min | `Throttle::per_minute(10).bucket("two-factor-setup")` |
| Operações com senha atual (`/app/perfil/senha`, `/app/perfil/sessoes`, `/app/perfil/passkeys/opcoes`, `DELETE passkeys`, `POST/DELETE 2fa`) | 6/min | `Throttle::per_minute(6).bucket("password")` |

---

## Privacidade de Mídia, Uploads e Rede

- **Armazenamento fora da pasta pública:** fotos, miniaturas e PDFs são gravados em `storage/app/private/` com nomes UUID aleatórios — nunca pelo nome enviado pelo cliente.
- **Remoção de EXIF:** todas as imagens são decodificadas e re-codificadas em JPEG limpo (`src/support/foto.rs`), eliminando coordenadas GPS e metadados de câmera antes de persistir no disco.
- **Validação de tipo e tamanho:**
  - Foto no formulário do item: validação `image` até **2 MB**.
  - Anexos no cofre: MIME restrito a `application/pdf`, `image/jpeg`, `image/png`, `image/webp` e `image/gif`; até **4 MB** para fotos, **10 MB** para PDFs, limite de corpo HTTP de **16 MB** (`LimitUploads::megabytes(16)`).
- **Cabeçalhos de cache privado:** todas as respostas de mídia enviam `Cache-Control: private, ...` para impedir armazenamento em caches compartilhados/intermediários.
- **Trusted Proxies restrito (`trust_proxies`):** `src/app.rs` aceita cabeçalhos `X-Forwarded-*` **somente** de `127.0.0.1` e `::1` (proxy HTTPS local), impedindo falsificação de IP no rate limit ou downgrade de esquema por clientes externos. Veja detalhes em [docs/configuracao.md](configuracao.md#configuração-de-trusted-proxies-trust_proxies).
- **Rede privada sem exposição pública:** na arquitetura de servidor local recomendada ([docs/servidor-local.md](servidor-local.md)), o acesso remoto usa `tailscale serve` (apenas aparelhos da sua tailnet) e proíbe explicitamente `tailscale funnel`.
