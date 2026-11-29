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

pub fn routes(state: &AppState) -> Router<AppState> {
    Router::new()
        .route("/reloj", axum::routing::get(listar))
        .route("/reloj/sincronizar", axum::routing::post(sincronizar))
        /* [249A-1] Cuota del grupo escritura (IP/min): ver `auth.rs`. */
        .route_layer(axum::middleware::from_fn_with_state(
            (
                state.api_escritura_limiter.clone(),
                state.trust_proxy_headers,
            ),
            crate::middleware::rate_limit::limite_escritura_api,
        ))
}
