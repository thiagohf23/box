use app::models::{Passkey, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user(email: &str) -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: email,
        password: "senha-antiga-123",
    })
    .await
}

async fn passkey_of(user: &User) -> laravel::Result<Passkey> {
    create!(Passkey {
        user_id: user.id,
        name: "Celular",
        credential_id: format!("credencial-{}", user.id),
        credential: "{}",
    })
    .await
}

#[laravel::test]
async fn registering_a_passkey_requires_the_current_password(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;

    app.post("/app/perfil/passkeys/opcoes")
        .acting_as(&ana)
        .json(json!({ "current_password": "errada" }))
        .await
        .assert_status(422);

    app.post("/app/perfil/passkeys/opcoes")
        .acting_as(&ana)
        .json(json!({ "current_password": "senha-antiga-123" }))
        .await
        .assert_ok()
        .assert_see("residentKey");

    Ok(())
}

#[laravel::test]
async fn a_passkey_cannot_be_saved_without_a_challenge(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;

    app.post("/app/perfil/passkeys")
        .acting_as(&ana)
        .from("/app/perfil")
        .form([("name", "Celular"), ("credential", "{}")])
        .await
        .assert_redirect_back_with_errors(&["credential"]);

    app.assert_database_empty("passkeys").await;

    Ok(())
}

#[laravel::test]
async fn a_passkey_login_without_a_challenge_is_refused(app: Application) {
    app.post("/login/passkey")
        .from("/login")
        .form([("credential", "{}")])
        .await
        .assert_redirect_back_with_errors(&["passkey"])
        .assert_guest();
}

#[laravel::test]
async fn guests_receive_a_login_challenge(app: Application) {
    app.post("/login/passkey/opcoes")
        .await
        .assert_ok()
        .assert_see("challenge");
}

#[laravel::test]
async fn only_the_owner_removes_a_passkey(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let passkey = passkey_of(&ana).await?;
    let url = format!("/app/perfil/passkeys/{}", passkey.id);

    app.delete(&url)
        .acting_as(&bia)
        .form([("password", "senha-antiga-123")])
        .await
        .assert_status(404);
    app.assert_database_count("passkeys", 1).await;

    app.delete(&url)
        .acting_as(&ana)
        .from("/app/perfil")
        .form([("password", "errada")])
        .await
        .assert_redirect_back_with_errors(&["password"]);
    app.assert_database_count("passkeys", 1).await;

    app.delete(&url)
        .acting_as(&ana)
        .from("/app/perfil")
        .form([("password", "senha-antiga-123")])
        .await
        .assert_redirect_to("/app/perfil");
    app.assert_database_empty("passkeys").await;

    Ok(())
}
