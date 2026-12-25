use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Ambiente, AmbientePolicy, Item, Lugar, LugarPolicy, Organizador, User};
use crate::support::cor;

#[laravel::input]
#[validate(authorize(AmbientePolicy::view, route))]
pub struct NewLugar {
    #[validate(
        required.message("Dê um nome ao lugar."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    cor: Option<String>,
}

#[laravel::input]
#[validate(authorize(LugarPolicy::manage, route))]
pub struct LugarChanges {
    #[validate(
        required.message("Dê um nome ao lugar."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    cor: Option<String>,
}

#[derive(Serialize)]
pub struct LugarView {
    id: u64,
    nome: String,
    cor: Option<String>,
    itens_count: u64,
    organizadores: Vec<OrganizadorView>,
}

#[derive(Serialize)]
pub struct OrganizadorView {
    id: u64,
    nome: String,
    cor: Option<String>,
    itens_count: u64,
}

pub async fn index(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let lugares = views(ambiente.id).await?;

    Ok(inertia::render("app/lugares/Index", props! { ambiente, lugares }))
}

pub async fn views(ambiente_id: u64) -> laravel::Result<Vec<LugarView>> {
    let lugares = Lugar::query()
        .filter(Lugar::ambiente_id.eq(ambiente_id))
        .with_count_where(Lugar::itens, Item::no_inventario())
        .order_by(Lugar::nome.asc())
        .order_by(Lugar::id.asc())
        .get()
        .await?;
    let organizadores = Organizador::query()
        .filter(Organizador::ambiente_id.eq(ambiente_id))
        .with_count_where(Organizador::itens, Item::no_inventario())
        .order_by(Organizador::nome.asc())
        .order_by(Organizador::id.asc())
        .get()
        .await?;

    let lugares: Vec<LugarView> = lugares
        .into_iter()
        .map(|lugar| LugarView {
            id: lugar.id,
            nome: lugar.nome.clone(),
            cor: lugar.cor.clone(),
            itens_count: lugar.itens.count(),
            organizadores: organizadores
                .iter()
                .filter(|organizador| organizador.lugar_id == lugar.id)
                .map(|organizador| OrganizadorView {
                    id: organizador.id,
                    nome: organizador.nome.clone(),
                    cor: organizador.cor.clone(),
                    itens_count: organizador.itens.count(),
                })
                .collect(),
        })
        .collect();

    Ok(lugares)
}

pub async fn store(ambiente: Ambiente, Valid(input): Valid<NewLugar>) -> laravel::Result<Redirect> {
    ensure_name_is_free(ambiente.id, &input.nome, None).await?;
    let cor = cor::normalize(input.cor)?;

    create!(Lugar {
        ambiente_id: ambiente.id,
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(Redirect::back().with("status", "Lugar criado."))
}

pub async fn update(mut lugar: Lugar, Valid(input): Valid<LugarChanges>) -> laravel::Result<Redirect> {
    ensure_name_is_free(lugar.ambiente_id, &input.nome, Some(lugar.id)).await?;
    let cor = cor::normalize(input.cor)?;

    update!(lugar {
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(Redirect::back().with("status", "Lugar atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, lugar: Lugar) -> laravel::Result<Redirect> {
    user.authorize(LugarPolicy::manage, &lugar).await?;

    lugar.delete().await?;

    Ok(Redirect::back().with("status", "Lugar excluído."))
}

async fn ensure_name_is_free(ambiente_id: u64, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Lugar::query().filter(Lugar::ambiente_id.eq(ambiente_id) & Lugar::nome.eq(nome));

    if let Some(id) = except {
        query = query.filter(Lugar::id.ne(id));
    }

    if query.exists().await? {
        invalid!(nome => "Já existe um lugar com esse nome.");
    }

    Ok(())
}
