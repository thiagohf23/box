use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("ambientes", |table| {
            table.id();
            table.foreign_id("owner_id").references("users").cascade_on_delete();
            table.string("nome");
            table.string("tipo");
            table.big_integer("saldo").default(0);
            table.timestamps();

            table.unique(["owner_id", "nome"]);
        })
        .await?;

    tx.schema()
        .create("ambiente_membros", |table| {
            table.id();
            table.foreign_id("ambiente_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("status").default("ativo");
            table.timestamps();

            table.unique(["ambiente_id", "user_id"]);
        })
        .await
}
