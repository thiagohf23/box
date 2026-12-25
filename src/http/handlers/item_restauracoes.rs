use laravel::auth::Authenticated;
use laravel::db;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;

use crate::models::{Item, ItemExclusao, ItemExclusaoPolicy, User};
use crate::support::toast;

pub async fn store(Authenticated(user): Authenticated<User>, item_exclusao: ItemExclusao) -> laravel::Result<Redirect> {
    user.authorize(ItemExclusaoPolicy::manage, &item_exclusao).await?;

    let item = db::transaction(async |_| {
        let removidas = ItemExclusao::query()
            .filter(ItemExclusao::id.eq(item_exclusao.id) & ItemExclusao::em_ambiente_ativo())
            .delete()
            .await?;
        if removidas == 0 {
            return Err(laravel::abort(404));
        }

        let mut item = Item::find_or_fail(item_exclusao.item_id).await?;
        let Some(quantidade) = item.quantidade.checked_add(item_exclusao.quantidade) else {
            invalid!(quantidade => "A quantidade no inventário excederia o limite.");
        };

        update!(item {
            quantidade: quantidade,
            deleted_at: None::<Timestamp>
        })
        .await?;
        Ok(item)
    })
    .await?;

    let message = format!("{} voltou para o inventário.", item.nome);
    toast::flash(&message)?;

    Ok(Redirect::back().with("status", message))
}
