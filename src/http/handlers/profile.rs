use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use crate::models::{Passkey, User};

pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let passkeys = Passkey::query()
        .filter(Passkey::user_id.eq(user.id))
        .latest(Passkey::created_at)
        .get()
        .await?;

    Ok(inertia::render("app/Profile", props! { passkeys }))
}
