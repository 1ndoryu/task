/* Frecuencia de un hábito y cuándo vuelve a tocar. Portado del front original
 * (`frontend-legacy/src/app/utils/frecuenciaHabitos.ts`): los valores y umbrales
 * son suyos para que un hábito caiga en el mismo día en los dos. El backend
 * guarda el tipo en una columna y el objeto entero dentro del `payload`, así
 * que `cadaDias`, `diasSemana` y `vecesAlMes` viven aquí. */
import { diferenciaDias, fechaLocal } from './fechas';
/** Lo mínimo para saber si toca y cuándo vuelve: lo cumplen el hábito y su
 *  subhábito, que solo comparten frecuencia e historial. */
export type ConFrecuencia = Pick<Habito, 'nombre' | 'frecuencia' | 'historialCompletados' | 'historialPospuestos' | 'ultimoCompletado'>;

import type { Frecuencia, Habito } from './tipos';

export const FRECUENCIAS: { id: Frecuencia; etiqueta: string }[] = [
  { id: 'diario', etiqueta: 'Diario' },
  { id: 'cadaXDias', etiqueta: 'Cada X días' },
  { id: 'semanal', etiqueta: 'Semanal' },
  { id: 'diasEspecificos', etiqueta: 'Días fijos' },
  { id: 'mensual', etiqueta: 'Mensual' },
];

/** Días fijos: el orden es el de `Date.getDay()` (0 = domingo). */
export const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'] as const;

/** La frecuencia tal como la entiende la vista, venga como string o como objeto. */
export function frecuenciaDe(habito: ConFrecuencia): { tipo: Frecuencia; cadaDias: number; diasSemana: string[]; vecesAlMes: number } {
  const cruda = habito.frecuencia;
  const objeto = typeof cruda === 'object' && cruda !== null ? cruda : null;
  const tipo = (typeof cruda === 'string' ? cruda : objeto?.tipo) as Frecuencia | undefined;
  return {
    tipo: FRECUENCIAS.some((f) => f.id === tipo) ? (tipo as Frecuencia) : 'diario',
    cadaDias: Math.min(30, Math.max(2, objeto?.cadaDias ?? 2)),
    diasSemana: objeto?.diasSemana ?? ['lunes', 'miercoles', 'viernes'],
    vecesAlMes: Math.min(30, Math.max(1, objeto?.vecesAlMes ?? 4)),
  };
}

/** Último día cumplido. Sale del historial, que es lo que escribe esta vista;
 * `ultimoCompletado` lo mantenía el front legacy y quedó congelado al migrar,
 * así que solo vale como respaldo cuando no hay historial. */
export function ultimoHecho(habito: ConFrecuencia): string | null {
  const fechas = habito.historialCompletados ?? [];
  let ultima: string | null = null;
  for (const fecha of fechas) if (ultima === null || fecha > ultima) ultima = fecha;
  return ultima ?? habito.ultimoCompletado ?? null;
}

/** Días seguidos cumplidos que terminan hoy o ayer. Se calcula del historial:
 * el `racha` del payload lo escribía el front legacy y aquí no se actualiza. */
export function rachaDe(habito: ConFrecuencia, hoy: string): number {
  const hechos = new Set(habito.historialCompletados ?? []);
  let dias = 0;
  // El día de hoy puede no estar hecho todavía sin que la racha esté perdida.
  const ayer = restarDias(hoy, 1);
  const cursorInicial = hechos.has(hoy) ? hoy : hechos.has(ayer) ? ayer : null;
  if (cursorInicial === null) return 0;
  let cursor = cursorInicial;
  while (hechos.has(cursor)) {
    dias += 1;
    cursor = restarDias(cursor, 1);
  }
  return dias;
}

/** `YYYY-MM-DD` menos días, en calendario local. */
export function restarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T00:00:00`);
  base.setDate(base.getDate() - dias);
  return fechaLocal(base);
}

/** Primer día en que vuelve a tocar, contando desde que se hace hoy. Es la
 * misma regla que `tocaHoy`: sirve para decirlo al marcar y que la fila no
 * parezca desaparecer sin motivo. */
export function proximaRepeticion(habito: ConFrecuencia, hoy: string): string {
  const { tipo, cadaDias, diasSemana, vecesAlMes } = frecuenciaDe(habito);
  if (tipo === 'diario') return hoy;
  if (tipo === 'cadaXDias') return sumarDias(hoy, cadaDias);
  if (tipo === 'semanal') return sumarDias(hoy, 7);
  if (tipo === 'diasEspecificos') {
    for (let salto = 0; salto < 7; salto += 1) {
      const dia = sumarDias(hoy, salto);
      if (diasSemana.includes(DIAS_SEMANA[new Date(`${dia}T00:00:00`).getDay()])) return dia;
    }
    return hoy;
  }
  const fecha = new Date(`${hoy}T00:00:00`);
  const diasDelMes = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
  return sumarDias(hoy, Math.floor(diasDelMes / vecesAlMes));
}

/** Día corto para la fila: «mié 28». Sin `Intl` para no arrastrar la config
 * del navegador y quedar en español siempre. */
export function diaCorto(fecha: string): string {
  const base = new Date(`${fecha}T00:00:00`);
  const dias = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  return `${dias[base.getDay()]} ${base.getDate()}`;
}

/** `YYYY-MM-DD` más días, en calendario local. */
export function sumarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T00:00:00`);
  base.setDate(base.getDate() + dias);
  return fechaLocal(base);
}

/** Si el hábito toca hoy. La fecha de referencia entra como parámetro para
 * poder probarlo sin depender del reloj. */
