use laravel::session::Session;
use laravel::time::{ToSpan, ZonedDateTime};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use webauthn_rs::prelude::Url;
use webauthn_rs::{Webauthn, WebauthnBuilder};

use crate::models::User;

/// Passkeys are bound to the domain in `APP_URL`, so the browser must use that same address.
pub fn relying_party() -> laravel::Result<Webauthn> {
    let origin = Url::parse(&laravel::config().app.url)?;
    let domain = origin.domain().unwrap_or("localhost");

    Ok(WebauthnBuilder::new(domain, &origin)?.rp_name("box").build()?)
}

pub fn handle(user: &User) -> Uuid {
    Uuid::from_u128(u128::from(user.id))
}

/// The text form of a credential id. It must come from verified bytes, not from the browser's `id` field.
pub fn credential_key(id: &impl Serialize) -> laravel::Result<String> {
    let encoded = serde_json::to_string(id)?;

    Ok(encoded.trim_matches('"').to_string())
}

#[derive(Serialize, Deserialize)]
struct Challenge<T> {
    state: T,
    issued_at: ZonedDateTime,
}

pub fn remember<T: Serialize>(session: &Session, key: &str, state: T) {
    session.put(
        key,
        Challenge {
            state,
            issued_at: laravel::now(),
        },
    );
}

/// Each challenge answers a single request, within five minutes.
pub fn take<T: DeserializeOwned>(session: &Session, key: &str) -> Option<T> {
    let challenge: Challenge<T> = session.pull(key)?;

    (challenge.issued_at > laravel::now() - 5.minutes()).then_some(challenge.state)
}
