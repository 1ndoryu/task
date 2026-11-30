use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

/// Un día ya resumido por el recolector. El día es el de la zona del portátil,
/// que es la del reloj: el resumen se hace allí y aquí solo se guarda.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiaReloj {
    pub fecha: NaiveDate,
    /// Minutos dormidos; la caja los pasa a horas.
    pub dormido_min: i32,
    pub kcal_ejercicio: f32,
    /// `None` = la pulsera no mide el gasto del día. Solo los dispositivos que
    /// lo publiquen lo traen; no se estima.
    pub kcal_total: Option<f32>,
    pub pasos: i32,
    pub pulso_reposo: Option<i32>,
    /// Una fila por dispositivo: la marca que evita pisar otro reloj. Puede
    /// llegar vacía y se rellena con el nombre por defecto.
    #[serde(default)]
    pub dispositivo: String,
    pub actualizado_en: Option<DateTime<Utc>>,
}

/// Lo que el recolector manda: los días de un dispositivo en una sola
/// petición. El tope de días evita que un cliente con un fallo llene la tabla.
#[derive(Debug, Clone, Deserialize, Validate, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GuardarDiasRelojRequest {
    #[validate(length(min = 1, max = 64))]
    pub dispositivo: String,
    #[validate(length(min = 1, max = 400))]
    pub dias: Vec<DiaRelojEntrada>,
}

/// Un día de la petición: solo los campos que el recolector sabe rellenar.
/// Los rangos se comprueban en el servicio, no con `validator`: el derive no
/// valida los elementos de un `Vec` sin un validador anidado, y este es el
/// único sitio donde hace falta.
// `Serialize` además de `Deserialize`: sin él el derive de `Validate` del
// request no compila, porque sus parámetros de error necesitan serializarse
// (E0277, solo se veía al construir; `cargo check` pasaba).
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DiaRelojEntrada {
    pub fecha: NaiveDate,
    /// `None` = esta pasada no midió el sueño (la cola BLE no respondió), y la
    /// fila que hubiera se queda como estaba. Un cero sí es un cero medido.
    #[serde(default)]
    pub dormido_min: Option<i32>,
    /// Lo mismo para el ejercicio y los pasos: sin medida no se pisa el dato.
    #[serde(default)]
    pub kcal_ejercicio: Option<f32>,
    /// `None` cuando la pulsera no publica el gasto del día: la Mi Band 6 no lo
    /// hace, así que el recolector manda `null` y no una estimación.
    #[serde(default)]
    pub kcal_total: Option<f32>,
    #[serde(default)]
    pub pasos: Option<i32>,
    pub pulso_reposo: Option<i32>,
}

impl DiaRelojEntrada {
    /// Un día fuera de rango es un recolector roto, no un dato a medias: se
    /// rechaza la petición entera antes de tocar la tabla.
    pub fn esta_en_rango(&self) -> bool {
        self.dormido_min.is_none_or(|m| (0..=1440).contains(&m))
            && self.pasos.is_none_or(|p| (0..=200_000).contains(&p))
            && self.kcal_ejercicio.is_none_or(|k| (0.0..=20_000.0).contains(&k))
            && self.kcal_total.is_none_or(|k| (0.0..=20_000.0).contains(&k))
            && self.pulso_reposo.is_none_or(|p| (20..=250).contains(&p))
    }
}

#[cfg(test)]
mod tests {
    use super::DiaRelojEntrada;
    use chrono::NaiveDate;

    fn dia(dormido: Option<i32>, kcal: Option<f32>) -> DiaRelojEntrada {
        DiaRelojEntrada {
            fecha: NaiveDate::from_ymd_opt(2026, 11, 29).expect("fecha válida"),
            dormido_min: dormido,
            kcal_ejercicio: kcal,
            kcal_total: None,
            pasos: None,
            pulso_reposo: None,
        }
    }

    /// Un recolector viejo manda los tres campos siempre; uno que no pudo leer
    /// una cola manda `null` en esa cola, y eso no es un dato fuera de rango.
    #[test]
    fn el_dia_sin_medida_pasa_el_rango() {
        assert!(dia(None, None).esta_en_rango());
        assert!(dia(Some(491), Some(0.0)).esta_en_rango());
    }

    /// El fallo que borró el ejercicio medido (2026-11-30): un cero medido sí
    /// entra, y lo que no puede entrar es un valor absurdo, venga de donde venga.
    #[test]
    fn rechaza_valores_absurdos_aunque_vengan_medidos() {
        assert!(!dia(Some(1441), Some(100.0)).esta_en_rango());
        assert!(!dia(Some(400), Some(-1.0)).esta_en_rango());
        assert!(!dia(Some(400), Some(20_001.0)).esta_en_rango());
    }
}

#[derive(Debug, Deserialize, IntoParams, Validate)]
pub struct RelojQuery {
    /// Días hacia atrás que se pintan en la caja.
    #[serde(default = "dias_por_defecto")]
    #[validate(range(min = 1, max = 365))]
    pub dias: i64,
    /// El «hoy» del cliente, en su zona. Sin él se usa el del servidor, que
    /// puede estar en otra zona que el reloj.
    pub hoy: Option<NaiveDate>,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct RelojDiasResponse {
    pub success: bool,
    /// El «hoy» con el que se armó la ventana. Vuelve para que la caja no tenga
    /// que calcularlo por su cuenta ni fiarse de la zona del equipo.
    pub hoy: NaiveDate,
    pub dias: Vec<DiaReloj>,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct GuardarDiasRelojResponse {
    pub success: bool,
    pub guardados: i64,
}

/// Respuesta de «Sincronizar ahora». La descarga del reloj tarda más que el
/// tiempo límite de una petición (una sola conexión BLE, minutos de cola), así
/// que la ruta la arranca y contesta en seguida: `enMarcha` dice que el
/// recolector está trabajando y el front vuelve a pedir los días al rato.
#[derive(Debug, Clone, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct SincronizarAhoraResponse {
    pub success: bool,
    /// `true` = el recolector se ha lanzado en segundo plano; `false` = ya
    /// había una sincronía en marcha y se espera a esa.
    pub en_marcha: bool,
}

/// Nombre del dispositivo si el recolector no lo manda: una sola pulsera hoy,
/// y esta constante evita filas con `dispositivo` vacío que se pisarían entre sí.
pub const DISPOSITIVO_POR_DEFECTO: &str = "mi-band-6";

fn dias_por_defecto() -> i64 {
    30
}
