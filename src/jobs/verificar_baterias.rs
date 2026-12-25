use std::collections::{HashMap, HashSet};

use laravel::model::update;
use laravel::notification;
use laravel::queue::{Queueable, job};

use crate::models::{Ambiente, AmbienteMembro, Item, StatusMembro, User};
use crate::notifications::CargaAtrasada;

#[derive(Queueable)]
pub struct VerificarBaterias;

#[job(tries = 3, backoff = [1.minutes(), 5.minutes()])]
impl VerificarBaterias {
    pub async fn handle(self) -> laravel::Result<()> {
        let ambientes = Ambiente::query().filter(Ambiente::ativo()).get().await?;
        if ambientes.is_empty() {
            return Ok(());
        }

        let ambiente_ids: Vec<u64> = ambientes.iter().map(|ambiente| ambiente.id).collect();
        let itens: Vec<Item> = Item::query()
            .filter(Item::usa_bateria.eq(true) & Item::no_inventario())
            .filter(Item::ambiente_id.is_in(&ambiente_ids))
            .get()
            .await?
            .into_iter()
            .filter(Item::precisa_de_alerta)
            .collect();

        if itens.is_empty() {
            return Ok(());
        }

        let ambientes_por_id: HashMap<u64, Ambiente> =
            ambientes.into_iter().map(|ambiente| (ambiente.id, ambiente)).collect();

        let ids_com_alerta: Vec<u64> = itens
            .iter()
            .map(|item| item.ambiente_id)
            .collect::<HashSet<_>>()
            .into_iter()
            .collect();

        let membros = AmbienteMembro::query()
            .filter(AmbienteMembro::ambiente_id.is_in(&ids_com_alerta) & AmbienteMembro::status.eq(StatusMembro::Ativo))
            .get()
            .await?;

        let mut user_ids = HashSet::new();
        let mut membros_por_ambiente: HashMap<u64, Vec<u64>> = HashMap::new();

        for id in &ids_com_alerta {
            if let Some(ambiente) = ambientes_por_id.get(id) {
                user_ids.insert(ambiente.owner_id);
            }
        }
        for membro in membros {
            user_ids.insert(membro.user_id);
            membros_por_ambiente
                .entry(membro.ambiente_id)
                .or_default()
                .push(membro.user_id);
        }

        let users_por_id: HashMap<u64, User> = User::query()
            .filter(User::id.is_in(user_ids.into_iter().collect::<Vec<_>>()))
            .get()
            .await?
            .into_iter()
            .map(|user| (user.id, user))
            .collect();

        for mut item in itens {
            let Some(ambiente) = ambientes_por_id.get(&item.ambiente_id) else {
                continue;
            };

            let mut destinatario_ids = vec![ambiente.owner_id];
            if let Some(extra) = membros_por_ambiente.get(&ambiente.id) {
                for &id in extra {
                    if !destinatario_ids.contains(&id) {
                        destinatario_ids.push(id);
                    }
                }
            }

            let destinatarios: Vec<User> = destinatario_ids
                .into_iter()
                .filter_map(|id| users_por_id.get(&id).cloned())
                .collect();

            if destinatarios.is_empty() {
                continue;
            }

            notification::to(destinatarios.as_slice())
                .queue(CargaAtrasada {
                    item: item.nome.clone(),
                    ambiente: ambiente.nome.clone(),
                    dias_de_atraso: item.dias_de_atraso(),
                })
                .await?;

            update!(item {
                ultimo_alerta_em: laravel::now()
            })
            .await?;
        }

        Ok(())
    }
}
