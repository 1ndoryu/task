/* Cuadrícula de actividad de un hábito: una casilla por día, en columnas de
 * semana (lunes arriba, domingo abajo), como el mapa de contribuciones de
 * GitHub pero en pequeño. Es lo que se ve al final de la configuración.
 *
 * Sin imports de valor para poder probarlo con `node --test`. Las fechas se
 * tratan como fecha civil (`YYYY-MM-DD`): con `toISOString()` la zona horaria
 * desplaza un día y la cuadrícula entera se descuadra. */

/** Semanas mínimas que enseña la cuadrícula: un trimestre. Es el suelo; con
 *  más ancho se enseñan más, hasta el tope de un año. */
export const SEMANAS_VISIBLES = 13;

/** Tope de semanas: un año. Más atrás no aporta y la rejilla se vuelve ilegible. */
export const SEMANAS_MAXIMAS = 53;

/** Lado de una casilla, aire entre casillas y ancho de la columna de los días,
 *  en píxeles enteros. Tienen que coincidir con `estilos/cuadricula.css`: con
 *  `rem` la casilla salía de 11,2 px y la cuenta no cuadraba con lo pintado. */
export const LADO_CASILLA = 11;
export const AIRE_CASILLA = 3;
export const ANCHO_DIAS = 12;

/** Cuántas semanas caben en un ancho dado. Las casillas no cambian de tamaño
 *  —una casilla gorda deja de leerse como un día—: lo que crece son las
 *  semanas. Nunca baja del trimestre ni pasa del año.
 *
 *  Ancho ocupado = días + semanas × casilla + aire × (semanas + 1), porque la
 *  tabla pone aire también en el borde izquierdo. */
export function semanasQueCaben(
  ancho: number,
  casilla: number = LADO_CASILLA,
  aire: number = AIRE_CASILLA,
): number {
  const caben = Math.floor((ancho - ANCHO_DIAS - aire) / (casilla + aire));
  return Math.max(SEMANAS_VISIBLES, Math.min(SEMANAS_MAXIMAS, caben));
}

/** Días de la semana en el orden de la cuadrícula: la semana empieza el lunes,
 *  como en `claveDelTramo`, no el domingo de `Date.getDay()`. */
export const DIAS_CUADRICULA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export interface DiaCuadricula {
  /** `YYYY-MM-DD`, o `null` si la casilla no existe (los días que aún no han
   *  llegado). Un futuro no se pinta como un fallo: simplemente no está. */
  fecha: string | null;
  hecho: boolean;
  pospuesto: boolean;
  /** Este día no tocaba hacerlo: ni cuenta ni se echa de menos. Se pinta
   *  tenue para que un hueco no se lea como incumplimiento. */
  noToca: boolean;
}

export interface ColumnaCuadricula {
  dias: DiaCuadricula[];
  /** Mes abreviado que abre la columna, o `null` si esa columna no lleva
   *  etiqueta (ya aplicada la regla de cercanía de `etiquetasDeMes`). */
  mes: string | null;
}

