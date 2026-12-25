use std::io::{Cursor, Read};

use app::models::{Ambiente, Categoria, Item, Lugar, Organizador, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use zip::ZipArchive;

const MINIMAL_PDF: &[u8] = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";

async fn user(email: &str) -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: email,
        password: "senha-123456",
    })
    .await
}

#[laravel::test]
async fn exporting_ambiente_generates_zip_with_json_csv_and_attachments(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa Principal",
        tipo: "Casa",
    })
    .await?;
    let garagem = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Garagem",
    })
    .await?;
    let caixa = create!(Organizador {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        nome: "Caixa Azul",
    })
    .await?;
    let ferramentas = create!(Categoria {
        ambiente_id: casa.id,
        nome: "Ferramentas",
    })
    .await?;

    let item = create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        organizador_id: caixa.id,
        categoria_id: ferramentas.id,
        nome: "Furadeira Makita",
        observacoes: "18V, com maleta",
        quantidade: 2,
    })
    .await?;

    let anexos_url = format!("/app/itens/{}/anexos", item.id);
    app.post(&anexos_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::fake_image("frente.png", 80, 60))
        .await
        .assert_status(201);
    app.post(&anexos_url)
        .acting_as(&ana)
        .header("accept", "application/json")
        .attach("arquivo", Attachment::from_data(MINIMAL_PDF, "manual.pdf"))
        .form([("titulo", "Manual Oficial")])
        .await
        .assert_status(201);

    let response = app
        .get(format!("/app/ambientes/{}/exportacao", casa.id))
        .acting_as(&ana)
        .await;
    response.assert_ok();

    assert!(
        response
            .header("content-disposition")
            .unwrap_or_default()
            .contains(".zip")
    );

    let mut archive =
        ZipArchive::new(Cursor::new(response.bytes())).expect("export response should be a valid zip archive");

    let mut names = Vec::new();
    let mut json_content = String::new();
    let mut csv_content = String::new();
    let mut pdf_bytes = Vec::new();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).unwrap();
        let name = entry.name().unwrap().to_string();
        if name == "inventario.json" {
            entry.read_to_string(&mut json_content)?;
        } else if name == "inventario.csv" {
            entry.read_to_string(&mut csv_content)?;
        } else if name.ends_with(".pdf") {
            entry.read_to_end(&mut pdf_bytes)?;
        }
        names.push(name);
    }

    assert!(names.contains(&"README.txt".to_string()));
    assert!(names.contains(&"inventario.json".to_string()));
    assert!(names.contains(&"inventario.csv".to_string()));
    assert!(names.iter().any(|n| n.starts_with("arquivos/") && n.ends_with(".jpg")));
    assert!(names.iter().any(|n| n.starts_with("arquivos/") && n.ends_with(".pdf")));

    let parsed: serde_json::Value = serde_json::from_str(&json_content)?;
    assert_eq!(parsed["ambiente"]["nome"], "Casa Principal");
    assert_eq!(parsed["itens"][0]["nome"], "Furadeira Makita");
    assert_eq!(parsed["itens"][0]["anexos"].as_array().unwrap().len(), 2);

    assert!(csv_content.starts_with('\u{FEFF}'));
    assert!(csv_content.contains("Furadeira Makita"));
    assert!(csv_content.contains("\"18V, com maleta\""));
    assert_eq!(pdf_bytes, MINIMAL_PDF);

    Ok(())
}

#[laravel::test]
async fn strangers_cannot_export_an_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;

    app.get(format!("/app/ambientes/{}/exportacao", casa.id))
        .acting_as(&bia)
        .await
        .assert_status(404);

    Ok(())
}
