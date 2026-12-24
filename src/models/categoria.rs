use laravel::auth::{Access, policy};
use laravel::model::{HasMany, model};
use laravel::time::Timestamp;

use crate::models::{Ambiente, AmbientePolicy, Item, User};

#[model]
pub struct Categoria {
    pub id: u64,
    pub ambiente_id: u64,
    pub nome: String,
    pub cor: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub itens: HasMany<Item>,
}

impl Categoria {
    pub async fn ambiente(&self) -> laravel::Result<Ambiente> {
        Ambiente::find_or_fail(self.ambiente_id).await
    }
}

pub struct CategoriaPolicy;

#[policy]
impl CategoriaPolicy {
    pub async fn manage(user: &User, categoria: &Categoria) -> laravel::Result<Access> {
        AmbientePolicy::view(user, &categoria.ambiente().await?).await
    }
}
