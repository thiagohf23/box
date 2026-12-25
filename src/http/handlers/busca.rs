use std::collections::HashMap;

use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::http::handlers::itens::ItemView;
use crate::models::{Ambiente, Categoria, Item, Lugar, Organizador, User};

#[laravel::query]
pub struct BuscaQuery {
    #[default]
    #[validate(max_length(120))]
    q: String,
}

#[derive(Serialize)]
struct ItemBusca {
    #[serde(flatten)]
    item: ItemView,
    lugar_nome: Option<String>,
    organizador_nome: Option<String>,
    categoria_nome: Option<String>,
    categoria_cor: Option<String>,
}

#[derive(Serialize)]
struct GrupoBusca {
    ambiente_id: u64,
    ambiente_nome: String,
    ambiente_tipo: String,
    ambiente_cor: Option<String>,
    itens: Vec<ItemBusca>,
}

pub async fn index(Authenticated(user): Authenticated<User>, Query(query): Query<BuscaQuery>) -> laravel::Result<Page> {
    let termo = query.q.trim();
    let ambientes = Ambiente::accessible_to(&user).await?;

    if termo.is_empty() || ambientes.is_empty() {
        return Ok(inertia::render(
            "app/Busca",
            props! {
                q => termo,
                grupos => Vec::<GrupoBusca>::new(),
                total => 0_u64,
            },
        ));
    }

    let ambiente_ids: Vec<u64> = ambientes.iter().map(|ambiente| ambiente.id).collect();
    let lugares_match = Lugar::query()
        .filter(Lugar::ambiente_id.is_in(&ambiente_ids) & Lugar::nome.contains(termo))
        .select_column(Lugar::id);
    let organizadores_match = Organizador::query()
        .filter(Organizador::ambiente_id.is_in(&ambiente_ids) & Organizador::nome.contains(termo))
        .select_column(Organizador::id);

    let encontrados = Item::query()
        .filter(Item::ambiente_id.is_in(&ambiente_ids) & Item::no_inventario())
        .filter(
            Item::nome.contains(termo)
                | Item::observacoes.contains(termo)
                | Item::lugar_id.is_in(lugares_match)
                | Item::organizador_id.is_in(organizadores_match),
        )
        .order_by(Item::created_at.desc())
        .order_by(Item::id.desc())
        .limit(100)
        .get()
        .await?;

    let total = encontrados.len() as u64;

    if encontrados.is_empty() {
        return Ok(inertia::render(
            "app/Busca",
            props! {
                q => termo,
                grupos => Vec::<GrupoBusca>::new(),
                total,
            },
        ));
    }

    let lugares_por_id: HashMap<u64, String> = Lugar::query()
        .filter(Lugar::ambiente_id.is_in(&ambiente_ids))
        .get()
        .await?
        .into_iter()
        .map(|lugar| (lugar.id, lugar.nome))
        .collect();
    let organizadores_por_id: HashMap<u64, String> = Organizador::query()
        .filter(Organizador::ambiente_id.is_in(&ambiente_ids))
        .get()
        .await?
        .into_iter()
        .map(|org| (org.id, org.nome))
        .collect();
    let categorias_por_id: HashMap<u64, (String, Option<String>)> = Categoria::query()
        .filter(Categoria::ambiente_id.is_in(&ambiente_ids))
        .get()
        .await?
        .into_iter()
        .map(|cat| (cat.id, (cat.nome, cat.cor)))
        .collect();

    let mut por_ambiente: HashMap<u64, Vec<ItemBusca>> = HashMap::new();
    for item in encontrados {
        let ambiente_id = item.ambiente_id;
        let lugar_nome = item.lugar_id.and_then(|id| lugares_por_id.get(&id).cloned());
        let organizador_nome = item
            .organizador_id
            .and_then(|id| organizadores_por_id.get(&id).cloned());
        let (categoria_nome, categoria_cor) = item
            .categoria_id
            .and_then(|id| categorias_por_id.get(&id).cloned())
            .map_or((None, None), |(nome, cor)| (Some(nome), cor));

        por_ambiente.entry(ambiente_id).or_default().push(ItemBusca {
            item: ItemView::new(item)?,
            lugar_nome,
            organizador_nome,
            categoria_nome,
            categoria_cor,
        });
    }

    let grupos: Vec<GrupoBusca> = ambientes
        .into_iter()
        .filter_map(|ambiente| {
            let itens = por_ambiente.remove(&ambiente.id)?;
            Some(GrupoBusca {
                ambiente_id: ambiente.id,
                ambiente_nome: ambiente.nome,
                ambiente_tipo: ambiente.tipo,
                ambiente_cor: ambiente.cor,
                itens,
            })
        })
        .collect();

    Ok(inertia::render(
        "app/Busca",
        props! {
            q => termo,
            grupos,
            total,
        },
    ))
}
