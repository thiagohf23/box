use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::storage;

use crate::models::{Item, ItemPolicy, User};

pub async fn show(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Response> {
    user.authorize(ItemPolicy::view, &item).await?;

    let Some(foto) = item.foto else {
        return Err(laravel::abort(404));
    };

    Ok(storage::response(&foto)?.with_header("cache-control", "private, max-age=3600"))
}
