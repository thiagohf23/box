use laravel::auth::Auth;
use laravel::inertia::{self, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::session::Session;
use laravel::time::{Timestamp, ToSpan, ZonedDateTime};
use laravel::validation::invalid;
use serde::{Deserialize, Serialize};

use crate::http::handlers::{home, sessions};
use crate::models::User;
use crate::support::two_factor;

const PENDING: &str = "login.two_factor";

/// A login whose password was accepted and that still owes the second step.
#[derive(Serialize, Deserialize)]
struct Pending {
    user_id: u64,
    /// A password change or "sign out other devices" touches the user and cancels this login.
    user_updated_at: Timestamp,
    remember: bool,
    issued_at: ZonedDateTime,
}

pub fn begin(session: &Session, user: &User, remember: bool) {
    session.put(
        PENDING,
        Pending {
            user_id: user.id,
            user_updated_at: user.updated_at,
            remember,
            issued_at: laravel::now(),
        },
    );
}

fn pending(session: &Session) -> Option<Pending> {
    session
        .get::<Pending>(PENDING)
        .filter(|pending| pending.issued_at > laravel::now() - 5.minutes())
}

#[laravel::input]
#[validate(anyone)]
pub struct Code {
    #[validate(required.message("Informe o código."), max_length(64))]
    code: String,
}

pub async fn create(session: Session) -> Response {
    if pending(&session).is_none() {
        return redirect!(sessions::create).into_response();
    }

    inertia::render("auth/TwoFactor", props! {}).into_response()
}

pub async fn store(auth: Auth<User>, session: Session, Valid(input): Valid<Code>) -> laravel::Result<Redirect> {
    let Some(pending) = pending(&session) else {
        return Ok(redirect!(sessions::create));
    };

    let per_minute = format!("two-factor:{}", pending.user_id);
    let per_hour = format!("two-factor-hour:{}", pending.user_id);

    if rate_limit::attempt(&per_minute, Limit::per_minute(5)).await?.is_err()
        || rate_limit::attempt(&per_hour, Limit::per_hour(30)).await?.is_err()
    {
        invalid!(code => "Muitas tentativas. Aguarde antes de tentar de novo.");
    }

    if User::find_or_fail(pending.user_id).await?.updated_at != pending.user_updated_at {
        session.forget(PENDING);
        return Ok(redirect!(sessions::create));
    }

    let Some(user) = two_factor::consume(pending.user_id, input.code.trim()).await? else {
        invalid!(code => "Código inválido.");
    };

    session.forget(PENDING);
    auth.login(&user).remember(pending.remember).await?;

    Ok(Redirect::intended(home::show, ()))
}
