use app::http::handlers::item_exclusoes;
use app::models::{Ambiente, AmbienteMembro, Categoria, Item, ItemExclusao, Lugar, Organizador, StatusMembro, User};
use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use serde_json::json;

async fn scene() -> laravel::Result<(User, Ambiente)> {
    let owner = User::factory().create().await?;
    let ambiente = create!(Ambiente {
        owner_id: owner.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;

    Ok((owner, ambiente))
}

async fn item_in(ambiente: &Ambiente, quantidade: i64) -> laravel::Result<Item> {
    create!(Item {
        ambiente_id: ambiente.id,
        nome: "Enforca-gato",
        quantidade: quantidade,
    })
    .await
}

async fn item_with_photo(ambiente: &Ambiente, quantidade: i64) -> laravel::Result<Item> {
    let path = "itens/enforca-gato.png";
    storage::put(path, "foto").await?;

    create!(Item {
        ambiente_id: ambiente.id,
        nome: "Enforca-gato",
        quantidade: quantidade,
        foto: path,
    })
    .await
}

fn inventory(ambiente: &Ambiente) -> String {
    format!("/app/ambientes/{}/itens", ambiente.id)
}

fn trash(ambiente: &Ambiente) -> String {
    format!("/app/ambientes/{}/lixeira", ambiente.id)
}

async fn excluir(app: &Application, user: &User, item: &Item, quantidade: i64, motivo: &str) {
    app.delete(format!("/app/itens/{}", item.id))
        .acting_as(user)
        .form([("quantidade", quantidade.to_string().as_str()), ("motivo", motivo)])
        .await
        .assert_redirect_to(format!("/app/ambientes/{}/itens", item.ambiente_id));
}

async fn exclusao_id(item: &Item, quantidade: i64) -> laravel::Result<u64> {
    let exclusao = item
        .exclusoes()
        .filter(ItemExclusao::quantidade.eq(quantidade))
        .first_or_fail()
        .await?;

    Ok(exclusao.id)
}

#[laravel::test]
async fn a_stale_edit_without_quantity_changes_preserves_current_stock(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 10).await?;
    excluir(&app, &owner, &item, 3, "usei").await;

    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&owner)
        .form([
            ("nome", "Abraçadeira"),
            ("estado", "bom"),
            ("quantidade", "10"),
            ("quantidade_original", "10"),
        ])
        .await
        .assert_redirect_to(inventory(&ambiente));

    let salvo = Item::find_or_fail(item.id).await?;
    assert_eq!(salvo.nome, "Abraçadeira");
    assert_eq!(salvo.quantidade, 7);

    Ok(())
}

#[laravel::test]
async fn retrying_the_same_partial_exclusion_does_not_deduct_twice(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 10).await?;
    let url = format!("/app/itens/{}", item.id);
    let edit = format!("{url}/editar");
    let form = [("quantidade", "3"), ("quantidade_original", "10"), ("motivo", "usei")];

    app.delete(&url)
        .acting_as(&owner)
        .form(form)
        .await
        .assert_redirect_to(inventory(&ambiente));
    app.delete(&url)
        .acting_as(&owner)
        .from(&edit)
        .form(form)
        .await
        .assert_redirect_back_with_errors(&["quantidade"])
        .assert_invalid_messages(&[("quantidade", "A quantidade mudou: agora há 7. Confira e tente de novo.")]);

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 7);
    app.assert_database_count("item_exclusoes", 1).await;
    app.get(&edit)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("item.quantidade", 7);

    app.delete(&url)
        .acting_as(&owner)
        .form([("quantidade", "3"), ("quantidade_original", "7"), ("motivo", "usei")])
        .await
        .assert_redirect_to(inventory(&ambiente));
    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 4);
    app.assert_database_count("item_exclusoes", 2).await;

    Ok(())
}

#[laravel::test]
async fn deleting_an_exclusion_after_restoration_returns_not_found(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 10).await?;
    excluir(&app, &owner, &item, 3, "usei").await;
    let exclusao = item.exclusoes().first_or_fail().await?;
    let url = format!("/app/exclusoes/{}", exclusao.id);
    app.post(format!("{url}/restauracao"))
        .acting_as(&owner)
        .await
        .assert_redirect();

    app.delete(&url).acting_as(&owner).await.assert_status(404);
    // Use the bound model from before restoration to reach the transactional delete.
    let result = item_exclusoes::destroy(Authenticated(owner), exclusao).await;
    assert_eq!(result.err().map(|error| error.status().as_u16()), Some(404));
    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 10);

    Ok(())
}

