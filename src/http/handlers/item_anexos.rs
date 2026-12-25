use laravel::auth::Authenticated;
use laravel::db;
use laravel::http::{StatusCode, UploadedFile};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;
use laravel::time::Timestamp;
use laravel::validation::{ValidRequest, invalid};
use serde::Serialize;
use serde_json::json;
use uuid::Uuid;

use crate::http::handlers::itens::{foto_miniatura_url, foto_url};
use crate::models::{Item, ItemAnexo, ItemAnexoPolicy, ItemPolicy, TipoAnexo, User};
use crate::support::{foto, toast};

const MAX_FOTO_BYTES: u64 = 4 * 1024 * 1024;

#[laravel::input]
#[validate(authorize(ItemPolicy::update, route))]
pub struct StoreAnexo {
    #[validate(
        required.message("Envie uma foto ou documento PDF."),
        mimes("pdf", "image/jpeg", "image/png", "image/webp", "image/gif")
            .message("Envie uma imagem (JPEG, PNG, WebP ou GIF) ou um PDF."),
        max_kilobytes(10240).message("Use um arquivo de até 10 MB.")
    )]
    arquivo: UploadedFile,
    #[validate(max_length(120).message("Use no máximo 120 caracteres."))]
    titulo: Option<String>,
}

#[laravel::query]
pub struct AnexoQuery {
    tamanho: Option<String>,
    #[default]
    download: bool,
    v: Option<String>,
}

#[derive(Serialize)]
pub struct ItemAnexoView {
    pub id: u64,
    pub item_id: u64,
    pub tipo: TipoAnexo,
    pub titulo: Option<String>,
    pub nome_original: String,
    pub mime: String,
    pub tamanho_bytes: i64,
    pub eh_capa: bool,
    pub ordem: i64,
    pub created_at: Timestamp,
    pub url: String,
    pub miniatura_url: Option<String>,
    pub download_url: String,
}

impl ItemAnexoView {
    pub fn from_model(anexo: ItemAnexo) -> laravel::Result<Self> {
        let url = route!(show, item_anexo = anexo.id, v = &anexo.caminho)?;
        let miniatura_url = match anexo.tipo {
            TipoAnexo::Foto => {
                let thumb_v = anexo.miniatura.as_deref().unwrap_or(&anexo.caminho);
                Some(route!(show, item_anexo = anexo.id, tamanho = "thumb", v = thumb_v)?)
            }
            TipoAnexo::Documento => None,
        };
        let download_url = route!(show, item_anexo = anexo.id, download = "true")?;

        Ok(Self {
            id: anexo.id,
            item_id: anexo.item_id,
            tipo: anexo.tipo,
            titulo: anexo.titulo,
            nome_original: anexo.nome_original,
            mime: anexo.mime,
            tamanho_bytes: anexo.tamanho_bytes,
            eh_capa: anexo.eh_capa,
            ordem: anexo.ordem,
            created_at: anexo.created_at,
            url,
            miniatura_url,
            download_url,
        })
    }
}

pub async fn views_para_item(item_id: u64) -> laravel::Result<Vec<ItemAnexoView>> {
    ItemAnexo::query()
        .filter(ItemAnexo::item_id.eq(item_id))
        .order_by(ItemAnexo::eh_capa.desc())
        .order_by(ItemAnexo::ordem.asc())
        .order_by(ItemAnexo::id.asc())
        .get()
        .await?
        .into_iter()
        .map(ItemAnexoView::from_model)
        .collect()
}

pub async fn index(Authenticated(user): Authenticated<User>, item: Item) -> laravel::Result<Json<Vec<ItemAnexoView>>> {
    user.authorize(ItemPolicy::view, &item).await?;

    Ok(Json(views_para_item(item.id).await?))
}

