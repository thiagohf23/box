use laravel::http::Json;
use laravel::session::Session;
use webauthn_rs::prelude::RequestChallengeResponse;

use crate::support::webauthn;

pub const AUTHENTICATION: &str = "passkey.authentication";

pub async fn store(session: Session) -> laravel::Result<Json<RequestChallengeResponse>> {
    let (mut options, state) = webauthn::relying_party()?.start_discoverable_authentication()?;

    // The library defaults to autofill mediation, but this is asked from a button...
    options.mediation = None;

    webauthn::remember(&session, AUTHENTICATION, state);

    Ok(Json(options))
}
