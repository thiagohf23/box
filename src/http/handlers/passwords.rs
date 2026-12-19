use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct NewPassword {
    #[validate(
        required.message("Informe a senha atual."),
        current_password.message("A senha atual está incorreta."),
    )]
    current_password: Password,
    #[validate(
        required.message("Informe a nova senha."),
        password.message("A nova senha precisa ter pelo menos 8 caracteres."),
        confirmed.message("A confirmação não confere."),
    )]
    password: Password,
}

pub async fn update(auth: Auth<User>, Valid(input): Valid<NewPassword>) -> laravel::Result<Redirect> {
    auth.update_password(&input.password).await?;

    Ok(Redirect::back().with("status", "Senha alterada."))
}
