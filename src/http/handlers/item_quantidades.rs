use laravel::db;
use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::itens::conferir_quantidade;
use crate::models::{Item, ItemPolicy};
use crate::support::toast;

#[laravel::input]
#[validate(authorize(ItemPolicy::update, route))]
pub struct QuantidadeChange {
    #[validate(
        required.message("Informe a quantidade."),
        min_value(1).message("A quantidade mínima é 1.")
    )]
    quantidade: i64,
    quantidade_original: Option<i64>,
}

pub async fn update(item: Item, Valid(input): Valid<QuantidadeChange>) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item.id)
            .await?;

        conferir_quantidade(input.quantidade_original, item.quantidade)?;

        update!(item {
            quantidade: input.quantidade
        })
        .await?;
        Ok(())
    })
    .await?;

    let message = format!("Quantidade atualizada para {}.", input.quantidade);
    toast::flash(&message)?;

    Ok(Redirect::back().with("status", message))
}
