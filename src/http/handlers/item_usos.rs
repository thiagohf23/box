use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Item, ItemPolicy, User};

pub async fn store(Authenticated(user): Authenticated<User>, mut item: Item) -> laravel::Result<Redirect> {
    user.authorize(ItemPolicy::update, &item).await?;

    if !item.usa_bateria {
        return Err(laravel::abort(422));
    }

    update!(item {
        ultimo_uso_em: laravel::now()
    })
    .await?;

    Ok(Redirect::back().with("status", "Uso registrado. Lembre de carregar."))
}
