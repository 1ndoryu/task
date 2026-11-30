/* Lo que una fila ofrece en su menú contextual y las acciones que la vista le
 * pasa. Separa el «qué se puede hacer» del componente que lo pinta. */
import { APLAZOS } from '../logica/aplazos';
import { nivelDe, type NivelPrioridad } from '../logica/importancia';
import type { ColoresNivel } from '../logica/preferencias';
import { IconoCarpeta, IconoCronometro, IconoDesplegar } from './Iconos';
import type { OpcionMenu } from './Menu';
import { aplazosMenu, gruposMenu, IconoAplazar, IconoBorrar, IconoDependencias, IconoEditar, IconoFecha, prioridadesMenu } from './MenuOpciones';
import type { Editando } from './usarLista';

export interface AccionesFila {
  /** Devuelve si la fila quedó marcada: el cronómetro no cierra si no.
   *  `quitarDia` desmarca ese día en vez de alternar el de hoy: en «Completados»
   *  un hábito de cada tres días puede estar cumplido con la marca de ayer. */
  completar: (fila: NonNullable<Editando>, quitarDia?: string, desmarcar?: boolean) => boolean;
  editar: (fila: NonNullable<Editando>) => void;
  /** Convierte cada subhábito del padre en un hábito propio y los quita de su
   *  lista. Solo vale para un hábito que tenga subhábitos. */
  separar: (fila: NonNullable<Editando>) => void;
  borrar: (fila: NonNullable<Editando>) => void;
  prioridad: (fila: NonNullable<Editando>, prioridad: string | null) => void;
  mover: (fila: NonNullable<Editando>, grupo: string | null) => void;
  /** Aplaza un hábito: `hasta` es la fecha de vuelta, `null` para quitarlo. */
  aplazar: (fila: NonNullable<Editando>, hasta: string | null) => void;
  /** Fecha límite de una tarea (`YYYY-MM-DD`); `null` la quita. */
  fechaLimite: (fila: NonNullable<Editando>, fecha: string | null) => void;
  /** Abre el selector de lo que debe hacerse antes de la fila. */
  dependencias: (fila: NonNullable<Editando>) => void;
  /** Orden manual: las filas de una caja, ya en su orden nuevo. */
  reordenar: (filas: NonNullable<Editando>[]) => void;
  /** Orden manual de los subhábitos de un padre: sus ids ya en su orden nuevo.
   *  Solo llegan los de un mismo nivel, y los que no se ven no se tocan. */
  reordenarSubs: (padreId: number, ids: number[]) => void;
}

/** Nivel de la fila en el id común: la tarea ya lo trae y la importancia del
 * hábito llega como texto (`Muy Alta`), así que se traduce aquí. El subhábito
 * hereda el nivel de su padre cuando no trae uno propio. */
export function prioridadDe(fila: NonNullable<Editando>): string {
  if (fila.tipo === 'tarea') return nivelDe(fila.tarea.prioridad);
  if (fila.tipo === 'habito') return nivelDe(fila.habito.importancia);
  return nivelDe(fila.subhabito.importancia ?? fila.padre.importancia);
}

/** Grupo de la fila: el subhábito no tiene, manda el de su padre. */
export function grupoDe(fila: NonNullable<Editando>): string | null {
  if (fila.tipo === 'tarea') return fila.tarea.grupoEjecucion ?? null;
  if (fila.tipo === 'habito') return fila.habito.grupoEjecucion ?? null;
  return fila.padre.grupoEjecucion ?? null;
}

/** Menú de una fila: lo justo para no salir de la lista. Vale para tarea y hábito.
 * Las categorías abren su propio panel al lado, como el menú del front original:
 * así la primera lista se queda en cinco entradas pase lo que pase.
 * Cada entrada lleva su icono; el disparador de importancia, además, el color
 * del nivel vigente, para no tener que abrirlo para saberlo. */
export function opcionesFila(
  fila: NonNullable<Editando>,
  grupos: string[],
  colores: ColoresNivel,
  /** Hay un aplazo vigente: el submenú ofrece quitarlo. */
  aplazado = false,
  /** La fila se puede medir (ni hecha ni en completados) y si mide ahora. */
  cronometro: 'nada' | 'detenido' | 'midiendo' = 'nada',
): OpcionMenu[] {
  const esTarea = fila.tipo === 'tarea';
  const nombre = esTarea ? 'la tarea' : 'el hábito';
  // Los hijos son los subhábitos ya anidados en la fila: el padre de la lista
  // los trae. Con uno solo ya merece la entrada, porque es lo que se quiere.
  const hijos = fila.tipo === 'habito' ? (fila.habito.subhabitos ?? []).length : 0;
  const actual = prioridadDe(fila);
  // El subhábito no tiene formulario propio: su nombre y su frecuencia se
  // editan en el modal del padre, así que aquí no hay «Configurar».
  if (fila.tipo === 'subhabito') {
    return [{ id: 'borrar', etiqueta: 'Eliminar el subhábito', accion: true, peligro: true, icono: <IconoBorrar /> }];
  }
  return [
    { id: 'editar', etiqueta: `Configurar ${nombre}`, accion: true, icono: <IconoEditar /> },
    // Separar: el subhábito deja de colgar del padre y pasa a ser una fila
    // propia con lo mismo que heredaba de él. Solo con hijos.
    ...(hijos > 0
      ? [
          {
            id: 'separar',
            etiqueta: `Separar en hábitos (${hijos})`,
            accion: true,
            icono: <IconoDesplegar />,
          },
        ]
      : []),
    // El cronómetro también se maneja desde aquí: el play de la fila solo
    // aparece al pasar el ratón, y quien abre el menú es porque lo buscaba.
    ...(cronometro === 'nada'
      ? []
      : [
          {
            id: 'cronometro',
            etiqueta: cronometro === 'midiendo' ? 'Detener el cronómetro' : 'Cronometrar',
            accion: true,
            icono: <IconoCronometro />,
          },
        ]),
    // Solo el hábito se aplaza: una tarea se completa o se deja.
    ...(esTarea
      ? []
      : [
          {
            id: 'aplazar',
            etiqueta: 'Aplazar',
            icono: <IconoAplazar />,
            hijos: aplazosMenu(APLAZOS, aplazado),
          },
        ]),
    // Solo la tarea tiene fecha límite; el hábito se rige por su frecuencia.
    ...(fila.tipo === 'tarea'
      ? [
          {
            id: 'fecha',
            etiqueta: 'Fecha límite',
            icono: <IconoFecha />,
            hijos: [
              { id: 'fecha-elegir', etiqueta: 'Elegir fecha…', icono: <IconoFecha /> },
              ...(fila.tarea.configuracion?.fechaMaxima
                ? [{ id: 'fecha-quitar', etiqueta: 'Quitar la fecha', accion: true, icono: <IconoFecha /> }]
                : []),
            ],
          },
        ]
      : []),
    { id: 'dependencias', etiqueta: 'Enlazar con otra fila…', accion: true, icono: <IconoDependencias /> },
    { id: 'grupo', etiqueta: 'Grupo', icono: <IconoCarpeta />, hijos: gruposMenu(grupos, grupoDe(fila)) },
    {
      id: 'prioridad',
      etiqueta: 'Importancia',
      color: colores[actual as NivelPrioridad],
      hijos: prioridadesMenu(colores, actual),
    },
    { id: 'borrar', etiqueta: `Eliminar ${nombre}`, accion: true, peligro: true, icono: <IconoBorrar /> },
  ];
}
