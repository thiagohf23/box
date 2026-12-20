use app::models::User;
use app::support::two_factor;
use laravel::cache;
use laravel::model::{create, update};
use laravel::testing::prelude::*;

const PASSWORD: (&str, &str) = ("current_password", "senha-antiga-123");
const CREDENTIALS: [(&str, &str); 2] = [("email", "ana@example.com"), ("password", "senha-antiga-123")];

async fn ana() -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: "ana@example.com",
        password: "senha-antiga-123",
    })
    .await
}

async fn code_for(user: &User) -> laravel::Result<String> {
    let user = User::find_or_fail(user.id).await?;

    two_factor::current_code(&user)
}

async fn ana_with_two_factor(app: &Application) -> laravel::Result<User> {
    let user = ana().await?;

    let started = app.post("/app/perfil/2fa").acting_as(&user).form([PASSWORD]).await;
    started.assert_redirect();
    // `acting_as` keeps the model it receives, so reload it to carry the new secret...
    let user = User::find_or_fail(user.id).await?;
    let code = code_for(&user).await?;
    app.put("/app/perfil/2fa")
        .with_cookies_from(&started)
        .acting_as(&user)
        .from("/app/perfil")
        .form([("code", code.as_str())])
        .await
        .assert_valid(&["code"])
        .assert_redirect();
    app.post("/logout").await;

    // A code is accepted only once, so move on to the next one...
    app.travel(1.minutes());

    User::find_or_fail(user.id).await
}

#[laravel::test]
async fn enabling_requires_the_password_and_a_valid_code(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.post("/app/perfil/2fa")
        .acting_as(&user)
        .from("/app/perfil")
        .form([("current_password", "errada")])
        .await
        .assert_redirect_back_with_errors(&["current_password"]);

    app.post("/app/perfil/2fa")
        .acting_as(&user)
        .form([PASSWORD])
        .await
        .assert_redirect();
    app.put("/app/perfil/2fa")
        .acting_as(&user)
        .from("/app/perfil")
        .form([("code", "000000x")])
        .await
        .assert_redirect_back_with_errors(&["code"]);

    assert!(User::find_or_fail(user.id).await?.two_factor_confirmed_at.is_none());

    Ok(())
}

#[laravel::test]
async fn the_password_alone_no_longer_logs_in(app: Application) -> laravel::Result<()> {
    let user = ana_with_two_factor(&app).await?;

    let first = app.post("/login").form(CREDENTIALS).await;
    first.assert_redirect_to("/login/2fa").assert_guest();

    let code = code_for(&user).await?;
    app.post("/login/2fa")
        .with_cookies_from(&first)
        .form([("code", code.as_str())])
        .await
        .assert_redirect_to("/app")
        .assert_authenticated_as(&user);

    let again = app.post("/login").form(CREDENTIALS).await;
    app.post("/login/2fa")
        .with_cookies_from(&again)
        .from("/login/2fa")
        .form([("code", code.as_str())])
        .await
        .assert_redirect_back_with_errors(&["code"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn a_recovery_code_works_once(app: Application) -> laravel::Result<()> {
    let user = ana_with_two_factor(&app).await?;
    let recovery = user.two_factor_recovery_codes.as_ref().unwrap()[0].clone();

    let first = app.post("/login").form(CREDENTIALS).await;
    app.post("/login/2fa")
        .with_cookies_from(&first)
        .form([("code", recovery.as_str())])
        .await
        .assert_authenticated_as(&user);

    let again = app.post("/login").form(CREDENTIALS).await;
    app.post("/login/2fa")
        .with_cookies_from(&again)
        .from("/login/2fa")
        .form([("code", recovery.as_str())])
        .await
        .assert_redirect_back_with_errors(&["code"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn codes_cannot_be_guessed_without_limit(app: Application) -> laravel::Result<()> {
    let user = ana_with_two_factor(&app).await?;
    let first = app.post("/login").form(CREDENTIALS).await;

    for _ in 0..5 {
        app.post("/login/2fa")
            .with_cookies_from(&first)
            .from("/login/2fa")
            .form([("code", "nada")])
            .await
            .assert_redirect_back_with_errors(&["code"]);
    }

    let code = code_for(&user).await?;
    app.post("/login/2fa")
        .with_cookies_from(&first)
        .from("/login/2fa")
        .form([("code", code.as_str())])
        .await
        .assert_redirect_back_with_errors(&["code"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn the_code_page_requires_the_password_step(app: Application) {
    app.get("/login/2fa").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn disabling_requires_the_password(app: Application) -> laravel::Result<()> {
    let user = ana_with_two_factor(&app).await?;

    app.delete("/app/perfil/2fa")
        .acting_as(&user)
        .form([PASSWORD])
        .await
        .assert_redirect();
    app.post("/logout").await;

    app.post("/login")
        .form(CREDENTIALS)
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn the_setup_secret_is_shown_only_to_the_session_that_asked(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    let started = app.post("/app/perfil/2fa").acting_as(&user).form([PASSWORD]).await;
    let user = User::find_or_fail(user.id).await?;
    let secret = user.two_factor_secret.as_ref().unwrap().to_string();

    app.get("/app/perfil")
        .with_cookies_from(&started)
        .acting_as(&user)
        .await
        .assert_see(&secret);
    app.get("/app/perfil").acting_as(&user).await.assert_dont_see(&secret);

    let code = code_for(&user).await?;
    app.put("/app/perfil/2fa")
        .acting_as(&user)
        .from("/app/perfil")
        .form([("code", code.as_str())])
        .await
        .assert_redirect_back_with_errors(&["code"]);

    Ok(())
}

#[laravel::test]
async fn a_password_change_cancels_a_pending_login(app: Application) -> laravel::Result<()> {
    let mut user = ana_with_two_factor(&app).await?;
    let first = app.post("/login").form(CREDENTIALS).await;

    app.travel(1.seconds());
    update!(user {
        password: "senha-nova-456"
    })
    .await?;

    let code = code_for(&user).await?;
    app.post("/login/2fa")
        .with_cookies_from(&first)
        .form([("code", code.as_str())])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn a_code_is_not_accepted_while_another_request_checks_it(app: Application) -> laravel::Result<()> {
    let user = ana_with_two_factor(&app).await?;
    let first = app.post("/login").form(CREDENTIALS).await;

    let lock = cache::lock(&two_factor::lock_name(user.id), 10.seconds())?;
    assert!(lock.acquire().await?);

    let code = code_for(&user).await?;
    app.post("/login/2fa")
        .with_cookies_from(&first)
        .from("/login/2fa")
        .form([("code", code.as_str())])
        .await
        .assert_redirect_back_with_errors(&["code"])
        .assert_guest();

    Ok(())
}
