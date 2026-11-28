/* Aplazar un hábito: cuánto tarda en volver a tocar. El front legacy guardaba
 * `pospuestoHasta` en el payload del hábito y marcaba el día en
 * `historialPospuestos`; aquí se escribe igual para que los dos fronts lean el
 * mismo dato y el backend lo sincronice con su tabla de historial.
 *
 * Dos clases de aplazo conviven en el mismo campo: por días se guarda
 * `YYYY-MM-DD` (como el legacy) y por horas, `YYYY-MM-DDTHH:MM`. La hora hace
 * falta porque «vuelve en 2 horas» a las 10:00 sigue siendo el mismo día, y una
 * fecha sola no puede distinguirlo de «vuelve hoy».
 *
 * Sin imports de valor a propósito: un módulo que importa otro con el
 * especificador sin extensión no se puede probar con `node --test`, y estos
 * cálculos son los que más conviene tener probados. */
import type { Habito } from './tipos';

export interface OpcionAplazo {
  id: string;
  etiqueta: string;
  /** Horas de reloj desde ahora: el aplazo vence en un instante. */
  horas?: number;
  /** Días de calendario; sin `dias` ni `horas`, es el mes de calendario. */
  dias?: number;
}

/** Las opciones del menú de la fila, en el orden en que se leen: primero las
 *  horas (lo urgente), después los días y el mes. */
export const APLAZOS: OpcionAplazo[] = [
  { id: '2h', etiqueta: '2 horas', horas: 2 },
  { id: '4h', etiqueta: '4 horas', horas: 4 },
  { id: '8h', etiqueta: '8 horas', horas: 8 },
  { id: '1d', etiqueta: '1 día', dias: 1 },
  { id: '2d', etiqueta: '2 días', dias: 2 },
  { id: '7d', etiqueta: '7 días', dias: 7 },
  // Un mes es de calendario, no 30 días: el día vuelve el mismo número.
  { id: '1mes', etiqueta: '1 mes' },
];

/** Límites del aplazo a mano: de una hora a un mes. */
export const HORAS_APLAZO = { minima: 1, maxima: 720 };

/** Fecha local `YYYY-MM-DD`, sin las vocales de `toISOString()` que pasan a
 *  UTC. Misma regla que `logica/fechas`; aquí va la copia para quedar hoja. */
function fechaLocal(ahora: Date): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

/** `YYYY-MM-DD` más días de calendario: el cambio de mes y de año salen solos. */
function sumarDias(fecha: string, dias: number): string {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return fechaLocal(new Date(anio, mes - 1, dia + dias));
}

/** Marca de tiempo local `YYYY-MM-DDTHH:MM`, sin segundos: la hora del aplazo
 *  se lee en la fila y un segundo de más no cambia nada. */
export function marcaDeTiempo(ahora: Date): string {
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  return `${fechaLocal(ahora)}T${hora}`;
}

/** Un aplazo con hora vence en un instante; sin hora, al acabar el día. */
export function tieneHora(aplazo: string): boolean {
  return aplazo.length > 10;
}

/** Hora de vuelta (`HH:MM`), o `null` si el aplazo es por días. */
export function horaAplazo(aplazo: string): string | null {
  return tieneHora(aplazo) ? aplazo.slice(11, 16) : null;
}

/** Aplazo que vence dentro de `horas`, contando desde `ahora`. */
export function aplazoEnHoras(horas: number, ahora: Date = new Date()): string {
  return marcaDeTiempo(new Date(ahora.getTime() + horas * 3_600_000));
}

/** Lo que se guarda al elegir una opción del menú, contado desde `hoy`. */
export function fechaAplazo(hoy: string, opcion: string, ahora: Date = new Date()): string {
  const elegido = APLAZOS.find((a) => a.id === opcion);
  // Las horas van contra el reloj: «2 horas» a las 23:00 vuelve de madrugada.
  if (elegido?.horas) return aplazoEnHoras(elegido.horas, ahora);
  if (opcion === '1mes') {
    const base = new Date(`${hoy}T00:00:00`);
    base.setMonth(base.getMonth() + 1);
    return fechaLocal(base);
  }
  return sumarDias(hoy, elegido?.dias ?? 1);
}

/** La vuelta de la fila, lo más corta posible: con hora, «28 · 09:00» (o
 *  «hoy · 14:35»); sin hora, «sáb 28». Va al lado del nombre y cada carácter
 *  le come ancho. `diaCorto` se copia de `frecuencia` a propósito: este módulo
 *  no puede importar nada (ver la cabecera) y el nombre del día son cuatro
 *  líneas. `corta = false` devuelve la forma larga («sáb 29 · 09:00») para
 *  donde sí hay sitio, como la vista previa del modal. */
export function vueltaEnPalabras(aplazo: string, hoy: string, corta = true): string {
  const dia = aplazo.slice(0, 10);
  const hora = horaAplazo(aplazo);
  const [anio, mes, numero] = dia.split('-').map(Number);
  if (dia === hoy) return hora === null ? 'hoy' : `hoy · ${hora}`;
  const nombres = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const nombre = nombres[new Date(anio, mes - 1, numero).getDay()];
  // Con hora y sin ancho, el número del día basta; con ancho se dice también
  // el día de la semana, que es lo que hace falta para situarse.
  if (hora !== null) return corta ? `${numero} · ${hora}` : `${nombre} ${numero} · ${hora}`;
  return `${nombre} ${numero}`;
}

/** Lo guardado mientras siga vigente; `null` si ya toca o no lo está.
 *  Sin hora se compara por días (textos `YYYY-MM-DD`); con hora, contra el
 *  reloj, porque la regla de días lo daría por aplazado hasta mañana. */
export function aplazadoHasta(habito: Habito, hoy: string, ahora: Date = new Date()): string | null {
  const hasta = habito.pospuestoHasta;
  if (typeof hasta !== 'string' || hasta === '') return null;
  if (tieneHora(hasta)) return new Date(hasta).getTime() > ahora.getTime() ? hasta : null;
  return hasta > hoy ? hasta : null;
}

/** Instante del próximo aplazo por horas que aún no venció; `null` si no hay
 *  ninguno. Lo usa el reloj de la vista para despertar justo al vencer: sin
 *  eso, el hábito no volvería a la lista hasta cruzar el fin de día. */
export function proximoVencimiento(habitos: readonly Habito[], ahora: Date = new Date()): number | null {
  let proximo: number | null = null;
  for (const habito of habitos) {
    const hasta = habito.pospuestoHasta;
    if (typeof hasta !== 'string' || !tieneHora(hasta)) continue;
    const ms = new Date(hasta).getTime();
    if (!Number.isFinite(ms) || ms <= ahora.getTime()) continue;
    if (proximo === null || ms < proximo) proximo = ms;
  }
  return proximo;
}
