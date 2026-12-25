use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("itens", |table| {
            table.index(["lugar_id"]);
            table.index(["organizador_id"]);
            table.index(["categoria_id"]);
            table.index(["ambiente_id", "deleted_at"]);
            table.index(["usa_bateria", "deleted_at"]);
        })
        .await?;

    tx.schema()
        .alter("organizadores", |table| {
            table.index(["ambiente_id"]);
        })
        .await
}
