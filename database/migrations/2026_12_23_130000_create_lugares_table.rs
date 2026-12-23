use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("lugares", |table| {
            table.id();
            table.foreign_id("ambiente_id").constrained().cascade_on_delete();
            table.string("nome");
            table.timestamps();

            table.unique(["ambiente_id", "nome"]);
        })
        .await?;

    tx.schema()
        .create("organizadores", |table| {
            table.id();
            table.foreign_id("ambiente_id").constrained().cascade_on_delete();
            table.foreign_id("lugar_id").references("lugares").cascade_on_delete();
            table.string("nome");
            table.timestamps();

            table.unique(["lugar_id", "nome"]);
        })
        .await
}
