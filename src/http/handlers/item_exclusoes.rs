use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::models::{ItemExclusao, ItemExclusaoPolicy, User};
use crate::support::lixeira;

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    item_exclusao: ItemExclusao,
) -> laravel::Result<Redirect> {
    user.authorize(ItemExclusaoPolicy::manage, &item_exclusao).await?;
    let filtro = ItemExclusao::id.eq(item_exclusao.id) & ItemExclusao::em_ambiente_ativo();
    if lixeira::apagar_exclusoes(filtro).await? == 0 {
        return Err(laravel::abort(404));
    }

    Ok(Redirect::back().with("status", "Apagado de vez."))
}
