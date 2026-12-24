use app::models::{Ambiente, Categoria, Lugar, Organizador, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user() -> laravel::Result<User> {
    create!(User {
        name: "Ana",
        email: "ana@example.com",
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

#[laravel::test]
async fn ambiente_cor_is_normalized_cleared_and_validated(app: Application) -> laravel::Result<()> {
    let ana = user().await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}", casa.id);

    app.post("/app/ambientes")
        .acting_as(&ana)
        .form([("nome", "Sítio"), ("tipo", "Sítio"), ("cor", "#0f766e")])
        .await
        .assert_redirect();
    let sitio = Ambiente::query()
        .filter(Ambiente::nome.eq("Sítio"))
        .first_or_fail()
        .await?;
    assert_eq!(sitio.cor.as_deref(), Some("#0F766E"));

    app.put(&url)
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Casa"), ("tipo", "Casa"), ("cor", "laranja")])
        .await
        .assert_redirect_back_with_errors(&["cor"]);

    app.put(&url)
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Casa"), ("tipo", "Casa"), ("cor", "#2563eb")])
        .await
        .assert_redirect_to(&url);
    assert_eq!(Ambiente::find_or_fail(casa.id).await?.cor.as_deref(), Some("#2563EB"));

    app.get("/app/ambientes")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("ambientes.0.cor", "#2563EB");

    app.put(&url)
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Casa"), ("tipo", "Casa"), ("cor", "")])
        .await
        .assert_redirect_to(&url);
    assert_eq!(Ambiente::find_or_fail(casa.id).await?.cor, None);

    Ok(())
}

#[laravel::test]
async fn categoria_cor_is_normalized_and_listed(app: Application) -> laravel::Result<()> {
    let ana = user().await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}/categorias", casa.id);

    app.post(&url)
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Ferramentas"), ("cor", "#ff00")])
        .await
        .assert_redirect_back_with_errors(&["cor"]);
    app.post(&url)
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Ferramentas"), ("cor", "#2563eb")])
        .await
        .assert_redirect_to(&url);

    let ferramentas = Categoria::query().first_or_fail().await?;
    assert_eq!(ferramentas.cor.as_deref(), Some("#2563EB"));
    app.get(&url)
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("categorias.0.cor", "#2563EB");

    app.put(format!("/app/categorias/{}", ferramentas.id))
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Ferramentas"), ("cor", "")])
        .await
        .assert_redirect_to(&url);
    assert_eq!(Categoria::find_or_fail(ferramentas.id).await?.cor, None);

    Ok(())
}

#[laravel::test]
async fn lugar_and_organizador_cores_are_normalized_and_listed(app: Application) -> laravel::Result<()> {
    let ana = user().await?;
    let casa = ambiente_of(&ana, "Casa").await?;
    let url = format!("/app/ambientes/{}/lugares", casa.id);

    app.post(&url)
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Garagem"), ("cor", "#334155")])
        .await
        .assert_redirect_to(&url);
    let garagem = Lugar::query().first_or_fail().await?;
    assert_eq!(garagem.cor.as_deref(), Some("#334155"));

    app.post(format!("/app/lugares/{}/organizadores", garagem.id))
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Caixa azul"), ("cor", "#1d4ed8")])
        .await
        .assert_redirect_to(&url);
    let caixa = Organizador::query().first_or_fail().await?;
    assert_eq!(caixa.cor.as_deref(), Some("#1D4ED8"));

    app.get(&url)
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("lugares.0.cor", "#334155")
        .equals("lugares.0.organizadores.0.cor", "#1D4ED8");

    app.post(format!("/app/lugares/{}/organizadores", garagem.id))
        .acting_as(&ana)
        .from(&url)
        .form([("nome", "Caixa verde"), ("cor", "#12345")])
        .await
        .assert_redirect_back_with_errors(&["cor"]);

    Ok(())
}
