use laravel::auth::{Access, policy};
use laravel::model::{HasMany, model};
use laravel::time::Timestamp;

use crate::models::{Ambiente, AmbientePolicy, Item, User};

#[model(table = "lugares")]
pub struct Lugar {
    pub id: u64,
    pub ambiente_id: u64,
    pub nome: String,
    pub cor: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub itens: HasMany<Item>,
    #[has_many]
    pub organizadores: HasMany<Organizador>,
}

#[model(table = "organizadores")]
pub struct Organizador {
    pub id: u64,
    pub ambiente_id: u64,
    pub lugar_id: u64,
    pub nome: String,
    pub cor: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub itens: HasMany<Item>,
}

impl Lugar {
    pub async fn ambiente(&self) -> laravel::Result<Ambiente> {
        Ambiente::find_or_fail(self.ambiente_id).await
    }
}

impl Organizador {
    pub async fn ambiente(&self) -> laravel::Result<Ambiente> {
        Ambiente::find_or_fail(self.ambiente_id).await
    }
}

pub struct LugarPolicy;

#[policy]
impl LugarPolicy {
    pub async fn manage(user: &User, lugar: &Lugar) -> laravel::Result<Access> {
        AmbientePolicy::view(user, &lugar.ambiente().await?).await
    }
}

pub struct OrganizadorPolicy;

#[policy]
impl OrganizadorPolicy {
    pub async fn manage(user: &User, organizador: &Organizador) -> laravel::Result<Access> {
        AmbientePolicy::view(user, &organizador.ambiente().await?).await
    }
}
