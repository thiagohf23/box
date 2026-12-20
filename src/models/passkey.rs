use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct Passkey {
    pub id: u64,
    #[serde(skip)]
    pub user_id: u64,
    pub name: String,
    #[serde(skip)]
    pub credential_id: String,
    #[serde(skip)]
    pub credential: String,
    pub last_used_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
