use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::{LimitUploads, Throttle};
use laravel::prelude::*;

use crate::http::handlers::{
    ambiente_exportacoes, ambiente_restauracoes, ambientes, ambientes_excluidos, busca, categorias, home,
    item_anexo_capas, item_anexos, item_cargas, item_exclusoes, item_fotos, item_movimentacoes, item_quantidades,
    item_restauracoes, item_usos, itens, lixeiras, lugares, organizador_movimentacoes, organizadores, other_sessions,
    passkey_options, passkey_session_options, passkey_sessions, passkeys, passwords, profile, sessions, two_factor,
    two_factor_challenges, welcome,
};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/", welcome::show);
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
        route.get("/login/2fa", two_factor_challenges::create);
        route.post("/login/2fa", two_factor_challenges::store);
        route
            .post("/login/passkey/opcoes", passkey_session_options::store)
            .middleware(passkey_attempts());
        route
            .post("/login/passkey", passkey_sessions::store)
            .middleware(passkey_attempts());
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/app", home::show);
        route.get("/app/busca", busca::index);
        route.get("/app/ambientes", ambientes::index);
        route.post("/app/ambientes", ambientes::store);
        route.get("/app/ambientes/{ambiente}", ambientes::show);
        route.put("/app/ambientes/{ambiente}", ambientes::update);
        route.delete("/app/ambientes/{ambiente}", ambientes::destroy);
        route.get("/app/ambientes/{ambiente}/exportacao", ambiente_exportacoes::show);
        route.post("/app/ambientes/{ambiente}/restauracao", ambiente_restauracoes::store);
        route.delete("/app/ambientes-excluidos/{ambiente}", ambientes_excluidos::destroy);
        route.get("/app/ambientes/{ambiente}/itens", itens::index);
        route.post("/app/ambientes/{ambiente}/itens", itens::store);
        route.get("/app/ambientes/{ambiente}/lixeira", lixeiras::show);
        route.delete("/app/ambientes/{ambiente}/lixeira", lixeiras::destroy);
        route.get("/app/ambientes/{ambiente}/lugares", lugares::index);
        route.post("/app/ambientes/{ambiente}/lugares", lugares::store);
        route.put("/app/lugares/{lugar}", lugares::update);
        route.delete("/app/lugares/{lugar}", lugares::destroy);
        route.post("/app/lugares/{lugar}/organizadores", organizadores::store);
        route.put("/app/organizadores/{organizador}", organizadores::update);
        route.post(
            "/app/organizadores/{organizador}/movimentacao",
            organizador_movimentacoes::store,
        );
        route.delete("/app/organizadores/{organizador}", organizadores::destroy);
        route.get("/app/ambientes/{ambiente}/categorias", categorias::index);
        route.post("/app/ambientes/{ambiente}/categorias", categorias::store);
        route.put("/app/categorias/{categoria}", categorias::update);
        route.delete("/app/categorias/{categoria}", categorias::destroy);
        route.get("/app/itens/{item}", itens::show);
        route.get("/app/itens/{item}/editar", itens::edit);
        route.put("/app/itens/{item}", itens::update);
        route.delete("/app/itens/{item}", itens::destroy);
        route.get("/app/itens/{item}/foto", item_fotos::show);
        route.get("/app/itens/{item}/anexos", item_anexos::index);
        route
            .post("/app/itens/{item}/anexos", item_anexos::store)
            .middleware(LimitUploads::megabytes(16));
        route.get("/app/anexos/{item_anexo}", item_anexos::show);
        route.delete("/app/anexos/{item_anexo}", item_anexos::destroy);
        route.post("/app/anexos/{item_anexo}/capa", item_anexo_capas::store);
        route.put("/app/itens/{item}/quantidade", item_quantidades::update);
        route.post("/app/itens/{item}/movimentacao", item_movimentacoes::store);
        route.post("/app/itens/{item}/carga", item_cargas::store);
        route.post("/app/itens/{item}/uso", item_usos::store);
        route.post("/app/exclusoes/{item_exclusao}/restauracao", item_restauracoes::store);
        route.delete("/app/exclusoes/{item_exclusao}", item_exclusoes::destroy);
        route.get("/app/perfil", profile::show);
        route.put("/app/perfil", profile::update);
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
        route
            .delete("/app/perfil/passkeys/{passkey}", passkeys::destroy)
            .middleware(password_guesses());
        route
            .post("/app/perfil/2fa", two_factor::store)
            .middleware(password_guesses());
        route
            .put("/app/perfil/2fa", two_factor::update)
            .middleware(code_guesses());
        route
            .delete("/app/perfil/2fa", two_factor::destroy)
            .middleware(password_guesses());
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

fn code_guesses() -> Throttle {
    Throttle::per_minute(10).bucket("two-factor-setup")
}
