use std::fs::{self, File};
use std::io::Read;

use app::console::backup;
use app::models::{Ambiente, Item, User};
use flate2::read::GzDecoder;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use tar::Archive;
use uuid::Uuid;

#[laravel::test]
async fn backup_command_packs_sqlite_snapshot_and_private_files(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let ana = create!(User {
        name: "Ana",
        email: "ana@example.com",
        password: "senha-123456",
    })
    .await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
        foto: "itens/foto.jpg",
    })
    .await?;
    storage::put("itens/foto.jpg", b"jpeg-fake-bytes".as_slice()).await?;

    let dir = std::env::temp_dir().join(format!("box-backup-test-{}", Uuid::new_v4()));
    let resultado = backup::executar(&dir, 2).await?;

    assert_eq!(resultado.arquivos_privados, 1);
    assert!(resultado.arquivo.exists());

    let file = File::open(&resultado.arquivo)?;
    let mut archive = Archive::new(GzDecoder::new(file));
    let mut entries = Vec::new();
    let mut sqlite_header = Vec::new();
    let mut foto_bytes = Vec::new();

    for entry in archive.entries()? {
        let mut entry = entry?;
        let path = entry.path()?.to_string_lossy().to_string();
        if path == "database.sqlite" {
            let mut buf = [0u8; 16];
            entry.read_exact(&mut buf)?;
            sqlite_header.extend_from_slice(&buf);
        } else if path == "storage/app/private/itens/foto.jpg" {
            entry.read_to_end(&mut foto_bytes)?;
        }
        entries.push(path);
    }

    assert!(entries.contains(&"database.sqlite".to_string()));
    assert!(entries.contains(&"storage/app/private/itens/foto.jpg".to_string()));
    assert_eq!(&sqlite_header, b"SQLite format 3\0");
    assert_eq!(foto_bytes, b"jpeg-fake-bytes");

    // Create two more backups to confirm retention pruning keeps only 2.
    app.travel(2.seconds());
    backup::executar(&dir, 2).await?;
    app.travel(2.seconds());
    backup::executar(&dir, 2).await?;

    let restantes: Vec<_> = fs::read_dir(&dir)?
        .filter_map(Result::ok)
        .filter(|e| e.file_name().to_string_lossy().ends_with(".tar.gz"))
        .collect();
    assert_eq!(restantes.len(), 2);

    let _ = fs::remove_dir_all(&dir);
    Ok(())
}
