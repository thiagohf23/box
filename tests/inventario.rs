use app::models::{Ambiente, Categoria, Estado, Item, Lugar, User};
use laravel::model::create;
use laravel::testing::prelude::*;

struct Scene {
    ana: User,
    url: String,
    garagem: Lugar,
    ferramentas: Categoria,
}

async fn scene() -> laravel::Result<Scene> {
    let ana = create!(User {
        name: "Ana",
        email: "ana@example.com",
        password: "senha-123456",
    })
    .await?;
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
    let ferramentas = create!(Categoria {
        ambiente_id: casa.id,
        nome: "Ferramentas",
    })
    .await?;

    create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        categoria_id: ferramentas.id,
        nome: "Furadeira de impacto",
        estado: Estado::Bom,
    })
    .await?;
    create!(Item {
        ambiente_id: casa.id,
        categoria_id: ferramentas.id,
        nome: "Martelo",
        estado: Estado::Ruim,
    })
    .await?;
    create!(Item {
        ambiente_id: casa.id,
        lugar_id: garagem.id,
        nome: "Bicicleta",
        estado: Estado::Bom,
    })
    .await?;

    Ok(Scene {
        url: format!("/app/ambientes/{}/itens", casa.id),
        ana,
        garagem,
        ferramentas,
    })
}

#[laravel::test]
async fn the_inventory_lists_everything_without_filters(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(&scene.url)
        .acting_as(&scene.ana)
        .await
        .assert_ok()
        .assert_see(r#""total":3"#)
        .assert_see(r#""restantes":0"#);

    Ok(())
}

#[laravel::test]
async fn searching_by_name_ignores_case_and_matches_any_part(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(format!("{}?q=IMPACTO", scene.url))
        .acting_as(&scene.ana)
        .await
        .assert_ok()
        .assert_see("Furadeira")
        .assert_dont_see("Martelo")
        .assert_see(r#""total":1"#);

    Ok(())
}

#[laravel::test]
async fn a_search_treats_wildcards_literally(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(format!("{}?q=%25", scene.url))
        .acting_as(&scene.ana)
        .await
        .assert_ok()
        .assert_see(r#""total":0"#);

    Ok(())
}

#[laravel::test]
async fn filters_by_lugar_categoria_and_estado(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(format!("{}?lugar_id={}", scene.url, scene.garagem.id))
        .acting_as(&scene.ana)
        .await
        .assert_see(r#""total":2"#)
        .assert_dont_see("Martelo");
    app.get(format!("{}?categoria_id={}", scene.url, scene.ferramentas.id))
        .acting_as(&scene.ana)
        .await
        .assert_see(r#""total":2"#)
        .assert_dont_see("Bicicleta");
    app.get(format!("{}?estado=ruim", scene.url))
        .acting_as(&scene.ana)
        .await
        .assert_see(r#""total":1"#)
        .assert_see("Martelo");

    Ok(())
}

#[laravel::test]
async fn filters_combine(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(format!(
        "{}?lugar_id={}&categoria_id={}&estado=bom",
        scene.url, scene.garagem.id, scene.ferramentas.id
    ))
    .acting_as(&scene.ana)
    .await
    .assert_see(r#""total":1"#)
    .assert_see("Furadeira")
    .assert_dont_see("Bicicleta");

    Ok(())
}

#[laravel::test]
async fn bad_filter_values_fall_back_instead_of_failing(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(format!("{}?estado=quebrado&lugar_id=abc&limite=0", scene.url))
        .acting_as(&scene.ana)
        .await
        .assert_ok()
        .assert_see(r#""total":3"#);

    Ok(())
}

#[laravel::test]
async fn show_more_reports_how_many_items_remain(app: Application) -> laravel::Result<()> {
    let scene = scene().await?;

    app.get(format!("{}?limite=2", scene.url))
        .acting_as(&scene.ana)
        .await
        .assert_see(r#""total":3"#)
        .assert_see(r#""restantes":1"#)
        .assert_dont_see("Furadeira");

    Ok(())
}
