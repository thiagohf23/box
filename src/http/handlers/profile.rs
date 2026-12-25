use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;
use laravel::session::Session;
use serde_json::json;

use crate::http::handlers::two_factor::SETUP;
use crate::models::{Passkey, User};
use crate::support::{toast, two_factor};

#[laravel::input]
#[validate(authenticated)]
pub struct ProfileChanges {
    #[validate(
        required.message("Informe seu nome."),
        max_length(120).message("Use no máximo 120 caracteres.")
    )]
    nome: String,
    #[validate(max_length(64).message("Fuso horário inválido."))]
    timezone: Option<String>,
}

pub async fn show(Authenticated(user): Authenticated<User>, session: Session) -> laravel::Result<Page> {
    let passkeys = Passkey::query()
        .filter(Passkey::user_id.eq(user.id))
        .latest(Passkey::created_at)
        .get()
        .await?;

    let enabled = user.two_factor_confirmed_at.is_some();
    // The secret leaves the server only while the setup still awaits its first code...
    let started_here = session.get::<bool>(SETUP).is_some();
    let setup = match two_factor::totp(&user)? {
        Some(totp) if !enabled && started_here => Some(json!({
            "qr": totp.to_qr_base64()?,
            "secret": user.two_factor_secret.as_deref(),
        })),
        _ => None,
    };
    let recovery_codes: Option<Vec<String>> = session.get("recovery_codes");

    Ok(inertia::render(
        "app/Profile",
        props! {
            passkeys,
            recovery_codes,
            two_factor => json!({ "enabled": enabled, "setup": setup }),
        },
    ))
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<ProfileChanges>,
) -> laravel::Result<Redirect> {
    let timezone = input.timezone.unwrap_or_else(|| user.timezone.clone());
    update!(user {
        name: &input.nome,
        timezone: &timezone,
    })
    .await?;

    toast::flash("Perfil atualizado.")?;

    Ok(Redirect::back().with("status", "Perfil atualizado."))
}