/** `YYYY-MM-DD` local, sin pasar por UTC. */
function aFecha(d: Date): string {
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function aDate(fecha: string): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

/** El lunes de la semana de una fecha. */
export function lunesDe(fecha: string): string {
  const d = aDate(fecha);
  // `getDay()` da domingo = 0: se corre para que el lunes sea el 0.
  const corrimiento = (d.getDay() + 6) % 7;
  return aFecha(new Date(d.getFullYear(), d.getMonth(), d.getDate() - corrimiento));
}

/** La cuadrícula que acaba en la semana de `hoy`: `semanas` columnas de siete
 *  días, con las casillas futuras a `null`. */
export function cuadriculaDe(
  historialCompletados: string[] | undefined,
  historialPospuestos: string[] | undefined,
  hoy: string,
  semanas: number = SEMANAS_VISIBLES,
  /* Los días que la frecuencia no pedía, ya resueltos por `diasQueNoTocaban`
   * (este archivo no conoce la frecuencia). Sin él, la rejilla es la de antes. */
  noTocaba: Set<string> = new Set(),
): ColumnaCuadricula[] {
  const hechos = new Set((historialCompletados ?? []).map((f) => f.slice(0, 10)));
  const pospuestos = new Set((historialPospuestos ?? []).map((f) => f.slice(0, 10)));
  const primerLunes = aDate(lunesDe(hoy));
  primerLunes.setDate(primerLunes.getDate() - (semanas - 1) * 7);

  const columnas: ColumnaCuadricula[] = [];
  for (let semana = 0; semana < semanas; semana += 1) {
    const dias: DiaCuadricula[] = [];
    for (let dia = 0; dia < 7; dia += 1) {
      const fecha = new Date(
        primerLunes.getFullYear(),
        primerLunes.getMonth(),
        primerLunes.getDate() + semana * 7 + dia,
      );
      const texto = aFecha(fecha);
      // El futuro no es una casilla: no se pinta ni cuenta como fallo.
      if (texto > hoy) {
        dias.push({ fecha: null, hecho: false, pospuesto: false, noToca: false });
        continue;
      }
      dias.push({
        fecha: texto,
        hecho: hechos.has(texto),
        pospuesto: pospuestos.has(texto),
        noToca: noTocaba.has(texto),
      });
    }
    columnas.push({ dias, mes: null });
  }
  return etiquetasDeMes(columnas);
}

/** El mes de la primera casilla existente de la columna (su lunes). */
function mesDe(columna: ColumnaCuadricula): string | null {
  const primero = columna.dias.find((dia) => dia.fecha !== null);
  if (!primero || !primero.fecha) return null;
  return MESES[aDate(primero.fecha).getMonth()];
}

/** Columnas mínimas que debe ocupar un mes para que se rotule. */
const MIN_COLUMNAS_MES = 3;

/** Pone el mes en la columna que lo abre, pero solo si ese mes ocupa al menos
 *  tres columnas dentro de la rejilla: «ago» pegado a «sep» se leería como una
 *  palabra sola. Si ningún mes llega (una ventana muy corta), se queda el más
 *  largo, para que la rejilla no salga sin ninguna referencia. */
export function etiquetasDeMes(columnas: ColumnaCuadricula[]): ColumnaCuadricula[] {
  const abiertas: { indice: number; mes: string }[] = [];
  for (let i = 0; i < columnas.length; i += 1) {
    const mes = mesDe(columnas[i]);
    if (mes === null) continue;
    if (i === 0 || mes !== mesDe(columnas[i - 1])) abiertas.push({ indice: i, mes });
  }
  const tramos = abiertas.map((abierta, orden) => ({
    ...abierta,
    // Lo que dura el mes dentro de la rejilla, en columnas.
    columnas: (abiertas[orden + 1]?.indice ?? columnas.length) - abierta.indice,
  }));
  let rotulados = tramos.filter((tramo) => tramo.columnas >= MIN_COLUMNAS_MES);
  if (rotulados.length === 0 && tramos.length > 0) {
    rotulados = [tramos.reduce((mejor, otro) => (otro.columnas > mejor.columnas ? otro : mejor))];
  }
  return columnas.map((columna, i) => ({
    ...columna,
    mes: rotulados.find((tramo) => tramo.indice === i)?.mes ?? null,
  }));
}

/** Lo que se dice debajo de la cuadrícula: cuántos días cumplidos hay en la
 *  ventana. Los pospuestos se cuentan aparte porque no son un fallo. */
export function resumenCuadricula(columnas: ColumnaCuadricula[]): { hechos: number; pospuestos: number } {
  let hechos = 0;
  let pospuestos = 0;
  for (const columna of columnas) {
    for (const dia of columna.dias) {
      if (dia.hecho) hechos += 1;
      else if (dia.pospuesto) pospuestos += 1;
    }
  }
  return { hechos, pospuestos };
}

/** «lunes, 24 de noviembre»: la fecha de una casilla para su globo y su
 *  etiqueta accesible. */
export function fechaDeCasilla(fecha: string): string {
  const d = aDate(fecha);
  return `${DIAS_CUADRICULA[(d.getDay() + 6) % 7]}, ${d.getDate()} de ${nombreMes(d.getMonth())}`;
}

function nombreMes(mes: number): string {
  return ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][mes];
}
