use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::model::create;
use laravel::prelude::*;
use laravel::session::Session;
use laravel::validation::invalid;
use webauthn_rs::prelude::{PasskeyRegistration, RegisterPublicKeyCredential};

use crate::http::handlers::passkey_options::REGISTRATION;
use crate::models::{Passkey, User};
use crate::support::webauthn;

#[laravel::input]
#[validate(authenticated)]
pub struct NewPasskey {
    #[validate(
        required.message("Dê um nome para a passkey."),
        max_length(60).message("Use no máximo 60 caracteres."),
    )]
    name: String,
    #[validate(required, max_length(8192))]
    credential: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct Removal {
    #[validate(
        required.message("Informe a senha."),
        current_password.message("A senha está incorreta."),
    )]
    password: Password,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    session: Session,
    Valid(input): Valid<NewPasskey>,
) -> laravel::Result<Redirect> {
    let state: Option<PasskeyRegistration> = webauthn::take(&session, REGISTRATION);
    let answer: Option<RegisterPublicKeyCredential> = serde_json::from_str(&input.credential).ok();

    let (Some(state), Some(answer)) = (state, answer) else {
        invalid!(credential => "Não foi possível cadastrar a passkey. Tente de novo.");
    };

    let Ok(credential) = webauthn::relying_party()?.finish_passkey_registration(&answer, &state) else {
        invalid!(credential => "Não foi possível cadastrar a passkey. Tente de novo.");
    };

    let credential_id = webauthn::credential_key(credential.cred_id())?;
    let taken = Passkey::query()
        .filter(Passkey::credential_id.eq(&credential_id))
        .exists()
        .await?;

    if taken {
        invalid!(credential => "Esta passkey já está cadastrada.");
    }

    create!(Passkey {
        user_id: user.id,
        name: &input.name,
        credential_id: credential_id,
        credential: serde_json::to_string(&credential)?,
    })
    .await?;

    Ok(Redirect::back().with("status", "Passkey cadastrada."))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    Params(id): Params<u64>,
    Valid(_): Valid<Removal>,
) -> laravel::Result<Redirect> {
    let passkey = Passkey::query()
        .filter(Passkey::id.eq(id) & Passkey::user_id.eq(user.id))
        .first_or_fail()
        .await?;

    passkey.delete().await?;

    Ok(Redirect::back().with("status", "Passkey removida."))
}
