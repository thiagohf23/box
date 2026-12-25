use std::collections::HashMap;
use std::io::{Cursor, Write};

use laravel::auth::Authenticated;
use laravel::http::Download;
use laravel::prelude::*;
use laravel::storage;
use serde::Serialize;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::models::{Ambiente, AmbientePolicy, Categoria, Item, ItemAnexo, Lugar, Organizador, TipoAnexo, User};

#[derive(Serialize)]
struct ExportPayload {
    versao: u32,
    exportado_em: String,
    ambiente: ExportAmbiente,
    lugares: Vec<ExportLugar>,
    categorias: Vec<ExportCategoria>,
    itens: Vec<ExportItem>,
}

#[derive(Serialize)]
struct ExportAmbiente {
    id: u64,
    nome: String,
    tipo: String,
    cor: Option<String>,
}

#[derive(Serialize)]
struct ExportLugar {
    id: u64,
    nome: String,
    cor: Option<String>,
    organizadores: Vec<ExportOrganizador>,
}

#[derive(Serialize)]
struct ExportOrganizador {
    id: u64,
    nome: String,
    cor: Option<String>,
}

#[derive(Serialize)]
struct ExportCategoria {
    id: u64,
    nome: String,
    cor: Option<String>,
}

#[derive(Serialize)]
struct ExportAnexo {
    tipo: TipoAnexo,
    titulo: Option<String>,
    nome_original: String,
    eh_capa: bool,
    arquivo_zip: String,
}

#[derive(Serialize)]
struct ExportItem {
    id: u64,
    nome: String,
    lugar: Option<String>,
    organizador: Option<String>,
    categoria: Option<String>,
    quantidade: i64,
    estado: String,
    observacoes: Option<String>,
    usa_bateria: bool,
    intervalo_carga_dias: Option<i64>,
    ultima_carga_em: Option<String>,
    ultimo_uso_em: Option<String>,
    criado_em: String,
    anexos: Vec<ExportAnexo>,
}

