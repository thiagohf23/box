use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::{categorias, lugares};
use crate::models::{Ambiente, AmbientePolicy, Categoria, Estado, Item, ItemPolicy, Lugar, Organizador, User};

#[laravel::input]
#[validate(authorize(AmbientePolicy::view, route))]
pub struct NewItem {
    #[validate(
        required.message("Dê um nome ao item."),
        max_length(120).message("Use no máximo 120 caracteres.")
    )]
    nome: String,
    lugar_id: Option<u64>,
    organizador_id: Option<u64>,
    categoria_id: Option<u64>,
    #[validate(max_length(1000).message("Use no máximo 1000 caracteres."))]
    observacoes: Option<String>,
    #[validate(min_value(1).message("A quantidade mínima é 1."))]
    quantidade: i64,
    estado: Estado,
    #[serde(default)]
    usa_bateria: bool,
    #[validate(
        min_value(1).message("Use pelo menos 1 dia."),
        max_value(365).message("Use no máximo 365 dias.")
    )]
    intervalo_carga_dias: Option<i64>,
}

#[laravel::input]
#[validate(authorize(ItemPolicy::update, route))]
pub struct ItemChanges {
    #[validate(
        required.message("Dê um nome ao item."),
        max_length(120).message("Use no máximo 120 caracteres.")
    )]
    nome: String,
    lugar_id: Option<u64>,
    organizador_id: Option<u64>,
    categoria_id: Option<u64>,
    #[validate(max_length(1000).message("Use no máximo 1000 caracteres."))]
    observacoes: Option<String>,
    #[validate(min_value(1).message("A quantidade mínima é 1."))]
    quantidade: i64,
    estado: Estado,
    #[serde(default)]
    usa_bateria: bool,
    #[validate(
        min_value(1).message("Use pelo menos 1 dia."),
        max_value(365).message("Use no máximo 365 dias.")
    )]
    intervalo_carga_dias: Option<i64>,
}

#[laravel::query]
pub struct ItemFilters {
    #[default]
    #[validate(max_length(120))]
    q: String,
    lugar_id: Option<u64>,
    categoria_id: Option<u64>,
    estado: Option<Estado>,
    #[default = 50]
    #[validate(min_value(1), max_value(1000))]
    limite: u64,
}

#[derive(Serialize)]
struct ItemView {
    #[serde(flatten)]
    item: Item,
    carga_vencida: bool,
    carga_pendente: bool,
    proxima_carga_em: Option<Timestamp>,
}

impl From<Item> for ItemView {
    fn from(item: Item) -> Self {
        Self {
            carga_vencida: item.carga_vencida(),
            carga_pendente: item.carga_pendente(),
            proxima_carga_em: item.proxima_carga_em(),
            item,
        }
    }
}

pub async fn index(
    Authenticated(user): Authenticated<User>,
    ambiente: Ambiente,
    Query(filtros): Query<ItemFilters>,
) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let mut query = Item::query().filter(Item::ambiente_id.eq(ambiente.id));
    let busca = filtros.q.trim();

    if !busca.is_empty() {
        query = query.filter(Item::nome.contains(busca));
    }

    if let Some(id) = filtros.lugar_id {
        query = query.filter(Item::lugar_id.eq(id));
    }

    if let Some(id) = filtros.categoria_id {
        query = query.filter(Item::categoria_id.eq(id));
    }

    if let Some(estado) = filtros.estado {
        query = query.filter(Item::estado.eq(estado));
    }

    let total = query.count().await?;
    let itens: Vec<ItemView> = query
        .order_by(Item::created_at.desc())
        .order_by(Item::id.desc())
        .limit(filtros.limite)
        .get()
        .await?
        .into_iter()
        .map(ItemView::from)
        .collect();
    let restantes = total.saturating_sub(itens.len() as u64);
    let filtros = json!({
        "q": busca,
        "lugar_id": filtros.lugar_id,
        "categoria_id": filtros.categoria_id,
        "estado": filtros.estado,
        "limite": filtros.limite,
    });

    Ok(inertia::render(
        "app/itens/Index",
        props! {
            lugares => lugares::views(ambiente.id).await?,
            categorias => categorias::views(ambiente.id).await?,
            ambiente,
            itens,
            total,
            restantes,
            filtros,
        },
    ))
}

