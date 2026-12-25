use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Ambiente, AmbientePolicy, User};
use crate::support::{cor, lixeira};

#[derive(Serialize)]
struct AmbienteExcluido {
    id: u64,
    nome: String,
    cor: Option<String>,
    excluido_em: Timestamp,
    dias_restantes: i64,
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewAmbiente {
    #[validate(
        required.message("Dê um nome ao Ambiente."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    #[validate(
        required.message("Informe o tipo do Ambiente."),
        max_length(40).message("Use no máximo 40 caracteres.")
    )]
    tipo: String,
    cor: Option<String>,
}

#[laravel::input]
#[validate(authorize(AmbientePolicy::update, route))]
pub struct AmbienteChanges {
    #[validate(
        required.message("Dê um nome ao Ambiente."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    #[validate(
        required.message("Informe o tipo do Ambiente."),
        max_length(40).message("Use no máximo 40 caracteres.")
    )]
    tipo: String,
    cor: Option<String>,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let ambientes = Ambiente::accessible_to(&user).await?;
    let excluidos: Vec<_> = Ambiente::query()
        .filter(Ambiente::owner_id.eq(user.id) & Ambiente::deleted_at.is_not_null())
        .order_by(Ambiente::deleted_at.desc())
        .order_by(Ambiente::id.desc())
        .get()
        .await?
        .into_iter()
        .filter_map(|ambiente| {
            let excluido_em = ambiente.deleted_at?;
            Some(AmbienteExcluido {
                id: ambiente.id,
                nome: ambiente.nome,
                cor: ambiente.cor,
                excluido_em,
                dias_restantes: lixeira::dias_restantes(excluido_em),
            })
        })
        .collect();

    Ok(inertia::render("app/ambientes/Index", props! { ambientes, excluidos }))
}

pub async fn show(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;
    let is_owner = ambiente.owner_id == user.id;

    Ok(inertia::render("app/ambientes/Show", props! { ambiente, is_owner }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewAmbiente>,
) -> laravel::Result<Redirect> {
    let ambiente = db::transaction(async |_| {
        ensure_name_is_free(&user, &input.nome, None).await?;
        let cor = cor::normalize(input.cor)?;

        create!(Ambiente {
            owner_id: user.id,
            nome: &input.nome,
            tipo: &input.tipo,
            cor: cor.as_deref(),
        })
        .await
    })
    .await?;

    Ok(redirect!(show, &ambiente).with("status", "Ambiente criado."))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    ambiente: Ambiente,
    Valid(input): Valid<AmbienteChanges>,
) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let mut ambiente = Ambiente::find_or_fail(ambiente.id).await?;
        user.authorize(AmbientePolicy::update, &ambiente).await?;
        ensure_name_is_free(&user, &input.nome, Some(ambiente.id)).await?;
        let cor = cor::normalize(input.cor)?;

        update!(ambiente {
            nome: &input.nome,
            tipo: &input.tipo,
            cor: cor.as_deref(),
        })
        .await?;
        Ok(())
    })
    .await?;

    Ok(redirect!(show, &ambiente).with("status", "Ambiente atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Redirect> {
    user.authorize(AmbientePolicy::delete, &ambiente).await?;

    let ativo = Ambiente::query().filter(Ambiente::id.eq(ambiente.id) & Ambiente::ativo());
    if update!(ativo {
        deleted_at: laravel::now()
    })
    .await?
        == 0
    {
        return Err(laravel::abort(404));
    }

    Ok(redirect!(index).with("status", "Ambiente na lixeira. Você tem 30 dias para restaurar."))
}

async fn ensure_name_is_free(user: &User, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Ambiente::query().filter(Ambiente::owner_id.eq(user.id) & Ambiente::nome.eq(nome));

    if let Some(id) = except {
        query = query.filter(Ambiente::id.ne(id));
    }

    if let Some(ambiente) = query.first().await? {
        if ambiente.deleted_at.is_some() {
            invalid!(nome => "Há um Ambiente com esse nome na lixeira. Restaure ou apague de vez.");
        }

        invalid!(nome => "Você já tem um Ambiente com esse nome.");
    }

    Ok(())
}
