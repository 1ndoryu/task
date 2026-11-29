/* Lo que el reloj durmió y gastó, ya resumido por día. El dato no se calcula
 * aquí: el recolector del portátil lo saca por BLE y lo deja en el servidor
 * (`/api/reloj`); esta capa solo lo ordena para pintarlo, con los días sin
 * sincronía marcados como tales para no confundir un cero con «no hubo dato».
 *
 * La ventana se agrupa por día, semana o mes con las mismas piezas que la caja
 * «Actividad» (`logica/actividad`): un mes es el mes de calendario y una semana
 * empieza en lunes, así que las dos cajas hablan del mismo tramo cuando se
 * comparan. Los tramos suman sus días: una semana son las horas dormidas y las
 * kcal de esa semana, no una media que esconda las noches sin dato.
 *
 * Sin imports de valor pesados para probarlo con `node --test`. */
import { claveDelTramo, etiquetaDe, fechaEnPalabras, tramosDe, VENTANA, type Escala } from './actividad';

export type { Escala } from './actividad';
export { etiquetaDe, fechaEnPalabras, VENTANA };

/** Días que se piden al servidor: seis meses de meses, doce semanas o siete
 *  días de la escala fina, con margen para arrastrar hacia atrás. El backend
 *  acepta hasta 365 por petición. */
export const DIAS_PEDIDOS = 365;

/** Un día tal como lo devuelve el backend (`camelCase`, fecha `AAAA-MM-DD`). */
export interface DiaReloj {
  fecha: string;
  dormidoMin: number;
  kcalEjercicio: number;
  /** `null` = la pulsera no publica el gasto del día (la Mi Band 6 no lo mide). */
  kcalTotal: number | null;
  pasos: number;
  pulsoReposo: number | null;
  dispositivo: string;
}

/** Un tramo de la ventana que se pinta. En la escala de día es un día; en
 *  semana o mes, la suma de sus días. `presente` en falso es un tramo sin
 *  sincronía: se dibuja hueco, no como un cero que mentiría. */
export interface DiaSerie extends DiaReloj {
  presente: boolean;
}

/** Una parte de la barra: las calorías tienen dos (ejercicio y el resto) y el
 *  sueño una sola. Las clases las usa la vista para el color. */
export interface ParteBarra {
  valor: number;
  clase: 'ejercicio' | 'resto' | 'sueno';
}

export interface BarraDia {
  /** El primer día del tramo (`AAAA-MM-DD`). */
  fecha: string;
  partes: ParteBarra[];
  /** Lo que mide la barra entera: la suma de sus partes. */
  total: number;
  presente: boolean;
}

/** `YYYY-MM-DD` local de hoy, sin pasar por UTC (el reloj y el portátil van en
 *  la misma zona y el servidor puede estar en otra). */
export function hoyLocal(ahora = new Date()): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

function aDate(fecha: string): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

/** Un tramo vacío: lo que se pinta cuando el servidor no trae sus días. */
function vacio(fecha: string): DiaSerie {
  return {
    fecha,
    dormidoMin: 0,
    kcalEjercicio: 0,
    kcalTotal: null,
    pasos: 0,
    pulsoReposo: null,
    dispositivo: '',
    presente: false,
  };
}

/** La serie de una lista de fechas, ya decidida: cada clave es un tramo de la
 *  ventana y una fila que no cae en ninguna no se pinta. En la escala de día
 *  la fila se copia tal cual; en semana o mes se suma dentro de su tramo. */
export function serieDesde(dias: readonly DiaReloj[], claves: readonly string[], escala: Escala = 'dia'): DiaSerie[] {
  const acumulado = new Map<string, DiaSerie>(claves.map((clave) => [clave, vacio(clave)]));
  for (const dia of dias) {
    const fila = acumulado.get(claveDelTramo(dia.fecha, escala));
    if (!fila) continue;
    fila.dormidoMin += dia.dormidoMin;
    fila.kcalEjercicio += dia.kcalEjercicio;
    // El total es opcional: un dispositivo que no lo mide suma cero, no NaN.
    if (dia.kcalTotal !== null) fila.kcalTotal = (fila.kcalTotal ?? 0) + dia.kcalTotal;
    fila.pasos += dia.pasos;
    // El pulso de reposo no se suma (no tendría sentido): se queda el primero
    // que traiga un día del tramo.
    if (fila.pulsoReposo === null) fila.pulsoReposo = dia.pulsoReposo;
    if (!fila.dispositivo) fila.dispositivo = dia.dispositivo;
    fila.presente = true;
  }
  return claves.map((clave) => acumulado.get(clave) as DiaSerie);
}

