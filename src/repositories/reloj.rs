// sentinel-disable-file sqlx-query-sin-macro sqlx-query-as-sin-macro
// [por que] sqlx sin feature "macros" ni DB en compile-time: query! rompe el build.
use chrono::{DateTime, NaiveDate, Utc};
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::models::reloj::DiaRelojEntrada;

#[derive(Debug, FromRow)]
pub struct FilaRelojDia {
    pub fecha: NaiveDate,
    pub dormido_min: i32,
    pub kcal_ejercicio: f32,
    pub kcal_total: Option<f32>,
    pub pasos: i32,
    pub pulso_reposo: Option<i32>,
    pub dispositivo: String,
    pub actualizado_en: DateTime<Utc>,
}

pub struct RelojRepository;

impl RelojRepository {
    /// Días del usuario hacia atrás desde hoy, el más reciente primero. Una sola
    /// consulta: la caja enseña una serie corta y no hay por qué paginar.
    pub async fn listar(
        pool: &PgPool,
        user_id: Uuid,
        desde: NaiveDate,
        hasta: NaiveDate,
    ) -> Result<Vec<FilaRelojDia>, sqlx::Error> {
        sqlx::query_as::<_, FilaRelojDia>(
            "SELECT fecha, dormido_min, kcal_ejercicio, kcal_total, pasos,
                    pulso_reposo, dispositivo, actualizado_en
             FROM reloj_dias
             WHERE user_id = $1 AND fecha BETWEEN $2 AND $3
             ORDER BY fecha DESC, dispositivo ASC",
        )
        .bind(user_id)
        .bind(desde)
        .bind(hasta)
        .fetch_all(pool)
        .await
    }

    /// Upsert por (usuario, día, dispositivo): el recolector puede mandar el
    /// mismo día todas las veces que quiera y la fila se reescribe, no se
    /// duplica. Un día que el reloj ya no recuerda llega con ceros y también
    /// pisa: es el estado que el reloj acaba de decir.
    pub async fn guardar_dias(
        pool: &PgPool,
        user_id: Uuid,
        dispositivo: &str,
        dias: &[DiaRelojEntrada],
    ) -> Result<u64, sqlx::Error> {
        let mut transaction = pool.begin().await?;
        let mut guardados = 0_u64;
        for dia in dias {
            let resultado = sqlx::query(
                "INSERT INTO reloj_dias
                    (user_id, fecha, dormido_min, kcal_ejercicio, kcal_total,
                     pasos, pulso_reposo, dispositivo, actualizado_en)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
                 ON CONFLICT (user_id, fecha, dispositivo) DO UPDATE SET
                    dormido_min = EXCLUDED.dormido_min,
                    kcal_ejercicio = EXCLUDED.kcal_ejercicio,
                    kcal_total = EXCLUDED.kcal_total,
                    pasos = EXCLUDED.pasos,
                    pulso_reposo = EXCLUDED.pulso_reposo,
                    actualizado_en = EXCLUDED.actualizado_en",
            )
            .bind(user_id)
            .bind(dia.fecha)
            .bind(dia.dormido_min)
            .bind(dia.kcal_ejercicio)
            .bind(dia.kcal_total)
            .bind(dia.pasos)
            .bind(dia.pulso_reposo)
            .bind(dispositivo)
            .execute(&mut *transaction)
            .await?;
            guardados += resultado.rows_affected();
        }
        transaction.commit().await?;
        Ok(guardados)
    }
}
