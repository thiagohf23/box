use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::ambientes;
use crate::models::User;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let ambientes_resumo = match &user {
            Some(user) => ambientes::resumos_para(user).await?,
            None => Vec::new(),
        };

        Ok(props! {
            user => user.map(|user| json!({
                "name": user.name,
                "email": user.email,
                "timezone": user.timezone,
                "ultimo_ambiente_id": user.ultimo_ambiente_id,
            })),
            ambientes_resumo,
            name => laravel::config().app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
        })
    }

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
