/* Los días de la pulsera, una sola vez al montar. Sigue el patrón de
 * `usarNotas`: petición con guarda de vigencia, estado propio y sin bloquear la
 * vista. Las cajas del plugin no saben de red: reciben la serie ya lista.
 *
 * El «hoy» es el del servidor, el mismo con el que se armó la ventana: si la
 * petición falla no hay fecha que inventar, y la caja se queda en «sin
 * sincronizar» en vez de pintar días de ceros.
 *
 * Se lee una vez y no se refresca sola: los datos cambian cuando se pide una
 * sincronía. Esa sí recarga: `sincronizar` lanza el recolector en el portátil y
 * sondea la ventana hasta que la marca de actualización cambia. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { estadoSincroniaReloj, leerDiasReloj, sincronizarReloj, type VentanaReloj } from '../logica/relojApi';
import { serieDeEscala, type DiaReloj, type DiaSerie, type Escala } from '../logica/relojDias';

/** Cada cuánto se vuelve a preguntar mientras el recolector trabaja. */
const SONDA_MS = 4000;
/** Tope del sondeo: la descarga BLE completa tarda minutos. */
const TOPE_SONDEO_MS = 4 * 60 * 1000;

export interface DiasReloj {
  /** Días ya resumidos, tal como los devolvió el servidor. */
  dias: DiaReloj[];
  /** El «hoy» del servidor; `null` sin respuesta. */
  hoy: string | null;
  /** Hay al menos un día con dato: sin esto la caja no pinta un gráfico vacío. */
  hayDatos: boolean;
  cargando: boolean;
  /** El recolector está trabajando (o se espera su resultado). */
  sincronizando: boolean;
  /** Lanza una sincronía y refresca la ventana cuando los días cambian.
   *  Resume en un texto lo ocurrido, para que quien llama lo avise. */
  sincronizar: () => Promise<string>;
}

/** Resumen de la ventana: si el recolector escribió algo, esto cambia. La
 *  marca de escritura no viaja al front, así que la huella se arma con los
 *  valores que la caja pinta. */
function marcaDe(ventana: VentanaReloj | null): string {
  if (!ventana) return '';
  return ventana.dias
    .map((dia) => `${dia.fecha}:${dia.dormidoMin}:${dia.kcalTotal}:${dia.kcalEjercicio}:${dia.pasos}`)
    .join('|');
}

export function usarDiasReloj(): DiasReloj {
  const [ventana, setVentana] = useState<VentanaReloj | null>(null);
  const [cargando, setCargando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  // La ventana vigente sin provocar renders: el sondeo la compara todo el rato.
  const actual = useRef<VentanaReloj | null>(null);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    leerDiasReloj()
      .then((leida) => {
        if (!vivo.current) return;
        actual.current = leida;
        setVentana(leida);
      })
      .catch(() => {
        // Sin sesión (invitado) o sin servidor: la caja enseña «sin sincronizar».
        if (vivo.current) setVentana(null);
      })
      .finally(() => {
        if (vivo.current) setCargando(false);
      });
    return () => {
      vivo.current = false;
    };
  }, []);

  const sincronizar = useCallback(async (): Promise<string> => {
    setSincronizando(true);
    try {
      await sincronizarReloj();
      // Ya había una en marcha: se espera a esa igualmente, sin lanzar otra.
      const antes = marcaDe(actual.current);
      const limite = Date.now() + TOPE_SONDEO_MS;
      while (Date.now() < limite) {
        await new Promise((listo) => window.setTimeout(listo, SONDA_MS));
        if (!vivo.current) return 'sincronía en marcha';
        try {
          // La señal de «acabó» la da el servidor: una sincronía sin días
          // nuevos deja los valores igual y antes parecía no acabar nunca.
          const sigue = await estadoSincroniaReloj();
          if (!vivo.current) return 'sincronía en marcha';
          const leida = await leerDiasReloj();
          if (!vivo.current) return 'sincronía en marcha';
          if (marcaDe(leida) !== antes) {
            actual.current = leida;
            setVentana(leida);
          }
          // Se da por terminada un turno después de que el servidor lo diga:
          // el recolector baja la bandera antes de que su última escritura
          // llegue a la vista.
          if (!sigue) return marcaDe(leida) !== antes ? 'reloj sincronizado' : 'reloj al día, sin nada nuevo';
        } catch {
          /* Un tropiezo del sondeo no cancela: el recolector sigue trabajando. */
        }
      }
      return 'la sincronía sigue sin acabar';
    } finally {
      if (vivo.current) setSincronizando(false);
    }
  }, []);

  return {
    dias: ventana?.dias ?? [],
    hoy: ventana?.hoy ?? null,
    hayDatos: (ventana?.dias.length ?? 0) > 0,
    cargando,
    sincronizando,
    sincronizar,
  };
}

/** La serie de la escala y el desplazamiento que se estén mirando. Vive aparte
 *  porque el desplazamiento lo lleva cada caja: la de sueño y la de calorías se
 *  mueven por su cuenta, como la de actividad. */
export function serieDeVentana(dias: readonly DiaReloj[], escala: Escala, hoy: string | null, desplazamiento: number): DiaSerie[] {
  return hoy ? serieDeEscala(dias, escala, hoy, desplazamiento) : [];
}

export type { DiaSerie };
