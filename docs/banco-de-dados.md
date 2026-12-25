# Banco de Dados e Migrations

O **box** utiliza **SQLite** em modo **WAL** (`journal_mode=wal&busy_timeout=5000`), armazenado por padrão em `storage/app/database.sqlite` (e em `~/.local/share/box/storage/app/database.sqlite` na instalação local de produção). Nos testes automatizados (`src/testing.rs`), cada teste executa contra `sqlite::memory:` com `refresh_database()`.

O modo WAL permite leituras concorrentes enquanto escritas acontecem — essencial porque três processos (`box-web`, `box-fila` e `box-agenda`) acessam o mesmo arquivo SQLite simultaneamente.

---

## Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    users ||--o{ passkeys : "possui"
    users ||--o{ ambientes : "dono (owner_id)"
    users ||--o{ ambiente_membros : "participa"
    users ||--o{ item_exclusoes : "excluiu (user_id)"
    ambientes ||--o{ ambiente_membros : "tem membros"
    ambientes ||--o{ lugares : "contém"
    ambientes ||--o{ organizadores : "contém"
    ambientes ||--o{ categorias : "contém"
    ambientes ||--o{ itens : "contém"
    lugares ||--o{ organizadores : "contém"
    lugares ||--o{ itens : "armazena"
    organizadores ||--o{ itens : "armazena"
    categorias ||--o{ itens : "classifica"
    itens ||--o{ item_anexos : "possui"
    itens ||--o{ item_exclusoes : "registra"

    users {
        bigint id PK
        string name
        string email UK
        timestamp email_verified_at
        string password
        string remember_token
        text two_factor_secret
        text two_factor_recovery_codes
        timestamp two_factor_confirmed_at
        bigint two_factor_last_step
        bigint ultimo_ambiente_id FK
        string timezone
        timestamp created_at
        timestamp updated_at
    }

    passkeys {
        bigint id PK
        bigint user_id FK
        string name
        text credential_id UK
        text credential
        timestamp last_used_at
        timestamp created_at
        timestamp updated_at
    }

    ambientes {
        bigint id PK
        bigint owner_id FK
        string nome
        string tipo
        string cor
        bigint saldo
        timestamp deleted_at
        timestamp created_at
        timestamp updated_at
    }

    ambiente_membros {
        bigint id PK
        bigint ambiente_id FK
        bigint user_id FK
        string status
        timestamp created_at
        timestamp updated_at
    }

    lugares {
        bigint id PK
        bigint ambiente_id FK
        string nome
        string cor
        timestamp created_at
        timestamp updated_at
    }

    organizadores {
        bigint id PK
        bigint ambiente_id FK
        bigint lugar_id FK
        string nome
        string cor
        timestamp created_at
        timestamp updated_at
    }

    categorias {
        bigint id PK
        bigint ambiente_id FK
        string nome
        string cor
        timestamp created_at
        timestamp updated_at
    }

    itens {
        bigint id PK
        bigint ambiente_id FK
        bigint lugar_id FK
        bigint organizador_id FK
        bigint categoria_id FK
        string nome
        text observacoes
        string foto
        string foto_miniatura
        int quantidade
        string estado
        bool usa_bateria
        int intervalo_carga_dias
        timestamp ultima_carga_em
        timestamp ultimo_uso_em
        timestamp ultimo_alerta_em
        timestamp deleted_at
        timestamp created_at
        timestamp updated_at
    }

    item_anexos {
        bigint id PK
        bigint item_id FK
        string tipo
        string titulo
        string nome_original
        string caminho
        string miniatura
        string mime
        bigint tamanho_bytes
        bool eh_capa
        int ordem
        timestamp created_at
        timestamp updated_at
    }

    item_exclusoes {
        bigint id PK
        bigint item_id FK
        bigint user_id FK
        bigint quantidade
        string motivo
        timestamp created_at
        timestamp updated_at
    }
```

---

## Tabelas do Domínio

### `users` (`src/models/user.rs`)

Contas de acesso e preferências do usuário.

- **Campos principais:** `id`, `name`, `email` (`UNIQUE`), `email_verified_at`, `password` (bcrypt), `remember_token`.
- **2FA (TOTP):** `two_factor_secret` (`Encrypted<String>`), `two_factor_recovery_codes` (`Encrypted<Vec<String>>`), `two_factor_confirmed_at`, `two_factor_last_step` (proteção anti-replay).
- **Preferências:** `ultimo_ambiente_id` (FK opcional para `ambientes.id` com `ON DELETE SET NULL`), `timezone` (padrão `America/Sao_Paulo`).
- **Serialização segura:** `password`, `remember_token` e todos os campos `two_factor_*` possuem `#[serde(skip)]`.

### `passkeys` (`src/models/passkey.rs`)

Credenciais WebAuthn / FIDO2 registradas pelo usuário.

- **Relacionamento:** `user_id` → `users.id` (`ON DELETE CASCADE`).
- **Campos:** `name`, `credential_id` (`UNIQUE`, oculto na serialização), `credential` (JSON serializado da credencial `webauthn-rs`, oculto na serialização), `last_used_at`.

### `ambientes` e `ambiente_membros` (`src/models/ambiente.rs`)

Espaços isolados de inventário (ex.: Casa, Garagem, Ateliê).

- **`ambientes`:** `owner_id` → `users.id` (`ON DELETE CASCADE`), `nome`, `tipo`, `cor` (`#RRGGBB` opcional), `saldo` (inteiro padrão `0`), `deleted_at` (soft delete de 30 dias).
  - Constraint `UNIQUE (owner_id, nome)` — inclusive ambientes na lixeira reservam o nome até serem restaurados ou apagados definitivamente.
- **`ambiente_membros`:** `ambiente_id` → `ambientes.id` (`CASCADE`), `user_id` → `users.id` (`CASCADE`), `status` (`StatusMembro`: `ativo` | `inativo`, padrão `ativo`).
  - Constraint `UNIQUE (ambiente_id, user_id)`.
  - Observação: a camada de modelo, policies (`AmbientePolicy`), consulta (`Ambiente::accessible_to`) e alertas de bateria (`Ambiente::recipients`) já suportam dono + membros ativos com isolamento completo; o fluxo de convites pela UI fica previsto para fase futura.

### `lugares` e `organizadores` (`src/models/lugar.rs`)

Hierarquia física dentro de um Ambiente (`Ambiente → Lugar → Organizador/Caixa`).

- **`lugares`:** `ambiente_id` → `ambientes.id` (`CASCADE`), `nome`, `cor` (`#RRGGBB` opcional). `UNIQUE (ambiente_id, nome)`.
- **`organizadores`:** `ambiente_id` → `ambientes.id` (`CASCADE`), `lugar_id` → `lugares.id` (`CASCADE`), `nome`, `cor` (`#RRGGBB` opcional). `UNIQUE (lugar_id, nome)`. Índice em `ambiente_id`.
- Ao excluir um Lugar ou Organizador, os itens vinculados **não são excluídos** — suas FKs viram `NULL` (`ON DELETE SET NULL`).

### `categorias` (`src/models/categoria.rs`)

Classificação transversal por Ambiente.

- **Campos:** `ambiente_id` → `ambientes.id` (`CASCADE`), `nome`, `cor` (`#RRGGBB` opcional). `UNIQUE (ambiente_id, nome)`.
- Ao excluir uma Categoria, os itens vinculados têm `categoria_id` definido para `NULL` (`ON DELETE SET NULL`).

### `itens` (`src/models/item.rs`)

Entidade central do inventário.

- **Relacionamentos:**
  - `ambiente_id` → `ambientes.id` (`CASCADE`)
  - `lugar_id` → `lugares.id` (`SET NULL`)
  - `organizador_id` → `organizadores.id` (`SET NULL`)
  - `categoria_id` → `categorias.id` (`SET NULL`)
- **Identificação e estoque:** `nome`, `observacoes`, `quantidade` (padrão `1`), `estado` (`Estado`: `otimo` | `bom` | `regular` | `ruim` | `inutilizavel`, padrão `bom`).
- **Foto de capa (espelho rápido):** `foto` e `foto_miniatura` (ambos `#[serde(skip_serializing)]`, mantidos sincronizados com a capa de `item_anexos`).
- **Controle de bateria:** `usa_bateria` (padrão `false`), `intervalo_carga_dias`, `ultima_carga_em`, `ultimo_uso_em`, `ultimo_alerta_em`.
- **Lixeira:** `deleted_at` (soft delete quando todas as unidades saem do inventário).
- **Índices:** `(ambiente_id, created_at)`, `(ambiente_id, deleted_at)`, `(usa_bateria, deleted_at)`, `lugar_id`, `organizador_id`, `categoria_id`.

### `item_anexos` (`src/models/item_anexo.rs`)

Cofre de múltiplas fotos e documentos PDF vinculados a um item.

- **Relacionamento:** `item_id` → `itens.id` (`CASCADE`).
- **Campos:** `tipo` (`TipoAnexo`: `foto` | `documento`), `titulo`, `nome_original`, `caminho` (oculto na serialização), `miniatura` (oculta), `mime`, `tamanho_bytes`, `eh_capa` (`bool`), `ordem` (`int`).
- **Índices:** `(item_id, tipo, ordem)` e `(item_id, eh_capa)`.
- **Limites de negócio:** máximo de **8 fotos** e **10 documentos PDF** por item.
- A migration `2026_12_25_110000_create_item_anexos_table.rs` migra automaticamente fotos legadas de `itens.foto` como capa inicial (`eh_capa = 1`) em `item_anexos`.

### `item_exclusoes` (`src/models/item_exclusao.rs`)

Registro de exclusões parciais ou totais na lixeira de 30 dias.

- **Relacionamentos:** `item_id` → `itens.id` (`CASCADE`), `user_id` → `users.id` (`SET NULL`).
- **Campos:** `quantidade` (quantas unidades foram descartadas neste evento), `motivo` (`MotivoExclusao`: `usei` | `quebrou` | `nao_funciona` | `cadastro_errado`), `created_at` (base para contagem de 30 dias).
- **Índices:** `item_id` e `created_at`.

---

## Tabelas de Infraestrutura (`laravel-rust`)

Criadas pelas macros oficiais do framework nas 4 primeiras migrations:

- `sessions` — sessões HTTP criptografadas (`SESSION_DRIVER=database`, `SESSION_ENCRYPT=true`)
- `cache` e `cache_locks` — cache e locks atômicos (ex.: lock de consumo de 2FA)
- `jobs` e `failed_jobs` — fila persistente de jobs assíncronos (`QUEUE_CONNECTION=database`)

---

## Enums do Domínio

| Enum Rust | Valores serializados (`snake_case`) | Uso |
| --- | --- | --- |
| `StatusMembro` | `ativo`, `inativo` | Status de participação em `ambiente_membros` |
| `Estado` | `otimo`, `bom`, `regular`, `ruim`, `inutilizavel` | Condição física do item |
| `TipoAnexo` | `foto`, `documento` | Tipo de arquivo no cofre `item_anexos` |
| `MotivoExclusao` | `usei`, `quebrou`, `nao_funciona`, `cadastro_errado` | Justificativa de descarte em `item_exclusoes` |
| `FiltroBateria` | `todas`, `precisa_carregar` | Filtro de query na listagem de itens |
| `OrdenacaoItem` | `recentes`, `nome_asc`, `quantidade_desc`, `proxima_carga` | Ordenação da listagem de itens |

---

## Convenção de Soft Delete

O `laravel-rust` cria a coluna `deleted_at` via `table.soft_deletes()`, mas **não aplica filtro global automático**. Por isso o projeto expõe condições explícitas e obrigatórias em todas as consultas:

- `Ambiente::ativo()` → `Ambiente::deleted_at.is_null()`
- `Item::no_inventario()` → `Item::deleted_at.is_null()`
- `ItemExclusao::em_ambiente_ativo()` → garante que exclusões de Ambientes na lixeira fiquem inacessíveis

---

## Migrations (Forward-Only)

Todas as 23 migrations ficam em [`database/migrations/`](../database/migrations/) e seguem o padrão *forward-only* do Laravel for Rust:

1. `0001_01_01_000000_create_users_table.rs`
2. `0001_01_01_000001_create_sessions_table.rs`
3. `0001_01_01_000002_create_cache_table.rs`
4. `0001_01_01_000003_create_jobs_table.rs`
5. `2026_12_19_000000_create_passkeys_table.rs`
6. `2026_12_20_000000_add_two_factor_columns_to_users_table.rs`
7. `2026_12_20_100000_create_ambientes_table.rs` (`ambientes` + `ambiente_membros`)
8. `2026_12_23_100000_create_itens_table.rs`
9. `2026_12_23_110000_add_ultimo_alerta_em_to_itens_table.rs`
10. `2026_12_23_120000_add_ultimo_uso_em_to_itens_table.rs`
11. `2026_12_23_130000_create_lugares_table.rs` (`lugares` + `organizadores`)
12. `2026_12_23_130100_add_lugar_columns_to_itens_table.rs`
13. `2026_12_23_140000_create_categorias_table.rs`
14. `2026_12_23_150000_add_cor_columns.rs`
15. `2026_12_23_160000_add_foto_to_itens_table.rs`
16. `2026_12_24_100000_add_deleted_at_to_itens_table.rs`
17. `2026_12_24_100100_create_item_exclusoes_table.rs`
18. `2026_12_24_100200_add_deleted_at_to_ambientes_table.rs`
19. `2026_12_25_100000_add_performance_indexes.rs`
20. `2026_12_25_100100_add_foto_miniatura_to_itens_table.rs`
21. `2026_12_25_100200_add_user_id_to_item_exclusoes_table.rs`
22. `2026_12_25_100300_add_preferences_to_users_table.rs`
23. `2026_12_25_110000_create_item_anexos_table.rs`

### Seeder (`database/seeders/mod.rs`)

O seeder padrão (`cargo run -- db:seed`) lê `SEED_USER_NAME`, `SEED_USER_EMAIL` e `SEED_USER_PASSWORD` (mínimo 8 caracteres), normaliza o e-mail para minúsculas e usa `User::first_or_create` para criar o primeiro administrador de forma idempotente.
