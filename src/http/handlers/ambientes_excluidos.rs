use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{Ambiente, AmbientePolicy};
use crate::support::lixeira;

#[laravel::input]
#[validate(authorize(AmbientePolicy::restore, route))]
pub struct ApagarAmbiente {
    #[validate(required.message("Informe quando o Ambiente foi excluído."))]
    excluido_em: Timestamp,
}

pub async fn destroy(ambiente: Ambiente, Valid(input): Valid<ApagarAmbiente>) -> laravel::Result<Redirect> {
    let filtro = Ambiente::id.eq(ambiente.id) & Ambiente::deleted_at.eq(input.excluido_em);
    let status = if lixeira::apagar_ambientes(filtro).await? == 0 {
        "O Ambiente mudou. Confira antes de apagar de vez."
    } else {
        "Ambiente apagado de vez."
    };

    Ok(Redirect::back().with("status", status))
}
