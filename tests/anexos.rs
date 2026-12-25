use app::models::{Ambiente, AmbienteMembro, Item, ItemAnexo, ItemExclusao, StatusMembro, TipoAnexo, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::stream::TryStreamExt;
use laravel::testing::prelude::*;

const MINIMAL_PDF: &[u8] = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";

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

#[laravel::test]
async fn uploading_multiple_photos_syncs_cover_and_promotes_on_delete(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
    })
    .await?;

    let store_url = format!("/app/itens/{}/anexos", item.id);

    let r1 = app
        .post(&store_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::fake_image("frente.png", 100, 80))
        .await;
    r1.assert_status(201);
    let foto1_id = r1.json()["anexo"]["id"].as_u64().unwrap();
    assert_eq!(r1.json()["anexo"]["eh_capa"], true);

    let r2 = app
        .post(&store_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::fake_image("etiqueta.png", 100, 80))
        .await;
    r2.assert_status(201);
    let foto2_id = r2.json()["anexo"]["id"].as_u64().unwrap();
    assert_eq!(r2.json()["anexo"]["eh_capa"], false);

    let anexo1 = ItemAnexo::find_or_fail(foto1_id).await?;
    let anexo2 = ItemAnexo::find_or_fail(foto2_id).await?;
    let item_after_uploads = Item::find_or_fail(item.id).await?;
    assert_eq!(item_after_uploads.foto.as_deref(), Some(anexo1.caminho.as_str()));

    // Switch cover to photo 2.
    app.post(format!("/app/anexos/{foto2_id}/capa"))
        .acting_as(&ana)
        .header("accept", "application/json")
        .await
        .assert_ok();

    let item_after_cover = Item::find_or_fail(item.id).await?;
    assert_eq!(item_after_cover.foto.as_deref(), Some(anexo2.caminho.as_str()));
    assert!(!ItemAnexo::find_or_fail(foto1_id).await?.eh_capa);
    assert!(ItemAnexo::find_or_fail(foto2_id).await?.eh_capa);

    // Delete photo 2 (cover) -> promotes photo 1 back to cover and removes photo 2 files.
    app.delete(format!("/app/anexos/{foto2_id}"))
        .acting_as(&ana)
        .header("accept", "application/json")
        .await
        .assert_ok();

    disk.assert_missing(&anexo2.caminho).await;
    disk.assert_missing(anexo2.miniatura.as_deref().unwrap()).await;
    disk.assert_exists(&anexo1.caminho).await;

    let item_after_delete = Item::find_or_fail(item.id).await?;
    assert_eq!(item_after_delete.foto.as_deref(), Some(anexo1.caminho.as_str()));
    assert!(ItemAnexo::find_or_fail(foto1_id).await?.eh_capa);

    Ok(())
}

#[laravel::test]
async fn uploading_serving_and_downloading_a_pdf_document(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Notebook",
    })
    .await?;

    let store_url = format!("/app/itens/{}/anexos", item.id);

    // Fake PDF (plain text) is rejected by magic bytes validation.
    app.post(&store_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::from_data(b"not a pdf".as_slice(), "falso.pdf"))
        .await
        .assert_status(422);

    // Valid PDF succeeds.
    let resp = app
        .post(&store_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::from_data(MINIMAL_PDF, "nf.pdf"))
        .form([("titulo", "Nota Fiscal")])
        .await;
    resp.assert_status(201);
    let doc_id = resp.json()["anexo"]["id"].as_u64().unwrap();
    assert_eq!(resp.json()["anexo"]["tipo"], "documento");
    assert_eq!(resp.json()["anexo"]["titulo"], "Nota Fiscal");

    let doc = ItemAnexo::find_or_fail(doc_id).await?;
    assert_eq!(doc.tipo, TipoAnexo::Documento);
    disk.assert_exists(&doc.caminho).await;

    // Inline view and download both succeed.
    app.get(format!("/app/anexos/{doc_id}?v=1"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_header("content-type", "application/pdf")
        .assert_header("cache-control", "private, max-age=31536000, immutable");

    let dl = app
        .get(format!("/app/anexos/{doc_id}?download=true"))
        .acting_as(&ana)
        .await;
    dl.assert_ok();
    assert!(
        dl.header("content-disposition")
            .unwrap_or_default()
            .contains("Nota Fiscal.pdf")
    );

    // Cannot set a PDF as cover.
    app.post(format!("/app/anexos/{doc_id}/capa"))
        .acting_as(&ana)
        .await
        .assert_status(422);

    // Inventory index reports exact documentos_count without N+1.
    app.get(format!("/app/ambientes/{}/itens", casa.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("itens.0.documentos_count", |v: u64| v == 1);

    Ok(())
}

#[laravel::test]
async fn anexos_enforce_isolation_and_trash_purge_deletes_all_files(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana).await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
        status: StatusMembro::Inativo,
    })
    .await?;

    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Serra",
    })
    .await?;

    let store_url = format!("/app/itens/{}/anexos", item.id);
    let r_foto = app
        .post(&store_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::fake_image("foto.png", 64, 48))
        .await;
    r_foto.assert_status(201);
    let foto_id = r_foto.json()["anexo"]["id"].as_u64().unwrap();

    let r_pdf = app
        .post(&store_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::from_data(MINIMAL_PDF, "manual.pdf"))
        .await;
    r_pdf.assert_status(201);

    // Inactive member gets 404 everywhere.
    app.get(&store_url).acting_as(&bia).await.assert_status(404);
    app.get(format!("/app/anexos/{foto_id}"))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.post(format!("/app/anexos/{foto_id}/capa"))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.delete(format!("/app/anexos/{foto_id}"))
        .acting_as(&bia)
        .await
        .assert_status(404);

    // Soft-delete item, then permanently purge from trash -> ALL photos + thumbs + PDFs removed from storage.
    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .form([("quantidade", "1"), ("motivo", "quebrou")])
        .await
        .assert_redirect();

    let exclusao = ItemExclusao::query().first_or_fail().await?;
    app.delete(format!("/app/exclusoes/{}", exclusao.id))
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/lixeira", casa.id))
        .await
        .assert_redirect();

    let remaining_files: Vec<String> = storage::all_files("")?.try_collect().await?;
    assert!(remaining_files.is_empty(), "arquivos restantes: {remaining_files:?}");

    Ok(())
}