pub async fn show(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Download> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let lugares = Lugar::query()
        .filter(Lugar::ambiente_id.eq(ambiente.id))
        .order_by(Lugar::nome.asc())
        .get()
        .await?;
    let organizadores = Organizador::query()
        .filter(Organizador::ambiente_id.eq(ambiente.id))
        .order_by(Organizador::nome.asc())
        .get()
        .await?;
    let categorias = Categoria::query()
        .filter(Categoria::ambiente_id.eq(ambiente.id))
        .order_by(Categoria::nome.asc())
        .get()
        .await?;
    let itens = Item::query()
        .filter(Item::ambiente_id.eq(ambiente.id) & Item::no_inventario())
        .order_by(Item::created_at.desc())
        .order_by(Item::id.desc())
        .get()
        .await?;

    let item_ids: Vec<u64> = itens.iter().map(|item| item.id).collect();
    let anexos = if item_ids.is_empty() {
        Vec::new()
    } else {
        ItemAnexo::query()
            .filter(ItemAnexo::item_id.is_in(&item_ids))
            .order_by(ItemAnexo::eh_capa.desc())
            .order_by(ItemAnexo::ordem.asc())
            .order_by(ItemAnexo::id.asc())
            .get()
            .await?
    };

    let lugares_por_id: HashMap<u64, &str> = lugares.iter().map(|l| (l.id, l.nome.as_str())).collect();
    let orgs_por_id: HashMap<u64, &str> = organizadores.iter().map(|o| (o.id, o.nome.as_str())).collect();
    let cats_por_id: HashMap<u64, &str> = categorias.iter().map(|c| (c.id, c.nome.as_str())).collect();

    let mut anexos_por_item: HashMap<u64, Vec<ItemAnexo>> = HashMap::new();
    for anexo in anexos {
        anexos_por_item.entry(anexo.item_id).or_default().push(anexo);
    }

    let mut arquivos_zip: Vec<(String, Vec<u8>)> = Vec::new();
    let mut export_itens = Vec::with_capacity(itens.len());
    let mut total_fotos = 0usize;
    let mut total_docs = 0usize;

    for item in &itens {
        let pasta = format!("arquivos/{}-{}", item.id, slugify(&item.nome));
        let mut item_export_anexos = Vec::new();

        if let Some(lista) = anexos_por_item.remove(&item.id) {
            for (idx, anexo) in lista.into_iter().enumerate() {
                let bytes = match storage::get_with_limit(&anexo.caminho, 32 * 1024 * 1024).await {
                    Ok(b) => b.to_vec(),
                    Err(_) => continue,
                };
                let ext = if anexo.tipo == TipoAnexo::Documento {
                    "pdf"
                } else {
                    "jpg"
                };
                let base_slug = slugify(
                    anexo
                        .titulo
                        .as_deref()
                        .filter(|t| !t.trim().is_empty())
                        .unwrap_or(&anexo.nome_original),
                );
                let destino_zip = format!("{pasta}/{:02}-{base_slug}.{ext}", idx + 1);

                if anexo.tipo == TipoAnexo::Documento {
                    total_docs += 1;
                } else {
                    total_fotos += 1;
                }

                arquivos_zip.push((destino_zip.clone(), bytes));
                item_export_anexos.push(ExportAnexo {
                    tipo: anexo.tipo,
                    titulo: anexo.titulo,
                    nome_original: anexo.nome_original,
                    eh_capa: anexo.eh_capa,
                    arquivo_zip: destino_zip,
                });
            }
        } else if let Some(foto_path) = item.foto.as_deref()
            && let Ok(bytes) = storage::get_with_limit(foto_path, 32 * 1024 * 1024).await
        {
            let destino_zip = format!("{pasta}/01-foto.jpg");
            total_fotos += 1;
            arquivos_zip.push((destino_zip.clone(), bytes.to_vec()));
            item_export_anexos.push(ExportAnexo {
                tipo: TipoAnexo::Foto,
                titulo: None,
                nome_original: "foto.jpg".to_string(),
                eh_capa: true,
                arquivo_zip: destino_zip,
            });
        }

        export_itens.push(ExportItem {
            id: item.id,
            nome: item.nome.clone(),
            lugar: item
                .lugar_id
                .and_then(|id| lugares_por_id.get(&id).copied().map(str::to_string)),
            organizador: item
                .organizador_id
                .and_then(|id| orgs_por_id.get(&id).copied().map(str::to_string)),
            categoria: item
                .categoria_id
                .and_then(|id| cats_por_id.get(&id).copied().map(str::to_string)),
            quantidade: item.quantidade,
            estado: serde_json::to_value(item.estado)
                .ok()
                .and_then(|v| v.as_str().map(str::to_string))
                .unwrap_or_else(|| "bom".to_string()),
            observacoes: item.observacoes.clone(),
            usa_bateria: item.usa_bateria,
            intervalo_carga_dias: item.intervalo_carga_dias,
            ultima_carga_em: item.ultima_carga_em.map(|t| t.to_string()),
            ultimo_uso_em: item.ultimo_uso_em.map(|t| t.to_string()),
            criado_em: item.created_at.to_string(),
            anexos: item_export_anexos,
        });
    }

    let agora = laravel::now().timestamp();
    let exportado_em = agora.to_string();
    let data_arquivo = agora.strftime("%Y%m%d-%H%M").to_string();

    let payload = ExportPayload {
        versao: 1,
        exportado_em: exportado_em.clone(),
        ambiente: ExportAmbiente {
            id: ambiente.id,
            nome: ambiente.nome.clone(),
            tipo: ambiente.tipo.clone(),
            cor: ambiente.cor.clone(),
        },
        lugares: lugares
            .iter()
            .map(|l| ExportLugar {
                id: l.id,
                nome: l.nome.clone(),
                cor: l.cor.clone(),
                organizadores: organizadores
                    .iter()
                    .filter(|o| o.lugar_id == l.id)
                    .map(|o| ExportOrganizador {
                        id: o.id,
                        nome: o.nome.clone(),
                        cor: o.cor.clone(),
                    })
                    .collect(),
            })
            .collect(),
        categorias: categorias
            .iter()
            .map(|c| ExportCategoria {
                id: c.id,
                nome: c.nome.clone(),
                cor: c.cor.clone(),
            })
            .collect(),
        itens: export_itens,
    };

    let json_bytes = serde_json::to_vec_pretty(&payload)
        .map_err(|e| laravel::Error::msg(format!("Falha ao serializar JSON de exportação: {e}")))?;
    let csv_bytes = build_csv(&payload.itens).into_bytes();
    let readme = format!(
        "Exportação do Box — Ambiente: {} ({})\nExportado em: {}\nItens ativos: {}\nFotos incluídas: {}\nDocumentos PDF incluídos: {}\n\nArquivos incluídos:\n- inventario.json (dados completos estruturados)\n- inventario.csv (planilha compatível com Excel / Google Sheets)\n- arquivos/ (fotos originais e documentos PDF organizados por item)\n",
        ambiente.nome,
        ambiente.tipo,
        exportado_em,
        payload.itens.len(),
        total_fotos,
        total_docs
    );

    let zip_bytes = tokio::task::spawn_blocking(move || -> laravel::Result<Vec<u8>> {
        let mut cursor = Cursor::new(Vec::new());
        {
            let mut zip = ZipWriter::new(&mut cursor);
            let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

            zip.start_file("README.txt", options)
                .map_err(|e| laravel::Error::msg(format!("Erro ZIP: {e}")))?;
            zip.write_all(readme.as_bytes())?;

            zip.start_file("inventario.json", options)
                .map_err(|e| laravel::Error::msg(format!("Erro ZIP: {e}")))?;
            zip.write_all(&json_bytes)?;

            zip.start_file("inventario.csv", options)
                .map_err(|e| laravel::Error::msg(format!("Erro ZIP: {e}")))?;
            zip.write_all(&csv_bytes)?;

            let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
            for (path, data) in arquivos_zip {
                // JPEGs and PDFs are already compressed, so Stored avoids wasting CPU while preserving valid ZIP entries.
                zip.start_file(&path, stored)
                    .map_err(|e| laravel::Error::msg(format!("Erro ZIP: {e}")))?;
                zip.write_all(&data)?;
            }

            zip.finish()
                .map_err(|e| laravel::Error::msg(format!("Erro ao finalizar ZIP: {e}")))?;
        }
        Ok(cursor.into_inner())
    })
    .await
    .map_err(|e| laravel::Error::msg(format!("Falha na tarefa de exportação ZIP: {e}")))??;

    let filename = format!("box-{}-{data_arquivo}.zip", slugify(&ambiente.nome));

    Ok(Download::new(filename, zip_bytes))
}

