/* Separar subhábitos: convertir el hijo de un hábito en un hábito propio.
 *
 * El subhábito vive dentro del `payload` del padre y no tiene fila en el
 * backend, así que separarlo es un alta con todo lo del padre y luego quitarlo
 * de su lista. Hereda lo que mandaba el padre (grupo, momentos, dependencias,
 * creación) y lo que ya era suyo si lo traía (importancia, frecuencia); el
 * historial que tenía se lleva consigo. */
import type { Habito, SubHabito } from './tipos';

/** Un hábito nuevo a partir de un subhábito del padre. `id` lo pone quien
 *  llama: el alta usa ids provisionales hasta que el servidor confirma. */
export function habitoDesdeSubhabito(padre: Habito, sub: SubHabito, id: number): Habito {
  const nuevo: Habito = {
    id,
    nombre: sub.nombre,
    // La importancia del hijo, si la traía; si no, la del padre, que es la que
    // se veía en su fila.
    importancia: sub.importancia ?? padre.importancia,
    // Su historial viaja entero: separar no borra lo hecho.
    historialCompletados: [...(sub.historialCompletados ?? [])],
    historialPospuestos: [...(sub.historialPospuestos ?? [])],
    // Nace donde nació el padre: el hijo existía desde entonces y, si nunca se
    // marcó, esos días sin hacer son suyos.
    fechaCreacion: padre.fechaCreacion,
    grupoEjecucion: padre.grupoEjecucion ?? null,
    orden: padre.orden,
  };
  // Su frecuencia manda si la tenía; si no, la que regía para él era la del padre.
  const frecuencia = sub.frecuencia ?? padre.frecuencia;
  if (frecuencia !== undefined) nuevo.frecuencia = frecuencia;
  // Los momentos y las dependencias se copian tal cual: el hijo los compartía.
  if (padre.momentos?.length) nuevo.momentos = [...padre.momentos];
  if (padre.dependencias?.length) nuevo.dependencias = padre.dependencias.map((ref) => ({ ...ref }));
  if (sub.ultimoCompletado) nuevo.ultimoCompletado = sub.ultimoCompletado;
  return nuevo;
}
