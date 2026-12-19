use laravel::db::seeder;
use laravel::model::create;

use crate::config::seed::FirstUser;
use crate::models::User;

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    let config = laravel::config();
    let first = config.section::<FirstUser>();

    let (Some(email), Some(password)) = (&first.email, &first.password) else {
        tracing::warn!("set SEED_USER_EMAIL and SEED_USER_PASSWORD to create the first user");
        return Ok(());
    };

    if password.chars().count() < 8 {
        tracing::warn!("SEED_USER_PASSWORD needs at least 8 characters");
        return Ok(());
    }

    let email = email.to_lowercase();

    let name = first.name.clone().unwrap_or_else(|| "Administrador".to_string());

    User::first_or_create(
        User::email.eq(&email),
        create!(User {
            name,
            password: password,
            ..
        }),
    )
    .await?;

    Ok(())
}
