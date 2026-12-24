use laravel::validation::invalid;

pub fn normalize(cor: Option<String>) -> laravel::Result<Option<String>> {
    let Some(cor) = cor
        .map(|value| value.trim().to_ascii_uppercase())
        .filter(|value| !value.is_empty())
    else {
        return Ok(None);
    };

    if !is_hex(&cor) {
        invalid!(cor => "Use uma cor no formato #RRGGBB.");
    }

    Ok(Some(cor))
}

fn is_hex(value: &str) -> bool {
    let Some(hex) = value.strip_prefix('#') else {
        return false;
    };

    hex.len() == 6 && hex.bytes().all(|byte| byte.is_ascii_hexdigit())
}
