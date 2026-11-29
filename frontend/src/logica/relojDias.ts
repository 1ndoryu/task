/* Lo que el reloj durmió y gastó, ya resumido por día. El dato no se calcula
 * aquí: el recolector del portátil lo saca por BLE y lo deja en el servidor
 * (`/api/reloj`); esta capa solo lo ordena para pintarlo, con los días sin
 * sincronía marcados como tales para no confundir un cero con «no hubo dato».
 *
 * Sin imports de valor para probarlo con `node --test`. */

/** Un día tal como lo devuelve el backend (`camelCase`, fecha `AAAA-MM-DD`). */
export interface DiaReloj {
  fecha: string;
  dormidoMin: number;
  kcalEjercicio: number;
  kcalTotal: number;
  pasos: number;
  pulsoReposo: number | null;
  dispositivo: string;
}

/** Un día en la serie que se pinta. `presente` en falso es un día sin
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

/** Los últimos `cuantos` días hasta `hoy`, del más viejo al más nuevo. Los que
 *  no traen fila entran con ceros y `presente: false`: la caja dice «sin dato»
 *  en vez de pintar una barra vacía como si ese día no se hubiera dormido. Una
 *  fila anterior a la ventana (el servidor devuelve lo que haya) no se pinta. */
export function serieDe(dias: readonly DiaReloj[], hoy: string, cuantos: number): DiaSerie[] {
  const claves: string[] = [];
  const base = aDate(hoy);
  for (let atras = cuantos - 1; atras >= 0; atras--) {
    const fecha = new Date(base.getFullYear(), base.getMonth(), base.getDate() - atras);
    claves.push(`${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`);
  }
  return serieDesde(dias, claves);
}

/** La serie de una lista de fechas, ya decidida: cada fecha buscada es un día
 *  de la ventana, y una fila que no cae en ella no se pinta. */
export function serieDesde(dias: readonly DiaReloj[], claves: readonly string[]): DiaSerie[] {
  const porFecha = new Map(dias.map((dia) => [dia.fecha, dia]));
  return claves.map((clave) => {
    const fila = porFecha.get(clave);
    return {
      fecha: clave,
      dormidoMin: fila?.dormidoMin ?? 0,
      kcalEjercicio: fila?.kcalEjercicio ?? 0,
      kcalTotal: fila?.kcalTotal ?? 0,
      pasos: fila?.pasos ?? 0,
      pulsoReposo: fila?.pulsoReposo ?? null,
      dispositivo: fila?.dispositivo ?? '',
      presente: fila !== undefined,
    };
  });
}

/** Barras del sueño: una parte, los minutos dormidos. */
export function barrasDeSueno(serie: readonly DiaSerie[]): BarraDia[] {
  return serie.map((dia) => ({
    fecha: dia.fecha,
    partes: [{ valor: dia.dormidoMin, clase: 'sueno' }],
    total: dia.dormidoMin,
    presente: dia.presente,
  }));
}

/** Barras de calorías: el total arriba y, dentro, lo que fue ejercicio. La
 *  parte «resto» es la diferencia, así que las dos suman el total y la barra
 *  no miente sobre cuánto se gastó. */
export function barrasDeCalorias(serie: readonly DiaSerie[]): BarraDia[] {
  return serie.map((dia) => {
    // Un día sin fila no tiene total: se deja en cero y la vista lo marca.
    const ejercicio = Math.min(dia.kcalEjercicio, dia.kcalTotal);
    return {
      fecha: dia.fecha,
      partes: [
        { valor: ejercicio, clase: 'ejercicio' },
        { valor: Math.max(0, dia.kcalTotal - ejercicio), clase: 'resto' },
      ],
      total: Math.max(dia.kcalTotal, ejercicio),
      presente: dia.presente,
    };
  });
}

/** Media de lo dormido en los días con dato, en minutos; `null` sin noches. */
export function mediaDormida(serie: readonly DiaSerie[]): number | null {
  const conDato = serie.filter((dia) => dia.presente);
  if (conDato.length === 0) return null;
  return Math.round(conDato.reduce((suma, dia) => suma + dia.dormidoMin, 0) / conDato.length);
}

/** «7 h 42 min»; con cero minutos exactos, «7 h». */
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

/** Etiqueta corta de un día para el pie del gráfico: `3`, `3 nov`. */
export function etiquetaDia(fecha: string, conMes: boolean): string {
  const dia = aDate(fecha);
  const numero = String(dia.getDate());
  if (!conMes) return numero;
  return `${numero} ${dia.toLocaleDateString('es', { month: 'short' }).replace(/\./g, '')}`;
}