#[laravel::test]
async fn manual_trash_queries_only_match_exclusions_from_active_ambientes(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let (owner_ativo, ativo) = scene().await?;
    let item = item_in(&ambiente, 1).await?;
    let item_ativo = item_in(&ativo, 1).await?;
    excluir(&app, &owner, &item, 1, "usei").await;
    excluir(&app, &owner_ativo, &item_ativo, 1, "usei").await;

    app.delete(format!("/app/ambientes/{}", ambiente.id))
        .acting_as(&owner)
        .await
        .assert_redirect();

    let selecionados = ItemExclusao::query()
        .filter(ItemExclusao::em_ambiente_ativo())
        .pluck(ItemExclusao::item_id)
        .await?;
    assert_eq!(selecionados, [item_ativo.id]);

    Ok(())
}

#[laravel::test]
async fn excluding_the_only_unit_moves_the_item_to_the_trash(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 1).await?;

    excluir(&app, &owner, &item, 1, "usei").await;

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 0);
    app.assert_database_missing("itens", json!({ "id": item.id, "deleted_at": null }))
        .await;
    app.assert_database_count("item_exclusoes", 1).await;
    app.assert_database_has(
        "item_exclusoes",
        json!({ "item_id": item.id, "quantidade": 1, "motivo": "usei" }),
    )
    .await;
    app.get(inventory(&ambiente))
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("total", 0);

    Ok(())
}

#[laravel::test]
async fn excluding_some_units_keeps_the_item_in_the_inventory(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 10).await?;

    excluir(&app, &owner, &item, 3, "quebrou").await;

    app.assert_database_has("itens", json!({ "id": item.id, "quantidade": 7, "deleted_at": null }))
        .await;
    app.assert_database_count("item_exclusoes", 1).await;
    app.assert_database_has(
        "item_exclusoes",
        json!({ "item_id": item.id, "quantidade": 3, "motivo": "quebrou" }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn excluding_more_than_there_is_changes_nothing(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 2).await?;

    for (quantidade, motivo, campo, mensagem) in [
        ("3", "usei", "quantidade", "Só há 2 no inventário."),
        ("0", "usei", "quantidade", "A quantidade mínima é 1."),
        ("1", "desconhecido", "motivo", "Escolha um motivo válido."),
    ] {
        app.delete(format!("/app/itens/{}", item.id))
            .acting_as(&owner)
            .from(&inventory(&ambiente))
            .form([("quantidade", quantidade), ("motivo", motivo)])
            .await
            .assert_redirect_back_with_errors(&[campo])
            .assert_invalid_messages(&[(campo, mensagem)]);

        app.assert_database_has("itens", json!({ "id": item.id, "quantidade": 2, "deleted_at": null }))
            .await;
        app.assert_database_empty("item_exclusoes").await;
    }

    Ok(())
}

#[laravel::test]
async fn restoring_gives_the_units_back(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 10).await?;
    excluir(&app, &owner, &item, 3, "quebrou").await;
    excluir(&app, &owner, &item, 7, "usei").await;

    for (excluidas, no_inventario) in [(7, 7), (3, 10)] {
        let id = exclusao_id(&item, excluidas).await?;
        app.post(format!("/app/exclusoes/{id}/restauracao"))
            .acting_as(&owner)
            .from(&trash(&ambiente))
            .await
            .assert_redirect_back();

        app.assert_database_missing("item_exclusoes", json!({ "id": id })).await;
        app.get(inventory(&ambiente))
            .acting_as(&owner)
            .await
            .assert_ok()
            .assert_inertia()
            .equals("itens.0.id", item.id)
            .equals("itens.0.quantidade", no_inventario);
    }

    Ok(())
}

#[laravel::test]
async fn restoring_twice_does_not_double_the_units(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 2).await?;
    excluir(&app, &owner, &item, 1, "usei").await;
    let id = exclusao_id(&item, 1).await?;
    let url = format!("/app/exclusoes/{id}/restauracao");

    app.post(&url)
        .acting_as(&owner)
        .from(&trash(&ambiente))
        .await
        .assert_redirect_back();
    app.post(&url).acting_as(&owner).await.assert_status(404);

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 2);

    Ok(())
}

