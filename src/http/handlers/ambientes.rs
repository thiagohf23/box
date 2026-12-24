use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::{Ambiente, AmbientePolicy, Item, User};
use crate::support::{cor, foto};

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

    Ok(inertia::render("app/ambientes/Index", props! { ambientes }))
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
    ensure_name_is_free(&user, &input.nome, None).await?;
    let cor = cor::normalize(input.cor)?;

    let ambiente = create!(Ambiente {
        owner_id: user.id,
        nome: &input.nome,
        tipo: &input.tipo,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(redirect!(show, &ambiente).with("status", "Ambiente criado."))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut ambiente: Ambiente,
    Valid(input): Valid<AmbienteChanges>,
) -> laravel::Result<Redirect> {
    ensure_name_is_free(&user, &input.nome, Some(ambiente.id)).await?;
    let cor = cor::normalize(input.cor)?;

    update!(ambiente {
        nome: &input.nome,
        tipo: &input.tipo,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(redirect!(show, &ambiente).with("status", "Ambiente atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Redirect> {
    user.authorize(AmbientePolicy::delete, &ambiente).await?;

    let fotos = Item::query()
        .filter(Item::ambiente_id.eq(ambiente.id))
        .pluck(Item::foto)
        .await?;

    ambiente.delete().await?;
    foto::discard(fotos.into_iter().flatten()).await;

    Ok(redirect!(index).with("status", "Ambiente excluído."))
}

async fn ensure_name_is_free(user: &User, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Ambiente::query().filter(Ambiente::owner_id.eq(user.id) & Ambiente::nome.eq(nome));

    if let Some(id) = except {
        query = query.filter(Ambiente::id.ne(id));
    }

    if query.exists().await? {
        invalid!(nome => "Você já tem um Ambiente com esse nome.");
    }

    Ok(())
}
