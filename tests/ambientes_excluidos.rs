use app::models::{Ambiente, AmbienteMembro, Item, ItemExclusao, Lugar, User};
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use serde_json::json;

const LISTA: &str = "/app/ambientes";
const NOME_NA_LIXEIRA: &str = "Há um Ambiente com esse nome na lixeira. Restaure ou apague de vez.";

async fn ambiente_of(owner: &User, nome: &str) -> laravel::Result<Ambiente> {
    create!(Ambiente {
        owner_id: owner.id,
        nome: nome,
        tipo: "Casa",
        cor: "#1d4ed8",
    })
    .await
}

async fn excluir(app: &Application, user: &User, ambiente: &Ambiente) {
    app.delete(format!("{LISTA}/{}", ambiente.id))
        .acting_as(user)
        .await
        .assert_redirect_to(LISTA);
}

#[laravel::test]
async fn a_stale_confirmation_cannot_permanently_delete_an_ambiente_trashed_again(
    app: Application,
) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let casa = ambiente_of(&owner, "Casa").await?;
    app.freeze_second();
    excluir(&app, &owner, &casa).await;
    let primeiro = Ambiente::find_or_fail(casa.id).await?.deleted_at.unwrap();

    app.post(format!("{LISTA}/{}/restauracao", casa.id))
        .acting_as(&owner)
        .from(LISTA)
        .await
        .assert_redirect_back();
    let lugar = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Garagem"
    })
    .await?;
    app.travel(1.seconds());
    excluir(&app, &owner, &casa).await;
    let segundo = Ambiente::find_or_fail(casa.id).await?.deleted_at.unwrap();

    let url = format!("/app/ambientes-excluidos/{}", casa.id);
    app.delete(&url)
        .acting_as(&owner)
        .from(LISTA)
        .form([("excluido_em", primeiro.to_string())])
        .await
        .assert_redirect_back()
        .assert_session_has("status", "O Ambiente mudou. Confira antes de apagar de vez.");

    app.assert_model_exists(&lugar).await;
    assert_eq!(Ambiente::find_or_fail(casa.id).await?.deleted_at, Some(segundo));
    app.get(LISTA)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("excluidos.0.excluido_em", json!(segundo));

    Ok(())
}

#[laravel::test]
async fn permanently_deleting_an_ambiente_requires_the_exclusion_timestamp(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let casa = ambiente_of(&owner, "Casa").await?;
    excluir(&app, &owner, &casa).await;

    app.delete(format!("/app/ambientes-excluidos/{}", casa.id))
        .acting_as(&owner)
        .from(LISTA)
        .await
        .assert_redirect_back_with_errors(&["excluido_em"]);

    app.assert_model_exists(&casa).await;

    Ok(())
}

#[laravel::test]
async fn a_trashed_ambiente_keeps_its_contents_and_is_hidden_until_restored(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let owner = User::factory().create().await?;
    let member = User::factory().create().await?;
    let casa = ambiente_of(&owner, "Casa").await?;
    let membro = create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: member.id
    })
    .await?;
    let lugar = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Garagem"
    })
    .await?;
    let foto = "itens/furadeira.png";
    storage::put(foto, "foto").await?;
    let item = create!(Item {
        ambiente_id: casa.id,
        lugar_id: lugar.id,
        nome: "Furadeira",
        foto: foto,
        quantidade: 2,
    })
    .await?;
    let item_url = format!("/app/itens/{}", item.id);
    let url = format!("{LISTA}/{}", casa.id);

    app.delete(&item_url)
        .acting_as(&owner)
        .form([("quantidade", "1"), ("motivo", "usei")])
        .await
        .assert_redirect();
    let exclusao = ItemExclusao::query().first_or_fail().await?;

    app.freeze_second();
    app.delete(&url)
        .acting_as(&owner)
        .await
        .assert_redirect_to(LISTA)
        .assert_session_has("status", "Ambiente na lixeira. Você tem 30 dias para restaurar.");

    app.assert_model_exists(&casa).await;
    app.assert_model_exists(&item).await;
    app.assert_model_exists(&membro).await;
    app.assert_model_exists(&lugar).await;
    app.assert_model_exists(&exclusao).await;
    disk.assert_exists(foto).await;
    let excluido_em = Ambiente::find_or_fail(casa.id).await?.deleted_at;

    app.get(LISTA)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .component("app/ambientes/Index")
        .equals("ambientes", json!([]))
        .equals(
            "excluidos",
            json!([{
                "id": casa.id, "nome": casa.nome, "cor": casa.cor,
                "excluido_em": excluido_em, "dias_restantes": 30,
            }]),
        );

    app.travel(708.hours());
    app.get(LISTA)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("excluidos.0.dias_restantes", 1);

    app.get(LISTA)
        .acting_as(&member)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("ambientes", json!([]))
        .equals("excluidos", json!([]));

    let paginas = [
        url.clone(),
        format!("{url}/itens"),
        format!("{url}/lixeira"),
        format!("{item_url}/foto"),
    ];
    for user in [&owner, &member] {
        for pagina in &paginas {
            app.get(pagina).acting_as(user).await.assert_status(404);
        }

        app.delete(format!("{url}/lixeira"))
            .acting_as(user)
            .await
            .assert_status(404);
        app.delete(format!("/app/exclusoes/{}", exclusao.id))
            .acting_as(user)
            .await
            .assert_status(404);
        app.post(format!("/app/exclusoes/{}/restauracao", exclusao.id))
            .acting_as(user)
            .await
            .assert_status(404);
    }

    app.put(&url).acting_as(&owner).await.assert_status(404);
    app.delete(&url).acting_as(&owner).await.assert_status(404);

    let restauracao = format!("{url}/restauracao");
    app.post(&restauracao)
        .acting_as(&owner)
        .from(LISTA)
        .await
        .assert_redirect_back()
        .assert_session_has("status", "Ambiente restaurado.");
    app.post(&restauracao).acting_as(&owner).await.assert_status(404);

    for user in [&owner, &member] {
        app.get(LISTA)
            .acting_as(user)
            .await
            .assert_ok()
            .assert_inertia()
            .equals("ambientes.0.id", casa.id)
            .equals("excluidos", json!([]));

        for pagina in &paginas {
            app.get(pagina).acting_as(user).await.assert_ok();
        }
    }

    app.get(format!("{url}/itens"))
        .acting_as(&member)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("itens.0.id", item.id)
        .equals("itens.0.lugar_id", lugar.id)
        .equals("itens.0.quantidade", 1);
    app.get(format!("{url}/lixeira"))
        .acting_as(&member)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("exclusoes.0.id", exclusao.id);

    Ok(())
}

