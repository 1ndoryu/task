/* Reloj de 24 h para elegir una hora arrastrando: el del legacy, sin su hook.
 * Arriba es medianoche y una vuelta entera son 1440 minutos, así que la hora la
 * decide solo el ángulo; el control redondea a su intervalo.
 *
 * Sin imports de valor para probarlo con `node --test`. */

/** Minutos de un reloj de 24 h. */
export const MINUTOS_DIA = 1440;

/** Ángulo (grados) de una hora del día, con 0 arriba: la posición de la aguja. */
export function anguloDe(minutos: number): number {
  return ((minutos % MINUTOS_DIA) / MINUTOS_DIA) * 360 - 90;
}

/** Minutos del día que marca un punto, relativo al centro del reloj. `dy` va
 *  hacia abajo como en pantalla, `atan2` da 90° abajo y −90° arriba. */
export function minutosDesdePunto(dx: number, dy: number): number {
  let grados = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (grados < 0) grados += 360;
  return Math.round((grados / 360) * MINUTOS_DIA) % MINUTOS_DIA;
}

/** El punto más cercano al intervalo pedido; con `paso` 1, el minuto exacto.
 *  El redondeo puede dar 1440, que vuelve a ser 00:00. */
export function ajustarAMinutos(minutos: number, paso = 5): number {
  const intervalo = Math.max(1, Math.round(paso));
  return (Math.round(minutos / intervalo) * intervalo) % MINUTOS_DIA;
}

/** `HH:MM` de unos minutos del día. */
export function horaEnTexto(minutos: number): string {
  const total = ((minutos % MINUTOS_DIA) + MINUTOS_DIA) % MINUTOS_DIA;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
