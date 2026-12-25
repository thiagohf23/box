use std::collections::HashSet;

use laravel::db::{self, Condition};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{Ambiente, Item, ItemAnexo, ItemExclusao};
use crate::support::foto;

pub const DIAS: i64 = 30;

pub fn dias_restantes(desde: Timestamp) -> i64 {
    let dias = desde.diff_in_days(&laravel::now().timestamp());
    (DIAS - dias).max(0)
}

pub async fn apagar_exclusoes(filtro: Condition) -> laravel::Result<u64> {
    let (apagadas, arquivos) = db::transaction(async |_| {
        let apagadas = ItemExclusao::query().filter(filtro).delete().await?;
        if apagadas == 0 {
            return Ok((apagadas, Vec::new()));
        }

        let itens = Item::query()
            .filter(Item::deleted_at.is_not_null())
            .doesnt_have(Item::exclusoes);
        let item_ids: Vec<u64> = itens.pluck(Item::id).await?;
        let originais = itens.pluck(Item::foto).await?;
        let miniaturas = itens.pluck(Item::foto_miniatura).await?;

        let anexos = if item_ids.is_empty() {
            Vec::new()
        } else {
            ItemAnexo::query()
                .filter(ItemAnexo::item_id.is_in(&item_ids))
                .get()
                .await?
        };

        let mut arquivos = HashSet::new();
        for caminho in originais.into_iter().chain(miniaturas).flatten() {
            arquivos.insert(caminho);
        }
        for anexo in anexos {
            arquivos.insert(anexo.caminho);
            if let Some(mini) = anexo.miniatura {
                arquivos.insert(mini);
            }
        }

        itens.delete().await?;

        Ok((apagadas, arquivos.into_iter().collect()))
    })
    .await?;

    foto::discard(arquivos).await;
    Ok(apagadas)
}

pub(crate) async fn apagar_ambientes(filtro: Condition) -> laravel::Result<u64> {
    let (apagados, arquivos) = db::transaction(async |_| {
        let filtro = filtro & Ambiente::deleted_at.is_not_null();
        let ids = Ambiente::query().filter(filtro.clone()).select_column(Ambiente::id);
        let itens = Item::query().filter(Item::ambiente_id.is_in(ids));
        let item_ids: Vec<u64> = itens.pluck(Item::id).await?;
        let originais = itens.pluck(Item::foto).await?;
        let miniaturas = itens.pluck(Item::foto_miniatura).await?;

        let anexos = if item_ids.is_empty() {
            Vec::new()
        } else {
            ItemAnexo::query()
                .filter(ItemAnexo::item_id.is_in(&item_ids))
                .get()
                .await?
        };

        let mut arquivos = HashSet::new();
        for caminho in originais.into_iter().chain(miniaturas).flatten() {
            arquivos.insert(caminho);
        }
        for anexo in anexos {
            arquivos.insert(anexo.caminho);
            if let Some(mini) = anexo.miniatura {
                arquivos.insert(mini);
            }
        }

        let apagados = Ambiente::query().filter(filtro).delete().await?;

        Ok((apagados, arquivos.into_iter().collect::<Vec<_>>()))
    })
    .await?;

    foto::discard(arquivos).await;
    Ok(apagados)
}
