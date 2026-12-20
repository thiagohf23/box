use laravel::cache;
use laravel::model::update;
use laravel::time::ToSpan;
use totp_rs::{Builder, Secret, Totp};

use crate::models::User;

pub fn generate_secret() -> String {
    Secret::generate().to_base32()
}

pub fn totp(user: &User) -> laravel::Result<Option<Totp>> {
    let Some(secret) = user.two_factor_secret.as_ref() else {
        return Ok(None);
    };

    let totp = Builder::new()
        .with_secret(Secret::try_from_base32(secret.as_str())?)
        .with_account_name(user.email.as_str())
        .with_issuer(Some("box"))
        .build()?;

    Ok(Some(totp))
}

pub fn current_code(user: &User) -> laravel::Result<String> {
    Ok(totp(user)?
        .map(|totp| totp.generate(now()).to_string())
        .unwrap_or_default())
}

pub fn lock_name(user_id: u64) -> String {
    format!("two-factor:{user_id}")
}

/// Consumes an authenticator or recovery code. The lock keeps parallel requests from spending it twice.
pub async fn consume(user_id: u64, code: &str) -> laravel::Result<Option<User>> {
    let lock = cache::lock(&lock_name(user_id), 10.seconds())?;

    if !lock.acquire().await? {
        return Ok(None);
    }

    let mut user = User::find_or_fail(user_id).await?;
    let accepted = accept_code(&mut user, code).await? || accept_recovery_code(&mut user, code).await?;
    lock.release().await?;

    Ok(accepted.then_some(user))
}

/// Accepts each authenticator code a single time, so an observed one cannot be replayed.
pub async fn accept_code(user: &mut User, code: &str) -> laravel::Result<bool> {
    let Some(step) = totp(user)?.and_then(|totp| totp.check(code, now())) else {
        return Ok(false);
    };

    let step = i64::try_from(step)?;

    if user.two_factor_last_step.is_some_and(|last| step <= last) {
        return Ok(false);
    }

    update!(user {
        two_factor_last_step: step
    })
    .await?;

    Ok(true)
}

async fn accept_recovery_code(user: &mut User, code: &str) -> laravel::Result<bool> {
    let Some(codes) = user.two_factor_recovery_codes.as_ref() else {
        return Ok(false);
    };

    let remaining: Vec<String> = codes.iter().filter(|known| *known != code).cloned().collect();

    if remaining.len() == codes.len() {
        return Ok(false);
    }

    update!(user {
        two_factor_recovery_codes: remaining
    })
    .await?;

    Ok(true)
}

pub fn recovery_codes() -> Vec<String> {
    (0..8).map(|_| laravel::str::random(12)).collect()
}

fn now() -> u64 {
    u64::try_from(laravel::now().timestamp().as_second()).unwrap_or_default()
}
