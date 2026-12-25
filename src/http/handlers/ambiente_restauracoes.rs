use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{Ambiente, AmbientePolicy, User};

pub async fn store(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Redirect> {
    user.authorize(AmbientePolicy::restore, &ambiente).await?;

    let excluido = Ambiente::query().filter(Ambiente::id.eq(ambiente.id) & Ambiente::deleted_at.is_not_null());
    if update!(excluido {
        deleted_at: None::<Timestamp>
    })
    .await?
        == 0
    {
        return Err(laravel::abort(404));
    }

    Ok(Redirect::back().with("status", "Ambiente restaurado."))
}
