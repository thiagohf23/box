use std::io::Cursor;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::metadata::Orientation;
use image::{DynamicImage, ImageDecoder, ImageReader, Rgb, RgbImage};
use laravel::http::UploadedFile;
use laravel::storage;
use laravel::validation::invalid;
use uuid::Uuid;

const FULL_MAX_SIDE: u32 = 1600;
const THUMB_MAX_SIDE: u32 = 400;
const FULL_QUALITY: u8 = 88;
const THUMB_QUALITY: u8 = 82;

pub struct FotoProcessada {
    pub original: String,
    pub miniatura: String,
    pub tamanho_bytes: i64,
}

impl FotoProcessada {
    pub fn paths(self) -> [String; 2] {
        [self.original, self.miniatura]
    }
}

pub async fn salvar(upload: &UploadedFile) -> laravel::Result<FotoProcessada> {
    let bytes = upload.bytes().await?;
    let (original_bytes, thumb_bytes) = tokio::task::spawn_blocking(move || processar_imagem(&bytes))
        .await
        .map_err(|error| laravel::Error::msg(format!("Falha ao processar imagem: {error}")))??;

    let tamanho_bytes = original_bytes.len() as i64;
    let id = Uuid::new_v4();
    let original = format!("itens/{id}.jpg");
    let miniatura = format!("itens/{id}_thumb.jpg");

    storage::put(&original, original_bytes).await?;

    if let Err(error) = storage::put(&miniatura, thumb_bytes).await {
        discard([original]).await;
        return Err(error);
    }

    Ok(FotoProcessada {
        original,
        miniatura,
        tamanho_bytes,
    })
}

/// Reports a file that can't be deleted instead of failing, because callers have already finished their database write.
pub async fn discard(paths: impl IntoIterator<Item = String>) {
    for path in paths {
        if let Err(error) = storage::delete(&path).await {
            laravel::report(error);
        }
    }
}

fn processar_imagem(bytes: &[u8]) -> laravel::Result<(Vec<u8>, Vec<u8>)> {
    let reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|_| invalid_photo())?;
    let mut decoder = reader.into_decoder().map_err(|_| invalid_photo())?;
    let orientation = decoder.orientation().unwrap_or(Orientation::NoTransforms);
    let mut img = DynamicImage::from_decoder(decoder).map_err(|_| invalid_photo())?;
    img.apply_orientation(orientation);

    let full = resize_to_fit(&img, FULL_MAX_SIDE, FilterType::Lanczos3);
    let thumb = resize_to_fit(&full, THUMB_MAX_SIDE, FilterType::Triangle);

    let original_bytes = encode_jpeg(&full, FULL_QUALITY)?;
    let thumb_bytes = encode_jpeg(&thumb, THUMB_QUALITY)?;

    Ok((original_bytes, thumb_bytes))
}

fn invalid_photo() -> laravel::Error {
    let result: laravel::Result<()> = (|| {
        invalid!(foto => "Não foi possível ler a imagem enviada.");
    })();
    result.unwrap_err()
}

fn resize_to_fit(img: &DynamicImage, max_side: u32, filter: FilterType) -> DynamicImage {
    if img.width().max(img.height()) > max_side {
        img.resize(max_side, max_side, filter)
    } else {
        img.clone()
    }
}

fn encode_jpeg(img: &DynamicImage, quality: u8) -> laravel::Result<Vec<u8>> {
    let rgb = to_rgb8_on_white(img);
    let mut out = Vec::new();
    JpegEncoder::new_with_quality(&mut out, quality)
        .encode_image(&rgb)
        .map_err(|error| laravel::Error::msg(format!("Falha ao codificar JPEG: {error}")))?;
    Ok(out)
}

fn to_rgb8_on_white(img: &DynamicImage) -> RgbImage {
    if !img.color().has_alpha() {
        return img.to_rgb8();
    }

    let rgba = img.to_rgba8();
    let (width, height) = rgba.dimensions();
    let mut rgb = RgbImage::new(width, height);

    for (x, y, pixel) in rgba.enumerate_pixels() {
        let [r, g, b, a] = pixel.0;
        let alpha = u16::from(a);
        let inv = 255 - alpha;
        let blend = |channel: u8| -> u8 { ((u16::from(channel) * alpha + 255 * inv + 127) / 255) as u8 };
        rgb.put_pixel(x, y, Rgb([blend(r), blend(g), blend(b)]));
    }

    rgb
}
