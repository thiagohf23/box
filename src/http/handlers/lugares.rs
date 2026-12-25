use laravel::auth::Authenticated;
use laravel::db;
use laravel::http::StatusCode;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::{ValidRequest, invalid};
use serde::Serialize;

use crate::models::{Ambiente, AmbientePolicy, Item, Lugar, LugarPolicy, Organizador, User};
use crate::support::{cor, toast};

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
    pub id: u64,
    pub nome: String,
    pub cor: Option<String>,
    pub itens_count: u64,
    pub organizadores: Vec<OrganizadorView>,
}

#[derive(Serialize)]
pub struct OrganizadorView {
    pub id: u64,
    pub nome: String,
    pub cor: Option<String>,
    pub itens_count: u64,
}

pub async fn index(
    Authenticated(user): Authenticated<User>,
    ambiente: Ambiente,
    request: Request,
) -> laravel::Result<Response> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let lugares = views(ambiente.id).await?;

    if request.wants_json() {
        return Ok(Json(lugares).into_response());
    }

    Ok(inertia::render("app/lugares/Index", props! { ambiente, lugares }).into_response())
}

pub async fn views(ambiente_id: u64) -> laravel::Result<Vec<LugarView>> {
    let lugares = Lugar::query()
        .filter(Lugar::ambiente_id.eq(ambiente_id))
        .with_count_where(Lugar::itens, Item::no_inventario())
        .order_by(db::raw!("lower(nome)").asc())
        .order_by(Lugar::id.asc())
        .get()
        .await?;
    let organizadores = Organizador::query()
        .filter(Organizador::ambiente_id.eq(ambiente_id))
        .with_count_where(Organizador::itens, Item::no_inventario())
        .order_by(db::raw!("lower(nome)").asc())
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

pub async fn store(ambiente: Ambiente, input: ValidRequest<NewLugar>) -> laravel::Result<Response> {
    let (input, request) = input.into_parts();
    ensure_name_is_free(ambiente.id, &input.nome, None).await?;
    let cor = cor::normalize(input.cor)?;

    let lugar = create!(Lugar {
        ambiente_id: ambiente.id,
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    if request.wants_json() {
        let view = LugarView {
            id: lugar.id,
            nome: lugar.nome,
            cor: lugar.cor,
            itens_count: 0,
            organizadores: Vec::new(),
        };
        return Ok((StatusCode::CREATED, Json(view)).into_response());
    }

    toast::flash("Lugar criado.")?;

    Ok(Redirect::back().with("status", "Lugar criado.").into_response())
}

pub async fn update(mut lugar: Lugar, Valid(input): Valid<LugarChanges>) -> laravel::Result<Redirect> {
    ensure_name_is_free(lugar.ambiente_id, &input.nome, Some(lugar.id)).await?;
    let cor = cor::normalize(input.cor)?;

    update!(lugar {
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    toast::flash("Lugar atualizado.")?;

    Ok(Redirect::back().with("status", "Lugar atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, lugar: Lugar) -> laravel::Result<Redirect> {
    user.authorize(LugarPolicy::manage, &lugar).await?;

    lugar.delete().await?;

    toast::flash("Lugar excluído.")?;

    Ok(Redirect::back().with("status", "Lugar excluído."))
}

async fn ensure_name_is_free(ambiente_id: u64, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Lugar::query()
        .filter(Lugar::ambiente_id.eq(ambiente_id))
        .filter(db::raw!("lower(nome) = lower({nome})"));

    if let Some(id) = except {
        query = query.filter(Lugar::id.ne(id));
    }

    if query.exists().await? {
        invalid!(nome => "Já existe um lugar com esse nome.");
    }

    Ok(())
}
