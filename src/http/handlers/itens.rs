use std::collections::HashMap;

use laravel::auth::Authenticated;
use laravel::db::{self, col};
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::http::handlers::{categorias, item_anexos, item_fotos, item_restauracoes, lugares};
use crate::models::{
    Ambiente, AmbientePolicy, Categoria, Estado, Item, ItemAnexo, ItemExclusao, ItemPolicy, Lugar, MotivoExclusao,
    Organizador, TipoAnexo, User,
};
use crate::support::{foto, toast};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum FiltroBateria {
    Todas,
    PrecisaCarregar,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum OrdenacaoItem {
    #[default]
    Recentes,
    NomeAsc,
    QuantidadeDesc,
    ProximaCarga,
}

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
    quantidade_original: Option<i64>,
    estado: Estado,
    #[serde(default)]
    usa_bateria: bool,
    #[validate(
        min_value(1).message("Use pelo menos 1 dia."),
        max_value(365).message("Use no máximo 365 dias.")
    )]
    intervalo_carga_dias: Option<i64>,
    retornar_para: Option<String>,
}

#[laravel::input]
#[validate(authorize(ItemPolicy::delete, route))]
pub struct ExcluirItem {
    #[validate(
        required.message("Informe a quantidade."),
        min_value(1).message("A quantidade mínima é 1."),
        invalid = "Informe uma quantidade inteira.",
    )]
    quantidade: i64,
    quantidade_original: Option<i64>,
    #[validate(required.message("Escolha um motivo."), invalid = "Escolha um motivo válido.")]
    motivo: MotivoExclusao,
}

#[laravel::query]
pub struct ItemFilters {
    #[default]
    #[validate(max_length(120))]
    q: String,
    lugar_id: Option<u64>,
    organizador_id: Option<u64>,
    categoria_id: Option<u64>,
    estado: Option<Estado>,
    #[default]
    sem_lugar: bool,
    #[default]
    sem_categoria: bool,
    bateria: Option<FiltroBateria>,
    #[default]
    ordenar: OrdenacaoItem,
    #[default = 48]
    #[validate(min_value(1), max_value(5000))]
    limite: u64,
    #[default = 1]
    #[validate(min_value(1))]
    pagina: u64,
}

#[derive(Serialize)]
pub(crate) struct ItemView {
    #[serde(flatten)]
    item: Item,
    foto: Option<String>,
    foto_miniatura: Option<String>,
    fotos_count: u64,
    documentos_count: u64,
    carga_vencida: bool,
    carga_pendente: bool,
    proxima_carga_em: Option<Timestamp>,
}

impl ItemView {
    pub(crate) fn new(item: Item) -> laravel::Result<Self> {
        let fotos_count = u64::from(item.foto.is_some());
        Self::with_counts(item, fotos_count, 0)
    }

    pub(crate) fn with_counts(item: Item, fotos_count: u64, documentos_count: u64) -> laravel::Result<Self> {
        Ok(Self {
            carga_vencida: item.carga_vencida(),
            carga_pendente: item.carga_pendente(),
            proxima_carga_em: item.proxima_carga_em(),
            foto: foto_url(&item)?,
            foto_miniatura: foto_miniatura_url(&item)?,
            fotos_count,
            documentos_count,
            item,
        })
    }
}

pub(super) fn foto_url(item: &Item) -> laravel::Result<Option<String>> {
    // The path changes with every new photo, so `v` keeps browsers from showing the cached old one...
    item.foto
        .as_deref()
        .map(|path| route!(item_fotos::show, item = item.id, v = path))
        .transpose()
}

pub(super) fn foto_miniatura_url(item: &Item) -> laravel::Result<Option<String>> {
    let Some(path) = item.foto_miniatura.as_deref().or(item.foto.as_deref()) else {
        return Ok(None);
    };

    Ok(Some(route!(
        item_fotos::show,
        item = item.id,
        tamanho = "thumb",
        v = path
    )?))
}

