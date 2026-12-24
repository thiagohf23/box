use laravel::prelude::*;

use crate::http::handlers::ambientes;

#[laravel::auth::page(home)]
pub async fn show() -> Redirect {
    redirect!(ambientes::index)
}
