use app::models::{Ambiente, AmbienteMembro, Item, ItemExclusao, StatusMembro, User};
use laravel::db;
use laravel::http::client::Attachment;
use laravel::model::{create, update};
use laravel::storage;
use laravel::stream::TryStreamExt;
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

fn form<'a>(nome: &'a str, extra: &[(&'a str, &'a str)]) -> Vec<(&'a str, &'a str)> {
    let mut fields = vec![("nome", nome), ("quantidade", "1"), ("estado", "bom")];
    fields.extend_from_slice(extra);
    fields
}

fn foto_url(item: &Item) -> String {
    format!("/app/itens/{}/foto", item.id)
}

async fn item_with_photo(app: &Application, owner: &User, ambiente: &Ambiente) -> laravel::Result<Item> {
    app.post(format!("/app/ambientes/{}/itens", ambiente.id))
        .acting_as(owner)
        .attach("foto", Attachment::fake_image("foto.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    Item::query().first_or_fail().await
}

async fn stored_photos() -> laravel::Result<Vec<String>> {
    storage::all_files("itens")?.try_collect().await
}

#[laravel::test]
async fn an_item_can_be_saved_with_a_photo(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("foto.png", 640, 480))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    let item = Item::query().first_or_fail().await?;
    let foto = item.foto.clone().expect("the item should store a photo path");

    disk.assert_exists(&foto).await;

    app.get(format!("/app/itens/{}/editar", item.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .component("app/itens/Edit")
        .satisfies("item.foto", |url: String| url.contains(&foto_url(&item)));

    app.get(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("itens.0.foto", |url: String| url.contains(&foto_url(&item)));

    Ok(())
}

#[laravel::test]
async fn a_non_image_photo_is_refused(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .from("/app")
        .attach("foto", Attachment::fake("foto.png", 1))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect_back_with_errors(&["foto"]);

    app.assert_database_empty("itens").await;
    let _ = disk;

    Ok(())
}

#[laravel::test]
async fn a_photo_is_kept_when_the_item_is_edited_without_a_new_one(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("foto.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    let item = Item::query().first_or_fail().await?;
    let foto = item.foto.clone().expect("the item should have a photo");

    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .form(form("Furadeira nova", &[]))
        .await
        .assert_redirect();

    let item = Item::find_or_fail(item.id).await?;

    assert_eq!(item.foto.as_deref(), Some(foto.as_str()));
    disk.assert_exists(&foto).await;

    Ok(())
}

#[laravel::test]
async fn replacing_a_photo_removes_the_old_file(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("antiga.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    let item = Item::query().first_or_fail().await?;
    let antiga = item.foto.clone().expect("the item should have a photo");

    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("nova.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    let item = Item::find_or_fail(item.id).await?;
    let nova = item.foto.clone().expect("the item should have a new photo");

    assert_ne!(nova, antiga);
    disk.assert_missing(&antiga).await;
    disk.assert_exists(&nova).await;

    Ok(())
}

#[laravel::test]
async fn a_photo_can_be_removed_from_the_item(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("foto.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    let item = Item::query().first_or_fail().await?;
    let foto = item.foto.clone().expect("the item should have a photo");

    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .form(form("Furadeira", &[("remover_foto", "true")]))
        .await
        .assert_redirect();

    assert!(Item::find_or_fail(item.id).await?.foto.is_none());
    disk.assert_missing(&foto).await;

    Ok(())
}

#[laravel::test]
async fn permanently_deleting_an_item_removes_its_photo(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("foto.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_redirect();

    let item = Item::query().first_or_fail().await?;
    let foto = item.foto.clone().expect("the item should have a photo");

    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .form([("quantidade", "1"), ("motivo", "usei")])
        .await
        .assert_redirect();
    disk.assert_exists(&foto).await;

    let exclusao = ItemExclusao::query().first_or_fail().await?;
    app.delete(format!("/app/exclusoes/{}", exclusao.id))
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/lixeira", casa.id))
        .await
        .assert_redirect();

    app.assert_database_empty("itens").await;
    disk.assert_missing(&foto).await;

    Ok(())
}

#[laravel::test]
async fn a_photo_is_only_served_to_active_members(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let caio = user("caio@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let mut membro = create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;
    let item = item_with_photo(&app, &ana, &casa).await?;
    let url = foto_url(&item);

    app.get(&url)
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_header("content-type", "image/jpeg")
        .assert_header("cache-control", "private, max-age=3600");
    app.get(format!("{url}?tamanho=thumb&v=abc"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_header("content-type", "image/jpeg")
        .assert_header("cache-control", "private, max-age=31536000, immutable");
    app.get(&url).acting_as(&bia).await.assert_ok();
    app.get(&url).acting_as(&caio).await.assert_status(404);

    update!(membro {
        status: StatusMembro::Inativo
    })
    .await?;
    app.get(&url).acting_as(&bia).await.assert_status(404);

    Ok(())
}

#[laravel::test]
async fn guests_cannot_open_a_photo(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
        foto: "itens/furadeira.png",
    })
    .await?;
    storage::put("itens/furadeira.png", "foto").await?;

    app.get(foto_url(&item)).await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn an_item_without_a_photo_has_no_photo_page(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
    })
    .await?;

    app.get(foto_url(&item)).acting_as(&ana).await.assert_status(404);

    Ok(())
}

#[laravel::test]
async fn permanently_deleting_an_ambiente_removes_only_its_photos(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let obra = create!(Ambiente {
        owner_id: ana.id,
        nome: "Obra",
        tipo: "Obra",
    })
    .await?;
    for (ambiente, foto) in [(&casa, "itens/casa.png"), (&obra, "itens/obra.png")] {
        storage::put(foto, "foto").await?;
        create!(Item {
            ambiente_id: ambiente.id,
            nome: "Furadeira",
            foto: foto,
        })
        .await?;
    }

    app.delete(format!("/app/ambientes/{}", casa.id))
        .acting_as(&ana)
        .await
        .assert_redirect();

    disk.assert_exists("itens/casa.png").await;
    let excluido_em = Ambiente::find_or_fail(casa.id).await?.deleted_at.unwrap();
    app.delete(format!("/app/ambientes-excluidos/{}", casa.id))
        .acting_as(&ana)
        .from("/app/ambientes")
        .form([("excluido_em", excluido_em.to_string())])
        .await
        .assert_redirect_back();

    disk.assert_missing("itens/casa.png").await;
    disk.assert_exists("itens/obra.png").await;

    Ok(())
}

#[laravel::test]
async fn a_failed_save_leaves_no_photo_behind(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    db::query!("CREATE TRIGGER recusa_novo BEFORE INSERT ON itens BEGIN SELECT RAISE(ABORT, 'falha'); END")
        .statement()
        .await?;

    app.post(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("foto.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_status(500);

    assert!(stored_photos().await?.is_empty());

    Ok(())
}

#[laravel::test]
async fn a_failed_edit_keeps_only_the_current_photo(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = item_with_photo(&app, &ana, &casa).await?;
    db::query!("CREATE TRIGGER recusa_edicao BEFORE UPDATE ON itens BEGIN SELECT RAISE(ABORT, 'falha'); END")
        .statement()
        .await?;

    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .attach("foto", Attachment::fake_image("nova.png", 64, 48))
        .form(form("Furadeira", &[]))
        .await
        .assert_status(500);

    let mut expected = vec![
        item.foto.expect("the item should have a photo"),
        item.foto_miniatura.expect("the item should have a thumbnail"),
    ];
    expected.sort();
    let mut actual = stored_photos().await?;
    actual.sort();
    assert_eq!(actual, expected);

    Ok(())
}

#[laravel::test]
async fn changing_quantity_in_a_stale_edit_keeps_the_existing_item_and_photo(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let mut item = item_with_photo(&app, &ana, &casa).await?;
    update!(item { quantidade: 10 }).await?;
    let url = format!("/app/itens/{}", item.id);
    let edit = format!("{url}/editar");
    app.delete(&url)
        .acting_as(&ana)
        .form([("quantidade", "3"), ("motivo", "usei")])
        .await
        .assert_redirect();

    app.put(&url)
        .acting_as(&ana)
        .from(&edit)
        .attach("foto", Attachment::fake_image("nova.png", 64, 48))
        .form([
            ("nome", "Outro nome"),
            ("estado", "bom"),
            ("quantidade", "12"),
            ("quantidade_original", "10"),
        ])
        .await
        .assert_redirect_back_with_errors(&["quantidade"])
        .assert_invalid_messages(&[("quantidade", "A quantidade mudou: agora há 7. Confira e tente de novo.")]);

    let salvo = Item::find_or_fail(item.id).await?;
    assert_eq!(salvo.nome, item.nome);
    assert_eq!(salvo.quantidade, 7);
    assert_eq!(salvo.foto, item.foto);
    let mut expected = vec![
        item.foto.expect("o item deveria ter foto"),
        item.foto_miniatura.expect("o item deveria ter miniatura"),
    ];
    expected.sort();
    let mut actual = stored_photos().await?;
    actual.sort();
    assert_eq!(actual, expected);

    Ok(())
}

#[laravel::test]
async fn photos_load_over_https_behind_the_local_proxy(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
        foto: "itens/furadeira.png",
    })
    .await?;

    app.get(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .header("x-forwarded-proto", "https")
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("itens.0.foto", |url: String| url.starts_with("https://"));

    Ok(())
}
