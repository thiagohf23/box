pub mod backup;

use laravel::schedule::{self, Schedule};

use crate::jobs::{LimparLixeira, VerificarBaterias};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    // The scheduler runs in UTC; 11:00 is 08:00 in Brasília...
    schedule.job(VerificarBaterias).daily_at("11:00");
    schedule.job(LimparLixeira).hourly();
}
