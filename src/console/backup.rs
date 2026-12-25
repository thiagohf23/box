use std::fs::{self, File};
use std::path::{Path, PathBuf};

use flate2::Compression;
use flate2::write::GzEncoder;
use laravel::console::{Console, command};
use laravel::db;
use laravel::storage;
use laravel::stream::TryStreamExt;
use tar::Builder;
use uuid::Uuid;

pub struct BackupCriado {
    pub arquivo: PathBuf,
    pub arquivos_privados: usize,
    pub tamanho_bytes: u64,
}

/// Cria um backup completo (.tar.gz) com snapshot consistente do SQLite e todos os arquivos privados (fotos).
#[command("box:backup")]
pub async fn backup(
    /// Diretório onde o arquivo .tar.gz será salvo.
    #[arg(long, default_value = "storage/backups")]
    destino: PathBuf,
    /// Quantos backups mais recentes manter (0 mantém todos).
    #[arg(long, default_value_t = 10)]
    manter: usize,
    console: &mut Console,
) -> laravel::Result<()> {
    let resultado = executar(&destino, manter).await?;
    console.success(format!(
        "Backup criado em {} ({} bytes, {} arquivo(s) privado(s)).",
        resultado.arquivo.display(),
        resultado.tamanho_bytes,
        resultado.arquivos_privados,
    ));

    Ok(())
}

pub async fn executar(destino: &Path, manter: usize) -> laravel::Result<BackupCriado> {
    fs::create_dir_all(destino)?;

    let agora = laravel::now().timestamp().strftime("%Y%m%d-%H%M%S").to_string();
    let tag = Uuid::new_v4().simple().to_string();
    let sqlite_temp = destino.join(format!(".snapshot-{agora}-{tag}.sqlite"));
    let arquivo_parcial = destino.join(format!(".box-{agora}-{tag}.tar.gz.parcial"));
    let arquivo_final = destino.join(format!("box-{agora}.tar.gz"));
    let arquivo_final = if arquivo_final.exists() {
        destino.join(format!("box-{agora}-{}.tar.gz", &tag[..8]))
    } else {
        arquivo_final
    };

    let sqlite_str = sqlite_temp.to_string_lossy().to_string();
    let resultado = criar_pacote(&sqlite_temp, &sqlite_str, &arquivo_parcial, &arquivo_final).await;
    let _ = fs::remove_file(&sqlite_temp);
    if resultado.is_err() {
        let _ = fs::remove_file(&arquivo_parcial);
    }
    let criado = resultado?;

    if manter > 0 {
        podar_antigos(destino, manter)?;
    }

    Ok(criado)
}

async fn criar_pacote(
    sqlite_temp: &Path,
    sqlite_str: &str,
    arquivo_parcial: &Path,
    arquivo_final: &Path,
) -> laravel::Result<BackupCriado> {
    db::query!("VACUUM INTO {sqlite_str}").statement().await?;

    let caminhos: Vec<String> = storage::all_files("")?.try_collect().await?;
    let mut arquivos_storage = Vec::with_capacity(caminhos.len());
    for caminho in caminhos {
        let conteudo = storage::get_with_limit(&caminho, 32 * 1024 * 1024).await?;
        arquivos_storage.push((caminho, conteudo));
    }

    let arquivos_privados = arquivos_storage.len();
    let sqlite_path = sqlite_temp.to_path_buf();
    let parcial_path = arquivo_parcial.to_path_buf();

    tokio::task::spawn_blocking(move || -> laravel::Result<()> {
        let file = File::create(&parcial_path)?;
        let encoder = GzEncoder::new(file, Compression::default());
        let mut tar = Builder::new(encoder);

        tar.append_path_with_name(&sqlite_path, "database.sqlite")?;

        for (caminho, bytes) in arquivos_storage {
            let mut header = tar::Header::new_gnu();
            header.set_size(bytes.len() as u64);
            header.set_mode(0o644);
            header.set_cksum();
            tar.append_data(&mut header, format!("storage/app/private/{caminho}"), bytes.as_ref())?;
        }

        let encoder = tar.into_inner()?;
        encoder.finish()?;
        Ok(())
    })
    .await
    .map_err(|error| laravel::Error::msg(format!("Falha ao empacotar backup: {error}")))??;

    fs::rename(arquivo_parcial, arquivo_final)?;
    let tamanho_bytes = fs::metadata(arquivo_final)?.len();

    Ok(BackupCriado {
        arquivo: arquivo_final.to_path_buf(),
        arquivos_privados,
        tamanho_bytes,
    })
}

fn podar_antigos(destino: &Path, manter: usize) -> laravel::Result<()> {
    let mut pacotes: Vec<PathBuf> = fs::read_dir(destino)?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with("box-") && name.ends_with(".tar.gz"))
        })
        .collect();

    pacotes.sort();
    pacotes.reverse();

    for antigo in pacotes.into_iter().skip(manter) {
        let _ = fs::remove_file(antigo);
    }

    Ok(())
}
