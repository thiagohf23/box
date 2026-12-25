use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::http::handlers::{ambientes, itens};
use crate::models::{Ambiente, User};

#[laravel::auth::page(home)]
pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let disponiveis = Ambiente::accessible_to(&user).await?;

    if let Some(ultimo_id) = user.ultimo_ambiente_id
        && disponiveis.iter().any(|ambiente| ambiente.id == ultimo_id)
    {
        return Ok(redirect!(itens::index, ambiente = ultimo_id));
    }

    if disponiveis.len() == 1 {
        return Ok(redirect!(itens::index, ambiente = disponiveis[0].id));
    }

    Ok(redirect!(ambientes::index))
}
