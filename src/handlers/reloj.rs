/* Reloj: los días que trae la pulsera. La app no habla con el reloj —eso
 * pasa por BLE en el portátil—; aquí solo se guarda y se devuelve lo ya
 * resumido, así que sin reloj las cajas siguen enseñando lo último que hubo. */
use axum::extract::{Query, State};
use axum::{Json, Router};
use validator::Validate;

use crate::errors::AppError;
use crate::middleware::AuthUser;
use crate::models::reloj::{
    GuardarDiasRelojRequest, GuardarDiasRelojResponse, RelojDiasResponse, RelojQuery,
    SincronizarAhoraResponse,
};
use crate::services::RelojService;
use crate::AppState;

#[utoipa::path(
    get,
    tag = "reloj",
    path = "/api/reloj",
    params(RelojQuery),
    responses(
        (status = 200, body = RelojDiasResponse),
        (status = 401, body = ErrorResponse),
        (status = 422, body = ErrorResponse)
    ),
    security(("session_cookie" = []))
)]
pub async fn listar(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(query): Query<RelojQuery>,
) -> Result<Json<RelojDiasResponse>, AppError> {
    query
        .validate()
        .map_err(|error| AppError::Validation(error.to_string()))?;
    // El día de hoy lo manda el cliente: el servidor puede estar en otra zona
    // que el reloj, y la caja enseña días locales.
    let hoy = query.hoy.unwrap_or_else(|| chrono::Utc::now().date_naive());
    Ok(Json(
        RelojService::listar(&state.pool, auth.user_id, query.dias, hoy).await?,
    ))
}

#[utoipa::path(
    post,
    tag = "reloj",
    path = "/api/reloj/sincronizar",
    request_body = GuardarDiasRelojRequest,
    responses(
        (status = 200, body = GuardarDiasRelojResponse),
        (status = 401, body = ErrorResponse),
        (status = 403, body = ErrorResponse),
        (status = 422, body = ErrorResponse)
    ),
    security(("session_cookie" = []))
)]
pub async fn sincronizar(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(request): Json<GuardarDiasRelojRequest>,
) -> Result<Json<GuardarDiasRelojResponse>, AppError> {
    request
        .validate()
        .map_err(|error| AppError::Validation(error.to_string()))?;
    Ok(Json(
        RelojService::guardar(&state.pool, auth.user_id, &request).await?,
    ))
}

/// ¿Hay una sincronía del reloj en marcha? El front lo pregunta mientras el
/// recolector trabaja: sin esto solo le quedaba comparar los valores de los
/// días, y una sincronía que no trae nada nuevo parecía no haber terminado
/// (medido el 2026-11-29: el recolector acabó en 40 s y el sondeo agotó sus 4
/// min con el aviso de «sigue sin acabar»).
#[utoipa::path(
    get,
    tag = "reloj",
    path = "/api/reloj/sincronizando",
    responses(
        (status = 200, body = SincronizarAhoraResponse),
        (status = 401, body = ErrorResponse)
    ),
    security(("session_cookie" = []))
)]
pub async fn esta_sincronizando(
    State(state): State<AppState>,
    _auth: AuthUser,
) -> Json<SincronizarAhoraResponse> {
    Json(SincronizarAhoraResponse {
        success: true,
        en_marcha: state
            .reloj_sincronizando
            .load(std::sync::atomic::Ordering::Acquire),
    })
}

/// Tope del recolector: tres descargas BLE de 60 s más el login, con holgura.
const TOPE_RECOLECTOR: std::time::Duration = std::time::Duration::from_secs(300);

#[utoipa::path(
    post,
    tag = "reloj",
    path = "/api/reloj/sincronizar-ahora",
    responses(
        (status = 200, body = SincronizarAhoraResponse),
        (status = 401, body = ErrorResponse),
        (status = 409, body = ErrorResponse),
        (status = 503, body = ErrorResponse)
    ),
    security(("session_cookie" = []))
)]
pub async fn sincronizar_ahora(
    State(state): State<AppState>,
    _auth: AuthUser,
) -> Result<Json<SincronizarAhoraResponse>, AppError> {
    /* El recolector corre en el portátil (allí está el BLE): en una instalación
     * sin él —la 89, producción— el botón no existe y la ruta lo dice. */
    let Some(recolector) = state.reloj_recolector.clone() else {
        return Err(AppError::NotConfigured(
            "esta instalación no tiene recolector del reloj".into(),
        ));
    };
    /* Una pulsera, una conexión: si ya hay una sincronía en marcha se espera a
     * esa en vez de abrir un segundo proceso que se quedaría sin reloj. */
    if state
        .reloj_sincronizando
        .compare_exchange(
            false,
            true,
            std::sync::atomic::Ordering::AcqRel,
            std::sync::atomic::Ordering::Acquire,
        )
        .is_err()
    {
        return Ok(Json(SincronizarAhoraResponse {
            success: true,
            en_marcha: false,
        }));
    }

    /* El script no se ejecuta solo: se le da el intérprete. Se puede fijar con
     * `RELOJ_PYTHON` para una instalación que no lo tenga en el PATH. */
    let interprete = std::env::var("RELOJ_PYTHON").unwrap_or_else(|_| {
        if cfg!(windows) { "python".into() } else { "python3".into() }
    });
    let marca = state.reloj_sincronizando.clone();
    tokio::spawn(async move {
        let mut orden = tokio::process::Command::new(interprete);
        orden
            .arg(&recolector)
            .kill_on_drop(true)
            .stdin(std::process::Stdio::null());
        /* La salida solo se registra: el recolector escribe los días por su
         * cuenta con `POST /api/reloj/sincronizar`, así que aquí no hay nada
         * que devolver al front. */
        match tokio::time::timeout(TOPE_RECOLECTOR, orden.output()).await {
            Ok(Ok(salida)) if salida.status.success() => {
                tracing::info!(
                    "reloj: sincronía terminada ({})",
                    String::from_utf8_lossy(&salida.stdout).trim()
                );
            }
            Ok(Ok(salida)) => tracing::warn!(
                "reloj: el recolector falló ({}): {}",
                salida.status,
                String::from_utf8_lossy(&salida.stderr).trim()
            ),
            Ok(Err(error)) => tracing::error!("reloj: no se pudo lanzar el recolector: {error}"),
            Err(_) => tracing::warn!("reloj: el recolector se pasó de tiempo y se cortó"),
        }
        marca.store(false, std::sync::atomic::Ordering::Release);
    });

    Ok(Json(SincronizarAhoraResponse {
        success: true,
        en_marcha: true,
    }))
}

pub fn routes(state: &AppState) -> Router<AppState> {
    Router::new()
        .route("/reloj", axum::routing::get(listar))
        .route("/reloj/sincronizar", axum::routing::post(sincronizar))
        .route(
            "/reloj/sincronizar-ahora",
            axum::routing::post(sincronizar_ahora),
        )
        .route("/reloj/sincronizando", axum::routing::get(esta_sincronizando))
        /* [249A-1] Cuota del grupo escritura (IP/min): ver `auth.rs`. */
        .route_layer(axum::middleware::from_fn_with_state(
            (
                state.api_escritura_limiter.clone(),
                state.trust_proxy_headers,
            ),
            crate::middleware::rate_limit::limite_escritura_api,
        ))
}
