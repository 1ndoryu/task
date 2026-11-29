/* Ayuno intermitente: estado del plugin. Sesión que cuenta desde la hora real
 * de la última comida, objetivo en horas y un historial de sesiones cerradas;
 * el estado vive en `Preferencias.pluginsEstado`, que ya viaja al servidor con
 * el resto de la vista.
 *
 * Un ayuno por debajo del mínimo no entra en el historial: se descarta solo.
 * El mínimo no es una preferencia, es lo que hace que el historial diga algo.
 *
 * Sin imports de valor para poder probarlo con `node --test`. */

/** Duraciones que se ofrecen de un toque. */
export const DURACIONES = [14, 16, 18, 20] as const;
export const DURACION_POR_DEFECTO = 16;
/** Por debajo de esto no se guarda: un tramo de menos horas no es un ayuno y
 *  ensuciaría el historial. */
export const MINIMO_HISTORIAL_MS = 14 * 60 * 60 * 1000;
/** Cuántas sesiones se guardan. Las viejas se caen solas. */
export const MAX_HISTORIAL = 60;

export interface SesionActiva {
  /** Cuándo empezó a contar el ayuno: la última comida, si se dijo. */
  inicio: number;
  /** Hora de la última comida declarada, si es distinta del inicio. */
  ultimaComida?: number;
  /** Objetivo en milisegundos: se puede cambiar sin cortar la sesión. */
  objetivoMs: number;
}

export interface Sesion {
  inicio: number;
  fin: number;
  objetivoMs: number;
  ultimaComida?: number;
  /** Llegó al objetivo. */
  completada: boolean;
  duracionMs: number;
}

export interface EstadoAyuno {
  activa: SesionActiva | null;
  historial: Sesion[];
}

export const AYUNO_POR_DEFECTO: EstadoAyuno = { activa: null, historial: [] };

const numero = (valor: unknown): number | undefined =>
  typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : undefined;

/** Lo guardado, saneado campo a campo: una sesión rota no arrastra al resto. */
export function leerEstadoAyuno(valor: unknown): EstadoAyuno {
  if (typeof valor !== 'object' || valor === null) return { ...AYUNO_POR_DEFECTO, historial: [] };
  const bruto = valor as Record<string, unknown>;
  let activa: SesionActiva | null = null;
  if (typeof bruto.activa === 'object' && bruto.activa !== null) {
    const a = bruto.activa as Record<string, unknown>;
    const inicio = numero(a.inicio);
    const objetivoMs = numero(a.objetivoMs);
    if (inicio !== undefined && objetivoMs !== undefined) {
      activa = { inicio, objetivoMs };
      const ultima = numero(a.ultimaComida);
      if (ultima !== undefined) activa.ultimaComida = ultima;
    }
  }
  const historial: Sesion[] = [];
  if (Array.isArray(bruto.historial)) {
    for (const item of bruto.historial) {
      if (typeof item !== 'object' || item === null) continue;
      const s = item as Record<string, unknown>;
      const inicio = numero(s.inicio);
      const fin = numero(s.fin);
      const objetivoMs = numero(s.objetivoMs);
      const duracionMs = numero(s.duracionMs);
      if (inicio === undefined || fin === undefined || objetivoMs === undefined || duracionMs === undefined) continue;
      const sesion: Sesion = { inicio, fin, objetivoMs, duracionMs, completada: s.completada === true };
      const ultima = numero(s.ultimaComida);
      if (ultima !== undefined) sesion.ultimaComida = ultima;
      historial.push(sesion);
    }
  }
  return { activa, historial: historial.slice(0, MAX_HISTORIAL) };
}

/** Empezar: el inicio es la última comida si se declaró, porque el ayuno
 *  cuenta desde que se come, no desde que se pulsa el botón. */
export function iniciar(objetivoHoras: number, ultimaComida?: number, ahora = Date.now()): EstadoAyuno['activa'] {
  const inicio = ultimaComida !== undefined && ultimaComida <= ahora ? ultimaComida : ahora;
  return {
    inicio,
    objetivoMs: Math.max(1, objetivoHoras) * 3_600_000,
    ...(ultimaComida !== undefined && ultimaComida <= ahora ? { ultimaComida } : {}),
  };
}

