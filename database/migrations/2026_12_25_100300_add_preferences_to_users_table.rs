use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table
                .foreign_id("ultimo_ambiente_id")
                .nullable()
                .references("ambientes")
                .null_on_delete();
            table.string("timezone").default("America/Sao_Paulo");
        })
        .await
}