pub async fn store(item: Item, input: ValidRequest<StoreAnexo>) -> laravel::Result<Response> {
    let (input, request) = input.into_parts();
    let content_type = input.arquivo.content_type().unwrap_or_default().to_string();
    let eh_pdf = content_type == "application/pdf";

    if !eh_pdf && input.arquivo.size() > MAX_FOTO_BYTES {
        invalid!(arquivo => "Use uma imagem de até 4 MB.");
    }

    let tipo = if eh_pdf { TipoAnexo::Documento } else { TipoAnexo::Foto };
    let limite = if eh_pdf {
        ItemAnexo::max_documentos()
    } else {
        ItemAnexo::max_fotos()
    };

    let existentes = ItemAnexo::query()
        .filter(ItemAnexo::item_id.eq(item.id) & ItemAnexo::tipo.eq(tipo))
        .count()
        .await?;

    if existentes >= limite {
        let msg = if eh_pdf {
            format!("Limite de {limite} documentos PDF por item atingido.")
        } else {
            format!("Limite de {limite} fotos por item atingido.")
        };
        invalid!(arquivo => msg);
    }

    let nome_original = sanitize_filename(
        input.arquivo.client_name(),
        if eh_pdf { "documento.pdf" } else { "foto.jpg" },
    );

    let (caminho, miniatura, mime, tamanho_bytes, arquivos_novos) = if eh_pdf {
        let bytes = input.arquivo.bytes().await?;
        let tamanho = bytes.len() as i64;
        let path = format!("anexos/{}.pdf", Uuid::new_v4());
        storage::put(&path, bytes).await?;
        (path.clone(), None, "application/pdf".to_string(), tamanho, vec![path])
    } else {
        let processada = foto::salvar(&input.arquivo).await?;
        let paths = vec![processada.original.clone(), processada.miniatura.clone()];
        (
            processada.original,
            Some(processada.miniatura),
            "image/jpeg".to_string(),
            processada.tamanho_bytes,
            paths,
        )
    };

    let salvo = db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item.id)
            .await?;

        let contagem_tipo = ItemAnexo::query()
            .filter(ItemAnexo::item_id.eq(item.id) & ItemAnexo::tipo.eq(tipo))
            .count()
            .await?;

        if contagem_tipo >= limite {
            invalid!(arquivo => "Limite de anexos para este item atingido.");
        }

        let eh_capa = tipo == TipoAnexo::Foto && contagem_tipo == 0;
        let ordem = contagem_tipo as i64;

        let anexo = create!(ItemAnexo {
            item_id: item.id,
            tipo: tipo,
            titulo: input.titulo.as_deref(),
            nome_original: &nome_original,
            caminho: &caminho,
            miniatura: miniatura.as_deref(),
            mime: &mime,
            tamanho_bytes: tamanho_bytes,
            eh_capa: eh_capa,
            ordem: ordem,
        })
        .await?;

        if eh_capa {
            update!(item {
                foto: anexo.caminho.as_str(),
                foto_miniatura: anexo.miniatura.as_deref(),
            })
            .await?;
        }

        Ok((item, anexo))
    })
    .await;

    let (item, anexo) = match salvo {
        Ok(res) => res,
        Err(error) => {
            foto::discard(arquivos_novos).await;
            return Err(error);
        }
    };

    let mensagem = if eh_pdf {
        "Documento anexado."
    } else {
        "Foto adicionada."
    };

    if request.wants_json() {
        let view = ItemAnexoView::from_model(anexo)?;
        return Ok((
            StatusCode::CREATED,
            Json(json!({
                "anexo": view,
                "foto": foto_url(&item)?,
                "foto_miniatura": foto_miniatura_url(&item)?,
                "message": mensagem,
            })),
        )
            .into_response());
    }

    toast::flash(mensagem)?;

    Ok(Redirect::back().with("status", mensagem).into_response())
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    item_anexo: ItemAnexo,
    Query(query): Query<AnexoQuery>,
) -> laravel::Result<Response> {
    user.authorize(ItemAnexoPolicy::view, &item_anexo).await?;

    if query.download {
        let nome = download_filename(&item_anexo);
        return Ok(storage::download(&item_anexo.caminho)?.name(&nome).into_response());
    }

    let caminho = if query.tamanho.as_deref() == Some("thumb") && item_anexo.tipo == TipoAnexo::Foto {
        item_anexo.miniatura.as_deref().unwrap_or(&item_anexo.caminho)
    } else {
        &item_anexo.caminho
    };

    let cache = if query.v.is_some() {
        "private, max-age=31536000, immutable"
    } else {
        "private, max-age=3600"
    };

    Ok(storage::response(caminho)?
        .with_header("cache-control", cache)
        .into_response())
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    item_anexo: ItemAnexo,
    request: Request,
) -> laravel::Result<Response> {
    user.authorize(ItemAnexoPolicy::manage, &item_anexo).await?;

    let (item, descartar) = db::transaction(async |_| {
        let mut item = Item::query()
            .filter(Item::no_inventario())
            .find_or_fail(item_anexo.item_id)
            .await?;

        let removidos = ItemAnexo::query()
            .filter(ItemAnexo::id.eq(item_anexo.id))
            .delete()
            .await?;
        if removidos == 0 {
            return Err(laravel::abort(404));
        }

        if item_anexo.tipo == TipoAnexo::Foto && item_anexo.eh_capa {
            let proxima = ItemAnexo::query()
                .filter(ItemAnexo::item_id.eq(item.id) & ItemAnexo::tipo.eq(TipoAnexo::Foto))
                .order_by(ItemAnexo::ordem.asc())
                .order_by(ItemAnexo::id.asc())
                .first()
                .await?;

            if let Some(mut proxima) = proxima {
                update!(proxima { eh_capa: true }).await?;
                update!(item {
                    foto: proxima.caminho.as_str(),
                    foto_miniatura: proxima.miniatura.as_deref(),
                })
                .await?;
            } else {
                update!(item {
                    foto: None::<String>,
                    foto_miniatura: None::<String>,
                })
                .await?;
            }
        }

        let mut descartar = vec![item_anexo.caminho.clone()];
        if let Some(mini) = item_anexo.miniatura.clone() {
            descartar.push(mini);
        }

        Ok((item, descartar))
    })
    .await?;

    foto::discard(descartar).await;

    let mensagem = if item_anexo.tipo == TipoAnexo::Documento {
        "Documento removido."
    } else {
        "Foto removida."
    };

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

pub(crate) fn sanitize_filename(raw: &str, fallback: &str) -> String {
    let base = raw
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .trim()
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '"' | '<' | '>' | '|' | '?' | '*'))
        .take(120)
        .collect::<String>();

    if base.is_empty() || base == "." || base == ".." {
        fallback.to_string()
    } else {
        base
    }
}

fn download_filename(anexo: &ItemAnexo) -> String {
    let ext = if anexo.tipo == TipoAnexo::Documento {
        ".pdf"
    } else {
        ".jpg"
    };

    if let Some(titulo) = anexo.titulo.as_deref().map(str::trim).filter(|t| !t.is_empty()) {
        let limpo = sanitize_filename(titulo, &anexo.nome_original);
        if limpo.to_lowercase().ends_with(ext) {
            limpo
        } else {
            format!("{limpo}{ext}")
        }
    } else {
        anexo.nome_original.clone()
    }
}