/** La hora tecleada como última comida, en instante. Si cae después de `ahora`
 *  se entiende que fue ayer: a las 8:00, «22:00» es de anoche, no del futuro. */
export function comoUltimaComida(elegido: number, ahora = Date.now()): number {
  if (elegido <= ahora) return elegido;
  const ayer = new Date(elegido);
  ayer.setDate(ayer.getDate() - 1);
  return ayer.getTime();
}

/** Lo que la sesión activa daría entre `inicio` y `fin`, o `null` si el tramo
 *  no llega al mínimo y por tanto no se guarda. Lo usa la vista para enseñar
 *  el resultado en el modal antes de aceptarlo. */
export function sesionEntre(activa: SesionActiva, inicio: number, fin: number): Sesion | null {
  const duracionMs = fin - inicio;
  if (!(duracionMs >= MINIMO_HISTORIAL_MS)) return null;
  return {
    inicio,
    fin,
    objetivoMs: activa.objetivoMs,
    duracionMs,
    completada: duracionMs >= activa.objetivoMs,
    ...(activa.ultimaComida === undefined ? {} : { ultimaComida: activa.ultimaComida }),
  };
}

/** Terminar: guarda el tramo en el historial y cierra la sesión. Si no llega al
 *  mínimo, solo la cierra. Ambos extremos se pueden corregir: al comer antes de
 *  acordarse de pulsar, el fin real no es «ahora». */
export function terminar(estado: EstadoAyuno, fin = Date.now(), inicio = estado.activa?.inicio): EstadoAyuno {
  if (!estado.activa || inicio === undefined) return estado;
  const sesion = sesionEntre(estado.activa, inicio, fin);
  if (sesion === null) return descartar(estado);
  return { ...estado, activa: null, historial: [sesion, ...estado.historial].slice(0, MAX_HISTORIAL) };
}

/** Cancelar sin registrar: como «reiniciar» del legacy. */
export function descartar(estado: EstadoAyuno): EstadoAyuno {
  return { ...estado, activa: null };
}

/** Cambiar el objetivo de la sesión en curso sin cortarla. */
export function cambiarObjetivo(estado: EstadoAyuno, horas: number): EstadoAyuno {
  if (!estado.activa) return estado;
  return { ...estado, activa: { ...estado.activa, objetivoMs: Math.max(1, horas) * 3_600_000 } };
}

/** Corregir un registro del historial: sus dos extremos y, con ellos, la
 *  duración y si llegó al objetivo. */
export function corregirSesion(estado: EstadoAyuno, indice: number, inicio: number, fin: number): EstadoAyuno {
  const anterior = estado.historial[indice];
  if (!anterior) return estado;
  const duracionMs = Math.max(0, fin - inicio);
  return {
    ...estado,
    historial: estado.historial.map((sesion, i) =>
      i === indice
        ? { ...sesion, inicio, fin, duracionMs, completada: duracionMs >= sesion.objetivoMs }
        : sesion,
    ),
  };
}

/** Quitar un registro del historial. */
export function borrarSesion(estado: EstadoAyuno, indice: number): EstadoAyuno {
  return { ...estado, historial: estado.historial.filter((_, i) => i !== indice) };
}

/** Lo que se pinta dentro del anillo: transcurrido y objetivo, 0–1. Se corta en
 *  1 a propósito: pasarse de hora no da más vuelta al anillo. */
export function progreso(activa: SesionActiva, ahora = Date.now()): { transcurridoMs: number; fraccion: number } {
  const transcurridoMs = Math.max(0, ahora - activa.inicio);
  return { transcurridoMs, fraccion: Math.min(1, activa.objetivoMs > 0 ? transcurridoMs / activa.objetivoMs : 0) };
}

/** `hh:mm` (o «3 h 4 m» en palabras) de una duración, sin segundos: el reloj
 *  del ayuno se lee en horas y minutos. */
export function duracionEnPalabras(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 60_000);
  const horas = Math.floor(total / 60);
  const minutos = total % 60;
  return `${horas} h ${String(minutos).padStart(2, '0')} m`;
}
