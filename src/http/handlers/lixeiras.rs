use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::http::handlers::itens::foto_miniatura_url;
use crate::models::{Ambiente, AmbientePolicy, Item, ItemExclusao, MotivoExclusao, User};
use crate::support::{lixeira, toast};

#[derive(Serialize)]
struct ExclusaoView {
    id: u64,
    nome: String,
    foto: Option<String>,
    quantidade: i64,
    motivo: MotivoExclusao,
    excluido_em: Timestamp,
    dias_restantes: i64,
}

impl ExclusaoView {
    fn new(exclusao: ItemExclusao) -> laravel::Result<Self> {
        Ok(Self {
            id: exclusao.id,
            nome: exclusao.item.nome.clone(),
            foto: foto_miniatura_url(&exclusao.item)?,
            quantidade: exclusao.quantidade,
            motivo: exclusao.motivo,
            excluido_em: exclusao.created_at,
            dias_restantes: lixeira::dias_restantes(exclusao.created_at),
        })
    }
}

pub async fn show(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Page> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;

    let exclusoes = ItemExclusao::query()
        .has_where(ItemExclusao::item, Item::ambiente_id.eq(ambiente.id))
        .with(ItemExclusao::item)
        .order_by(ItemExclusao::created_at.desc())
        .order_by(ItemExclusao::id.desc())
        .get()
        .await?
        .into_iter()
        .map(ExclusaoView::new)
        .collect::<laravel::Result<Vec<_>>>()?;

    Ok(inertia::render("app/lixeira/Index", props! { ambiente, exclusoes }))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, ambiente: Ambiente) -> laravel::Result<Redirect> {
    user.authorize(AmbientePolicy::view, &ambiente).await?;
    let filtro = ItemExclusao::em_ambiente_ativo() & ItemExclusao::item.exists_where(Item::ambiente_id.eq(ambiente.id));
    lixeira::apagar_exclusoes(filtro).await?;

    toast::flash("Lixeira esvaziada.")?;

    Ok(Redirect::back().with("status", "Lixeira esvaziada."))
}
