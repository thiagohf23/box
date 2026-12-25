use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::storage;

use crate::models::{Item, ItemPolicy, User};

#[laravel::query]
pub struct FotoQuery {
    tamanho: Option<String>,
    v: Option<String>,
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    item: Item,
    Query(query): Query<FotoQuery>,
) -> laravel::Result<Response> {
    user.authorize(ItemPolicy::view, &item).await?;

    let caminho = if query.tamanho.as_deref() == Some("thumb") {
        item.foto_miniatura.or(item.foto)
    } else {
        item.foto
    };

    let Some(foto) = caminho else {
        return Err(laravel::abort(404));
    };

    let cache = if query.v.is_some() {
        "private, max-age=31536000, immutable"
    } else {
        "private, max-age=3600"
    };

    Ok(storage::response(&foto)?.with_header("cache-control", cache))
}