pub async fn store(ambiente: Ambiente, Valid(input): Valid<NewItem>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;
    let (lugar_id, organizador_id) = place(ambiente.id, input.lugar_id, input.organizador_id).await?;
    let categoria_id = category(ambiente.id, input.categoria_id).await?;

    create!(Item {
        ambiente_id: ambiente.id,
        lugar_id: lugar_id,
        organizador_id: organizador_id,
        categoria_id: categoria_id,
        nome: &input.nome,
        observacoes: input.observacoes.as_deref(),
        quantidade: input.quantidade,
        estado: input.estado,
        usa_bateria: input.usa_bateria,
        intervalo_carga_dias: intervalo,
    })
    .await?;

    Ok(redirect!(index, &ambiente).with("status", "Item salvo."))
}

pub async fn edit(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Page> {
    user.authorize(ItemPolicy::update, &item).await?;
    let ambiente = item.ambiente().await?;

    Ok(inertia::render(
        "app/itens/Edit",
        props! {
            lugares => lugares::views(ambiente.id).await?,
            categorias => categorias::views(ambiente.id).await?,
            ambiente,
            item => ItemView::from(item),
        },
    ))
}

pub async fn update(mut item: Item, Valid(input): Valid<ItemChanges>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;
    let (lugar_id, organizador_id) = place(item.ambiente_id, input.lugar_id, input.organizador_id).await?;
    let categoria_id = category(item.ambiente_id, input.categoria_id).await?;

    update!(item {
        lugar_id: lugar_id,
        organizador_id: organizador_id,
        categoria_id: categoria_id,
        nome: &input.nome,
        observacoes: input.observacoes.as_deref(),
        quantidade: input.quantidade,
        estado: input.estado,
        usa_bateria: input.usa_bateria,
        intervalo_carga_dias: intervalo,
    })
    .await?;

    Ok(redirect!(index, &item.ambiente().await?).with("status", "Item atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Redirect> {
    user.authorize(ItemPolicy::delete, &item).await?;
    let ambiente = item.ambiente().await?;

    item.delete().await?;

    Ok(redirect!(index, &ambiente).with("status", "Item excluído."))
}

fn battery_interval(usa_bateria: bool, intervalo: Option<i64>) -> laravel::Result<Option<i64>> {
    match (usa_bateria, intervalo) {
        (false, _) => Ok(None),
        (true, Some(dias)) => Ok(Some(dias)),
        (true, None) => invalid!(intervalo_carga_dias => "Informe de quantos em quantos dias carregar."),
    }
}

async fn place(
    ambiente_id: u64,
    lugar_id: Option<u64>,
    organizador_id: Option<u64>,
) -> laravel::Result<(Option<u64>, Option<u64>)> {
    let Some(lugar_id) = lugar_id else {
        return Ok((None, None));
    };

    let lugar_do_ambiente = Lugar::query()
        .filter(Lugar::id.eq(lugar_id) & Lugar::ambiente_id.eq(ambiente_id))
        .exists()
        .await?;

    if !lugar_do_ambiente {
        invalid!(lugar_id => "Escolha um lugar deste Ambiente.");
    }

    let Some(organizador_id) = organizador_id else {
        return Ok((Some(lugar_id), None));
    };

    let organizador_do_lugar = Organizador::query()
        .filter(Organizador::id.eq(organizador_id) & Organizador::lugar_id.eq(lugar_id))
        .exists()
        .await?;

    if !organizador_do_lugar {
        invalid!(organizador_id => "Escolha um organizador deste lugar.");
    }

    Ok((Some(lugar_id), Some(organizador_id)))
}

async fn category(ambiente_id: u64, categoria_id: Option<u64>) -> laravel::Result<Option<u64>> {
    let Some(categoria_id) = categoria_id else {
        return Ok(None);
    };

    let categoria_do_ambiente = Categoria::query()
        .filter(Categoria::id.eq(categoria_id) & Categoria::ambiente_id.eq(ambiente_id))
        .exists()
        .await?;

    if !categoria_do_ambiente {
        invalid!(categoria_id => "Escolha uma categoria deste Ambiente.");
    }

    Ok(Some(categoria_id))
}
