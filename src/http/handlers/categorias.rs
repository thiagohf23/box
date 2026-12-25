use laravel::auth::Authenticated;
use laravel::db;
use laravel::http::StatusCode;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::{ValidRequest, invalid};
use serde::Serialize;

use crate::models::{Ambiente, AmbientePolicy, Categoria, CategoriaPolicy, Item, User};
use crate::support::{cor, toast};

#[laravel::input]
#[validate(authorize(AmbientePolicy::view, route))]
pub struct NewCategoria {
    #[validate(
        required.message("Dê um nome à categoria."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    cor: Option<String>,
}

#[laravel::input]
#[validate(authorize(CategoriaPolicy::manage, route))]
pub struct CategoriaChanges {
    #[validate(
        required.message("Dê um nome à categoria."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    cor: Option<String>,
}

#[derive(Serialize)]
pub struct CategoriaView {
    pub id: u64,
    pub nome: String,
    pub cor: Option<String>,
    pub itens_count: u64,
}

pub async fn views(ambiente_id: u64) -> laravel::Result<Vec<CategoriaView>> {
    let categorias = Categoria::query()
        .filter(Categoria::ambiente_id.eq(ambiente_id))
        .with_count_where(Categoria::itens, Item::no_inventario())
        .order_by(db::raw!("lower(nome)").asc())
        .order_by(Categoria::id.asc())
        .get()
        .await?;

    Ok(categorias
        .into_iter()
        .map(|categoria| CategoriaView {
            id: categoria.id,
            nome: categoria.nome.clone(),
            cor: categoria.cor.clone(),
            itens_count: categoria.itens.count(),
        })
        .collect())
}

pub async fn index(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let categorias = views(ambiente.id).await?;

    Ok(inertia::render("app/categorias/Index", props! { ambiente, categorias }))
}

pub async fn store(ambiente: Ambiente, input: ValidRequest<NewCategoria>) -> laravel::Result<Response> {
    let (input, request) = input.into_parts();
    ensure_name_is_free(ambiente.id, &input.nome, None).await?;
    let cor = cor::normalize(input.cor)?;

    let categoria = create!(Categoria {
        ambiente_id: ambiente.id,
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    if request.wants_json() {
        let view = CategoriaView {
            id: categoria.id,
            nome: categoria.nome,
            cor: categoria.cor,
            itens_count: 0,
        };
        return Ok((StatusCode::CREATED, Json(view)).into_response());
    }

    toast::flash("Categoria criada.")?;

    Ok(Redirect::back().with("status", "Categoria criada.").into_response())
}

pub async fn update(mut categoria: Categoria, Valid(input): Valid<CategoriaChanges>) -> laravel::Result<Redirect> {
    ensure_name_is_free(categoria.ambiente_id, &input.nome, Some(categoria.id)).await?;
    let cor = cor::normalize(input.cor)?;

    update!(categoria {
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    toast::flash("Categoria atualizada.")?;

    Ok(Redirect::back().with("status", "Categoria atualizada."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, categoria: Categoria) -> laravel::Result<Redirect> {
    user.authorize(CategoriaPolicy::manage, &categoria).await?;

    categoria.delete().await?;

    toast::flash("Categoria excluída.")?;

    Ok(Redirect::back().with("status", "Categoria excluída."))
}

async fn ensure_name_is_free(ambiente_id: u64, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Categoria::query()
        .filter(Categoria::ambiente_id.eq(ambiente_id))
        .filter(db::raw!("lower(nome) = lower({nome})"));

    if let Some(id) = except {
        query = query.filter(Categoria::id.ne(id));
    }

    if query.exists().await? {
        invalid!(nome => "Já existe uma categoria com esse nome.");
    }

    Ok(())
}
