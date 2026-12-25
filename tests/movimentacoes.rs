use app::models::{Ambiente, Categoria, Item, ItemExclusao, Lugar, Organizador, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user(email: &str) -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: email,
        password: "senha-123456",
    })
    .await
}

#[laravel::test]
async fn quantity_updates_atomically_with_optimistic_concurrency(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Pilha AA",
        quantidade: 4,
    })
    .await?;

    let url = format!("/app/itens/{}/quantidade", item.id);

    app.put(&url)
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/itens", casa.id))
        .form([("quantidade", "6"), ("quantidade_original", "4")])
        .await
        .assert_redirect_back();

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 6);

    // Stale concurrency check rejects overwrite.
    app.put(&url)
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/itens", casa.id))
        .form([("quantidade", "8"), ("quantidade_original", "4")])
        .await
        .assert_redirect_back_with_errors(&["quantidade"]);

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 6);

    Ok(())
}

#[laravel::test]
async fn moving_item_across_ambientes_matches_category_case_insensitively(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;

    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    let sitio = create!(Ambiente {
        owner_id: ana.id,
        nome: "Sítio",
        tipo: "Sítio",
    })
    .await?;
    let alheio = create!(Ambiente {
        owner_id: bia.id,
        nome: "Alheio",
        tipo: "Casa",
    })
    .await?;

    let cat_casa = create!(Categoria {
        ambiente_id: casa.id,
        nome: "Ferramentas",
    })
    .await?;
    let cat_sitio = create!(Categoria {
        ambiente_id: sitio.id,
        nome: "ferramentas",
    })
    .await?;
    let galpao = create!(Lugar {
        ambiente_id: sitio.id,
        nome: "Galpão",
    })
    .await?;

    let item = create!(Item {
        ambiente_id: casa.id,
        categoria_id: cat_casa.id,
        nome: "Serrote",
    })
    .await?;

    let url = format!("/app/itens/{}/movimentacao", item.id);

    // Moving to an unauthorized ambiente fails with 404.
    app.post(&url)
        .acting_as(&ana)
        .form([("ambiente_destino_id", alheio.id.to_string())])
        .await
        .assert_status(404);

    // Moving to Sítio maps category "Ferramentas" -> "ferramentas" automatically.
    app.post(&url)
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/itens", casa.id))
        .form([
            ("ambiente_destino_id", sitio.id.to_string()),
            ("lugar_id", galpao.id.to_string()),
        ])
        .await
        .assert_redirect_back();

    let movido = Item::find_or_fail(item.id).await?;
    assert_eq!(movido.ambiente_id, sitio.id);
    assert_eq!(movido.lugar_id, Some(galpao.id));
    assert_eq!(movido.categoria_id, Some(cat_sitio.id));

    // Moving to an ambiente without matching category clears categoria_id.
    let escritorio = create!(Ambiente {
        owner_id: ana.id,
        nome: "Escritório",
        tipo: "Escritório",
    })
    .await?;
    app.post(&url)
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/itens", sitio.id))
        .form([("ambiente_destino_id", escritorio.id.to_string())])
        .await
        .assert_redirect_back();

    let movido2 = Item::find_or_fail(item.id).await?;
    assert_eq!(movido2.ambiente_id, escritorio.id);
    assert_eq!(movido2.categoria_id, None);
    assert_eq!(movido2.lugar_id, None);

    Ok(())
}

#[laravel::test]
async fn moving_organizador_updates_all_its_items_atomically(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    let quarto = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Quarto",
    })
    .await?;
    let sala = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Sala",
    })
    .await?;
    let caixa = create!(Organizador {
        ambiente_id: casa.id,
        lugar_id: quarto.id,
        nome: "Caixa Preta",
    })
    .await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        lugar_id: quarto.id,
        organizador_id: caixa.id,
        nome: "Carregador",
    })
    .await?;

    app.post(format!("/app/organizadores/{}/movimentacao", caixa.id))
        .acting_as(&ana)
        .from(&format!("/app/ambientes/{}/lugares", casa.id))
        .form([("lugar_destino_id", sala.id.to_string())])
        .await
        .assert_redirect_back();

    assert_eq!(Organizador::find_or_fail(caixa.id).await?.lugar_id, sala.id);
    assert_eq!(Item::find_or_fail(item.id).await?.lugar_id, Some(sala.id));
    assert_eq!(Item::find_or_fail(item.id).await?.organizador_id, Some(caixa.id));

    Ok(())
}

#[laravel::test]
async fn inline_json_creation_and_case_insensitive_uniqueness(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;

    let lugar_resp = app
        .post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&ana)
        .header("accept", "application/json")
        .json(json!({ "nome": "Despensa" }))
        .await;
    lugar_resp.assert_status(201);
    let lugar_id = lugar_resp.json()["id"].as_u64().unwrap();

    // Case-insensitive duplicate is rejected.
    app.post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&ana)
        .header("accept", "application/json")
        .json(json!({ "nome": "despensa" }))
        .await
        .assert_status(422);

    app.post(format!("/app/lugares/{lugar_id}/organizadores"))
        .acting_as(&ana)
        .header("accept", "application/json")
        .json(json!({ "nome": "Prateleira 1" }))
        .await
        .assert_status(201);

    app.post(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&ana)
        .header("accept", "application/json")
        .json(json!({ "nome": "Cozinha" }))
        .await
        .assert_status(201);

    Ok(())
}

#[laravel::test]
async fn deleting_item_records_user_id_and_blocks_battery_actions(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        nome: "Parafusadeira",
        usa_bateria: true,
        intervalo_carga_dias: 30,
    })
    .await?;

    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(&ana)
        .form([("quantidade", "1"), ("motivo", "quebrou")])
        .await
        .assert_redirect();

    let exclusao = ItemExclusao::query().first_or_fail().await?;
    assert_eq!(exclusao.user_id, Some(ana.id));

    app.post(format!("/app/itens/{}/carga", item.id))
        .acting_as(&ana)
        .await
        .assert_status(404);
    app.post(format!("/app/itens/{}/uso", item.id))
        .acting_as(&ana)
        .await
        .assert_status(404);

    Ok(())
}
