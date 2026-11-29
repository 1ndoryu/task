/* Marcas de hecho por estado destino. Funciones puras: sin red ni React, para que
 * los tests las carguen sin el cliente HTTP. `vista/usarFilas` las usa al clic. */
import type { Habito, SubHabito, Tarea } from './tipos';

/** Pone `completado` al valor pedido (no lo invierte: una copia vieja no debe
 * desmarcar lo que otra pestaña ya marcó); al completar, anota el día. */
export function fijarCompletado(tarea: Tarea, completado: boolean, hoy: string): Tarea {
  const configuracion = { ...tarea.configuracion };
  if (completado) configuracion.fechaCompletado = hoy;
  else delete configuracion.fechaCompletado;
  return { ...tarea, completado, configuracion };
}

/** Marca o desmarca un día del historial del hábito con el estado pedido (no
 * lo invierte). Desmarcar quita la fecha de completados y de pospuestos a la
 * vez: el `DELETE` del servidor hace lo mismo y las dos copias deben coincidir.
 * `ultimoCompletado` se mantiene junto al historial porque lo leen `ultimoHecho`
 * y el panel de Actividad. */
export function fijarDiaHabito(habito: Habito, dia: string, hecho: boolean): Habito {
  const completados = new Set(habito.historialCompletados ?? []);
  const pospuestos = new Set(habito.historialPospuestos ?? []);
  if (hecho) {
    completados.add(dia);
    pospuestos.delete(dia);
  } else {
    completados.delete(dia);
    pospuestos.delete(dia);
  }
  const fechas = [...completados].sort();
  return {
    ...habito,
    historialCompletados: fechas,
    ultimoCompletado: fechas.at(-1) ?? null,
    historialPospuestos: [...pospuestos].sort(),
  };
}

/** Marca o desmarca el subhábito para `hoy` según lo pedido, no alternando: repetir
 * la misma marca no cambia nada. */
export function fijarMarcaSubhabito(sub: SubHabito, hecho: boolean, hoy: string): SubHabito {
  const historial = new Set(sub.historialCompletados ?? []);
  if (hecho) historial.add(hoy);
  else historial.delete(hoy);
  const fechas = [...historial].sort();
  return { ...sub, historialCompletados: fechas, ultimoCompletado: fechas.at(-1) ?? null };
}
