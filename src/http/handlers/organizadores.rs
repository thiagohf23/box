use laravel::auth::Authenticated;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::{Lugar, LugarPolicy, Organizador, OrganizadorPolicy, User};
use crate::support::cor;

#[laravel::input]
#[validate(authorize(LugarPolicy::manage, route))]
pub struct NewOrganizador {
    #[validate(
        required.message("Dê um nome ao organizador."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    cor: Option<String>,
}

#[laravel::input]
#[validate(authorize(OrganizadorPolicy::manage, route))]
pub struct OrganizadorChanges {
    #[validate(
        required.message("Dê um nome ao organizador."),
        max_length(60).message("Use no máximo 60 caracteres.")
    )]
    nome: String,
    cor: Option<String>,
}

pub async fn store(lugar: Lugar, Valid(input): Valid<NewOrganizador>) -> laravel::Result<Redirect> {
    ensure_name_is_free(lugar.id, &input.nome, None).await?;
    let cor = cor::normalize(input.cor)?;

    create!(Organizador {
        ambiente_id: lugar.ambiente_id,
        lugar_id: lugar.id,
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(Redirect::back().with("status", "Organizador criado."))
}

pub async fn update(
    mut organizador: Organizador,
    Valid(input): Valid<OrganizadorChanges>,
) -> laravel::Result<Redirect> {
    ensure_name_is_free(organizador.lugar_id, &input.nome, Some(organizador.id)).await?;
    let cor = cor::normalize(input.cor)?;

    update!(organizador {
        nome: &input.nome,
        cor: cor.as_deref(),
    })
    .await?;

    Ok(Redirect::back().with("status", "Organizador atualizado."))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, organizador: Organizador) -> laravel::Result<Redirect> {
    user.authorize(OrganizadorPolicy::manage, &organizador).await?;

    organizador.delete().await?;

    Ok(Redirect::back().with("status", "Organizador excluído."))
}

async fn ensure_name_is_free(lugar_id: u64, nome: &str, except: Option<u64>) -> laravel::Result<()> {
    let mut query = Organizador::query().filter(Organizador::lugar_id.eq(lugar_id) & Organizador::nome.eq(nome));

    if let Some(id) = except {
        query = query.filter(Organizador::id.ne(id));
    }

    if query.exists().await? {
        invalid!(nome => "Já existe um organizador com esse nome neste lugar.");
    }

    Ok(())
}
