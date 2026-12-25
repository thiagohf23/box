use app::models::{Ambiente, AmbienteMembro, Categoria, Item, Lugar, Organizador, StatusMembro, User};
use laravel::model::{create, update};
use laravel::testing::prelude::*;

async fn user(email: &str) -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: email,
        password: "senha-123456",
    })
    .await
}

async fn ambiente_of(owner: &User, nome: &str) -> laravel::Result<Ambiente> {
    create!(Ambiente {
        owner_id: owner.id,
        nome: nome,
        tipo: "Casa",
    })
    .await
}

async fn lugar_in(ambiente: &Ambiente, nome: &str) -> laravel::Result<Lugar> {
    create!(Lugar {
        ambiente_id: ambiente.id,
        nome: nome,
    })
    .await
}

#[laravel::test]
async fn permanently_deleting_an_ambiente_removes_everything_inside_it(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    create!(Organizador {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        nome: "Caixa azul",
    })
    .await?;
    create!(Categoria {
        ambiente_id: casa.id,
        nome: "Ferramentas",
    })
    .await?;
    create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
    })
    .await?;
    create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;

    app.delete(format!("/app/ambientes/{}", casa.id))
        .acting_as(&ana)
        .await
        .assert_redirect();
    let excluido_em = Ambiente::find_or_fail(casa.id).await?.deleted_at.unwrap();
    app.delete(format!("/app/ambientes-excluidos/{}", casa.id))
        .acting_as(&ana)
        .from("/app/ambientes")
        .form([("excluido_em", excluido_em.to_string())])
        .await
        .assert_redirect_back();

    for table in [
        "ambientes",
        "lugares",
        "organizadores",
        "categorias",
        "itens",
        "ambiente_membros",
    ] {
        app.assert_database_empty(table).await;
    }

    Ok(())
}

#[laravel::test]
async fn an_inactive_member_gets_not_found_everywhere_in_the_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let bia = user("bia@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let garagem = lugar_in(&casa, "Garagem").await?;
    let ferramentas = create!(Categoria {
        ambiente_id: casa.id,
        nome: "Ferramentas",
    })
    .await?;
    let furadeira = create!(Item {
        ambiente_id: casa.id,
        nome: "Furadeira",
    })
    .await?;
    let mut membro = create!(AmbienteMembro {
        ambiente_id: casa.id,
        user_id: bia.id,
    })
    .await?;
    update!(membro {
        status: StatusMembro::Inativo
    })
    .await?;

    let gets = [
        format!("/app/ambientes/{}/itens", casa.id),
        format!("/app/ambientes/{}/lugares", casa.id),
        format!("/app/ambientes/{}/categorias", casa.id),
        format!("/app/itens/{}/editar", furadeira.id),
    ];

    for url in gets {
        app.get(url).acting_as(&bia).await.assert_status(404);
    }

    app.post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&bia)
        .form([("nome", "Sótão")])
        .await
        .assert_status(404);
    app.post(format!("/app/ambientes/{}/categorias", casa.id))
        .acting_as(&bia)
        .form([("nome", "Jardim")])
        .await
        .assert_status(404);
    app.put(format!("/app/lugares/{}", garagem.id))
        .acting_as(&bia)
        .form([("nome", "Roubada")])
        .await
        .assert_status(404);
    app.put(format!("/app/categorias/{}", ferramentas.id))
        .acting_as(&bia)
        .form([("nome", "Roubada")])
        .await
        .assert_status(404);
    app.delete(format!("/app/itens/{}", furadeira.id))
        .acting_as(&bia)
        .await
        .assert_status(404);
    app.delete(format!("/app/itens/{}", furadeira.id))
        .acting_as(&bia)
        .form([("quantidade", "1"), ("motivo", "usei")])
        .await
        .assert_status(404);

    app.assert_database_count("lugares", 1).await;
    app.assert_database_count("categorias", 1).await;
    app.assert_database_count("itens", 1).await;

    Ok(())
}

#[laravel::test]
async fn name_limits_are_enforced_at_the_boundary(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let item_url = format!("/app/ambientes/{}/itens", casa.id);
    let exactly_120 = "a".repeat(120);
    let too_long = "a".repeat(121);
    let item = |nome: &str, intervalo: &str| {
        vec![
            ("nome", nome.to_owned()),
            ("quantidade", "1".to_owned()),
            ("estado", "bom".to_owned()),
            ("usa_bateria", "1".to_owned()),
            ("intervalo_carga_dias", intervalo.to_owned()),
        ]
    };

    app.post(&item_url)
        .acting_as(&ana)
        .from("/app")
        .form(item(&too_long, "30"))
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.assert_database_empty("itens").await;

    for intervalo in ["0", "366"] {
        app.post(&item_url)
            .acting_as(&ana)
            .from("/app")
            .form(item("Notebook", intervalo))
            .await
            .assert_redirect_back_with_errors(&["intervalo_carga_dias"]);
    }
    app.assert_database_empty("itens").await;

    app.post(&item_url)
        .acting_as(&ana)
        .form(item(&exactly_120, "365"))
        .await
        .assert_redirect();
    app.assert_database_count("itens", 1).await;

    app.post(format!("/app/ambientes/{}/lugares", casa.id))
        .acting_as(&ana)
        .from("/app")
        .form([("nome", "a".repeat(61))])
        .await
        .assert_redirect_back_with_errors(&["nome"]);
    app.assert_database_empty("lugares").await;

    Ok(())
}

#[laravel::test]
async fn inventory_filters_never_reach_into_another_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let oficina = ambiente_of(&ana, "Oficina").await?;
    let garagem_da_casa = lugar_in(&casa, "Garagem").await?;
    let categoria_da_oficina = create!(Categoria {
        ambiente_id: oficina.id,
        nome: "Serras",
    })
    .await?;
    create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem_da_casa.id,
        nome: "Furadeira",
    })
    .await?;

    app.get(format!(
        "/app/ambientes/{}/itens?lugar_id={}",
        oficina.id, garagem_da_casa.id
    ))
    .acting_as(&ana)
    .await
    .assert_ok()
    .assert_see(r#""total":0"#);

    app.get(format!(
        "/app/ambientes/{}/itens?categoria_id={}",
        casa.id, categoria_da_oficina.id
    ))
    .acting_as(&ana)
    .await
    .assert_ok()
    .assert_see(r#""total":0"#)
    .assert_dont_see("Furadeira");

    Ok(())
}
