use app::models::{Ambiente, AmbienteMembro, Item, Lugar, Organizador, User};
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

async fn lugar_in(ambiente: &Ambiente, nome: &str) -> laravel::Result<Lugar> {
    create!(Lugar {
        ambiente_id: ambiente.id,
        nome: nome,
    })
    .await
}

async fn organizador_in(lugar: &Lugar, nome: &str) -> laravel::Result<Organizador> {
    create!(Organizador {
        ambiente_id: lugar.ambiente_id,
        lugar_id: lugar.id,
        nome: nome,
    })
    .await
}

#[laravel::test]
async fn a_lugar_is_created_and_listed(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;

    app.post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Garagem")])
        .await
        .assert_redirect_to("/app");

    app.get(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Garagem");

    Ok(())
}

#[laravel::test]
async fn lugar_names_are_required_and_unique_per_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let sitio = ambiente_of(&ana, "Sítio").await?;
    lugar_in(&casa, "Garagem").await?;
    let url = format!("/app/ambientes/{}/lugares", casa.id);

    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Garagem")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.post(format!("/app/ambientes/{}/lugares", sitio.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Garagem")])
        .await
        .assert_redirect();

    app.assert_database_count("lugares", 2).await;

    Ok(())
}

#[laravel::test]
async fn a_lugar_is_renamed_without_clashing_with_itself(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    lugar_in(&casa, "Sala").await?;
    let url = format!("/app/lugares/{}", garagem.id);

    app.put(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Sala")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.put(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Garagem")])
        .await
        .assert_redirect_to("/app");
    app.put(&url)
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Oficina")])
        .await
        .assert_redirect_to("/app");

    assert_eq!(Lugar::find_or_fail(garagem.id).await?.nome, "Oficina");

    Ok(())
}

#[laravel::test]
async fn organizador_names_are_unique_per_lugar(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    let sala = lugar_in(&casa, "Sala").await?;
    organizador_in(&garagem, "Caixa azul").await?;

    app.post(format!("/app/lugares/{}/organizadores", garagem.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Caixa azul")])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.post(format!("/app/lugares/{}/organizadores", sala.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Caixa azul")])
        .await
        .assert_redirect_to("/app");

    app.assert_database_count("organizadores", 2).await;

    Ok(())
}

#[laravel::test]
async fn strangers_cannot_manage_lugares_or_organizadores(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    let caixa = organizador_in(&garagem, "Caixa").await?;
    let invalid_form = [("nome", "")];

    app.get(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&bia)
        .form(invalid_form)
        .await
        .assert_status(404);
    app.put(format!("/app/lugares/{}", garagem.id))
        .acting_as(&bia)
        .form(invalid_form)
        .await
        .assert_status(404);
    app.delete(format!("/app/lugares/{}", garagem.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.post(format!("/app/lugares/{}/organizadores", garagem.id))
        .acting_as(&bia)
        .form(invalid_form)
        .await
        .assert_status(404);
    app.put(format!("/app/organizadores/{}", caixa.id))
        .acting_as(&bia)
        .form(invalid_form)
        .await
        .assert_status(404);
    app.delete(format!("/app/organizadores/{}", caixa.id))
        .acting_as(&bia)
        .await
        .assert_status(404);

    app.assert_database_count("lugares", 1).await;
    app.assert_database_count("organizadores", 1).await;

    Ok(())
}

#[laravel::test]
async fn active_members_manage_lugares(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;

    app.post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&bia)
        .form([("nome", "Sala")])
        .await
        .assert_redirect();

    app.assert_database_count("lugares", 1).await;

    Ok(())
}

#[laravel::test]
async fn deleting_a_lugar_keeps_its_items_and_removes_its_organizadores(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    let caixa = organizador_in(&garagem, "Caixa").await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        organizador_id: caixa.id,
        nome: "Furadeira",
    })
    .await?;

    app.delete(format!("/app/lugares/{}", garagem.id))
        .acting_as(&ana)
        .from("/app")
        .await
        .assert_redirect_to("/app");

    let item = Item::find_or_fail(item.id).await?;

    assert_eq!((item.lugar_id, item.organizador_id), (None, None));
    app.assert_database_empty("lugares").await;
    app.assert_database_empty("organizadores").await;

    Ok(())
}

#[laravel::test]
async fn deleting_an_organizador_keeps_the_item_in_its_lugar(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    let caixa = organizador_in(&garagem, "Caixa").await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        organizador_id: caixa.id,
        nome: "Furadeira",
    })
    .await?;

    app.delete(format!("/app/organizadores/{}", caixa.id))
        .acting_as(&ana)
        .from("/app")
        .await
        .assert_redirect_to("/app");

    let item = Item::find_or_fail(item.id).await?;

    assert_eq!((item.lugar_id, item.organizador_id), (Some(garagem.id), None));

    Ok(())
}

#[laravel::test]
async fn an_item_only_accepts_places_from_its_own_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let sitio = ambiente_of(&ana, "Sítio").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    let caixa = organizador_in(&garagem, "Caixa").await?;
    let sala = lugar_in(&casa, "Sala").await?;
    let celeiro = lugar_in(&sitio, "Celeiro").await?;
    let url = format!("/app/ambientes/{}/itens", casa.id);
    let base = [("nome", "Serra"), ("quantidade", "1"), ("estado", "bom")];
    let with = |extra: [(&'static str, String); 2]| {
        base.iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .chain(extra.into_iter().map(|(k, v)| (k.to_string(), v)))
            .collect::<Vec<_>>()
    };

    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form(with([
            ("lugar_id", celeiro.id.to_string()),
            ("organizador_id", String::new()),
        ]))
        .await
        .assert_redirect_back_with_errors(&["lugar_id"]);
    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form(with([
            ("lugar_id", sala.id.to_string()),
            ("organizador_id", caixa.id.to_string()),
        ]))
        .await
        .assert_redirect_back_with_errors(&["organizador_id"]);
    app.assert_database_empty("itens").await;

    app.post(&url)
        .acting_as(&ana)
        .from("/app")
        .form(with([
            ("lugar_id", garagem.id.to_string()),
            ("organizador_id", caixa.id.to_string()),
        ]))
        .await
        .assert_redirect_to(url.as_str());

    let item = Item::query().first_or_fail().await?;

    assert_eq!((item.lugar_id, item.organizador_id), (Some(garagem.id), Some(caixa.id)));

    Ok(())
}
