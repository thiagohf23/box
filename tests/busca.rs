use app::models::{Ambiente, AmbienteMembro, Categoria, Estado, Item, Lugar, Organizador, StatusMembro, User};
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

#[laravel::test]
async fn search_matches_observacoes_lugar_and_organizador(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    let oficina = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Oficina",
    })
    .await?;
    let caixa_azul = create!(Organizador {
        ambiente_id: casa.id,
        lugar_id: oficina.id,
        nome: "Caixa Azul",
    })
    .await?;

    create!(Item {
        ambiente_id: casa.id,
        lugar_id: oficina.id,
        organizador_id: caixa_azul.id,
        nome: "Parafusadeira",
        observacoes: "Makita 18V com maleta",
        estado: Estado::Otimo,
    })
    .await?;
    create!(Item {
        ambiente_id: casa.id,
        nome: "Caderno",
        estado: Estado::Bom,
    })
    .await?;

    let url = format!("/app/ambientes/{}/itens", casa.id);

    app.get(format!("{url}?q=makita"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Parafusadeira")
        .assert_dont_see("Caderno");

    app.get(format!("{url}?q=oficina"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Parafusadeira")
        .assert_dont_see("Caderno");

    app.get(format!("{url}?q=caixa+azul"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Parafusadeira")
        .assert_dont_see("Caderno");

    Ok(())
}

#[laravel::test]
async fn filters_by_organizador_unassigned_battery_and_sorts(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;
    let garagem = create!(Lugar {
        ambiente_id: casa.id,
        nome: "Garagem",
    })
    .await?;
    let gaveta = create!(Organizador {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        nome: "Gaveta 1",
    })
    .await?;
    let ferramentas = create!(Categoria {
        ambiente_id: casa.id,
        nome: "Ferramentas",
    })
    .await?;

    let mut lanterna = create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        organizador_id: gaveta.id,
        categoria_id: ferramentas.id,
        nome: "Lanterna",
        quantidade: 1,
        usa_bateria: true,
        intervalo_carga_dias: 10,
    })
    .await?;
    update!(lanterna {
        ultimo_uso_em: laravel::now()
    })
    .await?;

    create!(Item {
        ambiente_id: casa.id,
        nome: "Abajur",
        quantidade: 5,
    })
    .await?;

    let url = format!("/app/ambientes/{}/itens", casa.id);

    app.get(format!("{url}?organizador_id={}", gaveta.id))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Lanterna")
        .assert_dont_see("Abajur");

    app.get(format!("{url}?sem_lugar=true&sem_categoria=true"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Abajur")
        .assert_dont_see("Lanterna");

    app.get(format!("{url}?bateria=precisa_carregar"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_see("Lanterna")
        .assert_dont_see("Abajur");

    app.get(format!("{url}?ordenar=nome_asc"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("itens.0.nome", |nome: String| nome == "Abajur");

    app.get(format!("{url}?ordenar=quantidade_desc"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("itens.0.nome", |nome: String| nome == "Abajur");

    app.get(format!("{url}?ordenar=proxima_carga"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("itens.0.nome", |nome: String| nome == "Lanterna");

    Ok(())
}

#[laravel::test]
async fn pagination_navigates_pages_cleanly(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;

    for idx in 1..=5 {
        create!(Item {
            ambiente_id: casa.id,
            nome: format!("Item {idx}"),
        })
        .await?;
    }

    let url = format!("/app/ambientes/{}/itens", casa.id);

    app.get(format!("{url}?limite=2&pagina=2"))
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("total", |v: u64| v == 5)
        .satisfies("pagina", |v: u64| v == 2)
        .satisfies("ultima_pagina", |v: u64| v == 3)
        .satisfies("restantes", |v: u64| v == 1);

    Ok(())
}

#[laravel::test]
async fn global_search_groups_by_ambiente_and_respects_isolation(app: Application) -> laravel::Result<()> {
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
    let segredo = create!(Ambiente {
        owner_id: bia.id,
        nome: "Segredo",
        tipo: "Casa",
    })
    .await?;
    create!(AmbienteMembro {
        ambiente_id: segredo.id,
        user_id: ana.id,
        status: StatusMembro::Inativo,
    })
    .await?;

    create!(Item {
        ambiente_id: casa.id,
        nome: "Cabo USB-C",
    })
    .await?;
    create!(Item {
        ambiente_id: sitio.id,
        nome: "Extensão",
        observacoes: "Com adaptador USB-C",
    })
    .await?;
    create!(Item {
        ambiente_id: segredo.id,
        nome: "Cabo USB-C secreto",
    })
    .await?;

    app.get("/app/busca?q=USB-C")
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .component("app/Busca")
        .satisfies("total", |v: u64| v == 2)
        .satisfies("grupos", |grupos: Vec<serde_json::Value>| grupos.len() == 2);

    app.get("/app/busca?q=secreto")
        .acting_as(&ana)
        .await
        .assert_ok()
        .assert_inertia()
        .satisfies("total", |v: u64| v == 0);

    Ok(())
}

#[laravel::test]
async fn smart_home_entry_remembers_last_ambiente_and_single_ambiente(app: Application) -> laravel::Result<()> {
    let ana = user("ana@example.com").await?;
    let casa = create!(Ambiente {
        owner_id: ana.id,
        nome: "Casa",
        tipo: "Casa",
    })
    .await?;

    // Single ambiente goes straight to its inventory.
    app.get("/app")
        .acting_as(&ana)
        .await
        .assert_redirect_to(format!("/app/ambientes/{}/itens", casa.id));

    let oficina = create!(Ambiente {
        owner_id: ana.id,
        nome: "Oficina",
        tipo: "Oficina",
    })
    .await?;

    // Visiting Oficina updates ultimo_ambiente_id.
    app.get(format!("/app/ambientes/{}/itens", oficina.id))
        .acting_as(&ana)
        .await
        .assert_ok();

    let ana_atualizada = User::find_or_fail(ana.id).await?;
    assert_eq!(ana_atualizada.ultimo_ambiente_id, Some(oficina.id));

    app.get("/app")
        .acting_as(&ana_atualizada)
        .await
        .assert_redirect_to(format!("/app/ambientes/{}/itens", oficina.id));

    Ok(())
}
