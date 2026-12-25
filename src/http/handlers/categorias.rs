use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Ambiente, AmbientePolicy, Categoria, CategoriaPolicy, Item, User};
use crate::support::cor;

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
    id: u64,
    nome: String,
    cor: Option<String>,
    itens_count: u64,
}

pub async fn views(ambiente_id: u64) -> laravel::Result<Vec<CategoriaView>> {
    let categorias = Categoria::query()
        .filter(Categoria::ambiente_id.eq(ambiente_id))
        .with_count_where(Categoria::itens, Item::no_inventario())
        .order_by(Categoria::nome.asc())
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

pub async fn store(ambiente: Ambiente, Valid(input): Valid<NewCategoria>) -> laravel::Result<Redirect> {
    ensure_name_is_free(ambiente.id, &input.nome, None).await?;
    let cor = cor::normalize(input.cor)?;

    create!(Categoria {
        ambiente_id: ambiente.id,
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(Redirect::back().with("status", "Categoria criada."))
}

pub async fn update(mut categoria: Categoria, Valid(input): Valid<CategoriaChanges>) -> laravel::Result<Redirect> {
    ensure_name_is_free(categoria.ambiente_id, &input.nome, Some(categoria.id)).await?;
    let cor = cor::normalize(input.cor)?;

    update!(categoria {
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(Redirect::back().with("status", "Categoria atualizada."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, categoria: Categoria) -> laravel::Result<Redirect> {
    user.authorize(CategoriaPolicy::manage, &categoria).await?;

    categoria.delete().await?;

    Ok(Redirect::back().with("status", "Categoria excluída."))
}

async fn ensure_name_is_free(ambiente_id: u64, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Categoria::query().filter(Categoria::ambiente_id.eq(ambiente_id) & Categoria::nome.eq(nome));

    if let Some(id) = except {
        query = query.filter(Categoria::id.ne(id));
    }

    if query.exists().await? {
        invalid!(nome => "Já existe uma categoria com esse nome.");
    }

    Ok(())
}
