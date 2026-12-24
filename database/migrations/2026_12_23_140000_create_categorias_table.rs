use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("categorias", |table| {
            table.id();
            table.foreign_id("ambiente_id").constrained().cascade_on_delete();
            table.string("nome");
            table.timestamps();

            table.unique(["ambiente_id", "nome"]);
        })
        .await?;

    tx.schema()
        .alter("itens", |table| {
            table
                .foreign_id("categoria_id")
                .nullable()
                .references("categorias")
                .null_on_delete();
        })
        .await
}
