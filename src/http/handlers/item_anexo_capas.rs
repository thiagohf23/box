use laravel::auth::Authenticated;
use laravel::db;
use laravel::model::update;
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::item_anexos::views_para_item;
use crate::http::handlers::itens::{foto_miniatura_url, foto_url};
use crate::models::{Item, ItemAnexo, ItemAnexoPolicy, TipoAnexo, User};
use crate::support::toast;

pub async fn store(
    Authenticated(user): Authenticated<User>,
    item_anexo: ItemAnexo,
    request: Request,
) -> laravel::Result<Response> {
    user.authorize(ItemAnexoPolicy::manage, &item_anexo).await?;

    if item_anexo.tipo != TipoAnexo::Foto {
        return Err(laravel::abort(422));
    }

    let item = db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item_anexo.item_id)
            .await?;

        let todas = ItemAnexo::query().filter(ItemAnexo::item_id.eq(item.id) & ItemAnexo::tipo.eq(TipoAnexo::Foto));
        update!(todas { eh_capa: false }).await?;

        let alvo = ItemAnexo::query().filter(ItemAnexo::id.eq(item_anexo.id));
        if update!(alvo { eh_capa: true }).await? == 0 {
            return Err(laravel::abort(404));
        }

        update!(item {
            foto: item_anexo.caminho.as_str(),
            foto_miniatura: item_anexo.miniatura.as_deref(),
        })
        .await?;

        Ok(item)
    })
    .await?;

    let mensagem = "Foto de capa atualizada.";

    if request.wants_json() {
        return Ok(Json(json!({
            "anexos": views_para_item(item.id).await?,
            "foto": foto_url(&item)?,
            "foto_miniatura": foto_miniatura_url(&item)?,
            "message": mensagem,
        }))
        .into_response());
    }

    toast::flash(mensagem)?;

    Ok(Redirect::back().with("status", mensagem).into_response())
}
