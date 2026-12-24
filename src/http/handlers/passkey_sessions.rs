use laravel::auth::Auth;
use laravel::model::update;
use laravel::prelude::*;
use laravel::session::Session;
use laravel::validation::invalid;
use webauthn_rs::prelude::{DiscoverableAuthentication, Passkey as Credential, PublicKeyCredential};

use crate::http::handlers::home;
use crate::http::handlers::passkey_session_options::AUTHENTICATION;
use crate::models::{Passkey, User};
use crate::support::webauthn;

const REFUSED: &str = "Não foi possível entrar com a passkey.";

#[laravel::input]
#[validate(anyone)]
pub struct Assertion {
    #[validate(required, max_length(8192))]
    credential: String,
}

pub async fn store(auth: Auth<User>, session: Session, Valid(input): Valid<Assertion>) -> laravel::Result<Redirect> {
    let state: Option<DiscoverableAuthentication> = webauthn::take(&session, AUTHENTICATION);
    let answer: Option<PublicKeyCredential> = serde_json::from_str(&input.credential).ok();

    let (Some(state), Some(answer)) = (state, answer) else {
        invalid!(passkey => REFUSED);
    };

    let Some(mut passkey) = Passkey::query()
        .filter(Passkey::credential_id.eq(&webauthn::credential_key(&answer.raw_id)?))
        .first()
        .await?
    else {
        invalid!(passkey => REFUSED);
    };

    let user = User::find_or_fail(passkey.user_id).await?;
    let mut credential: Credential = serde_json::from_str(&passkey.credential)?;
    let relying_party = webauthn::relying_party()?;

    let claims_this_user = relying_party
        .identify_discoverable_authentication(&answer)
        .is_ok_and(|(handle, _)| handle == webauthn::handle(&user));

    let Ok(result) = relying_party.finish_discoverable_authentication_v2(&answer, state, &credential) else {
        invalid!(passkey => REFUSED);
    };

    if !claims_this_user {
        invalid!(passkey => REFUSED);
    }

    credential.update_credential(&result);
    update!(passkey {
        credential: serde_json::to_string(&credential)?,
        last_used_at: laravel::now(),
    })
    .await?;

    auth.login(&user).await?;

    Ok(Redirect::intended(home::show, ()))
}
