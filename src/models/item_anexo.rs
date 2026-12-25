use laravel::auth::{Access, policy};
use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Item, ItemPolicy, User};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum TipoAnexo {
    Foto,
    Documento,
}

#[model(table = "item_anexos")]
pub struct ItemAnexo {
    pub id: u64,
    pub item_id: u64,
    pub tipo: TipoAnexo,
    pub titulo: Option<String>,
    pub nome_original: String,
    #[serde(skip_serializing)]
    pub caminho: String,
    #[serde(skip_serializing)]
    pub miniatura: Option<String>,
    pub mime: String,
    #[default]
    pub tamanho_bytes: i64,
    #[default]
    pub eh_capa: bool,
    #[default]
    pub ordem: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub item: BelongsTo<Item>,
}

impl ItemAnexo {
    pub fn max_fotos() -> u64 {
        8
    }

    pub fn max_documentos() -> u64 {
        10
    }
}

pub struct ItemAnexoPolicy;

#[policy]
impl ItemAnexoPolicy {
    pub async fn view(user: &User, anexo: &ItemAnexo) -> laravel::Result<Access> {
        ItemPolicy::view(user, &Item::find_or_fail(anexo.item_id).await?).await
    }

    pub async fn manage(user: &User, anexo: &ItemAnexo) -> laravel::Result<Access> {
        ItemPolicy::update(user, &Item::find_or_fail(anexo.item_id).await?).await
    }
}
