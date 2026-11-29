use chrono::Duration;
use sqlx::PgPool;
use uuid::Uuid;

use crate::errors::AppError;
use crate::models::reloj::{
    DiaReloj, GuardarDiasRelojRequest, GuardarDiasRelojResponse, RelojDiasResponse,
    DISPOSITIVO_POR_DEFECTO,
};
use crate::repositories::RelojRepository;

pub struct RelojService;

impl RelojService {
    /// Los días que pinta la caja. La fecha «hoy» viene del cliente: el reloj y
    /// el portátil comparten zona, y el servidor puede estar en otra.
    pub async fn listar(
        pool: &PgPool,
        user_id: Uuid,
        dias: i64,
        hoy: chrono::NaiveDate,
    ) -> Result<RelojDiasResponse, AppError> {
        let desde = hoy - Duration::days(dias - 1);
        let filas = RelojRepository::listar(pool, user_id, desde, hoy).await?;
        Ok(RelojDiasResponse {
            success: true,
            hoy,
            dias: filas
                .into_iter()
                .map(|fila| DiaReloj {
                    fecha: fila.fecha,
                    dormido_min: fila.dormido_min,
                    kcal_ejercicio: fila.kcal_ejercicio,
                    kcal_total: fila.kcal_total,
                    pasos: fila.pasos,
                    pulso_reposo: fila.pulso_reposo,
                    dispositivo: fila.dispositivo,
                    actualizado_en: Some(fila.actualizado_en),
                })
                .collect(),
        })
    }

    /// Guarda lo recolectado. Todo o nada: un día mal formado rechaza la
    /// petición entera, para que no quede media sincronía escrita.
    pub async fn guardar(
        pool: &PgPool,
        user_id: Uuid,
        request: &GuardarDiasRelojRequest,
    ) -> Result<GuardarDiasRelojResponse, AppError> {
        if request.dias.is_empty() {
            return Err(AppError::Validation(
                "la sincronía no trae ningún día".into(),
            ));
        }
        if let Some(dia) = request.dias.iter().find(|dia| !dia.esta_en_rango()) {
            // El total es opcional: si viene, se enseña; si no, no se inventa.
            let total = match dia.kcal_total {
                Some(kcal) => format!(", {kcal} kcal de total"),
                None => String::new(),
            };
            return Err(AppError::Validation(format!(
                "día {} fuera de rango: dormido {} min, {} kcal de ejercicio, {} pasos{}",
                dia.fecha, dia.dormido_min, dia.kcal_ejercicio, dia.pasos, total
            )));
        }
        let dispositivo = if request.dispositivo.trim().is_empty() {
            DISPOSITIVO_POR_DEFECTO
        } else {
            request.dispositivo.trim()
        };
        let guardados =
            RelojRepository::guardar_dias(pool, user_id, dispositivo, &request.dias).await?;
        Ok(GuardarDiasRelojResponse {
            success: true,
            guardados: i64::try_from(guardados).unwrap_or(i64::MAX),
        })
    }
}