#[laravel::test]
async fn restoring_keeps_the_exclusion_if_the_quantity_would_overflow(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = item_in(&ambiente, 2).await?;
    excluir(&app, &owner, &item, 1, "usei").await;
    let id = exclusao_id(&item, 1).await?;
    let limite = i64::MAX.to_string();
    app.put(format!("/app/itens/{}", item.id))
        .acting_as(&owner)
        .form([
            ("nome", item.nome.as_str()),
            ("quantidade", limite.as_str()),
            ("estado", "bom"),
        ])
        .await
        .assert_redirect_to(inventory(&ambiente));

    app.post(format!("/app/exclusoes/{id}/restauracao"))
        .acting_as(&owner)
        .from(&trash(&ambiente))
        .await
        .assert_redirect_back_with_errors(&["quantidade"]);

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, i64::MAX);
    app.assert_database_has("item_exclusoes", json!({ "id": id })).await;

    Ok(())
}

#[laravel::test]
async fn an_item_restored_after_its_lugar_is_gone_comes_back_without_one(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let lugar = create!(Lugar {
        ambiente_id: ambiente.id,
        nome: "Garagem"
    })
    .await?;
    let item = create!(Item {
        ambiente_id: ambiente.id,
        lugar_id: lugar.id,
        nome: "Martelo"
    })
    .await?;
    excluir(&app, &owner, &item, 1, "cadastro_errado").await;
    let id = exclusao_id(&item, 1).await?;

    app.delete(format!("/app/lugares/{}", lugar.id))
        .acting_as(&owner)
        .from(&trash(&ambiente))
        .await
        .assert_redirect_back();
    app.post(format!("/app/exclusoes/{id}/restauracao"))
        .acting_as(&owner)
        .from(&trash(&ambiente))
        .await
        .assert_redirect_back();

    app.get(inventory(&ambiente))
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("itens.0.id", item.id)
        .equals("itens.0.lugar_id", json!(null));

    Ok(())
}

#[laravel::test]
async fn deleting_for_good_removes_the_item_and_its_photo(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 1).await?;
    let path = item.foto.as_deref().expect("o item deveria ter foto");
    let url = format!("/app/itens/{}/foto", item.id);

    excluir(&app, &owner, &item, 1, "nao_funciona").await;

    disk.assert_exists(path).await;
    app.get(&url).acting_as(&owner).await.assert_ok();
    let id = exclusao_id(&item, 1).await?;

    app.delete(format!("/app/exclusoes/{id}"))
        .acting_as(&owner)
        .from(&trash(&ambiente))
        .await
        .assert_redirect_back();

    app.assert_model_missing(&item).await;
    app.assert_database_empty("item_exclusoes").await;
    disk.assert_missing(path).await;
    app.get(&url).acting_as(&owner).await.assert_status(404);

    Ok(())
}

#[laravel::test]
async fn deleting_part_for_good_keeps_the_item_and_its_photo(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 10).await?;
    excluir(&app, &owner, &item, 3, "quebrou").await;
    let id = exclusao_id(&item, 3).await?;

    app.delete(format!("/app/exclusoes/{id}"))
        .acting_as(&owner)
        .from(&trash(&ambiente))
        .await
        .assert_redirect_back();

    assert_eq!(Item::find_or_fail(item.id).await?.quantidade, 7);
    disk.assert_exists(item.foto.as_deref().expect("o item deveria ter foto"))
        .await;
    app.assert_database_empty("item_exclusoes").await;

    Ok(())
}

#[laravel::test]
async fn emptying_the_trash_only_affects_its_ambiente(app: Application) -> laravel::Result<()> {
    let (owner, casa) = scene().await?;
    let oficina = create!(Ambiente {
        owner_id: owner.id,
        nome: "Oficina",
        tipo: "Outro"
    })
    .await?;
    let item = item_in(&casa, 1).await?;
    let outro = item_in(&oficina, 1).await?;
    excluir(&app, &owner, &item, 1, "usei").await;
    excluir(&app, &owner, &outro, 1, "usei").await;

    app.delete(trash(&casa))
        .acting_as(&owner)
        .from(&trash(&casa))
        .await
        .assert_redirect_back();

    app.assert_model_missing(&item).await;
    app.assert_model_exists(&outro).await;
    app.assert_database_count("item_exclusoes", 1).await;
    app.assert_database_has("item_exclusoes", json!({ "item_id": outro.id }))
        .await;

    Ok(())
}

