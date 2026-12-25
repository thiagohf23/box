use app::models::{Ambiente, AmbienteMembro, Item, User};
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

async fn ambiente_of(owner: &User) -> laravel::Result<Ambiente> {
    create!(Ambiente {
        owner_id: owner.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await
}

async fn item_in(ambiente: &Ambiente, nome: &str) -> laravel::Result<Item> {
    create!(Item {
        ambiente_id: ambiente.id,
        nome: nome,
    })
    .await
}

async fn notebook_in(ambiente: &Ambiente, intervalo: i64) -> laravel::Result<Item> {
    create!(Item {
        ambiente_id: ambiente.id,
        nome: "Notebook",
        usa_bateria: true,
        intervalo_carga_dias: intervalo,
    })
    .await
}

fn form<'a>(nome: &'a str, extra: &[(&'a str, &'a str)]) -> Vec<(&'a str, &'a str)> {
    let mut fields = vec![("nome", nome), ("quantidade", "1"), ("estado", "bom")];
    fields.extend_from_slice(extra);
    fields
}

#[laravel::test]
async fn an_item_is_saved_in_the_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    app.get(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Furadeira");

    Ok(())
}

#[laravel::test]
async fn an_item_needs_a_name_and_a_valid_quantity(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", ""), ("quantidade", "0"), ("estado", "bom")])
        .await
        .assert_redirect_back_with_errors(&["nome", "quantidade"]);
    app.assert_database_empty("itens").await;

    Ok(())
}

#[laravel::test]
async fn a_battery_item_needs_a_charge_interval(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .from("/app")
        .form(form("Notebook", &[("usa_bateria", "true")]))
        .await
        .assert_redirect_back_with_errors(&["intervalo_carga_dias"]);
    app.assert_database_empty("itens").await;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .form(form(
            "Notebook",
            &[("usa_bateria", "true"), ("intervalo_carga_dias", "30")],
        ))
        .await
        .assert_redirect();
    app.assert_database_count("itens", 1).await;

    Ok(())
}

#[laravel::test]
async fn the_interval_is_dropped_when_the_item_has_no_battery(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .form(form("Martelo", &[("intervalo_carga_dias", "30")]))
        .await
        .assert_redirect();

    let item = Item::query().first_or_fail().await?;

    assert_eq!(item.intervalo_carga_dias, None);

    Ok(())
}

#[laravel::test]
async fn strangers_cannot_touch_the_items_of_an_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = notebook_in(&casa, 30).await?;

    app.get(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&bia)
        .form(form("Intruso", &[]))
        .await
        .assert_status(404);
    app.get(format!("/app/itens/{}/editar", item.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&bia)
        .form(form("Roubado", &[]))
        .await
        .assert_status(404);
    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.post(format!("/app/itens/{}/carga", item.id))
        .acting_as(&bia)
        .await
        .assert_status(404);

    app.assert_database_count("itens", 1).await;

    Ok(())
}

#[laravel::test]
async fn active_members_manage_items(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;
    let item = item_in(&casa, "Serra").await?;

    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&bia)
        .form(form("Serra circular", &[]))
        .await
        .assert_redirect();
    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(&bia)
        .form([("quantidade", "1"), ("motivo", "usei")])
        .await
        .assert_redirect();
    let excluido = Item::find_or_fail(item.id).await?;
    assert_eq!(excluido.quantidade, 0);
    assert!(excluido.deleted_at.is_some());
    app.assert_database_count("item_exclusoes", 1).await;

    Ok(())
}

#[laravel::test]
async fn charging_resets_the_overdue_clock(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = notebook_in(&casa, 30).await?;

    assert!(!item.carga_vencida());

    app.travel(31.days());

    assert!(item.carga_vencida());

    app.post(format!("/app/itens/{}/carga", item.id))
        .acting_as(&ana)
        .from("/app")
        .await
        .assert_redirect_to("/app");

    let item = Item::find_or_fail(item.id).await?;

    assert!(item.ultima_carga_em.is_some());
    assert!(!item.carga_vencida());

    Ok(())
}

#[laravel::test]
async fn only_battery_items_can_be_charged(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = item_in(&casa, "Martelo").await?;

    app.post(format!("/app/itens/{}/carga", item.id))
        .acting_as(&ana)
        .await
        .assert_status(422);

    Ok(())
}

#[laravel::test]
async fn items_are_isolated_between_ambientes(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let garagem = create!(Ambiente {
        owner_id: ana.id,
        nome: "Garagem",
        tipo: "Garagem",
    })
    .await?;
    item_in(&garagem, "Compressor").await?;

    app.get(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_dont_see("Compressor");

    Ok(())
}

#[laravel::test]
async fn an_unknown_estado_is_refused(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "Serra"), ("quantidade", "1"), ("estado", "quebrado")])
        .await
        .assert_redirect_back_with_errors(&["estado"]);
    app.assert_database_empty("itens").await;

    Ok(())
}

#[laravel::test]
async fn using_an_item_restarts_the_cycle_and_leaves_the_charge_pending(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = notebook_in(&casa, 30).await?;

    app.travel(31.days());

    assert!(item.carga_vencida());

    app.post(format!("/app/itens/{}/uso", item.id))
        .acting_as(&ana)
        .from("/app")
        .await
        .assert_redirect_to("/app");

    let item = Item::find_or_fail(item.id).await?;

    assert!(item.ultimo_uso_em.is_some());
    assert!(item.carga_pendente());
    assert!(!item.carga_vencida());

    app.travel(1.minutes());
    app.post(format!("/app/itens/{}/carga", item.id))
        .acting_as(&ana)
        .from("/app")
        .await
        .assert_redirect_to("/app");

    assert!(!Item::find_or_fail(item.id).await?.carga_pendente());

    Ok(())
}

#[laravel::test]
async fn only_battery_items_and_authorized_users_register_use(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let martelo = item_in(&casa, "Martelo").await?;
    let notebook = notebook_in(&casa, 30).await?;

    app.post(format!("/app/itens/{}/uso", martelo.id))
        .acting_as(&ana)
        .await
        .assert_status(422);
    app.post(format!("/app/itens/{}/uso", notebook.id))
        .acting_as(&bia)
        .await
        .assert_status(404);

    assert!(Item::find_or_fail(notebook.id).await?.ultimo_uso_em.is_none());

    Ok(())
}
