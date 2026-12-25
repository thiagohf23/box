use app::models::{Ambiente, AmbienteMembro, StatusMembro, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user(email: &str) -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: email,
        password: "senha-123456",
    })
    .await
}

async fn ambiente_of(owner: &User, nome: &str) -> laravel::Result<Ambiente> {
    create!(Ambiente {
        owner_id: owner.id,
        nome: nome,
        tipo: "Casa",
    })
    .await
}

#[laravel::test]
async fn creating_an_ambiente_makes_it_selectable(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;

    app.post("/app/ambientes")
        .acting_as(&ana)
        .form([("nome", "  Casa  "), ("tipo", "Casa")])
        .await
        .assert_redirect();

    app.get("/app/ambientes")
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Casa");
    app.assert_database_count("ambientes", 1).await;

    Ok(())
}

#[laravel::test]
async fn an_ambiente_needs_a_name_and_type(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;

    app.post("/app/ambientes")
        .acting_as(&ana)
        .from("/app/ambientes")
        .form([("nome", ""), ("tipo", "")])
        .await
        .assert_redirect_back_with_errors(&["nome", "tipo"]);
    app.assert_database_empty("ambientes").await;

    Ok(())
}

#[laravel::test]
async fn an_owner_cannot_repeat_an_ambiente_name(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    ambiente_of(&ana, "Casa").await?;
    ambiente_of(&bia, "Casa").await?;

    app.post("/app/ambientes")
        .acting_as(&ana)
        .from("/app/ambientes")
        .form([("nome", "Casa"), ("tipo", "Casa")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.assert_database_count("ambientes", 2).await;

    Ok(())
}

#[laravel::test]
async fn strangers_cannot_see_an_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}", casa.id);

    app.get(&url).acting_as(&bia).await.assert_status(404);
    app.get("/app/ambientes")
        .acting_as(&bia)
        .await
        .assert_ok()
        .assert_dont_see("Casa");

    Ok(())
}

#[laravel::test]
async fn only_active_members_see_an_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}", casa.id);
    let mut membro = create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;

    app.get(&url).acting_as(&bia).await.assert_ok();

    laravel::model::update!(membro {
        status: StatusMembro::Inativo
    })
    .await?;

    app.get(&url).acting_as(&bia).await.assert_status(404);

    Ok(())
}

#[laravel::test]
async fn members_cannot_edit_or_delete_an_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}", casa.id);
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;

    app.put(&url)
        .acting_as(&bia)
        .form([("nome", "Roubada"), ("tipo", "Casa")])
        .await
        .assert_status(404);
    app.delete(&url).acting_as(&bia).await.assert_status(404);

    app.assert_database_count("ambientes", 1).await;

    Ok(())
}

#[laravel::test]
async fn the_owner_renames_and_permanently_deletes_an_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}", casa.id);

    app.put(&url)
        .acting_as(&ana)
        .form([("nome", "Apartamento"), ("tipo", "Casa")])
        .await
        .assert_redirect();
    app.get(&url)
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Apartamento");

    app.delete(&url)
        .acting_as(&ana)
        .await
        .assert_redirect_to("/app/ambientes");
    app.assert_model_exists(&casa).await;
    let excluido_em = Ambiente::find_or_fail(casa.id).await?.deleted_at.unwrap();
    app.delete(format!("/app/ambientes-excluidos/{}", casa.id))
        .acting_as(&ana)
        .from("/app/ambientes")
        .form([("excluido_em", excluido_em.to_string())])
        .await
        .assert_redirect_back();
    app.assert_database_empty("ambientes").await;

    Ok(())
}

#[laravel::test]
async fn an_invalid_edit_by_a_stranger_still_looks_not_found(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;

    app.put(format!("/app/ambientes/{}", casa.id))
        .acting_as(&bia)
        .form([("nome", ""), ("tipo", "")])
        .await
        .assert_status(404);

    Ok(())
}