#[laravel::test]
async fn only_the_owner_can_restore_or_permanently_delete_a_trashed_ambiente(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let member = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let casa = ambiente_of(&owner, "Casa").await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: member.id
    })
    .await?;
    excluir(&app, &owner, &casa).await;

    for user in [&member, &stranger] {
        app.post(format!("{LISTA}/{}/restauracao", casa.id))
            .acting_as(user)
            .await
            .assert_status(404);
        app.delete(format!("/app/ambientes-excluidos/{}", casa.id))
            .acting_as(user)
            .await
            .assert_status(404);
    }

    app.get(LISTA)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("excluidos.0.id", casa.id);

    Ok(())
}

#[laravel::test]
async fn permanently_deleting_an_ambiente_only_removes_its_own_items_and_photos(
    app: Application,
) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let owner = User::factory().create().await?;
    let casa = ambiente_of(&owner, "Casa").await?;
    let oficina = ambiente_of(&owner, "Oficina").await?;
    let foto_casa = "itens/casa.png";
    let foto_oficina = "itens/oficina.png";
    storage::put(foto_casa, "foto").await?;
    storage::put(foto_oficina, "foto").await?;
    let martelo = create!(Item {
        ambiente_id: casa.id,
        nome: "Martelo",
        foto: foto_casa
    })
    .await?;
    let serra = create!(Item {
        ambiente_id: oficina.id,
        nome: "Serra",
        foto: foto_oficina
    })
    .await?;

    let apagar = format!("/app/ambientes-excluidos/{}", casa.id);
    app.delete(&apagar).acting_as(&owner).await.assert_status(404);
    app.assert_model_exists(&casa).await;
    app.assert_model_exists(&martelo).await;
    disk.assert_exists(foto_casa).await;

    app.delete(format!("/app/itens/{}", martelo.id))
        .acting_as(&owner)
        .form([("quantidade", "1"), ("motivo", "quebrou")])
        .await
        .assert_redirect();
    let exclusao = ItemExclusao::query().first_or_fail().await?;
    excluir(&app, &owner, &casa).await;
    let excluido_em = Ambiente::find_or_fail(casa.id).await?.deleted_at.unwrap();

    app.delete(&apagar)
        .acting_as(&owner)
        .from(LISTA)
        .form([("excluido_em", excluido_em.to_string())])
        .await
        .assert_redirect_back()
        .assert_session_has("status", "Ambiente apagado de vez.");

    app.assert_model_missing(&casa).await;
    app.assert_model_missing(&martelo).await;
    app.assert_model_missing(&exclusao).await;
    disk.assert_missing(foto_casa).await;
    app.assert_model_exists(&oficina).await;
    app.assert_model_exists(&serra).await;
    disk.assert_exists(foto_oficina).await;

    Ok(())
}

#[laravel::test]
async fn the_name_of_a_trashed_ambiente_is_reserved_for_its_owner(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let casa = ambiente_of(&owner, "Casa").await?;
    let oficina = ambiente_of(&owner, "Oficina").await?;
    excluir(&app, &owner, &casa).await;

    let form = [("nome", "Casa"), ("tipo", "Casa")];
    app.post(LISTA)
        .acting_as(&owner)
        .from(LISTA)
        .form(form)
        .await
        .assert_redirect_back_with_errors(&["nome"])
        .assert_invalid_messages(&[("nome", NOME_NA_LIXEIRA)]);
    app.put(format!("{LISTA}/{}", oficina.id))
        .acting_as(&owner)
        .from(LISTA)
        .form(form)
        .await
        .assert_redirect_back_with_errors(&["nome"])
        .assert_invalid_messages(&[("nome", NOME_NA_LIXEIRA)]);

    assert_eq!(Ambiente::find_or_fail(oficina.id).await?.nome, "Oficina");
    app.assert_database_count("ambientes", 2).await;
    app.post(LISTA).acting_as(&stranger).form(form).await.assert_redirect();
    app.assert_database_count("ambientes", 3).await;

    Ok(())
}
