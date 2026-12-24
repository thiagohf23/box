use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for table_name in ["ambientes", "lugares", "organizadores", "categorias"] {
        tx.schema()
            .alter(table_name, |table| {
                table.string("cor").nullable();
            })
            .await?;
    }

    Ok(())
}
