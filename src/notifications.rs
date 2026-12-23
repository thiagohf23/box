use laravel::mail::Mailable;
use laravel::notification;

use crate::models::User;

pub struct CargaAtrasada {
    pub item: String,
    pub ambiente: String,
    pub dias_de_atraso: i64,
}

#[notification]
impl CargaAtrasada {
    fn mail(&self, _user: &User) -> impl Mailable {
        CargaAtrasadaEmail {
            item: self.item.clone(),
            ambiente: self.ambiente.clone(),
            dias_de_atraso: self.dias_de_atraso,
        }
    }
}

#[derive(Mailable)]
#[mail(subject = "{item} precisa de carga")]
pub struct CargaAtrasadaEmail {
    pub item: String,
    pub ambiente: String,
    pub dias_de_atraso: i64,
}
