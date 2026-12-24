use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user() -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: "ana@example.com",
        password: "senha-123456",
    })
    .await
}

#[laravel::test]
async fn the_user_can_change_their_name(app: Application) -> laravel::Result<()> {
    let ana = user().await?;

    app.put("/app/perfil")
        .acting_as(&ana)
        .from("/app/perfil?aba=conta")
        .form([("nome", "Ana Souza")])
        .await
        .assert_redirect_to("/app/perfil?aba=conta");

    let updated = User::find_or_fail(ana.id).await?;
    assert_eq!(updated.name, "Ana Souza");
    app.get("/app/perfil")
        .acting_as(&updated)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("user.name", "Ana Souza");

    Ok(())
}

#[laravel::test]
async fn the_user_name_is_required_and_bounded(app: Application) -> laravel::Result<()> {
    let ana = user().await?;
    let too_long = "a".repeat(121);

    app.put("/app/perfil")
        .acting_as(&ana)
        .from("/app/perfil?aba=conta")
        .form([("nome", "")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.put("/app/perfil")
        .acting_as(&ana)
        .from("/app/perfil?aba=conta")
        .form([("nome", too_long.as_str())])
        .await
        .assert_redirect_back_with_errors(&["nome"]);

    assert_eq!(User::find_or_fail(ana.id).await?.name, "Ana");

    Ok(())
}
