use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("itens", |table| {
            table.string("foto").nullable();
        })
        .await?;

    Ok(())
}