pub async fn index(
    Authenticated(mut user): Authenticated<User>,
    ambiente: Ambiente,
    Query(filtros): Query<ItemFilters>,
    request: Request,
) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    if !request.prefetch() && user.ultimo_ambiente_id != Some(ambiente.id) {
        update!(user {
            ultimo_ambiente_id: ambiente.id
        })
        .await?;
    }

    let baterias_ambiente = Item::query()
        .filter(Item::ambiente_id.eq(ambiente.id) & Item::usa_bateria.eq(true) & Item::no_inventario())
        .get()
        .await?;
    let ids_precisam_carga: Vec<u64> = baterias_ambiente
        .iter()
        .filter(|item| item.precisa_carregar())
        .map(|item| item.id)
        .collect();
    let alertas_bateria_count = ids_precisam_carga.len() as u64;

    let lixeira_count = ItemExclusao::query()
        .has_where(ItemExclusao::item, Item::ambiente_id.eq(ambiente.id))
        .count()
        .await?;

    let busca = filtros.q.trim();
    let mut query = Item::query().filter(Item::ambiente_id.eq(ambiente.id) & Item::no_inventario());

    if !busca.is_empty() {
        let lugares_match = Lugar::query()
            .filter(Lugar::ambiente_id.eq(ambiente.id) & Lugar::nome.contains(busca))
            .select_column(Lugar::id);
        let organizadores_match = Organizador::query()
            .filter(Organizador::ambiente_id.eq(ambiente.id) & Organizador::nome.contains(busca))
            .select_column(Organizador::id);

        query = query.filter(
            Item::nome.contains(busca)
                | Item::observacoes.contains(busca)
                | Item::lugar_id.is_in(lugares_match)
                | Item::organizador_id.is_in(organizadores_match),
        );
    }

    if filtros.sem_lugar {
        query = query.filter(Item::lugar_id.is_null());
    } else if let Some(id) = filtros.lugar_id {
        query = query.filter(Item::lugar_id.eq(id));
    }

    if let Some(id) = filtros.organizador_id {
        query = query.filter(Item::organizador_id.eq(id));
    }

    if filtros.sem_categoria {
        query = query.filter(Item::categoria_id.is_null());
    } else if let Some(id) = filtros.categoria_id {
        query = query.filter(Item::categoria_id.eq(id));
    }

    if let Some(estado) = filtros.estado {
        query = query.filter(Item::estado.eq(estado));
    }

    let vazio_por_bateria = match filtros.bateria {
        Some(FiltroBateria::Todas) => {
            query = query.filter(Item::usa_bateria.eq(true));
            false
        }
        Some(FiltroBateria::PrecisaCarregar) => {
            if ids_precisam_carga.is_empty() {
                true
            } else {
                query = query.filter(Item::id.is_in(&ids_precisam_carga));
                false
            }
        }
        None => false,
    };

    let por_pagina = filtros.limite;
    let (total, pagina, ultima_pagina, itens_raw) = if vazio_por_bateria {
        (0, 1, 1, Vec::new())
    } else if filtros.ordenar == OrdenacaoItem::ProximaCarga {
        let mut todos = query.get().await?;
        todos.sort_by(compare_proxima_carga);
        let total = todos.len() as u64;
        let ultima_pagina = total.div_ceil(por_pagina).max(1);
        let pagina = filtros.pagina.min(ultima_pagina);
        let offset = ((pagina - 1) * por_pagina) as usize;
        let page_items: Vec<Item> = todos.into_iter().skip(offset).take(por_pagina as usize).collect();
        (total, pagina, ultima_pagina, page_items)
    } else {
        let total = query.count().await?;
        let ultima_pagina = total.div_ceil(por_pagina).max(1);
        let pagina = filtros.pagina.min(ultima_pagina);
        let ordered = match filtros.ordenar {
            OrdenacaoItem::Recentes => query.order_by(Item::created_at.desc()).order_by(Item::id.desc()),
            OrdenacaoItem::NomeAsc => query.order_by(db::raw!("lower(nome)").asc()).order_by(Item::id.asc()),
            OrdenacaoItem::QuantidadeDesc => query
                .order_by(Item::quantidade.desc())
                .order_by(Item::created_at.desc())
                .order_by(Item::id.desc()),
            OrdenacaoItem::ProximaCarga => unreachable!(),
        };
        let page_items = ordered.for_page(pagina, por_pagina).get().await?;
        (total, pagina, ultima_pagina, page_items)
    };

    let itens = attach_anexo_counts(itens_raw).await?;

    let offset = (pagina - 1) * por_pagina;
    let restantes = total.saturating_sub(offset + itens.len() as u64);
    let filtros = json!({
        "q": busca,
        "lugar_id": if filtros.sem_lugar { None } else { filtros.lugar_id },
        "organizador_id": filtros.organizador_id,
        "categoria_id": if filtros.sem_categoria { None } else { filtros.categoria_id },
        "estado": filtros.estado,
        "sem_lugar": filtros.sem_lugar,
        "sem_categoria": filtros.sem_categoria,
        "bateria": filtros.bateria,
        "ordenar": filtros.ordenar,
        "limite": filtros.limite,
        "pagina": pagina,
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
            pagina,
            ultima_pagina,
            lixeira_count,
            alertas_bateria_count,
            filtros,
        },
    ))
}

