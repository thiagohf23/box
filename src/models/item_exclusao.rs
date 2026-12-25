use laravel::auth::{Access, policy};
use laravel::db::Condition;
use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Ambiente, Item, ItemPolicy, User};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum MotivoExclusao {
    Usei,
    Quebrou,
    NaoFunciona,
    CadastroErrado,
}

#[model(table = "item_exclusoes")]
pub struct ItemExclusao {
    pub id: u64,
    pub item_id: u64,
    pub user_id: Option<u64>,
    pub quantidade: i64,
    pub motivo: MotivoExclusao,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub item: BelongsTo<Item>,
}

impl ItemExclusao {
    pub fn em_ambiente_ativo() -> Condition {
        let ambientes = Ambiente::query().filter(Ambiente::ativo()).select_column(Ambiente::id);
        Self::item.exists_where(Item::ambiente_id.is_in(ambientes))
    }
}

pub struct ItemExclusaoPolicy;

#[policy]
impl ItemExclusaoPolicy {
    pub async fn manage(user: &User, exclusao: &ItemExclusao) -> laravel::Result<Access> {
        ItemPolicy::view(user, &Item::find_or_fail(exclusao.item_id).await?).await
    }
}
