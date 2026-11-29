/* Los días de la pulsera, una sola vez al montar. Sigue el patrón de
 * `usarNotas`: petición con guarda de vigencia, estado propio y sin bloquear la
 * vista. Las cajas del plugin no saben de red: reciben la serie ya lista.
 *
 * El «hoy» es el del servidor, el mismo con el que se armó la ventana: si la
 * petición falla no hay fecha que inventar, y la caja se queda en «sin
 * sincronizar» en vez de pintar días de ceros.
 *
 * Se lee una vez y no se refresca sola: los datos cambian cuando el recolector
 * sincroniza en el portátil, no mientras la vista está abierta. Recargar la
 * ventana vuelve a pedirlos. */
import { useEffect, useState } from 'react';
import { leerDiasReloj, type VentanaReloj } from '../logica/relojApi';
import { serieDeEscala, type DiaReloj, type DiaSerie, type Escala } from '../logica/relojDias';

export interface DiasReloj {
  /** Días ya resumidos, tal como los devolvió el servidor. */
  dias: DiaReloj[];
  /** El «hoy» del servidor; `null` sin respuesta. */
  hoy: string | null;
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

  return {
    dias: ventana?.dias ?? [],
    hoy: ventana?.hoy ?? null,
    hayDatos: (ventana?.dias.length ?? 0) > 0,
    cargando,
  };
}

/** La serie de la escala y el desplazamiento que se estén mirando. Vive aparte
 *  porque el desplazamiento lo lleva cada caja: la de sueño y la de calorías se
 *  mueven por su cuenta, como la de actividad. */
export function serieDeVentana(dias: readonly DiaReloj[], escala: Escala, hoy: string | null, desplazamiento: number): DiaSerie[] {
  return hoy ? serieDeEscala(dias, escala, hoy, desplazamiento) : [];
}

export type { DiaSerie };