pub async fn show(Authenticated(user): Authenticated<User>, item: Item, request: Request) -> laravel::Result<Response> {
    user.authorize(ItemPolicy::view, &item).await?;
    let ambiente = item.ambiente().await?;
    let anexos = item_anexos::views_para_item(item.id).await?;
    let item = ItemView::new(item)?;

    if request.wants_json() {
        return Ok(Json(json!({ "item": item, "anexos": anexos })).into_response());
    }

    Ok(inertia::render(
        "app/itens/Edit",
        props! {
            lugares => lugares::views(ambiente.id).await?,
            categorias => categorias::views(ambiente.id).await?,
            ambiente,
            item,
            anexos,
        },
    )
    .into_response())
}

pub async fn store(ambiente: Ambiente, Valid(input): Valid<NewItem>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;
    let foto_nome = input
        .foto
        .as_ref()
        .map(|f| item_anexos::sanitize_filename(f.client_name(), "foto.jpg"));
    let foto_nova = store_foto(input.foto.as_ref()).await?;

    let salvo = db::transaction(async |_| {
        let (lugar_id, organizador_id) = place(ambiente.id, input.lugar_id, input.organizador_id).await?;
        let categoria_id = category(ambiente.id, input.categoria_id).await?;

        let item = create!(Item {
            ambiente_id: ambiente.id,
            lugar_id: lugar_id,
            organizador_id: organizador_id,
            categoria_id: categoria_id,
            nome: &input.nome,
            observacoes: input.observacoes.as_deref(),
            foto: foto_nova.as_ref().map(|f| f.original.as_str()),
            foto_miniatura: foto_nova.as_ref().map(|f| f.miniatura.as_str()),
            quantidade: input.quantidade,
            estado: input.estado,
            usa_bateria: input.usa_bateria,
            intervalo_carga_dias: intervalo,
        })
        .await?;

        if let Some(ref f) = foto_nova {
            create!(ItemAnexo {
                item_id: item.id,
                tipo: TipoAnexo::Foto,
                nome_original: foto_nome.as_deref().unwrap_or("foto.jpg"),
                caminho: f.original.as_str(),
                miniatura: f.miniatura.as_str(),
                mime: "image/jpeg",
                tamanho_bytes: f.tamanho_bytes,
                eh_capa: true,
                ordem: 0,
            })
            .await?;
        }

        Ok(item)
    })
    .await;

    if let Err(error) = salvo {
        if let Some(processada) = foto_nova {
            foto::discard(processada.paths()).await;
        }
        return Err(error);
    }

    toast::flash("Item salvo.")?;

    Ok(redirect!(index, &ambiente).with("status", "Item salvo."))
}

