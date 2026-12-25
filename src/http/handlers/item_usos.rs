use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Item, ItemPolicy, User};
use crate::support::toast;

pub async fn store(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Redirect> {
    user.authorize(ItemPolicy::update, &item).await?;

    if !item.usa_bateria {
        return Err(laravel::abort(422));
    }

    let alvo = Item::query().filter(Item::id.eq(item.id) & Item::no_inventario());
    if update!(alvo {
        ultimo_uso_em: laravel::now()
    })
    .await?
        == 0
    {
        return Err(laravel::abort(404));
    }

    toast::flash("Uso registrado. Lembre de carregar.")?;

    Ok(Redirect::back().with("status", "Uso registrado. Lembre de carregar."))
}
