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
    /// duplica. Un campo en `NULL` en la entrada es «esta pasada no lo midió» y
    /// deja el valor anterior: sin eso, una lectura fallida de la cola BLE
    /// mandaba el día con 0 kcal y borraba el ejercicio del día anterior
    /// (medido el 2026-11-30: 145 kcal del 29 puestas a cero). Un cero sí es
    /// un cero medido y pisa.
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
                 VALUES ($1, $2, COALESCE($3, 0), COALESCE($4, 0), $5,
                         COALESCE($6, 0), $7, $8, now())
                 ON CONFLICT (user_id, fecha, dispositivo) DO UPDATE SET
                    dormido_min = COALESCE($3, reloj_dias.dormido_min),
                    kcal_ejercicio = COALESCE($4, reloj_dias.kcal_ejercicio),
                    kcal_total = COALESCE($5, reloj_dias.kcal_total),
                    pasos = COALESCE($6, reloj_dias.pasos),
                    pulso_reposo = COALESCE($7, reloj_dias.pulso_reposo),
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
