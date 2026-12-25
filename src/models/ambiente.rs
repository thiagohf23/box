use laravel::auth::{Access, policy};
use laravel::db::Condition;
use laravel::model::model;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::User;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum StatusMembro {
    Ativo,
    Inativo,
}

#[model]
pub struct Ambiente {
    pub id: u64,
    pub owner_id: u64,
    pub nome: String,
    pub tipo: String,
    pub cor: Option<String>,
    #[default]
    pub saldo: i64,
    #[serde(skip_serializing)]
    pub deleted_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct AmbienteMembro {
    pub id: u64,
    pub ambiente_id: u64,
    pub user_id: u64,
    #[default]
    pub status: StatusMembro,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Ambiente {
    pub fn ativo() -> Condition {
        Self::deleted_at.is_null()
    }

    pub async fn accessible_to(user: &User) -> laravel::Result<Vec<Ambiente>> {
        let joined: Vec<u64> = AmbienteMembro::query()
            .filter(AmbienteMembro::user_id.eq(user.id) & AmbienteMembro::status.eq(StatusMembro::Ativo))
            .get()
            .await?
            .into_iter()
            .map(|membro| membro.ambiente_id)
            .collect();

        Ambiente::query()
            .filter(Ambiente::owner_id.eq(user.id) | Ambiente::id.is_in(joined))
            .filter(Self::ativo())
            .order_by(Ambiente::nome.asc())
            .order_by(Ambiente::id.asc())
            .get()
            .await
    }

    pub async fn recipients(&self) -> laravel::Result<Vec<User>> {
        let mut ids: Vec<u64> = AmbienteMembro::query()
            .filter(AmbienteMembro::ambiente_id.eq(self.id) & AmbienteMembro::status.eq(StatusMembro::Ativo))
            .get()
            .await?
            .into_iter()
            .map(|membro| membro.user_id)
            .collect();
        ids.push(self.owner_id);

        User::query().filter(User::id.is_in(ids)).get().await
    }

    pub async fn is_active_member(&self, user: &User) -> laravel::Result<bool> {
        AmbienteMembro::query()
            .filter(
                AmbienteMembro::ambiente_id.eq(self.id)
                    & AmbienteMembro::user_id.eq(user.id)
                    & AmbienteMembro::status.eq(StatusMembro::Ativo),
            )
            .exists()
            .await
    }
}

pub struct AmbientePolicy;

#[policy]
impl AmbientePolicy {
    pub async fn view(user: &User, ambiente: &Ambiente) -> laravel::Result<Access> {
        if ambiente.deleted_at.is_some() {
            return Ok(Access::deny_as_not_found());
        }

        if ambiente.owner_id == user.id || ambiente.is_active_member(user).await? {
            return Ok(Access::allow());
        }

        Ok(Access::deny_as_not_found())
    }

    pub fn update(user: &User, ambiente: &Ambiente) -> Access {
        if ambiente.owner_id == user.id && ambiente.deleted_at.is_none() {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }

    pub fn delete(user: &User, ambiente: &Ambiente) -> Access {
        Self::update(user, ambiente)
    }

    pub fn restore(user: &User, ambiente: &Ambiente) -> Access {
        if ambiente.owner_id == user.id && ambiente.deleted_at.is_some() {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}
