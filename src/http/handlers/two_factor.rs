use laravel::auth::{Auth, Authenticated};
use laravel::hash::Password;
use laravel::model::update;
use laravel::prelude::*;
use laravel::session::Session;
use laravel::time::Timestamp;
use laravel::validation::invalid;

use crate::models::User;
use crate::support::two_factor;

/// Marks the session that proved the password, the only one that may see and confirm the secret.
pub const SETUP: &str = "two_factor.setup";

#[laravel::input]
#[validate(authenticated)]
pub struct Confirmation {
    #[validate(
        required.message("Informe a senha."),
        current_password.message("A senha está incorreta."),
    )]
    current_password: Password,
}

#[laravel::input]
#[validate(authenticated)]
pub struct FirstCode {
    #[validate(required.message("Informe o código."))]
    code: String,
}

pub async fn store(
    auth: Auth<User>,
    Authenticated(user): Authenticated<User>,
    session: Session,
    Valid(input): Valid<Confirmation>,
) -> laravel::Result<Redirect> {
    if user.two_factor_confirmed_at.is_some() {
        return Ok(Redirect::back());
    }

    // Sessions opened before the second factor existed must not outlive it...
    auth.update_password(&input.current_password).await?;

    let mut user = User::find_or_fail(user.id).await?;
    update!(user {
        two_factor_secret: two_factor::generate_secret(),
        two_factor_last_step: None::<i64>,
    })
    .await?;
    session.put(SETUP, true);

    Ok(Redirect::back())
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    session: Session,
    Valid(input): Valid<FirstCode>,
) -> laravel::Result<Redirect> {
    if session.get::<bool>(SETUP).is_none() {
        invalid!(code => "Recomece a ativação informando a senha.");
    }

    if user.two_factor_confirmed_at.is_some() || !two_factor::accept_code(&mut user, input.code.trim()).await? {
        invalid!(code => "Código inválido.");
    }

    let codes = two_factor::recovery_codes();

    update!(user {
        two_factor_confirmed_at: laravel::now(),
        two_factor_recovery_codes: codes.clone(),
    })
    .await?;

    session.forget(SETUP);

    Ok(Redirect::back().with("recovery_codes", codes))
}

pub async fn destroy(
    Authenticated(mut user): Authenticated<User>,
    Valid(_): Valid<Confirmation>,
) -> laravel::Result<Redirect> {
    update!(user {
        two_factor_secret: None::<String>,
        two_factor_recovery_codes: None::<Vec<String>>,
        two_factor_confirmed_at: None::<Timestamp>,
        two_factor_last_step: None::<i64>,
    })
    .await?;

    Ok(Redirect::back().with("status", "Verificação em duas etapas desativada."))
}
