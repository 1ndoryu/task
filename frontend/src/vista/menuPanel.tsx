/* Menú contextual de un panel: las acciones que tiene un grupo o una nota,
 * tanto si está pintado como caja del carril como si es una pestaña. Es una
 * función pura porque el menú es lo mismo en las dos formas de la vista y solo
 * cambia el objeto sobre el que se abre.
 *
 * Los de sistema no se renombran ni se borran, pero sí se cierran: su menú es
 * una entrada sola. Un grupo de tareas se archiva y se borra; una nota, además,
 * se archiva sin perder su texto. Renombrar es de los dos.
 *
 * Las cajas del reloj son la excepción: además de cerrarse, traen lo que la
 * pulsera tenga nuevo (es el gesto de cada vez, y el menú es su sitio). */
import type { ReactNode } from 'react';
import type { Panel } from '../logica/paneles';
import { IconoCerrar } from './Iconos';
import { IconoArchivar, IconoBorrar, IconoSincronizar, IconoRenombrar } from './MenuOpciones';

/** Lo que el menú puede pedir. Quien llama decide cómo hacerlo. */
export type AccionPanel = 'renombrar' | 'archivar' | 'borrar' | 'cerrar' | 'sincronizar';

/** Una acción del menú, con su trazo: mismo contrato que `OpcionMenu`. */
export interface OpcionPanel {
  id: AccionPanel;
  etiqueta: string;
  icono: ReactNode;
  /** Una acción no es una elección marcada: sin marca de activo. */
  accion: true;
  peligro?: boolean;
}

/** ¿Es una caja del plugin del reloj? Son las que se sincronizan. */
export const delReloj = (panel: Panel) => panel.tipo === 'sueno' || panel.tipo === 'calorias';

/** Las acciones de un panel, en el orden en que se leen. Los de sistema no se
 *  renombran ni se borran, pero sí se cierran: es el acceso rápido del
 *  explorador sin tener que abrirlo. */
export function opcionesPanel(panel: Panel): OpcionPanel[] {
  if (delReloj(panel)) {
    return [
      // Primero lo que se usa: sincronizar es el gesto de la caja del reloj.
      { id: 'sincronizar', etiqueta: 'Sincronizar ahora', icono: <IconoSincronizar />, accion: true },
      { id: 'cerrar', etiqueta: 'Cerrar la caja', icono: <IconoCerrar />, accion: true },
    ];
  }
  if (panel.fija) {
    return [{ id: 'cerrar', etiqueta: 'Cerrar la caja', icono: <IconoCerrar />, accion: true }];
  }
  return [
    { id: 'renombrar', etiqueta: 'Cambiar el nombre', icono: <IconoRenombrar />, accion: true },
    // Archivar conserva la nota y las filas del grupo: es la salida prudente,
    // por eso va antes que la que destruye.
    { id: 'archivar', etiqueta: 'Archivar', icono: <IconoArchivar />, accion: true },
    {
      id: 'borrar',
      etiqueta: panel.tipo === 'nota' ? 'Eliminar la nota' : 'Eliminar el grupo',
      icono: <IconoBorrar />,
      accion: true,
      peligro: true,
    },
    // Un grupo o una nota también se cierran: apagar su caja es más leve que
    // archivarlo, y no toca sus filas.
    { id: 'cerrar', etiqueta: 'Cerrar la caja', icono: <IconoCerrar />, accion: true },
  ];
}
