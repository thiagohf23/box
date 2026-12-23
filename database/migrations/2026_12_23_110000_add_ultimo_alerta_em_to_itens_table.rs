use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("itens", |table| {
            table.timestamp("ultimo_alerta_em").nullable();
        })
        .await
}