pub async fn edit(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Page> {
    user.authorize(ItemPolicy::update, &item).await?;
    let ambiente = item.ambiente().await?;
    let anexos = item_anexos::views_para_item(item.id).await?;
    let item = ItemView::new(item)?;

    Ok(inertia::render(
        "app/itens/Edit",
        props! {
            lugares => lugares::views(ambiente.id).await?,
            categorias => categorias::views(ambiente.id).await?,
            ambiente,
            item,
            anexos,
        },
    ))
}

pub async fn update(item: Item, Valid(input): Valid<ItemChanges>) -> laravel::Result<Redirect> {
    let intervalo = battery_interval(input.usa_bateria, input.intervalo_carga_dias)?;
    let foto_nome = input
        .foto
        .as_ref()
        .map(|f| item_anexos::sanitize_filename(f.client_name(), "foto.jpg"));
    let foto_nova = store_foto(input.foto.as_ref()).await?;

    let salvo = db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item.id)
            .await?;
        let (lugar_id, organizador_id) = place(item.ambiente_id, input.lugar_id, input.organizador_id).await?;
        let categoria_id = category(item.ambiente_id, input.categoria_id).await?;

        let quantidade = if input.quantidade_original == Some(input.quantidade) {
            item.quantidade
        } else {
            conferir_quantidade(input.quantidade_original, item.quantidade)?;
            input.quantidade
        };

        let foto_anterior = item.foto.clone();
        let miniatura_anterior = item.foto_miniatura.clone();
        let mut descartar = Vec::new();

        let (foto_final, miniatura_final) = match foto_nova.as_ref() {
            Some(nova) => {
                if let Some(capa_atual) = ItemAnexo::query()
                    .filter(
                        ItemAnexo::item_id.eq(item.id)
                            & ItemAnexo::tipo.eq(TipoAnexo::Foto)
                            & ItemAnexo::eh_capa.eq(true),
                    )
                    .first()
                    .await?
                {
                    descartar.push(capa_atual.caminho.clone());
                    if let Some(mini) = capa_atual.miniatura.clone() {
                        descartar.push(mini);
                    }
                    ItemAnexo::query()
                        .filter(ItemAnexo::id.eq(capa_atual.id))
                        .delete()
                        .await?;
                } else {
                    if let Some(antiga) = foto_anterior.clone() {
                        descartar.push(antiga);
                    }
                    if let Some(antiga) = miniatura_anterior.clone() {
                        descartar.push(antiga);
                    }
                }

                create!(ItemAnexo {
                    item_id: item.id,
                    tipo: TipoAnexo::Foto,
                    nome_original: foto_nome.as_deref().unwrap_or("foto.jpg"),
                    caminho: nova.original.as_str(),
                    miniatura: nova.miniatura.as_str(),
                    mime: "image/jpeg",
                    tamanho_bytes: nova.tamanho_bytes,
                    eh_capa: true,
                    ordem: 0,
                })
                .await?;

                (Some(nova.original.clone()), Some(nova.miniatura.clone()))
            }
            None if input.remover_foto => {
                if let Some(capa_atual) = ItemAnexo::query()
                    .filter(
                        ItemAnexo::item_id.eq(item.id)
                            & ItemAnexo::tipo.eq(TipoAnexo::Foto)
                            & ItemAnexo::eh_capa.eq(true),
                    )
                    .first()
                    .await?
                {
                    descartar.push(capa_atual.caminho.clone());
                    if let Some(mini) = capa_atual.miniatura.clone() {
                        descartar.push(mini);
                    }
                    ItemAnexo::query()
                        .filter(ItemAnexo::id.eq(capa_atual.id))
                        .delete()
                        .await?;
                } else {
                    if let Some(antiga) = foto_anterior.clone() {
                        descartar.push(antiga);
                    }
                    if let Some(antiga) = miniatura_anterior.clone() {
                        descartar.push(antiga);
                    }
                }

                let proxima = ItemAnexo::query()
                    .filter(ItemAnexo::item_id.eq(item.id) & ItemAnexo::tipo.eq(TipoAnexo::Foto))
                    .order_by(ItemAnexo::ordem.asc())
                    .order_by(ItemAnexo::id.asc())
                    .first()
                    .await?;

                if let Some(mut proxima) = proxima {
                    update!(proxima { eh_capa: true }).await?;
                    (Some(proxima.caminho), proxima.miniatura)
                } else {
                    (None, None)
                }
            }
            None => (foto_anterior, miniatura_anterior),
        };

        update!(item {
            lugar_id: lugar_id,
            organizador_id: organizador_id,
            categoria_id: categoria_id,
            nome: &input.nome,
            observacoes: input.observacoes.as_deref(),
            foto: foto_final.as_deref(),
            foto_miniatura: miniatura_final.as_deref(),
            quantidade: quantidade,
            estado: input.estado,
            usa_bateria: input.usa_bateria,
            intervalo_carga_dias: intervalo,
        })
        .await?;

        Ok(descartar)
    })
    .await;

    let fotos_removidas = match salvo {
        Ok(fotos_removidas) => fotos_removidas,
        Err(error) => {
            if let Some(processada) = foto_nova {
                foto::discard(processada.paths()).await;
            }
            return Err(error);
        }
    };
    foto::discard(fotos_removidas).await;

    toast::flash("Item atualizado.")?;

    let destino = safe_return_url(input.retornar_para.as_deref());
    let redirect = match destino {
        Some(url) => Redirect::to(url),
        None => redirect!(index, ambiente = item.ambiente_id),
    };

    Ok(redirect.with("status", "Item atualizado."))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    item: Item,
    Valid(input): Valid<ExcluirItem>,
) -> laravel::Result<Redirect> {
    let (item, exclusao) = db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item.id)
            .await?;
        if input.quantidade > item.quantidade {
            invalid!(quantidade => format!("Só há {} no inventário.", item.quantidade));
        }
        conferir_quantidade(input.quantidade_original, item.quantidade)?;

        let exclusao = create!(ItemExclusao {
            item_id: item.id,
            user_id: user.id,
            quantidade: input.quantidade,
            motivo: input.motivo,
        })
        .await?;

        let quantidade = item.quantidade - input.quantidade;
        let deleted_at = (quantidade == 0).then(|| laravel::now().timestamp());
        update!(item {
            quantidade: quantidade,
            deleted_at: deleted_at
        })
        .await?;
        Ok((item, exclusao))
    })
    .await?;

    let status = if input.quantidade == 1 {
        format!("{} foi para a lixeira.", item.nome)
    } else {
        format!("{} de {} foram para a lixeira.", input.quantidade, item.nome)
    };

    let undo_url = route!(item_restauracoes::store, item_exclusao = exclusao.id)?;
    toast::flash_with_undo(&status, "Desfazer", undo_url)?;

    Ok(redirect!(index, ambiente = item.ambiente_id).with("status", status))
}

