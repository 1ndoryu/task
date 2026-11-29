/* «Cuándo es mejor hacer»: el momento del día en que conviene una tarea o un
 * hábito (uno o ninguno). Solo pesa en el orden inteligente: suma según lo
 * cerca que esté su momento del actual, en tres escalones; el resto no se mueve.
 * Lógica pura, sin DOM ni reloj propio. Los números (horas y escalones) viven en
 * `algoritmo.ts`; aquí solo se importa su tipo, porque los tests cargan este
 * archivo sin resolver más módulos. */
import type { Algoritmo } from './algoritmo';

export type Momento = 'temprano' | 'tarde' | 'noche';

export const MOMENTOS: { id: Momento; etiqueta: string }[] = [
  { id: 'temprano', etiqueta: 'Temprano' },
  { id: 'tarde', etiqueta: 'Tarde' },
  { id: 'noche', etiqueta: 'Noche' },
];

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

/** Cuántos escalones separan el momento de un ítem del actual, en el orden del
 *  día: 0 el suyo, 1 el de al lado, 2 el del otro extremo. No se da la vuelta en
 *  la medianoche a propósito: con tres momentos, por el anillo nunca habría
 *  distancia 2 y el escalón de arriba no existiría. Así temprano y noche están
 *  siempre a dos escalones, sea por la mañana o al anochecer. */
export function distanciaMomentos(item: Momento, ahora: Momento): number {
  const a = MOMENTOS.findIndex((m) => m.id === item);
  const b = MOMENTOS.findIndex((m) => m.id === ahora);
  return Math.abs(a - b);
}

/** Peso final en el orden inteligente: lo que suma el momento del ítem según lo
 *  lejos que esté del actual —en su momento, el de al lado o el más lejano—,
 *  sobre los tres escalones de `algoritmo`. El bono es hacia arriba y hacia
 *  abajo: un peso negativo también sube al acercarse su momento, que es lo que
 *  hace que un hábito de noche en racha suba por la noche y no por la mañana.
 *  Sin momento, el peso no cambia. */
export function aplicarMomentos(
  pesoBase: number,
  momentos: readonly Momento[] | undefined,
  ahora: Momento,
  algoritmo: Pick<Algoritmo, 'momAqui' | 'momVecino' | 'momLejano'>,
): number {
  const [momento] = leerMomentos(momentos);
  if (!momento) return pesoBase;
  const escala = [algoritmo.momAqui, algoritmo.momVecino, algoritmo.momLejano];
  return pesoBase + escala[distanciaMomentos(momento, ahora)];
}
