/* Los días de la pulsera, una sola vez al montar. Sigue el patrón de
 * `usarNotas`: petición con guarda de vigencia, estado propio y sin bloquear la
 * vista. Las cajas del plugin no saben de red: reciben la serie ya lista.
 *
 * El «hoy» es el del servidor, el mismo con el que se armó la ventana: si la
 * petición falla no hay fecha que inventar, y la caja se queda en «sin
 * sincronizar» en vez de pintar dos semanas de ceros.
 *
 * Se lee una vez y no se refresca sola: los datos cambian cuando el recolector
 * sincroniza en el portátil, no mientras la vista está abierta. Recargar la
 * ventana vuelve a pedirlos. */
import { useEffect, useMemo, useState } from 'react';
import { leerDiasReloj, type VentanaReloj } from '../logica/relojApi';
import { serieDe, type DiaSerie } from '../logica/relojDias';

/** Días de barras que pinta cada caja. Dos semanas caben en la caja mínima. */
export const DIAS_VISIBLES = 14;

export interface DiasReloj {
  serie: DiaSerie[];
  /** Hay al menos un día con dato: sin esto la caja no pinta un gráfico vacío. */
  hayDatos: boolean;
  cargando: boolean;
}

export function usarDiasReloj(): DiasReloj {
  const [ventana, setVentana] = useState<VentanaReloj | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vigente = true;
    leerDiasReloj()
      .then((leida) => {
        if (vigente) setVentana(leida);
      })
      .catch(() => {
        // Sin sesión (invitado) o sin servidor: la caja enseña «sin sincronizar».
        if (vigente) setVentana(null);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const serie = useMemo<DiaSerie[]>(
    () => (ventana ? serieDe(ventana.dias, ventana.hoy, DIAS_VISIBLES) : []),
    [ventana],
  );
  return { serie, hayDatos: serie.some((dia) => dia.presente), cargando };
}