pub(super) fn conferir_quantidade(original: Option<i64>, atual: i64) -> laravel::Result<()> {
    if original.is_some_and(|original| original != atual) {
        invalid!(quantidade => format!("A quantidade mudou: agora há {atual}. Confira e tente de novo."));
    }

    Ok(())
}

async fn store_foto(foto: Option<&UploadedFile>) -> laravel::Result<Option<foto::FotoProcessada>> {
    match foto {
        Some(upload) => Ok(Some(foto::salvar(upload).await?)),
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

pub(super) async fn place(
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

pub(super) async fn category(ambiente_id: u64, categoria_id: Option<u64>) -> laravel::Result<Option<u64>> {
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

fn safe_return_url(url: Option<&str>) -> Option<&str> {
    let url = url?.trim();
    if url.starts_with("/app/") && !url.starts_with("//") {
        Some(url)
    } else {
        None
    }
}

fn compare_proxima_carga(a: &Item, b: &Item) -> std::cmp::Ordering {
    let rank = |item: &Item| -> u8 {
        if item.carga_vencida() {
            0
        } else if item.carga_pendente() {
            1
        } else if item.usa_bateria {
            2
        } else {
            3
        }
    };

    rank(a)
        .cmp(&rank(b))
        .then_with(|| a.proxima_carga_em().cmp(&b.proxima_carga_em()))
        .then_with(|| b.created_at.cmp(&a.created_at))
        .then_with(|| b.id.cmp(&a.id))
}

async fn attach_anexo_counts(itens: Vec<Item>) -> laravel::Result<Vec<ItemView>> {
    if itens.is_empty() {
        return Ok(Vec::new());
    }

    let ids: Vec<u64> = itens.iter().map(|item| item.id).collect();
    let rows: Vec<(u64, String, i64)> = db::table("item_anexos")
        .select(("item_id", "tipo", col("id").count().alias("total")))
        .filter(col("item_id").is_in(&ids))
        .group_by(["item_id", "tipo"])
        .get()
        .await?;

    let mut counts: HashMap<u64, (u64, u64)> = HashMap::new();
    for (item_id, tipo, total) in rows {
        let entry = counts.entry(item_id).or_default();
        if tipo == "documento" {
            entry.1 = total.max(0) as u64;
        } else {
            entry.0 = total.max(0) as u64;
        }
    }

    itens
        .into_iter()
        .map(|item| {
            let (fotos, docs) = counts
                .get(&item.id)
                .copied()
                .unwrap_or_else(|| (u64::from(item.foto.is_some()), 0));
            ItemView::with_counts(item, fotos, docs)
        })
        .collect()
}
