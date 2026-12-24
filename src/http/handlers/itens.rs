use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::{categorias, item_fotos, lugares};
use crate::models::{Ambiente, AmbientePolicy, Categoria, Estado, Item, ItemPolicy, Lugar, Organizador, User};
use crate::support::foto;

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
    #[validate(image.message("Envie uma imagem."), max_kilobytes(2048).message("Use uma imagem de até 2 MB."))]
    foto: Option<UploadedFile>,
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
    #[validate(image.message("Envie uma imagem."), max_kilobytes(2048).message("Use uma imagem de até 2 MB."))]
    foto: Option<UploadedFile>,
    #[serde(default)]
    remover_foto: bool,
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
    foto: Option<String>,
    carga_vencida: bool,
    carga_pendente: bool,
    proxima_carga_em: Option<Timestamp>,
}

impl ItemView {
    fn new(item: Item) -> laravel::Result<Self> {
        // The path changes with every new photo, so `v` keeps browsers from showing the cached old one...
        let foto = item
            .foto
            .as_deref()
            .map(|path| route!(item_fotos::show, item = item.id, v = path))
            .transpose()?;

        Ok(Self {
            carga_vencida: item.carga_vencida(),
            carga_pendente: item.carga_pendente(),
            proxima_carga_em: item.proxima_carga_em(),
            foto,
            item,
        })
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
    let itens = query
        .order_by(Item::created_at.desc())
        .order_by(Item::id.desc())
        .limit(filtros.limite)
        .get()
        .await?
        .into_iter()
        .map(ItemView::new)
        .collect::<laravel::Result<Vec<_>>>()?;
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
    let foto = store_foto(input.foto.as_ref()).await?;

    let salvo = create!(Item {
        ambiente_id: ambiente.id,
        lugar_id: lugar_id,
        organizador_id: organizador_id,
        categoria_id: categoria_id,
        nome: &input.nome,
        observacoes: input.observacoes.as_deref(),
        foto: foto.as_deref(),
        quantidade: input.quantidade,
        estado: input.estado,
        usa_bateria: input.usa_bateria,
        intervalo_carga_dias: intervalo,
    })
    .await;

    if let Err(error) = salvo {
        foto::discard(foto).await;
        return Err(error);
    }

    Ok(redirect!(index, &ambiente).with("status", "Item salvo."))
}

pub async fn edit(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Page> {
    user.authorize(ItemPolicy::update, &item).await?;
    let ambiente = item.ambiente().await?;
    let item = ItemView::new(item)?;

    Ok(inertia::render(
        "app/itens/Edit",
        props! {
            lugares => lugares::views(ambiente.id).await?,
            categorias => categorias::views(ambiente.id).await?,
            ambiente,
            item,
        },
    ))
}

pub async fn update(mut item: Item, Valid(input): Valid<ItemChanges>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;
    let (lugar_id, organizador_id) = place(item.ambiente_id, input.lugar_id, input.organizador_id).await?;
    let categoria_id = category(item.ambiente_id, input.categoria_id).await?;
    let foto_anterior = item.foto.clone();
    let foto_nova = store_foto(input.foto.as_ref()).await?;
    let foto = match &foto_nova {
        Some(nova) => Some(nova.clone()),
        None if input.remover_foto => None,
        None => foto_anterior.clone(),
    };

    let salvo = update!(item {
        lugar_id: lugar_id,
        organizador_id: organizador_id,
        categoria_id: categoria_id,
        nome: &input.nome,
        observacoes: input.observacoes.as_deref(),
        foto: foto.as_deref(),
        quantidade: input.quantidade,
        estado: input.estado,
        usa_bateria: input.usa_bateria,
        intervalo_carga_dias: intervalo,
    })
    .await;

    if let Err(error) = salvo {
        foto::discard(foto_nova).await;
        return Err(error);
    }

    if foto != foto_anterior {
        foto::discard(foto_anterior).await;
    }

    Ok(redirect!(index, &item.ambiente().await?).with("status", "Item atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Redirect> {
    user.authorize(ItemPolicy::delete, &item).await?;
    let ambiente = item.ambiente().await?;
    let foto = item.foto.clone();

    item.delete().await?;
    foto::discard(foto).await;

    Ok(redirect!(index, &ambiente).with("status", "Item excluído."))
}

async fn store_foto(foto: Option<&UploadedFile>) -> laravel::Result<Option<String>> {
    match foto {
        Some(foto) => Ok(Some(foto.store("itens").await?)),
        None => Ok(None),
    }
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
