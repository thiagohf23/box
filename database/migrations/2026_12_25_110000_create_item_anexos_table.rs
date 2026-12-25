use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("item_anexos", |table| {
            table.id();
            table.foreign_id("item_id").references("itens").cascade_on_delete();
            table.string("tipo");
            table.string("titulo").nullable();
            table.string("nome_original");
            table.string("caminho");
            table.string("miniatura").nullable();
            table.string("mime");
            table.big_integer("tamanho_bytes").default(0);
            table.boolean("eh_capa").default(false);
            table.integer("ordem").default(0);
            table.timestamps();

            table.index(["item_id", "tipo", "ordem"]);
            table.index(["item_id", "eh_capa"]);
        })
        .await?;

    tx.query(
        "INSERT INTO item_anexos (item_id, tipo, titulo, nome_original, caminho, miniatura, mime, tamanho_bytes, eh_capa, ordem, created_at, updated_at)
         SELECT id, 'foto', NULL, 'foto.jpg', foto, foto_miniatura, 'image/jpeg', 0, 1, 0, created_at, updated_at
         FROM itens
         WHERE foto IS NOT NULL",
    )
    .statement()
    .await?;

    Ok(())
}
