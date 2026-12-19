use laravel::config::Section;

#[derive(Clone, Section)]
pub struct FirstUser {
    #[env("SEED_USER_NAME")]
    pub name: Option<String>,

    #[env("SEED_USER_EMAIL")]
    pub email: Option<String>,

    #[env("SEED_USER_PASSWORD")]
    pub password: Option<String>,
}
