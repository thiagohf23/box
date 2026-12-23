use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("itens", |table| {
            table.id();
            table.foreign_id("ambiente_id").constrained().cascade_on_delete();
            table.string("nome");
            table.text("observacoes").nullable();
            table.integer("quantidade").default(1);
            table.string("estado").default("bom");
            table.boolean("usa_bateria").default(false);
            table.integer("intervalo_carga_dias").nullable();
            table.timestamp("ultima_carga_em").nullable();
            table.timestamps();

            table.index(["ambiente_id", "created_at"]);
        })
        .await
}
