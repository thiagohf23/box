use laravel::prelude::*;
use laravel::queue::{Queueable, job};

use crate::models::{Ambiente, ItemExclusao};
use crate::support::lixeira;

#[derive(Queueable)]
pub struct LimparLixeira;

#[job]
impl LimparLixeira {
    pub async fn handle(self) -> laravel::Result<()> {
        let limite = laravel::now().minus(lixeira::DIAS.days()).timestamp();
        lixeira::apagar_exclusoes(ItemExclusao::created_at.le(limite)).await?;
        lixeira::apagar_ambientes(Ambiente::deleted_at.le(limite)).await?;

        Ok(())
    }
}
