use laravel::auth::Authenticated;
use laravel::db;
use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::itens::{category, place};
use crate::models::{Ambiente, AmbientePolicy, Categoria, Item, ItemPolicy, User};
use crate::support::toast;

#[laravel::input]
#[validate(authorize(ItemPolicy::update, route))]
pub struct MoveItem {
    ambiente_destino_id: Option<u64>,
    lugar_id: Option<u64>,
    organizador_id: Option<u64>,
    categoria_id: Option<u64>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    item: Item,
    Valid(input): Valid<MoveItem>,
) -> laravel::Result<Redirect> {
    let destino_id = input.ambiente_destino_id.unwrap_or(item.ambiente_id);
    let trocou_ambiente = destino_id != item.ambiente_id;

    let destino = if trocou_ambiente {
        let ambiente = Ambiente::find_or_fail(destino_id).await?;
        user.authorize(AmbientePolicy::view, &ambiente).await?;
        Some(ambiente)
    } else {
        None
    };

    let categoria_limpa = db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item.id)
            .await?;

        let (lugar_id, organizador_id) = place(destino_id, input.lugar_id, input.organizador_id).await?;

        let (categoria_id, categoria_limpa) = if !trocou_ambiente {
            let cat = match input.categoria_id {
                Some(id) => category(destino_id, Some(id)).await?,
                None => item.categoria_id,
            };
            (cat, false)
        } else if input.categoria_id.is_some() {
            (category(destino_id, input.categoria_id).await?, false)
        } else if let Some(origem_cat_id) = item.categoria_id {
            if let Some(origem_cat) = Categoria::find(origem_cat_id).await? {
                let nome = origem_cat.nome;
                let equivalente = Categoria::query()
                    .filter(Categoria::ambiente_id.eq(destino_id))
                    .filter(db::raw!("lower(nome) = lower({nome})"))
                    .first()
                    .await?;
                match equivalente {
                    Some(cat) => (Some(cat.id), false),
                    None => (None, true),
                }
            } else {
                (None, false)
            }
        } else {
            (None, false)
        };

        update!(item {
            ambiente_id: destino_id,
            lugar_id: lugar_id,
            organizador_id: organizador_id,
            categoria_id: categoria_id,
        })
        .await?;

        Ok(categoria_limpa)
    })
    .await?;

    let message = match destino {
        Some(ambiente) if categoria_limpa => {
            format!(
                "Item movido para {} (categoria removida por não existir no destino).",
                ambiente.nome
            )
        }
        Some(ambiente) => format!("Item movido para {}.", ambiente.nome),
        None => "Localização do item atualizada.".to_string(),
    };

    toast::flash(&message)?;

    Ok(Redirect::back().with("status", message))
}
