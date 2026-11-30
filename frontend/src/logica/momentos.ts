/* «Cuándo es mejor hacer»: el momento del día en que conviene una tarea o un
 * hábito (uno o ninguno). Solo pesa en el orden inteligente: suma según lo
 * cerca que esté su momento del actual; el resto no se mueve.
 * Lógica pura, sin DOM ni reloj propio. Las horas y los puntos viven en
 * `algoritmo.ts`; aquí solo se importan sus tipos, porque los tests cargan este
 * archivo sin resolver más módulos. */
import type { Algoritmo } from './algoritmo';

export type Momento = 'temprano' | 'tarde' | 'noche';

export const MOMENTOS: { id: Momento; etiqueta: string }[] = [
  { id: 'temprano', etiqueta: 'Temprano' },
  { id: 'tarde', etiqueta: 'Tarde' },
  { id: 'noche', etiqueta: 'Noche' },
];

/** Los nueve cruces de la tabla, como claves del algoritmo: la fila es el
 *  momento del ítem y la columna el de ahora. Es una tabla y no una regla de
 *  distancia porque no es simétrica: la noche vale poco aun estando al lado de
 *  la tarde, y una distancia no puede decir eso sin decir lo mismo al revés. */
export const CRUCES_MOMENTO: Record<Momento, Record<Momento, string>> = {
  temprano: { temprano: 'momTempranoTemprano', tarde: 'momTempranoTarde', noche: 'momTempranoNoche' },
  tarde: { temprano: 'momTardeTemprano', tarde: 'momTardeTarde', noche: 'momTardeNoche' },
  noche: { temprano: 'momNocheTemprano', tarde: 'momNocheTarde', noche: 'momNocheNoche' },
};

/** Momento del día de una hora. Con las horas de fábrica (`ALGORITMO_DEFECTO`): temprano de 5 a 12, tarde
 *  de 12 a 19 y noche el resto (de 19 a 5). */
export function momentoDe(ahora: Date, horas: Pick<Algoritmo, 'horaTemprano' | 'horaTarde' | 'horaNoche'>): Momento {
  const hora = ahora.getHours();
  if (hora >= horas.horaTemprano && hora < horas.horaTarde) return 'temprano';
  if (hora >= horas.horaTarde && hora < horas.horaNoche) return 'tarde';
  return 'noche';
}

/** Lo guardado, saneado: como mucho un momento. Si había varios de antes, queda el
 *  primero del día; así lo que se ve y lo que pesa es lo mismo. */
export function leerMomentos(valor: unknown): Momento[] {
  if (!Array.isArray(valor)) return [];
  const primero = MOMENTOS.find((m) => valor.includes(m.id));
  return primero ? [primero.id] : [];
}

/** Lo elegido al pulsar `id`: pulsar el activo lo quita; pulsar otro lo cambia. */
export function elegirMomento(actual: Momento | undefined, id: Momento): Momento[] {
  return actual === id ? [] : [id];
}

/** Lo que suma el ítem que preferiría hacerse en `item` visto ahora, según la
 *  tabla guardada. Sin momento, no suma nada (lo resuelve `aplicarMomentos`). */
export function puntosMomento(item: Momento, ahora: Momento, algoritmo: Algoritmo): number {
  return algoritmo[CRUCES_MOMENTO[item][ahora] as keyof Algoritmo];
}

/** Peso final en el orden inteligente: el del ítem por su momento, sobre el
 *  peso base. El bono es hacia arriba y hacia abajo: un peso negativo también
 *  sube al acercarse su momento, que es lo que hace que un hábito de noche en
 *  racha suba por la noche y no por la mañana. Sin momento, el peso no cambia. */
export function aplicarMomentos(pesoBase: number, momentos: readonly Momento[] | undefined, ahora: Momento, algoritmo: Algoritmo): number {
  const [momento] = leerMomentos(momentos);
  if (!momento) return pesoBase;
  return pesoBase + puntosMomento(momento, ahora, algoritmo);
}
