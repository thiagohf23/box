use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::http::Json;
use laravel::prelude::*;
use laravel::session::Session;
use webauthn_rs::prelude::{CreationChallengeResponse, Passkey as Credential};
use webauthn_rs_proto::ResidentKeyRequirement;

use crate::models::{Passkey, User};
use crate::support::webauthn;

pub const REGISTRATION: &str = "passkey.registration";

#[laravel::input]
#[validate(authenticated)]
pub struct Confirmation {
    #[validate(
        required.message("Informe a senha."),
        current_password.message("A senha está incorreta."),
    )]
    current_password: Password,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    session: Session,
    Valid(_): Valid<Confirmation>,
) -> laravel::Result<Json<CreationChallengeResponse>> {
    let registered = Passkey::query()
        .filter(Passkey::user_id.eq(user.id))
        .get()
        .await?
        .iter()
        .map(|passkey| serde_json::from_str::<Credential>(&passkey.credential).map(|c| c.cred_id().clone()))
        .collect::<Result<Vec<_>, _>>()?;

    let (mut options, state) = webauthn::relying_party()?.start_passkey_registration(
        webauthn::handle(&user),
        &user.email,
        &user.name,
        Some(registered),
    )?;

    // Logging in without typing the email needs a key the authenticator can find by itself...
    if let Some(selection) = options.public_key.authenticator_selection.as_mut() {
        selection.resident_key = Some(ResidentKeyRequirement::Required);
        selection.require_resident_key = true;
    }

    webauthn::remember(&session, REGISTRATION, state);

    Ok(Json(options))
}
