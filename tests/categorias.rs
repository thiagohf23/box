use app::models::{Ambiente, AmbienteMembro, Categoria, Item, User};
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

async fn categoria_in(ambiente: &Ambiente, nome: &str) -> laravel::Result<Categoria> {
    create!(Categoria {
        ambiente_id: ambiente.id,
        nome: nome,
    })
    .await
}

#[laravel::test]
async fn a_categoria_is_created_and_listed(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;

    app.post(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Ferramentas")])
        .await
        .assert_redirect_to("/app");

    app.get(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Ferramentas");

    Ok(())
}

#[laravel::test]
async fn categoria_names_are_required_and_unique_per_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let sitio = ambiente_of(&ana, "Sítio").await?;
    categoria_in(&casa, "Ferramentas").await?;
    let url = format!("/app/ambientes/{}/categorias", casa.id);

    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Ferramentas")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.post(format!("/app/ambientes/{}/categorias", sitio.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Ferramentas")])
        .await
        .assert_redirect();

    app.assert_database_count("categorias", 2).await;

    Ok(())
}

#[laravel::test]
async fn a_categoria_is_renamed_without_clashing_with_itself(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let ferramentas = categoria_in(&casa, "Ferramentas").await?;
    categoria_in(&casa, "Cabos").await?;
    let url = format!("/app/categorias/{}", ferramentas.id);

    app.put(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Cabos")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.put(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Ferramentas")])
        .await
        .assert_redirect_to("/app");
    app.put(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Elétrica")])
        .await
        .assert_redirect_to("/app");

    assert_eq!(Categoria::find_or_fail(ferramentas.id).await?.nome, "Elétrica");

    Ok(())
}

#[laravel::test]
async fn strangers_cannot_manage_categorias(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let ferramentas = categoria_in(&casa, "Ferramentas").await?;
    let invalid_form = [("nome", "")];

    app.get(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.post(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&bia)
        .form(invalid_form)
        .await
        .assert_status(404);
    app.put(format!("/app/categorias/{}", ferramentas.id))
        .acting_as(&bia)
        .form(invalid_form)
        .await
        .assert_status(404);
    app.delete(format!("/app/categorias/{}", ferramentas.id))
        .acting_as(&bia)
        .await
        .assert_status(404);

    app.assert_database_count("categorias", 1).await;

    Ok(())
}

#[laravel::test]
async fn active_members_manage_categorias(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;

    app.post(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&bia)
        .form([("nome", "Ferramentas")])
        .await
        .assert_redirect();

    app.assert_database_count("categorias", 1).await;

    Ok(())
}

#[laravel::test]
async fn deleting_a_categoria_keeps_its_items(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let ferramentas = categoria_in(&casa, "Ferramentas").await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        categoria_id: ferramentas.id,
        nome: "Furadeira",
    })
    .await?;

    app.delete(format!("/app/categorias/{}", ferramentas.id))
        .acting_as(&ana)
        .from("/app")
        .await
        .assert_redirect_to("/app");

    assert_eq!(Item::find_or_fail(item.id).await?.categoria_id, None);
    app.assert_database_empty("categorias").await;

    Ok(())
}

#[laravel::test]
async fn an_item_only_accepts_categorias_from_its_own_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let sitio = ambiente_of(&ana, "Sítio").await?;
    let ferramentas = categoria_in(&casa, "Ferramentas").await?;
    let adubos = categoria_in(&sitio, "Adubos").await?;
    let url = format!("/app/ambientes/{}/itens", casa.id);

    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form([
            ("nome", "Serra".to_string()),
            ("quantidade", "1".to_string()),
            ("estado", "bom".to_string()),
            ("categoria_id", adubos.id.to_string()),
        ])
        .await
        .assert_redirect_back_with_errors(&["categoria_id"]);
    app.assert_database_empty("itens").await;

    app.post(&url)
        .acting_as(&ana)
        .form([
            ("nome", "Serra".to_string()),
            ("quantidade", "1".to_string()),
            ("estado", "bom".to_string()),
            ("categoria_id", ferramentas.id.to_string()),
        ])
        .await
        .assert_redirect_to(url.as_str());

    assert_eq!(Item::query().first_or_fail().await?.categoria_id, Some(ferramentas.id));

    Ok(())
}