#[laravel::test]
async fn an_item_in_the_trash_cannot_be_edited_used_or_charged(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let item = create!(Item {
        ambiente_id: ambiente.id,
        nome: "Furadeira",
        usa_bateria: true,
        intervalo_carga_dias: 30,
    })
    .await?;
    excluir(&app, &owner, &item, 1, "usei").await;

    let url = format!("/app/itens/{}", item.id);
    app.get(format!("{url}/editar"))
        .acting_as(&owner)
        .await
        .assert_status(404);
    app.put(&url)
        .acting_as(&owner)
        .form([("nome", "Serra"), ("quantidade", "1"), ("estado", "bom")])
        .await
        .assert_status(404);
    app.delete(&url)
        .acting_as(&owner)
        .form([("quantidade", "1"), ("motivo", "usei")])
        .await
        .assert_status(404);
    for action in ["uso", "carga"] {
        app.post(format!("{url}/{action}"))
            .acting_as(&owner)
            .await
            .assert_status(404);
    }
    app.assert_database_has(
        "itens",
        json!({ "id": item.id, "nome": "Furadeira", "quantidade": 0, "ultimo_uso_em": null, "ultima_carga_em": null }),
    )
    .await;
    app.assert_database_count("item_exclusoes", 1).await;

    Ok(())
}

#[laravel::test]
async fn the_trash_is_hidden_from_strangers_and_inactive_members(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let active = User::factory().create().await?;
    let inactive = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    for (user, status) in [(&active, StatusMembro::Ativo), (&inactive, StatusMembro::Inativo)] {
        create!(AmbienteMembro {
            ambiente_id: ambiente.id,
            user_id: user.id,
            status: status,
        })
        .await?;
    }
    let item = item_in(&ambiente, 1).await?;
    excluir(&app, &owner, &item, 1, "usei").await;
    let id = exclusao_id(&item, 1).await?;

    for user in [&stranger, &inactive] {
        app.get(trash(&ambiente)).acting_as(user).await.assert_status(404);
        app.delete(trash(&ambiente)).acting_as(user).await.assert_status(404);
        app.delete(format!("/app/exclusoes/{id}"))
            .acting_as(user)
            .await
            .assert_status(404);
        app.post(format!("/app/exclusoes/{id}/restauracao"))
            .acting_as(user)
            .await
            .assert_status(404);
    }

    app.get(trash(&ambiente))
        .acting_as(&active)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("exclusoes.0.id", id);

    Ok(())
}

#[laravel::test]
async fn the_trash_page_lists_the_newest_first_with_its_deadline(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let (owner, ambiente) = scene().await?;
    let item = item_with_photo(&ambiente, 6).await?;
    app.freeze_second();

    excluir(&app, &owner, &item, 1, "usei").await;
    app.travel(36.hours());
    excluir(&app, &owner, &item, 2, "quebrou").await;
    app.travel(708.hours());
    let agora = laravel::now().timestamp();
    excluir(&app, &owner, &item, 3, "nao_funciona").await;

    app.get(trash(&ambiente))
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .component("app/lixeira/Index")
        .equals("ambiente.id", ambiente.id)
        .has_count("exclusoes", 3)
        .equals("exclusoes.0.id", exclusao_id(&item, 3).await?)
        .equals("exclusoes.0.nome", item.nome)
        .equals("exclusoes.0.quantidade", 3)
        .equals("exclusoes.0.motivo", "nao_funciona")
        .equals("exclusoes.0.excluido_em", agora)
        .satisfies("exclusoes.0.foto", |url: String| {
            url.contains(&format!("/app/itens/{}/foto", item.id))
        })
        .equals("exclusoes.0.dias_restantes", 30)
        .equals("exclusoes.1.dias_restantes", 1)
        .equals("exclusoes.2.dias_restantes", 0);

    Ok(())
}

#[laravel::test]
async fn counts_and_search_ignore_items_in_the_trash(app: Application) -> laravel::Result<()> {
    let (owner, ambiente) = scene().await?;
    let lugar = create!(Lugar {
        ambiente_id: ambiente.id,
        nome: "Garagem"
    })
    .await?;
    let organizador = create!(Organizador {
        ambiente_id: ambiente.id,
        lugar_id: lugar.id,
        nome: "Caixa"
    })
    .await?;
    let categoria = create!(Categoria {
        ambiente_id: ambiente.id,
        nome: "Ferramentas"
    })
    .await?;

    for nome in ["Martelo", "Serra"] {
        let item = create!(Item {
            ambiente_id: ambiente.id,
            lugar_id: lugar.id,
            organizador_id: organizador.id,
            categoria_id: categoria.id,
            nome: nome,
        })
        .await?;

        if nome == "Martelo" {
            excluir(&app, &owner, &item, 1, "quebrou").await;
        }
    }

    app.get(format!("{}?q=Martelo", inventory(&ambiente)))
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("total", 0)
        .has_count("itens", 0)
        .equals("lugares.0.itens_count", 1)
        .equals("lugares.0.organizadores.0.itens_count", 1)
        .equals("categorias.0.itens_count", 1);

    Ok(())
}
