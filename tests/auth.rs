use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

async fn ana() -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: "ana@example.com",
        password: "senha-antiga-123",
    })
    .await
}

const WRONG: [(&str, &str); 2] = [("email", "ana@example.com"), ("password", "errada")];
const RIGHT: [(&str, &str); 2] = [("email", "ANA@example.com"), ("password", "senha-antiga-123")];

#[laravel::test]
async fn guests_are_sent_to_the_login_page(app: Application) {
    app.get("/login").await.assert_ok();
    app.get("/app").await.assert_redirect_to("/login");
    app.get("/app/perfil").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn a_user_logs_in_with_email_and_password(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.post("/login")
        .form(RIGHT)
        .await
        .assert_redirect_to("/app")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn a_wrong_password_does_not_log_in(app: Application) -> laravel::Result<()> {
    ana().await?;

    app.post("/login")
        .from("/login")
        .form(WRONG)
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn the_sixth_attempt_in_a_minute_is_refused(app: Application) -> laravel::Result<()> {
    ana().await?;

    for _ in 0..5 {
        app.post("/login").from("/login").form(WRONG).await.assert_redirect();
    }

    app.post("/login").from("/login").form(RIGHT).await.assert_guest();

    Ok(())
}

#[laravel::test]
async fn the_login_limit_lifts_after_a_minute(app: Application) -> laravel::Result<()> {
    ana().await?;

    for _ in 0..5 {
        app.post("/login").from("/login").form(WRONG).await.assert_redirect();
    }

    app.post("/login").from("/login").form(RIGHT).await.assert_guest();

    app.travel(61.seconds());

    app.post("/login")
        .from("/login")
        .form(RIGHT)
        .await
        .assert_redirect_to("/app");

    Ok(())
}

#[laravel::test]
async fn logged_in_users_skip_the_guest_pages(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.get("/").acting_as(&user).await.assert_redirect_to("/app");
    app.get("/login").acting_as(&user).await.assert_redirect_to("/app");
    app.get("/app")
        .acting_as(&user)
        .await
        .assert_redirect_to("/app/ambientes");
    app.get("/app/perfil").acting_as(&user).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn a_user_logs_out(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.post("/logout")
        .acting_as(&user)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn changing_the_password_requires_the_current_one(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.put("/app/perfil/senha")
        .acting_as(&user)
        .from("/app/perfil")
        .form([
            ("current_password", "errada"),
            ("password", "senha-nova-456"),
            ("password_confirmation", "senha-nova-456"),
        ])
        .await
        .assert_redirect_back_with_errors(&["current_password"]);

    Ok(())
}

#[laravel::test]
async fn a_user_changes_the_password(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.put("/app/perfil/senha")
        .acting_as(&user)
        .from("/app/perfil")
        .form([
            ("current_password", "senha-antiga-123"),
            ("password", "senha-nova-456"),
            ("password_confirmation", "senha-nova-456"),
        ])
        .await
        .assert_redirect_to("/app/perfil");

    app.post("/logout").await;
    app.post("/login")
        .form([("email", "ana@example.com"), ("password", "senha-nova-456")])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn leaving_other_devices_requires_the_password(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    app.delete("/app/perfil/sessoes")
        .acting_as(&user)
        .from("/app/perfil")
        .form([("password", "errada")])
        .await
        .assert_redirect_back_with_errors(&["password"]);

    app.delete("/app/perfil/sessoes")
        .acting_as(&user)
        .from("/app/perfil")
        .form([("password", "senha-antiga-123")])
        .await
        .assert_redirect_to("/app/perfil")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn one_address_cannot_spray_many_emails(app: Application) -> laravel::Result<()> {
    ana().await?;

    for n in 0..20 {
        let email = format!("alguem{n}@example.com");
        app.post("/login")
            .from("/login")
            .form([("email", email.as_str()), ("password", "errada")])
            .await
            .assert_redirect();
    }

    app.post("/login").from("/login").form(RIGHT).await.assert_guest();

    Ok(())
}

#[laravel::test]
async fn password_confirmation_cannot_be_guessed_without_limit(app: Application) -> laravel::Result<()> {
    let user = ana().await?;

    for _ in 0..6 {
        app.delete("/app/perfil/sessoes")
            .acting_as(&user)
            .from("/app/perfil")
            .form([("password", "errada")])
            .await
            .assert_redirect();
    }

    app.put("/app/perfil/senha")
        .acting_as(&user)
        .form([("current_password", "errada")])
        .await
        .assert_status(429);

    Ok(())
}
