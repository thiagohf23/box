use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct Confirmation {
    #[validate(
        required.message("Informe a senha."),
        current_password.message("A senha está incorreta."),
    )]
    password: Password,
}

// Rehashing the same password invalidates every other session and remember cookie...
pub async fn destroy(auth: Auth<User>, Valid(input): Valid<Confirmation>) -> laravel::Result<Redirect> {
    auth.update_password(&input.password).await?;

    Ok(Redirect::back().with("status", "Você saiu dos outros dispositivos."))
}
