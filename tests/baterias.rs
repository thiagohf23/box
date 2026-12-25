use app::jobs::VerificarBaterias;
use app::models::{Ambiente, AmbienteMembro, Item, StatusMembro, User};
use app::notifications::CargaAtrasada;
use laravel::model::{create, update};
use laravel::notification;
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

async fn notebook_in(ambiente: &Ambiente, intervalo: i64) -> laravel::Result<Item> {
    create!(Item {
        ambiente_id: ambiente.id,
        nome: "Notebook",
        usa_bateria: true,
        intervalo_carga_dias: intervalo,
    })
    .await
}

#[laravel::test]
async fn a_charge_that_is_not_due_sends_nothing(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(29.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_nothing_sent();

    Ok(())
}

#[laravel::test]
async fn an_overdue_charge_alerts_the_owner_and_active_members(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let caio = user("caio@example.com").await?;
    let dani = user("dani@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: caio.id,
        status: StatusMembro::Inativo,
    })
    .await?;
    let item = notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(32.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_sent_to_where::<CargaAtrasada>(&ana, |sent| {
        let alerta = sent.notification();
        alerta.item == "Notebook" && alerta.ambiente == "Casa" && alerta.dias_de_atraso == 2
    });
    notifications.assert_sent_to::<CargaAtrasada>(&bia);
    notifications.assert_not_sent_to::<CargaAtrasada>(&caio);
    notifications.assert_not_sent_to::<CargaAtrasada>(&dani);
    assert!(Item::find_or_fail(item.id).await?.ultimo_alerta_em.is_some());

    Ok(())
}

#[laravel::test]
async fn the_same_overdue_charge_is_alerted_only_once(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(31.days());
    app.job(VerificarBaterias).await.assert_succeeded();
    app.travel(1.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_sent_times::<CargaAtrasada>(1);

    Ok(())
}

#[laravel::test]
async fn a_new_cycle_can_alert_again_after_charging(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let mut item = notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(31.days());
    app.job(VerificarBaterias).await.assert_succeeded();
    update!(item {
        ultima_carga_em: laravel::now()
    })
    .await?;
    app.travel(31.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_sent_times::<CargaAtrasada>(2);

    Ok(())
}

#[laravel::test]
async fn items_without_battery_are_ignored(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    create!(Item {
        ambiente_id: casa.id,
        nome: "Martelo",
    })
    .await?;
    let notifications = notification::fake();

    app.travel(400.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_nothing_sent();

    Ok(())
}

#[laravel::test]
async fn using_the_item_before_the_deadline_postpones_the_alert(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let mut item = notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(25.days());
    update!(item {
        ultimo_uso_em: laravel::now()
    })
    .await?;
    app.travel(10.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_nothing_sent();

    app.travel(21.days());
    app.job(VerificarBaterias).await.assert_succeeded();

    notifications.assert_sent_times::<CargaAtrasada>(1);

    Ok(())
}

#[laravel::test]
async fn an_overdue_item_in_the_trash_sends_no_alert(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(31.days());
    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .form([("quantidade", "1"), ("motivo", "nao_funciona")])
        .await
        .assert_redirect();

    app.job(VerificarBaterias).await.assert_succeeded();

    assert_eq!(Item::find_or_fail(item.id).await?.ultimo_alerta_em, None);
    notifications.assert_nothing_sent();

    Ok(())
}

#[laravel::test]
async fn an_overdue_item_in_a_trashed_ambiente_sends_no_alert(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = notebook_in(&casa, 30).await?;
    let notifications = notification::fake();

    app.travel(31.days());
    app.delete(format!("/app/ambientes/{}", casa.id))
        .acting_as(&ana)
        .await
        .assert_redirect_to("/app/ambientes");

    app.job(VerificarBaterias).await.assert_succeeded();

    assert_eq!(Item::find_or_fail(item.id).await?.ultimo_alerta_em, None);
    notifications.assert_nothing_sent();

    Ok(())
}
