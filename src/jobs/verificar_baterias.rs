use laravel::model::update;
use laravel::notification;
use laravel::queue::{Queueable, job};

use crate::models::{Ambiente, Item};
use crate::notifications::CargaAtrasada;

#[derive(Queueable)]
pub struct VerificarBaterias;

#[job(tries = 3, backoff = [1.minutes(), 5.minutes()])]
impl VerificarBaterias {
    pub async fn handle(self) -> laravel::Result<()> {
        let ambientes_ativos = Ambiente::query().filter(Ambiente::ativo()).select_column(Ambiente::id);
        let itens = Item::query()
            .filter(Item::usa_bateria.eq(true) & Item::no_inventario())
            .filter(Item::ambiente_id.is_in(ambientes_ativos))
            .get()
            .await?;

        for item in itens.into_iter().filter(Item::precisa_de_alerta) {
            alertar(item).await?;
        }

        Ok(())
    }
}

async fn alertar(mut item: Item) -> laravel::Result<()> {
    let ambiente = item.ambiente().await?;
    if ambiente.deleted_at.is_some() {
        return Ok(());
    }

    let destinatarios = ambiente.recipients().await?;

    notification::to(destinatarios.as_slice())
        .queue(CargaAtrasada {
            item: item.nome.clone(),
            ambiente: ambiente.nome,
            dias_de_atraso: item.dias_de_atraso(),
        })
        .await?;

    update!(item {
        ultimo_alerta_em: laravel::now()
    })
    .await?;

    Ok(())
}