export function tocaHoy(habito: ConFrecuencia, hoy: string): boolean {
  const { tipo, cadaDias, diasSemana, vecesAlMes } = frecuenciaDe(habito);
  // Sin marca previa cualquier frecuencia toca: es lo que hace el legacy.
  const ultimo = ultimoHecho(habito);
  switch (tipo) {
    case 'diario':
      return true;
    case 'cadaXDias':
      return !ultimo || diferenciaDias(ultimo, hoy) >= cadaDias;
    case 'semanal':
      return !ultimo || diferenciaDias(ultimo, hoy) >= 7;
    case 'diasEspecificos':
      return diasSemana.includes(DIAS_SEMANA[new Date(`${hoy}T00:00:00`).getDay()]);
    case 'mensual': {
      if (!ultimo) return true;
      const fecha = new Date(`${hoy}T00:00:00`);
      const diasDelMes = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
      return diferenciaDias(ultimo, hoy) >= Math.floor(diasDelMes / vecesAlMes);
    }
  }
}

/** Cada cuántos días vuelve a tocar, como número. Sale de `tocaHoy` dicha de
 *  otra forma para que un retraso se mida en ciclos y no en días de calendario.
 *  `desde` es la marca anterior: el ciclo de un mensual depende de qué mes se
 *  marcó (de enero a febrero el mes es más corto). No es la `cadenciaDias` de
 *  `seleccion`, que mide el ciclo contra el mes de hoy para «Completados». */
export function cicloDias(habito: ConFrecuencia, desde: string): number {
  const { tipo, cadaDias, vecesAlMes } = frecuenciaDe(habito);
  if (tipo === 'cadaXDias') return cadaDias;
  if (tipo === 'semanal' || tipo === 'diasEspecificos') return 7;
  if (tipo === 'mensual') {
    // Días del mes de `desde`: un mensual de 4 veces en febrero vuelve antes
    // que el mismo en enero.
    const fecha = new Date(`${desde}T00:00:00`);
    const diasDelMes = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
    return Math.max(1, Math.floor(diasDelMes / vecesAlMes));
  }
  return 1;
}

/** ¿Toca este día concreto? `tocaHoy` solo vale para hoy; la cuadrícula
 *  necesita cualquier fecha del historial para decir cuáles no debían nada. */
export function tocaElDia(habito: ConFrecuencia, dia: string): boolean {
  if (frecuenciaDe(habito).tipo !== 'diasEspecificos') return tocaHoy(habito, dia);
  // Días fijos con el mismo reparto que `tocaHoy`, pero medido en `dia`.
  return frecuenciaDe(habito).diasSemana.includes(DIAS_SEMANA[new Date(`${dia}T00:00:00`).getDay()]);
}

/** Días de retraso, no días transcurridos: solo cuenta desde que venció el
 *  último ciclo. Un mensual cumplido hace 15 días va por 0; a los 45 días va
 *  por 15, no por 45. Con un diario el ciclo es de un día y coincide con el
 *  calendario.
 *
 *  Se cuenta en ciclos completos y no en días exactos para no depender de que
 *  la marca cayera justo el día que tocaba: si vuelve a tocar cada 30, a los 45
 *  hay un ciclo cumplido y 15 días de retraso; a los 61, todavía 31 (el último
 *  ciclo vencido), no 1.
 *
 *  `desde` es la marca (o el alta, o el reinicio): sin marca previa, cada día
 *  desde `desde` es un día que tocaba. */
export function diasDeRetraso(habito: ConFrecuencia, desde: string, hoy: string): number {
  if (desde >= hoy) return 0;
  const transcurridos = diferenciaDias(desde, hoy);
  /* `desde` no siempre es una marca: puede ser el alta o el reinicio de la
   * valoración. Ahí no hay ciclo que descontar —nadie cumplió nada—, y todo el
   * tiempo transcurrido es tiempo que tocaba. */
  if (desde !== ultimoHecho(habito) || frecuenciaDe(habito).tipo === 'diario') return transcurridos;
  // Vencido el ciclo cuenta el retraso; no vencido todavía, cero.
  return Math.max(0, transcurridos - cicloDias(habito, desde));
}

/** Los días de una ventana que este hábito **no** tenía que hacer: ni tocaban
 *  ni estaban pospuestos. La cuadrícula los pinta tenues para que un hueco no
 *  se lea como incumplimiento. La marca es el último día cumplido anterior a
 *  cada día; sin cumple previo, todos los días tocaban y no hay hueco. */
export function diasQueNoTocaban(habito: ConFrecuencia, desde: string, hasta: string): Set<string> {
  const fuera = new Set<string>();
  const cumple = new Set((habito.historialCompletados ?? []).map((f) => f.slice(0, 10)));
  const pospuestos = new Set((habito.historialPospuestos ?? []).map((f) => f.slice(0, 10)));
  // Lo cumplido antes de la ventana también es marca: sin esto, el primer día
  // de la rejilla saldría como incumplido aunque estuviera dentro de su ciclo.
  let marca = ultimoHecho(habito);
  if (marca !== null && marca >= desde) marca = null;
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) {
    if (marca !== null && !cumple.has(dia) && !pospuestos.has(dia)
        && !tocaElDia(habito, dia) && diferenciaDias(marca, dia) < cicloDias(habito, marca)) {
      fuera.add(dia);
    }
    // La marca solo avanza con lo cumplido: un día que tocaba y no se hizo no
    // exime a los siguientes.
    if (cumple.has(dia)) marca = dia;
  }
  return fuera;
}
