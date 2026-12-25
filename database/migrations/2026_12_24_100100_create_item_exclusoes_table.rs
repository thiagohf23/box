use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("item_exclusoes", |table| {
            table.id();
            table.foreign_id("item_id").references("itens").cascade_on_delete();
            table.big_integer("quantidade");
            table.string("motivo");
            table.timestamps();

            table.index(["item_id"]);
            table.index(["created_at"]);
        })
        .await
}
