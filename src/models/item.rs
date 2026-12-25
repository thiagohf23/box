use laravel::auth::{Access, policy};
use laravel::db::Condition;
use laravel::model::{HasMany, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Ambiente, AmbientePolicy, ItemAnexo, ItemExclusao, User};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Estado {
    Otimo,
    Bom,
    Regular,
    Ruim,
    Inutilizavel,
}

#[model(table = "itens")]
pub struct Item {
    pub id: u64,
    pub ambiente_id: u64,
    pub lugar_id: Option<u64>,
    pub organizador_id: Option<u64>,
    pub categoria_id: Option<u64>,
    pub nome: String,
    pub observacoes: Option<String>,
    #[serde(skip_serializing)]
    pub foto: Option<String>,
    #[serde(skip_serializing)]
    pub foto_miniatura: Option<String>,
    #[default]
    pub quantidade: i64,
    #[default]
    pub estado: Estado,
    #[default]
    pub usa_bateria: bool,
    pub intervalo_carga_dias: Option<i64>,
    pub ultima_carga_em: Option<Timestamp>,
    pub ultimo_uso_em: Option<Timestamp>,
    pub ultimo_alerta_em: Option<Timestamp>,
    #[serde(skip_serializing)]
    pub deleted_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub exclusoes: HasMany<ItemExclusao>,
    #[has_many]
    pub anexos: HasMany<ItemAnexo>,
}

impl Item {
    pub fn no_inventario() -> Condition {
        Self::deleted_at.is_null()
    }

    pub fn proxima_carga_em(&self) -> Option<Timestamp> {
        if !self.usa_bateria {
            return None;
        }

        let desde = [self.ultima_carga_em, self.ultimo_uso_em]
            .into_iter()
            .flatten()
            .max()
            .unwrap_or(self.created_at);

        Some(desde.plus(self.intervalo_carga_dias?.days()))
    }

    pub fn carga_pendente(&self) -> bool {
        match (self.usa_bateria, self.ultimo_uso_em, self.ultima_carga_em) {
            (true, Some(uso), Some(carga)) => uso > carga,
            (true, Some(_), None) => true,
            _ => false,
        }
    }

    pub fn carga_vencida(&self) -> bool {
        self.proxima_carga_em().is_some_and(|data| data.is_past())
    }

    pub fn precisa_carregar(&self) -> bool {
        self.carga_vencida() || self.carga_pendente()
    }

    pub fn precisa_de_alerta(&self) -> bool {
        let Some(vence_em) = self.proxima_carga_em() else {
            return false;
        };

        vence_em.is_past() && self.ultimo_alerta_em.is_none_or(|alerta| alerta < vence_em)
    }

    pub fn dias_de_atraso(&self) -> i64 {
        self.proxima_carga_em()
            .map_or(0, |vence_em| vence_em.diff_in_days(&laravel::now().timestamp()).max(0))
    }

    pub async fn ambiente(&self) -> laravel::Result<Ambiente> {
        Ambiente::find_or_fail(self.ambiente_id).await
    }
}

pub struct ItemPolicy;

#[policy]
impl ItemPolicy {
    pub async fn view(user: &User, item: &Item) -> laravel::Result<Access> {
        AmbientePolicy::view(user, &item.ambiente().await?).await
    }

    pub async fn update(user: &User, item: &Item) -> laravel::Result<Access> {
        if item.deleted_at.is_some() {
            return Ok(Access::deny_as_not_found());
        }

        Self::view(user, item).await
    }

    pub async fn delete(user: &User, item: &Item) -> laravel::Result<Access> {
        Self::update(user, item).await
    }
}
