/* Actividad: cuántas tareas y hábitos se completaron cada día, agrupado por
 * día, semana o mes. El dato ya existe —`fechaCompletado` de las tareas e
 * `historialCompletados` de los hábitos—, así que aquí solo se cuenta: no hay
 * estado nuevo que guardar ni endpoint que consultar.
 *
 * La ventana se mueve con un desplazamiento (`desplazamiento`) y no con fechas
 * sueltas: 0 es la que acaba hoy, −1 la anterior, y así el arrastre solo suma y
 * resta. Sin imports de valor para poder probarlo con `node --test`. */
import type { Dashboard } from './tipos';

export type Escala = 'dia' | 'semana' | 'mes';

/** Días que enseña la ventana de cada escala. La semana agrupa de 7 en 7 y el
 *  mes por mes de calendario; el día, un punto por día. */
export const VENTANA: Record<Escala, number> = { dia: 7, semana: 12, mes: 6 };

/** Un punto del gráfico: su etiqueta corta y lo completado en ese tramo. */
export interface Punto {
  /** La fecha que representa (el primer día del tramo, `YYYY-MM-DD`). */
  fecha: string;
  tareas: number;
  habitos: number;
  /** Tareas + hábitos: lo que se mide en el eje vertical. */
  total: number;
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

/** Suma meses sin desbordar: el 31 de enero + 1 mes cae en febrero, no en marzo. */
function sumarMeses(fecha: Date, meses: number): Date {
  const dia = fecha.getDate();
  const salida = new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
  const ultimo = new Date(salida.getFullYear(), salida.getMonth() + 1, 0).getDate();
  salida.setDate(Math.min(dia, ultimo));
  return salida;
}

/** Dónde empieza el tramo de una fecha: el lunes de su semana, el día 1 de su
 *  mes, o ella misma. Es la clave con la que se agrupan los completados. */
export function claveDelTramo(fecha: string, escala: Escala): string {
  const d = aDate(fecha);
  if (escala === 'mes') return aFecha(new Date(d.getFullYear(), d.getMonth(), 1));
  if (escala === 'semana') {
    // Lunes = 0: `getDay()` da domingo = 0, así que se corre un día.
    const corrimiento = (d.getDay() + 6) % 7;
    return aFecha(new Date(d.getFullYear(), d.getMonth(), d.getDate() - corrimiento));
  }
  return aFecha(d);
}

/** Cuántos completados hay por tramo, separando tareas de hábitos. Una misma
 *  tarea cuenta una vez (la fecha de su `fechaCompletado`); un hábito cuenta
 *  cada día de su historial, y sus subhábitos también cuentan. */
export function contarPorTramo(datos: Dashboard, escala: Escala): Map<string, { tareas: number; habitos: number }> {
  const cuenta = new Map<string, { tareas: number; habitos: number }>();
  const suma = (fecha: unknown, campo: 'tareas' | 'habitos') => {
    if (typeof fecha !== 'string' || fecha.length < 10) return;
    const clave = claveDelTramo(fecha.slice(0, 10), escala);
    const fila = cuenta.get(clave) ?? { tareas: 0, habitos: 0 };
    fila[campo] += 1;
    cuenta.set(clave, fila);
  };
  for (const tarea of datos.tareas) suma(tarea.configuracion?.fechaCompletado, 'tareas');
  for (const habito of datos.habitos) {
    for (const fecha of habito.historialCompletados ?? []) suma(fecha, 'habitos');
    for (const sub of habito.subhabitos ?? []) {
      for (const fecha of sub.historialCompletados ?? []) suma(fecha, 'habitos');
    }
  }
  return cuenta;
}

/** Las fechas de inicio de los tramos de la ventana, del más viejo al más
 *  nuevo. `desplazamiento` = 0 acaba hoy; negativo, hacia atrás. */
export function tramosDe(escala: Escala, hoy: string, desplazamiento = 0): string[] {
  const cuantos = VENTANA[escala];
  const salida: string[] = [];
  if (escala === 'mes') {
    const mesDeHoy = new Date(aDate(hoy).getFullYear(), aDate(hoy).getMonth(), 1);
    for (let i = cuantos - 1; i >= 0; i -= 1) {
      salida.push(aFecha(sumarMeses(mesDeHoy, desplazamiento - i)));
    }
    return salida;
  }
  if (escala === 'semana') {
    // La última semana de la ventana es la de hoy, mire el día que mire.
    const lunesDeEsta = claveDelTramo(hoy, 'semana');
    const ultimoLunes = aDate(lunesDeEsta);
    ultimoLunes.setDate(ultimoLunes.getDate() + desplazamiento * 7);
    for (let i = cuantos - 1; i >= 0; i -= 1) {
      const d = new Date(ultimoLunes.getFullYear(), ultimoLunes.getMonth(), ultimoLunes.getDate() - i * 7);
      salida.push(aFecha(d));
    }
    return salida;
  }
  // El día se corre día a día, no una ventana entera: el arrastre se siente
  // como deslizar el gráfico, y el tope de atrás cuenta esos mismos días.
  const fin = aDate(hoy);
  fin.setDate(fin.getDate() + desplazamiento);
  for (let i = cuantos - 1; i >= 0; i -= 1) {
    salida.push(aFecha(new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() - i)));
  }
  return salida;
}

