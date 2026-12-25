use laravel::testing::prelude::*;

#[laravel::test]
async fn starter_version_endpoint_is_not_exposed(app: Application) {
    app.get("/api/version").await.assert_status(404);
}
