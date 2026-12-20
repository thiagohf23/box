use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::{home, two_factor_challenges};
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(
        required.message("Informe o e-mail."),
        email.message("Informe um e-mail válido."),
    )]
    email: String,
    #[validate(required.message("Informe a senha."))]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("auth/Login", props! {})
}

// `attempt().throttle()` would do this too, but its messages are only in English...
pub async fn store(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let key = format!("login:{}|{}", login.email, login.request().ip());

    let ip_key = format!("login-ip:{}", login.request().ip());

    if rate_limit::attempt(&ip_key, Limit::per_minute(20)).await?.is_err()
        || rate_limit::attempt(&key, Limit::per_minute(5)).await?.is_err()
    {
        invalid!(email => "Muitas tentativas. Aguarde um minuto.");
    }

    let Some(user) = auth.validate(&login.email, &login.password).await? else {
        invalid!(email => "E-mail ou senha incorretos.");
    };

    rate_limit::clear(&key).await?;

    if user.two_factor_confirmed_at.is_some() {
        two_factor_challenges::begin(login.request().session()?, &user, login.remember);

        return Ok(redirect!(two_factor_challenges::create));
    }

    auth.login(&user).remember(login.remember).await?;

    Ok(Redirect::intended(home::show, ()))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia.clear_history();

    Ok(redirect!(create))
}
