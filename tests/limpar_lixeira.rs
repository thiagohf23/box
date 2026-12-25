use app::jobs::LimparLixeira;
use app::models::{Ambiente, Item, User};
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use serde_json::json;

async fn scene() -> laravel::Result<(User, Ambiente)> {
    let owner = User::factory().create().await?;
    let ambiente = create!(Ambiente {
        owner_id: owner.id,
        nome: "Casa",
        tipo: "Casa"
    })
    .await?;

    Ok((owner, ambiente))
}

async fn item_with_photo(ambiente: &Ambiente, quantidade: i64) -> laravel::Result<Item> {
    let foto = "itens/furadeira.png";
    storage::put(foto, "foto").await?;

    create!(Item {
        ambiente_id: ambiente.id,
        nome: "Furadeira",
        quantidade: quantidade,
        foto: foto,
    })
    .await
}

async fn excluir_item(app: &Application, owner: &User, item: &Item, quantidade: i64) {
    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(owner)
        .form([("quantidade", quantidade.to_string().as_str()), ("motivo", "usei")])
        .await
        .assert_redirect_to(format!("/app/ambientes/{}/itens", item.ambiente_id));
}

#[laravel::test]
async fn an_item_and_its_photo_expire_at_thirty_days(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 1).await?;
    let foto = item.foto.as_deref().expect("o item deveria ter foto");
    app.freeze_second();
    excluir_item(&app, &owner, &item, 1).await;

    app.travel(29.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_model_exists(&item).await;
    app.assert_database_count("item_exclusoes", 1).await;
    disk.assert_exists(foto).await;

    app.travel(1.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_database_empty("item_exclusoes").await;
    app.assert_model_missing(&item).await;
    disk.assert_missing(foto).await;

    Ok(())
}

#[laravel::test]
async fn expired_item_exclusions_are_purged_even_in_a_trashed_ambiente(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 1).await?;
    let foto = item.foto.as_deref().expect("o item deveria ter foto");
    app.freeze_second();
    excluir_item(&app, &owner, &item, 1).await;

    app.travel(29.days());
    app.delete(format!("/app/ambientes/{}", ambiente.id))
        .acting_as(&owner)
        .await
        .assert_redirect();
    app.travel(1.days());
    app.job(LimparLixeira).await.assert_succeeded();

    app.assert_model_exists(&ambiente).await;
    app.assert_database_empty("item_exclusoes").await;
    app.assert_model_missing(&item).await;
    disk.assert_missing(foto).await;

    Ok(())
}

#[laravel::test]
async fn an_item_and_its_photo_survive_until_the_last_exclusion_expires(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 5).await?;
    let foto = item.foto.as_deref().expect("o item deveria ter foto");
    app.freeze_second();
    excluir_item(&app, &owner, &item, 2).await;
    app.travel(20.days());
    excluir_item(&app, &owner, &item, 3).await;

    app.travel(10.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_database_count("item_exclusoes", 1).await;
    app.assert_database_has("item_exclusoes", json!({ "item_id": item.id, "quantidade": 3 }))
        .await;
    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 0);
    disk.assert_exists(foto).await;

    app.travel(20.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_database_empty("item_exclusoes").await;
    app.assert_model_missing(&item).await;
    disk.assert_missing(foto).await;

    Ok(())
}

#[laravel::test]
async fn an_expired_partial_exclusion_leaves_the_remaining_quantity_untouched(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 10).await?;
    app.freeze_second();
    excluir_item(&app, &owner, &item, 3).await;

    app.travel(30.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_database_empty("item_exclusoes").await;
    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 7);
    disk.assert_exists(item.foto.as_deref().expect("o item deveria ter foto"))
        .await;

    Ok(())
}

#[laravel::test]
async fn an_ambiente_and_its_photos_expire_at_thirty_days(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 1).await?;
    let foto = item.foto.as_deref().expect("o item deveria ter foto");
    let url = format!("/app/ambientes/{}", ambiente.id);
    app.freeze_second();
    app.delete(&url).acting_as(&owner).await.assert_redirect();

    app.travel(29.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_model_exists(&ambiente).await;
    app.assert_model_exists(&item).await;
    disk.assert_exists(foto).await;

    app.travel(1.days());
    app.post(format!("{url}/restauracao"))
        .acting_as(&owner)
        .from("/app/ambientes")
        .await
        .assert_redirect_back();
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_model_exists(&ambiente).await;
    app.assert_model_exists(&item).await;
    disk.assert_exists(foto).await;

    app.delete(&url).acting_as(&owner).await.assert_redirect();
    app.travel(29.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_model_exists(&ambiente).await;
    disk.assert_exists(foto).await;

    app.travel(1.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_model_missing(&ambiente).await;
    app.assert_model_missing(&item).await;
    disk.assert_missing(foto).await;

    Ok(())
}

#[laravel::test]
async fn the_job_keeps_old_items_in_the_active_inventory(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (_, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 1).await?;

    app.travel(400.days());
    app.job(LimparLixeira).await.assert_succeeded();
    app.assert_model_exists(&ambiente).await;
    app.assert_model_exists(&item).await;
    disk.assert_exists(item.foto.as_deref().expect("o item deveria ter foto"))
        .await;

    Ok(())
}
