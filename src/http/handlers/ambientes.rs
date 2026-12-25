use std::collections::HashMap;

use laravel::auth::Authenticated;
use laravel::db::{self, col};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;

use crate::http::handlers::itens;
use crate::models::{Ambiente, AmbientePolicy, Item, User};
use crate::support::{cor, lixeira, toast};

#[derive(Serialize)]
pub struct AmbienteResumo {
    pub id: u64,
    pub nome: String,
    pub tipo: String,
    pub cor: Option<String>,
    pub saldo: i64,
    pub itens_count: u64,
    pub alertas_bateria_count: u64,
    pub lixeira_count: u64,
}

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

pub async fn resumos_para(user: &User) -> laravel::Result<Vec<AmbienteResumo>> {
    let ambientes = Ambiente::accessible_to(user).await?;
    if ambientes.is_empty() {
        return Ok(Vec::new());
    }

    let ids: Vec<u64> = ambientes.iter().map(|ambiente| ambiente.id).collect();

    let itens_counts: HashMap<u64, i64> = db::table("itens")
        .select(("ambiente_id", col("id").count().alias("total")))
        .filter(col("ambiente_id").is_in(&ids) & col("deleted_at").is_null())
        .group_by(["ambiente_id"])
        .get::<(u64, i64)>()
        .await?
        .into_iter()
        .collect();

    let mut alertas_por_ambiente: HashMap<u64, u64> = HashMap::new();
    for item in Item::query()
        .filter(Item::ambiente_id.is_in(&ids) & Item::usa_bateria.eq(true) & Item::no_inventario())
        .get()
        .await?
    {
        if item.precisa_carregar() {
            *alertas_por_ambiente.entry(item.ambiente_id).or_default() += 1;
        }
    }

    let lixeira_counts: HashMap<u64, i64> = db::table("item_exclusoes")
        .join("itens", col("itens.id").eq(col("item_exclusoes.item_id")))
        .select(("itens.ambiente_id", col("item_exclusoes.id").count().alias("total")))
        .filter(col("itens.ambiente_id").is_in(&ids))
        .group_by(["itens.ambiente_id"])
        .get::<(u64, i64)>()
        .await?
        .into_iter()
        .collect();

    Ok(ambientes
        .into_iter()
        .map(|ambiente| {
            let id = ambiente.id;
            AmbienteResumo {
                id,
                nome: ambiente.nome,
                tipo: ambiente.tipo,
                cor: ambiente.cor,
                saldo: ambiente.saldo,
                itens_count: itens_counts.get(&id).copied().unwrap_or(0).max(0) as u64,
                alertas_bateria_count: alertas_por_ambiente.get(&id).copied().unwrap_or(0),
                lixeira_count: lixeira_counts.get(&id).copied().unwrap_or(0).max(0) as u64,
            }
        })
        .collect())
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let ambientes = resumos_para(&user).await?;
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
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<NewAmbiente>,
) -> laravel::Result<Redirect> {
    let ambiente = db::transaction(async |_| {
        ensure_name_is_free(&user, &input.nome, None).await?;
        let cor = cor::normalize(input.cor)?;

        let ambiente = create!(Ambiente {
            owner_id: user.id,
            nome: &input.nome,
            tipo: &input.tipo,
            cor: cor.as_deref(),
        })
        .await?;

        update!(user {
            ultimo_ambiente_id: ambiente.id
        })
        .await?;

        Ok(ambiente)
    })
    .await?;

    toast::flash("Ambiente criado.")?;

    Ok(redirect!(itens::index, &ambiente).with("status", "Ambiente criado."))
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

    toast::flash("Ambiente atualizado.")?;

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

    let message = "Ambiente na lixeira. Você tem 30 dias para restaurar.";
    toast::flash(message)?;

    Ok(redirect!(index).with("status", message))
}

async fn ensure_name_is_free(user: &User, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Ambiente::query()
        .filter(Ambiente::owner_id.eq(user.id))
        .filter(db::raw!("lower(nome) = lower({nome})"));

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
