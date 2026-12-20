use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::{
    home, other_sessions, passkey_options, passkey_session_options, passkey_sessions, passkeys, passwords, profile,
    sessions, welcome,
};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/", welcome::show);
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
        route
            .post("/login/passkey/opcoes", passkey_session_options::store)
            .middleware(passkey_attempts());
        route
            .post("/login/passkey", passkey_sessions::store)
            .middleware(passkey_attempts());
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/app", home::show);
        route.get("/app/perfil", profile::show);
        // Both ask for the current password, so a stolen session could guess it...
        route
            .put("/app/perfil/senha", passwords::update)
            .middleware(password_guesses());
        route
            .delete("/app/perfil/sessoes", other_sessions::destroy)
            .middleware(password_guesses());
        route
            .post("/app/perfil/passkeys/opcoes", passkey_options::store)
            .middleware(password_guesses());
        route.post("/app/perfil/passkeys", passkeys::store);
        route.delete("/app/perfil/passkeys/{passkey}", passkeys::destroy);
        route.post("/logout", sessions::destroy);
    });

    route.fallback(async || laravel::abort(404));
}

fn password_guesses() -> Throttle {
    Throttle::per_minute(6).bucket("password")
}

fn passkey_attempts() -> Throttle {
    Throttle::per_minute(20).bucket("passkey")
}
