use laravel::db;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::organizadores::ensure_name_is_free;
use crate::models::{Item, Lugar, Organizador, OrganizadorPolicy};
use crate::support::toast;

#[laravel::input]
#[validate(authorize(OrganizadorPolicy::manage, route))]
pub struct MoveOrganizador {
    #[validate(required.message("Escolha o lugar de destino."))]
    lugar_destino_id: u64,
}

pub async fn store(organizador: Organizador, Valid(input): Valid<MoveOrganizador>) -> laravel::Result<Redirect> {
    if input.lugar_destino_id == organizador.lugar_id {
        toast::flash("O organizador já está neste lugar.")?;
        return Ok(Redirect::back().with("status", "O organizador já está neste lugar."));
    }

    let destino = db::transaction(async |_| {
        let mut organizador = Organizador::find_or_fail(organizador.id).await?;
        let Some(destino) = Lugar::query()
            .filter(Lugar::id.eq(input.lugar_destino_id) & Lugar::ambiente_id.eq(organizador.ambiente_id))
            .first()
            .await?
        else {
            invalid!(lugar_destino_id => "Escolha um lugar deste Ambiente.");
        };

        ensure_name_is_free(destino.id, &organizador.nome, Some(organizador.id)).await?;

        update!(organizador { lugar_id: destino.id }).await?;

        let itens = Item::query().filter(Item::organizador_id.eq(organizador.id));
        update!(itens { lugar_id: destino.id }).await?;

        Ok(destino)
    })
    .await?;

    let message = format!("Organizador movido para {}.", destino.nome);
    toast::flash(&message)?;

    Ok(Redirect::back().with("status", message))
}
