/* El peso de una fila, contado en voz alta: qué suma su urgencia, su
 * importancia, su fecha, su retraso y su momento del día, y cuánto da en total.
 * Es lo que enseña el modo depuración al pasar el ratón por los puntos de una
 * fila. Lógica pura y en español: los nombres que se leen son los de aquí. */
import type { Algoritmo } from './algoritmo';
import { diferenciaDias } from './fechas';
import { nivelDe } from './importancia';
import { MOMENTOS, leerMomentos, type Momento } from './momentos';
import {
  desglosePeso,
  entradaDeHabito,
  entradaDeTarea,
  type EntradaOrdenable,
  type ModoOrden,
  type ValoracionUrgencia,
} from './orden';
import type { Fila } from './seleccion';

const NOMBRE_URGENCIA: Record<string, string> = {
  bloqueante: 'Bloqueante',
  urgente: 'Urgente',
  normal: 'Normal',
  chill: 'Chill',
};

const NOMBRE_PRIORIDAD: Record<string, string> = {
  muy_alta: 'Muy alta',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  muy_baja: 'Muy baja',
};

/** Cómo se lee un cruce de la tabla de momentos: el ítem frente al momento actual. */
function notaMomento(propio: Momento, ahora: Momento): string {
  const nombre = (m: Momento) => MOMENTOS.find((x) => x.id === m)?.etiqueta.toLowerCase() ?? m;
  return propio === ahora ? `en su momento (${nombre(ahora)})` : `${nombre(propio)} visto desde ${nombre(ahora)}`;
}

/** Una parte del peso, ya con su porqué escrito. `puntos` puede ser 0: así se
 *  ve también lo que no sumó. */
export interface PartePeso {
  clave: 'urgencia' | 'prioridad' | 'fecha' | 'retraso' | 'momento';
  etiqueta: string;
  nota: string;
  puntos: number;
}

export interface Explicacion {
  partes: PartePeso[];
  total: number;
}

/** Lo que necesita la explicación de una fila, tal como lo lee la caja. */
export interface ContextoPeso {
  hoy: string;
  momento: Momento;
  algoritmo: Algoritmo;
  valoracion: ValoracionUrgencia;
  /** Con qué modo ordena la caja: fuera del inteligente, los puntos no la
   *  mueven y el globo lo dice. */
  modo: ModoOrden;
}

/** Cómo se dice la distancia hasta la fecha límite. */
function notaFecha(fecha: string | undefined, hoy: string): string {
  if (!fecha) return 'sin fecha límite';
  const dias = diferenciaDias(hoy, fecha);
  if (dias < 0) return `vencida hace ${-dias} ${-dias === 1 ? 'día' : 'días'}`;
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  if (dias <= 7) return `vence en ${dias} días`;
  return 'más lejos de esta semana: no suma';
}

/** El globo de un peso: sus cinco partes y el total que ordena. */
export function explicarPeso(entrada: EntradaOrdenable, { hoy, momento, algoritmo }: ContextoPeso): Explicacion {
  const partes = desglosePeso(entrada, hoy, momento, algoritmo);
  const diasRetraso = entrada.fechaMaxima ? Math.max(0, -diferenciaDias(hoy, entrada.fechaMaxima)) : 0;
  const [propio] = leerMomentos(entrada.momentos);
  const etiquetaMomento = MOMENTOS.find((m) => m.id === propio)?.etiqueta ?? '';
  return {
    total: partes.total,
    partes: [
      {
        clave: 'urgencia',
        etiqueta: `Urgencia: ${NOMBRE_URGENCIA[entrada.urgencia] ?? 'Normal'}`,
        nota:
          entrada.inactividad === undefined
            ? 'la que tiene puesta'
            : entrada.inactividad === 0
              ? 'sin días de inactividad'
              : `${entrada.inactividad} ${entrada.inactividad === 1 ? 'día' : 'días'} sin hacerlo`,
        puntos: partes.urgencia,
      },
      {
        clave: 'prioridad',
        etiqueta: `Importancia: ${NOMBRE_PRIORIDAD[nivelDe(entrada.prioridad)]}`,
        nota: 'el nivel de la fila',
        puntos: partes.prioridad,
      },
      {
        clave: 'fecha',
        etiqueta: 'Fecha límite',
        nota: notaFecha(entrada.fechaMaxima, hoy),
        puntos: partes.fecha,
      },
      {
        clave: 'retraso',
        etiqueta: 'Retraso',
        nota: diasRetraso === 0 ? 'sin días de retraso' : `${diasRetraso} × ${algoritmo.retrasoDia} por día`,
        puntos: partes.retraso,
      },
      {
        clave: 'momento',
        etiqueta: propio ? `Momento: ${etiquetaMomento}` : 'Momento',
        nota: propio ? notaMomento(propio, momento) : 'sin momento asignado',
        puntos: partes.momento,
      },
    ],
  };
}

/** La explicación de una fila de la lista. El subhábito no tiene urgencia ni
 *  peso propios —se ordena dentro de su padre—, así que no se explica. */
export function explicarFila(fila: Fila, contexto: ContextoPeso): Explicacion | null {
  if (fila.tipo === 'tarea') return explicarPeso(entradaDeTarea(fila.tarea), contexto);
  if (fila.tipo === 'habito') return explicarPeso(entradaDeHabito(fila.habito, contexto.hoy, contexto.valoracion), contexto);
  return null;
}

/** Los puntos con su signo: `+500`, `-200` o `0`, que es como se leen en el globo. */
export function conSigno(puntos: number): string {
  if (puntos === 0) return '0';
  return puntos > 0 ? `+${puntos}` : `${puntos}`;
}

/** El globo entero, línea a línea: el total y cada parte con su porqué. Con un
 *  orden que no es el inteligente, se dice que estos puntos no mandan ahí. */
export function textoExplicacion({ partes, total }: Explicacion, modo: ModoOrden): string {
  const lineas = partes.map((parte) => `${parte.etiqueta} (${conSigno(parte.puntos)}): ${parte.nota}`);
  const aviso = modo === 'inteligente' ? [] : ['Esta caja no ordena por puntos.'];
  return [`${total} puntos`, ...lineas, ...aviso].join('\n');
}
