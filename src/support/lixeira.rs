use laravel::db::{self, Condition};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{Ambiente, Item, ItemExclusao};
use crate::support::foto;

pub const DIAS: i64 = 30;

pub fn dias_restantes(desde: Timestamp) -> i64 {
    let dias = desde.diff_in_days(&laravel::now().timestamp());
    (DIAS - dias).max(0)
}

pub async fn apagar_exclusoes(filtro: Condition) -> laravel::Result<u64> {
    let (apagadas, fotos) = db::transaction(async |_| {
        let apagadas = ItemExclusao::query().filter(filtro).delete().await?;
        if apagadas == 0 {
            return Ok((apagadas, Vec::new()));
        }

        let itens = Item::query()
            .filter(Item::deleted_at.is_not_null())
            .doesnt_have(Item::exclusoes);
        let fotos = itens.pluck(Item::foto).await?;
        itens.delete().await?;

        Ok((apagadas, fotos))
    })
    .await?;

    foto::discard(fotos.into_iter().flatten()).await;
    Ok(apagadas)
}

pub(crate) async fn apagar_ambientes(filtro: Condition) -> laravel::Result<u64> {
    let (apagados, fotos) = db::transaction(async |_| {
        let filtro = filtro & Ambiente::deleted_at.is_not_null();
        let ids = Ambiente::query().filter(filtro.clone()).select_column(Ambiente::id);
        let fotos = Item::query()
            .filter(Item::ambiente_id.is_in(ids))
            .pluck(Item::foto)
            .await?;
        let apagados = Ambiente::query().filter(filtro).delete().await?;

        Ok((apagados, fotos))
    })
    .await?;

    foto::discard(fotos.into_iter().flatten()).await;
    Ok(apagados)
}