/** La serie que se pinta: un punto por tramo de la ventana, con ceros donde no
 *  hubo nada. Los ceros son el dato: un día sin completar se ve como un hueco. */
export function serieDe(datos: Dashboard, escala: Escala, hoy: string, desplazamiento = 0): Punto[] {
  const cuenta = contarPorTramo(datos, escala);
  return tramosDe(escala, hoy, desplazamiento).map((fecha) => {
    const fila = cuenta.get(fecha) ?? { tareas: 0, habitos: 0 };
    return { fecha, ...fila, total: fila.tareas + fila.habitos };
  });
}

/** La etiqueta corta de un tramo, la que cabe bajo una barra: el número del día,
 *  el del día que abre la semana, o el mes abreviado. */
export function etiquetaDe(fecha: string, escala: Escala): string {
  const d = aDate(fecha);
  if (escala === 'mes') return d.toLocaleDateString('es', { month: 'short' }).replace('.', '');
  return String(d.getDate());
}

/** La etiqueta larga, para el globo de la barra: dice el tramo entero. */
export function fechaEnPalabras(fecha: string, escala: Escala): string {
  const d = aDate(fecha);
  if (escala === 'mes') {
    return d.toLocaleDateString('es', { month: 'long', year: 'numeric' }).replace(/^./, (l) => l.toUpperCase());
  }
  if (escala === 'semana') {
    const fin = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 6);
    return `${d.getDate()}–${fin.getDate()} ${fin.toLocaleDateString('es', { month: 'short' }).replace('.', '')}`;
  }
  return d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
}

/** Cuántos pasos se puede retroceder como mucho: el tramo del completado más
 *  viejo. Sin historial, solo la ventana de hoy (no se arrastra al vacío). */
export function topeAtras(datos: Dashboard, escala: Escala, hoy: string): number {
  const fechas: string[] = [];
  for (const tarea of datos.tareas) {
    const fecha = tarea.configuracion?.fechaCompletado;
    if (typeof fecha === 'string' && fecha.length >= 10) fechas.push(fecha.slice(0, 10));
  }
  for (const habito of datos.habitos) {
    for (const fecha of habito.historialCompletados ?? []) fechas.push(fecha.slice(0, 10));
    for (const sub of habito.subhabitos ?? []) for (const fecha of sub.historialCompletados ?? []) fechas.push(fecha.slice(0, 10));
  }
  if (fechas.length === 0) return 0;
  const masVieja = fechas.reduce((a, b) => (a < b ? a : b));
  const tramoViejo = aDate(claveDelTramo(masVieja, escala));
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