/** Los últimos `cuantos` días hasta `hoy`, del más viejo al más nuevo. */
export function serieDe(dias: readonly DiaReloj[], hoy: string, cuantos: number): DiaSerie[] {
  const claves: string[] = [];
  const base = aDate(hoy);
  for (let atras = cuantos - 1; atras >= 0; atras--) {
    const fecha = new Date(base.getFullYear(), base.getMonth(), base.getDate() - atras);
    claves.push(`${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`);
  }
  return serieDesde(dias, claves);
}

/** La serie de la escala y el desplazamiento que se estén mirando: el mismo
 *  recorrido y los mismos tramos que la caja «Actividad». */
export function serieDeEscala(
  dias: readonly DiaReloj[],
  escala: Escala,
  hoy: string,
  desplazamiento = 0,
): DiaSerie[] {
  return serieDesde(dias, tramosDe(escala, hoy, desplazamiento), escala);
}

/** Barras del sueño: una parte, los minutos dormidos. Un día sincronizado con
 *  cero sueño no es una noche de cero: puede ser que la pulsera no estuviera
 *  puesta. Se trata como sin dato (hueco y fuera de la media), o una sola noche
 *  sin registrar hundía la media y el trazo hasta la base (medido el 2026-11-29:
 *  6 h 21 de media con cuatro noches de 8 h). */
export function barrasDeSueno(serie: readonly DiaSerie[]): BarraDia[] {
  return serie.map((dia) => ({
    fecha: dia.fecha,
    partes: [{ valor: dia.dormidoMin, clase: 'sueno' }],
    total: dia.dormidoMin,
    presente: dia.presente && dia.dormidoMin > 0,
  }));
}

/** Barras de calorías: solo lo que la pulsera midió. El «total» del día que
 *  guarda el recolector es una estimación de metabolismo basal que nadie midió
 *  (medido el 2026-11-29: 2508 kcal con 145 de ejercicio real), así que aquí no
 *  se pinta: la barra es el ejercicio, y un día sin sesiones es hueco, no cero. */
export function barrasDeCalorias(serie: readonly DiaSerie[]): BarraDia[] {
  return serie.map((dia) => {
    const ejercicio = Math.max(0, dia.kcalEjercicio);
    return {
      fecha: dia.fecha,
      partes: [{ valor: ejercicio, clase: 'ejercicio' }],
      total: ejercicio,
      // Un día con kcal pero sin sesiones de deporte no tiene dato que enseñar.
      presente: dia.presente && ejercicio > 0,
    };
  });
}

/** Media de lo dormido en las noches con dato, en minutos; `null` sin noches.
 *  Cuenta las mismas barras que se dibujan (`barrasDeSueno`), para que la cifra
 *  de la cabecera y la línea que la marca nunca digan cosas distintas. */
export function mediaDormida(serie: readonly DiaSerie[]): number | null {
  const conDato = barrasDeSueno(serie).filter((barra) => barra.presente);
  if (conDato.length === 0) return null;
  return Math.round(conDato.reduce((suma, barra) => suma + barra.total, 0) / conDato.length);
}

/** Cuántos tramos se puede retroceder como mucho: hasta el día más viejo que
 *  el servidor devolvió. Sin días, la ventana se queda en la de hoy. */
export function topeAtras(dias: readonly DiaReloj[], escala: Escala, hoy: string): number {
  if (dias.length === 0) return 0;
  const masViejo = dias.reduce((a, b) => (a.fecha < b.fecha ? a : b)).fecha;
  const tramoViejo = aDate(claveDelTramo(masViejo, escala));
  const tramoHoy = aDate(claveDelTramo(hoy, escala));
  if (escala === 'mes') {
    return Math.max(
      0,
      (tramoHoy.getFullYear() - tramoViejo.getFullYear()) * 12 + (tramoHoy.getMonth() - tramoViejo.getMonth()),
    );
  }
  const paso = escala === 'semana' ? 7 : 1;
  return Math.max(0, Math.floor((tramoHoy.getTime() - tramoViejo.getTime()) / (paso * 86_400_000)));
}

/** Etiqueta corta de un día para el pie del gráfico: `3`, `3 nov`. */
export function etiquetaDia(fecha: string, conMes: boolean): string {
  const dia = aDate(fecha);
  const numero = String(dia.getDate());
  if (!conMes) return numero;
  return `${numero} ${dia.toLocaleDateString('es', { month: 'short' }).replace(/\./g, '')}`;
}

/** «7 h 42 min»; con cero minutos exactos, «7 h». */
// (Las etiquetas de semana y mes son las de `actividad`: la escala de día usa
// `etiquetaDia`, que en el pie pinta solo el número y en el globo, el mes.)
export function horasEnTexto(minutos: number): string {
  const total = Math.max(0, Math.round(minutos));
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  // Sin minutos sueltos la unidad es la hora, también en cero: «0 h» es una
  // cifra de sueño, «0 min» no.
  if (resto === 0) return `${horas} h`;
  if (horas === 0) return `${resto} min`;
  return `${horas} h ${String(resto).padStart(2, '0')} min`;
}
