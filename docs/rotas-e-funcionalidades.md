# Rotas, Funcionalidades e Telas

Este guia documenta todas as rotas HTTP definidas em [`src/routes/web.rs`](../src/routes/web.rs) e [`src/app.rs`](../src/app.rs), as regras de negócio de cada domínio, o comando CLI de backup e o mapa de páginas Inertia/React.

---

## Mapa Completo de Rotas HTTP

### Infraestrutura

| Método | Rota | Handler / Middleware | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/up` | `health("/up")` (`src/app.rs`) | Healthcheck da aplicação |
| `*` | `/*` | `fallback` | Retorna HTTP `404` (renderiza `Error.tsx`) |

### Públicas e Autenticação (`RedirectIfAuthenticated`)

Usuários já autenticados são redirecionados automaticamente para `/app`.

| Método | Rota | Handler | Middlewares extras | Finalidade |
| --- | --- | --- | --- | --- |
| `GET` | `/` | `welcome::show` | — | Landing page (`Welcome.tsx`) |
| `GET` | `/login` | `sessions::create` | — | Tela de login (`auth/Login.tsx`) |
| `POST` | `/login` | `sessions::store` | Rate limit (5/min e-mail+IP, 20/min IP) | Autenticação por e-mail e senha (ou encaminha para 2FA) |
| `GET` | `/login/2fa` | `two_factor_challenges::create` | — | Desafio TOTP / código de recuperação (`auth/TwoFactor.tsx`) |
| `POST` | `/login/2fa` | `two_factor_challenges::store` | Rate limit (5/min, 30/h) | Valida código 2FA e conclui sessão |
| `POST` | `/login/passkey/opcoes` | `passkey_session_options::store` | `Throttle::per_minute(20)` | Gera desafio WebAuthn JSON para login |
| `POST` | `/login/passkey` | `passkey_sessions::store` | `Throttle::per_minute(20)` | Verifica asserção Passkey e inicia sessão |

### Área Autenticada (`Authenticate`)

#### Home e Busca Global

| Método | Rota | Handler | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/app` | `home::show` | Redireciona para o último Ambiente usado (`ultimo_ambiente_id`), para o único Ambiente disponível ou para `/app/ambientes` |
| `GET` | `/app/busca` | `busca::index` | Busca global (`?q=...`) em todos os Ambientes acessíveis (nome, observações, lugar e organizador; até 100 resultados agrupados por Ambiente) |

#### Ambientes e Exportação

| Método | Rota | Handler | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/app/ambientes` | `ambientes::index` | Lista Ambientes ativos e Ambientes do dono na lixeira |
| `POST` | `/app/ambientes` | `ambientes::store` | Cria Ambiente (`nome`, `tipo`, `cor`) e define como `ultimo_ambiente_id` |
| `GET` | `/app/ambientes/{ambiente}` | `ambientes::show` | Configurações do Ambiente, exportação ZIP e edição/exclusão (dono) |
| `PUT` | `/app/ambientes/{ambiente}` | `ambientes::update` | Atualiza nome, tipo e cor (apenas dono) |
| `DELETE` | `/app/ambientes/{ambiente}` | `ambientes::destroy` | Envia Ambiente para a lixeira de 30 dias (apenas dono) |
| `GET` | `/app/ambientes/{ambiente}/exportacao` | `ambiente_exportacoes::show` | Gera e baixa pacote `.zip` completo do Ambiente |
| `POST` | `/app/ambientes/{ambiente}/restauracao` | `ambiente_restauracoes::store` | Restaura Ambiente da lixeira (apenas dono) |
| `DELETE` | `/app/ambientes-excluidos/{ambiente}` | `ambientes_excluidos::destroy` | Apaga definitivamente o Ambiente da lixeira, seus itens e mídias |

#### Inventário e Itens

| Método | Rota | Handler | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/app/ambientes/{ambiente}/itens` | `itens::index` | Lista paginada e filtrável do inventário (padrão 48 itens por página; salva `ultimo_ambiente_id`) |
| `POST` | `/app/ambientes/{ambiente}/itens` | `itens::store` | Cadastra novo item (com foto opcional até 2 MB) |
| `GET` | `/app/itens/{item}` | `itens::show` | Detalhes do item (JSON para drawer rápido ou redirect/página) |
| `GET` | `/app/itens/{item}/editar` | `itens::edit` | Tela completa de edição e cofre de anexos (`app/itens/Edit.tsx`) |
| `PUT` | `/app/itens/{item}` | `itens::update` | Atualiza campos, foto e quantidade (com checagem de `quantidade_original`) |
| `DELETE` | `/app/itens/{item}` | `itens::destroy` | Exclui quantidade parcial ou total com motivo obrigatório (envia para lixeira com toast Desfazer) |
| `PUT` | `/app/itens/{item}/quantidade` | `item_quantidades::update` | Ajuste rápido de quantidade inline (`quantidade`, `quantidade_original`) |
| `POST` | `/app/itens/{item}/movimentacao` | `item_movimentacoes::store` | Move item entre lugares, organizadores ou outro Ambiente acessível |
| `POST` | `/app/itens/{item}/carga` | `item_cargas::store` | Registra recarga de bateria (`ultima_carga_em = now()`) |
| `POST` | `/app/itens/{item}/uso` | `item_usos::store` | Registra uso de item com bateria (`ultimo_uso_em = now()`) |

#### Fotos e Cofre de Anexos (Mídia & PDF)

| Método | Rota | Handler | Middlewares extras | Finalidade |
| --- | --- | --- | --- | --- |
| `GET` | `/app/itens/{item}/foto` | `item_fotos::show` | — | Serve foto de capa (`?tamanho=thumb`, `?v=...`) com cache privado |
| `GET` | `/app/itens/{item}/anexos` | `item_anexos::index` | — | Lista anexos (fotos e PDFs) do item em JSON |
| `POST` | `/app/itens/{item}/anexos` | `item_anexos::store` | `LimitUploads::megabytes(16)` | Adiciona foto (até 4 MB, máx. 8) ou PDF (até 10 MB, máx. 10) |
| `GET` | `/app/anexos/{item_anexo}` | `item_anexos::show` | — | Serve foto, miniatura (`?tamanho=thumb`) ou download (`?download=true`) |
| `DELETE` | `/app/anexos/{item_anexo}` | `item_anexos::destroy` | — | Remove anexo do banco/disco e promove próxima foto a capa se necessário |
| `POST` | `/app/anexos/{item_anexo}/capa` | `item_anexo_capas::store` | — | Define a foto selecionada como capa do item |

#### Lugares, Organizadores e Categorias

| Método | Rota | Handler | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/app/ambientes/{ambiente}/lugares` | `lugares::index` | Lista lugares e seus organizadores com contagem de itens |
| `POST` | `/app/ambientes/{ambiente}/lugares` | `lugares::store` | Cria lugar (`nome`, `cor`) |
| `PUT` | `/app/lugares/{lugar}` | `lugares::update` | Atualiza lugar |
| `DELETE` | `/app/lugares/{lugar}` | `lugares::destroy` | Remove lugar (itens ficam sem lugar; organizadores do lugar são removidos em cascata) |
| `POST` | `/app/lugares/{lugar}/organizadores` | `organizadores::store` | Cria organizador/caixa dentro de um lugar |
| `PUT` | `/app/organizadores/{organizador}` | `organizadores::update` | Atualiza organizador |
| `POST` | `/app/organizadores/{organizador}/movimentacao` | `organizador_movimentacoes::store` | Move organizador e todos os seus itens atomicamente para outro lugar do mesmo Ambiente |
| `DELETE` | `/app/organizadores/{organizador}` | `organizadores::destroy` | Remove organizador (itens ficam no lugar, sem organizador) |
| `GET` | `/app/ambientes/{ambiente}/categorias` | `categorias::index` | Lista categorias do Ambiente com contagem de itens |
| `POST` | `/app/ambientes/{ambiente}/categorias` | `categorias::store` | Cria categoria (`nome`, `cor`) |
| `PUT` | `/app/categorias/{categoria}` | `categorias::update` | Atualiza categoria |
| `DELETE` | `/app/categorias/{categoria}` | `categorias::destroy` | Remove categoria (itens ficam sem categoria) |

#### Lixeira

| Método | Rota | Handler | Finalidade |
| --- | --- | --- | --- |
| `GET` | `/app/ambientes/{ambiente}/lixeira` | `lixeiras::show` | Lista exclusões dos últimos 30 dias com motivo e dias restantes |
| `DELETE` | `/app/ambientes/{ambiente}/lixeira` | `lixeiras::destroy` | Esvazia toda a lixeira do Ambiente (apaga registros e mídias órfãs) |
| `POST` | `/app/exclusoes/{item_exclusao}/restauracao` | `item_restauracoes::store` | Restaura a quantidade excluída de volta ao item no inventário |
| `DELETE` | `/app/exclusoes/{item_exclusao}` | `item_exclusoes::destroy` | Apaga definitivamente uma entrada da lixeira (e o item + mídias se não houver mais unidades/exclusões) |

#### Perfil, Senha, Sessões, Passkeys e 2FA

| Método | Rota | Handler | Middlewares extras | Finalidade |
| --- | --- | --- | --- | --- |
| `GET` | `/app/perfil` | `profile::show` | — | Tela de perfil com abas Conta, Segurança e Dispositivos |
| `PUT` | `/app/perfil` | `profile::update` | — | Atualiza nome e fuso horário (`timezone`) |
| `PUT` | `/app/perfil/senha` | `passwords::update` | `Throttle::per_minute(6)` | Altera senha exigindo senha atual |
| `DELETE` | `/app/perfil/sessoes` | `other_sessions::destroy` | `Throttle::per_minute(6)` | Encerra sessões em outros dispositivos |
| `POST` | `/app/perfil/passkeys/opcoes` | `passkey_options::store` | `Throttle::per_minute(6)` | Gera opções WebAuthn de registro (exige senha atual) |
| `POST` | `/app/perfil/passkeys` | `passkeys::store` | — | Finaliza cadastro de Passkey |
| `DELETE` | `/app/perfil/passkeys/{passkey}` | `passkeys::destroy` | `Throttle::per_minute(6)` | Remove Passkey (exige senha atual) |
| `POST` | `/app/perfil/2fa` | `two_factor::store` | `Throttle::per_minute(6)` | Inicia configuração TOTP e gera QR Code |
| `PUT` | `/app/perfil/2fa` | `two_factor::update` | `Throttle::per_minute(10)` | Confirma código TOTP, ativa 2FA e exibe 8 códigos de recuperação |
| `DELETE` | `/app/perfil/2fa` | `two_factor::destroy` | `Throttle::per_minute(6)` | Desativa 2FA (exige senha atual) |
| `POST` | `/logout` | `sessions::destroy` | — | Encerra sessão atual e limpa histórico Inertia |

---

## Regras de Negócio Principais

### Filtros, Ordenação e Paginação do Inventário

A rota `GET /app/ambientes/{ambiente}/itens` aceita os parâmetros de consulta (`ItemFilters`):

- `q`: texto de busca (até 120 caracteres)
- `lugar_id`, `organizador_id`, `categoria_id`: filtros por entidade
- `sem_lugar=true`, `sem_categoria=true`: itens não classificados
- `estado`: `otimo` | `bom` | `regular` | `ruim` | `inutilizavel`
- `bateria`: `todas` | `precisa_carregar`
- `ordenar`: `recentes` (padrão) | `nome_asc` | `quantidade_desc` | `proxima_carga`
- `limite`: padrão `48` (entre `1` e `5000`) e `pagina`: padrão `1`

### Controle de Baterias (`src/models/item.rs` e `src/jobs/verificar_baterias.rs`)

Para itens com `usa_bateria = true` e `intervalo_carga_dias` entre `1` e `365`:

- **Base do prazo (`proxima_carga_em`):** toma a data mais recente entre `ultima_carga_em` e `ultimo_uso_em` (ou `created_at` se ainda não houver registro) e soma `intervalo_carga_dias`.
- **Carga pendente (`carga_pendente`):** verdadeiro quando o item foi usado depois da última recarga (`ultimo_uso_em > ultima_carga_em`, ou usado sem nunca ter registrado carga).
- **Carga vencida (`carga_vencida`):** verdadeiro quando `proxima_carga_em` está no passado.
- **Alerta diário:** `VerificarBaterias` envia a notificação `CargaAtrasada` (`resources/views/mail/carga-atrasada-email.html`) uma vez por ciclo vencido (`ultimo_alerta_em < proxima_carga_em`).

### Lixeira de 30 Dias e Exclusão Parcial

- **Motivos obrigatórios:** `usei`, `quebrou`, `nao_funciona`, `cadastro_errado`.
- **Exclusão parcial:** se o item tem quantidade 10 e o usuário exclui 3 unidades, o item continua ativo no inventário com quantidade 7 e uma entrada de 3 unidades aparece na lixeira.
- **Exclusão total:** quando todas as unidades são excluídas, o item recebe `deleted_at` e sai do inventário, da busca e dos alertas de bateria.
- **Restauração:** devolve a quantidade ao item original (removendo `deleted_at` se ele havia saído do inventário).
- **Expiração automática:** `LimparLixeira` roda de hora em hora e apaga registros e arquivos com mais de 30 dias.

### Movimentação Atômica

- **Mover item (`item_movimentacoes::store`):** permite trocar lugar, organizador e até transferir o item para outro Ambiente acessível ao usuário. Ao mudar de Ambiente sem especificar categoria, tenta casar uma categoria com o mesmo nome (*case-insensitive*) no destino; se não existir, limpa a categoria e avisa via toast.
- **Mover organizador (`organizador_movimentacoes::store`):** transfere a caixa/organizador e atualiza o `lugar_id` de todos os itens dentro dela em uma única transação, respeitando unicidade de nome no lugar de destino.

### Exportação ZIP de Ambiente (`ambiente_exportacoes::show`)

Gera o arquivo `box-{slug-ambiente}-{YYYYMMDD-HHMM}.zip` contendo:

- `README.txt` — resumo com contagem de itens ativos, fotos e PDFs
- `inventario.json` — estrutura completa (Ambiente, lugares, organizadores, categorias, itens e anexos)
- `inventario.csv` — planilha com BOM UTF-8 (`\u{FEFF}`) compatível com Excel e Google Sheets
- `arquivos/{id}-{slug}/{nn}-{slug}.{jpg|pdf}` — fotos originais e PDFs empacotados em modo `Stored` (sem recompressão desnecessária)

### Backup Completo via CLI (`box:backup`)

Implementado em [`src/console/backup.rs`](../src/console/backup.rs):

```bash
cargo run -- box:backup --destino storage/backups --manter 10
```

- Executa `VACUUM INTO` no SQLite para gerar um snapshot consistente sem corromper transações em andamento.
- Coleta todos os arquivos do disco privado (`storage/app/private/`) e empacota tudo atomicamente em `box-{YYYYMMDD-HHMMSS}.tar.gz` (usando arquivo `.parcial` + `rename`).
- Poda automaticamente pacotes mais antigos mantendo apenas os `--manter` mais recentes (`0` mantém todos).

---

## Mapa de Telas (Frontend Inertia)

Todas as páginas ficam em [`resources/js/pages/`](../resources/js/pages/):

| Componente | Rota principal | Função |
| --- | --- | --- |
| `Welcome.tsx` | `/` | Página inicial de apresentação com logo animada e acesso ao login |
| `Error.tsx` | Erros HTTP | Página de erro amigável integrada ao `HandleInertiaRequests` |
| `auth/Login.tsx` | `/login` | Login por e-mail/senha e botão de entrada com Passkey |
| `auth/TwoFactor.tsx` | `/login/2fa` | Desafio de código TOTP ou código de recuperação |
| `app/ambientes/Index.tsx` | `/app/ambientes` | Listagem, criação e lixeira de Ambientes |
| `app/ambientes/Show.tsx` | `/app/ambientes/{id}` | Exportação ZIP, edição e exclusão do Ambiente |
| `app/itens/Index.tsx` | `/app/ambientes/{id}/itens` | Inventário principal (modo Lista e Grade, filtros, busca, cadastro rápido, drawer de detalhe, movimentação e ajuste de quantidade) |
| `app/itens/Edit.tsx` | `/app/itens/{id}/editar` | Edição completa do item e cofre de mídia/documentos (`ItemVault`) |
| `app/lugares/Index.tsx` | `/app/ambientes/{id}/lugares` | Gestão de lugares, organizadores e movimentação de caixas |
| `app/categorias/Index.tsx` | `/app/ambientes/{id}/categorias` | Gestão de categorias com cores |
| `app/lixeira/Index.tsx` | `/app/ambientes/{id}/lixeira` | Lixeira do Ambiente (restaurar, apagar de vez, esvaziar) |
| `app/Busca.tsx` | `/app/busca` | Busca global entre todos os Ambientes (`⌘K` / `Ctrl+K`) |
| `app/Profile.tsx` | `/app/perfil` | Abas `Conta` (nome, fuso horário, senha), `Segurança` (Passkeys e 2FA) e `Dispositivos` |
