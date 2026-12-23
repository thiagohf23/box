use laravel::model::update;
use laravel::notification;
use laravel::queue::{Queueable, job};

use crate::models::Item;
use crate::notifications::CargaAtrasada;

#[derive(Queueable)]
pub struct VerificarBaterias;

#[job(tries = 3, backoff = [1.minutes(), 5.minutes()])]
impl VerificarBaterias {
    pub async fn handle(self) -> laravel::Result<()> {
        let itens = Item::query().filter(Item::usa_bateria.eq(true)).get().await?;

        for item in itens.into_iter().filter(Item::precisa_de_alerta) {
            alertar(item).await?;
        }

        Ok(())
    }
}

async fn alertar(mut item: Item) -> laravel::Result<()> {
    let ambiente = item.ambiente().await?;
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
