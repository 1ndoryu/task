/* Qué cajas están encendidas en el explorador. Completados, Diario y Archivados
 * ya tienen su interruptor en Ajustes y se respetan; las demás usan `ocultas`.
 * Lógica pura. */
import type { Panel } from './paneles';
import type { Preferencias } from './preferencias';

type Ajustes = Pick<
  Preferencias,
  'ocultas' | 'mostrarCompletados' | 'mostrarDiario' | 'mostrarArchivados' | 'mostrarActividad'
>;

/** La caja se pinta si nada la apaga. */
export function cajaActiva(panel: Panel, a: Ajustes): boolean {
  if (panel.tipo === 'completados') return a.mostrarCompletados;
  if (panel.tipo === 'diario') return a.mostrarDiario;
  if (panel.tipo === 'archivados') return a.mostrarArchivados;
  if (panel.tipo === 'actividad') return a.mostrarActividad;
  return !a.ocultas.includes(panel.id);
}

/** Cerrar desde una pestaña o una caja no puede vaciar la vista: siempre queda
 *  una encendida, que es la que se cerraría desde ella. Mismo tope que el
 *  explorador, dicho aparte porque son dos gestos distintos. */
export function puedeCerrar(panel: Panel, todos: readonly Panel[], a: Ajustes): boolean {
  return cajaActiva(panel, a) && todos.filter((p) => cajaActiva(p, a)).length > 1;
}

/** El cambio que apaga una caja viva. Es la misma puerta que el explorador,
 *  para que los dos gestos digan lo mismo; `null` si es la última encendida. */
export function cerrarCaja(panel: Panel, todos: readonly Panel[], a: Ajustes): Partial<Preferencias> | null {
  return puedeCerrar(panel, todos, a) ? alternarCaja(panel, todos, a) : null;
}

/** El cambio de preferencias que enciende o apaga una caja. Sin cambio (`null`)
 *  si apagarla dejaría la vista sin ninguna: siempre queda una a la vista. */
export function alternarCaja(panel: Panel, todos: readonly Panel[], a: Ajustes): Partial<Preferencias> | null {
  const activa = cajaActiva(panel, a);
  if (activa && todos.filter((p) => cajaActiva(p, a)).length <= 1) return null;
  if (panel.tipo === 'completados') return { mostrarCompletados: !activa };
  if (panel.tipo === 'diario') return { mostrarDiario: !activa };
  if (panel.tipo === 'archivados') return { mostrarArchivados: !activa };
  if (panel.tipo === 'actividad') return { mostrarActividad: !activa };
  return { ocultas: activa ? [...a.ocultas, panel.id] : a.ocultas.filter((id) => id !== panel.id) };
}
