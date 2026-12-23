use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("itens", |table| {
            table.foreign_id("lugar_id").nullable().references("lugares").null_on_delete();
            table
                .foreign_id("organizador_id")
                .nullable()
                .references("organizadores")
                .null_on_delete();
        })
        .await
}
