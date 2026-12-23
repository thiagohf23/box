use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Ambiente, AmbientePolicy, Estado, Item, ItemPolicy, User};

#[laravel::input]
#[validate(authorize(AmbientePolicy::view, route))]
pub struct NewItem {
    #[validate(
        required.message("Dê um nome ao item."),
        max_length(120).message("Use no máximo 120 caracteres.")
    )]
    nome: String,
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

pub async fn index(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let itens: Vec<ItemView> = Item::query()
        .filter(Item::ambiente_id.eq(ambiente.id))
        .order_by(Item::created_at.desc())
        .order_by(Item::id.desc())
        .get()
        .await?
        .into_iter()
        .map(ItemView::from)
        .collect();

    Ok(inertia::render("app/itens/Index", props! { ambiente, itens }))
}

pub async fn store(ambiente: Ambiente, Valid(input): Valid<NewItem>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;

    create!(Item {
        ambiente_id: ambiente.id,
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
        props! { ambiente, item => ItemView::from(item) },
    ))
}

pub async fn update(mut item: Item, Valid(input): Valid<ItemChanges>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;

    update!(item {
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