fn build_csv(itens: &[ExportItem]) -> String {
    let mut out = String::from(
        "\u{FEFF}ID,Nome,Lugar,Organizador,Categoria,Quantidade,Estado,Usa Bateria,Intervalo Carga (dias),Observacoes,Fotos,Documentos,Criado em\r\n",
    );

    for item in itens {
        let fotos = item
            .anexos
            .iter()
            .filter(|a| a.tipo == TipoAnexo::Foto)
            .map(|a| a.arquivo_zip.as_str())
            .collect::<Vec<_>>()
            .join(" ; ");
        let docs = item
            .anexos
            .iter()
            .filter(|a| a.tipo == TipoAnexo::Documento)
            .map(|a| a.arquivo_zip.as_str())
            .collect::<Vec<_>>()
            .join(" ; ");

        let cols = [
            item.id.to_string(),
            item.nome.clone(),
            item.lugar.clone().unwrap_or_default(),
            item.organizador.clone().unwrap_or_default(),
            item.categoria.clone().unwrap_or_default(),
            item.quantidade.to_string(),
            item.estado.clone(),
            if item.usa_bateria { "Sim" } else { "Não" }.to_string(),
            item.intervalo_carga_dias.map(|d| d.to_string()).unwrap_or_default(),
            item.observacoes.clone().unwrap_or_default(),
            fotos,
            docs,
            item.criado_em.clone(),
        ];

        for (idx, col) in cols.iter().enumerate() {
            if idx > 0 {
                out.push(',');
            }
            out.push_str(&csv_escape(col));
        }
        out.push_str("\r\n");
    }

    out
}

fn csv_escape(value: &str) -> String {
    if value.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}

fn slugify(value: &str) -> String {
    let mut slug = String::new();
    let mut prev_dash = false;

    for ch in value.chars() {
        let ascii = match ch {
            'á' | 'à' | 'ã' | 'â' | 'ä' | 'Á' | 'À' | 'Ã' | 'Â' | 'Ä' => 'a',
            'é' | 'è' | 'ê' | 'ë' | 'É' | 'È' | 'Ê' | 'Ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' | 'Í' | 'Ì' | 'Î' | 'Ï' => 'i',
            'ó' | 'ò' | 'õ' | 'ô' | 'ö' | 'Ó' | 'Ò' | 'Õ' | 'Ô' | 'Ö' => 'o',
            'ú' | 'ù' | 'û' | 'ü' | 'Ú' | 'Ù' | 'Û' | 'Ü' => 'u',
            'ç' | 'Ç' => 'c',
            c if c.is_ascii_alphanumeric() => c.to_ascii_lowercase(),
            _ => '-',
        };

        if ascii == '-' {
            if !slug.is_empty() && !prev_dash {
                slug.push('-');
                prev_dash = true;
            }
        } else {
            slug.push(ascii);
            prev_dash = false;
        }

        if slug.len() >= 48 {
            break;
        }
    }

    let trimmed = slug.trim_matches('-');
    if trimmed.is_empty() {
        "item".to_string()
    } else {
        trimmed.to_string()
    }
}
