/* Modal de una sesión de ayuno: los dos extremos, de dónde a dónde cuenta, y
 * cuánto sale. Lo abre el stop del anillo para cerrar la sesión en curso y el
 * menú del historial para corregir una guardada.
 *
 * Los dos extremos se editan a propósito: al comer antes de acordarse de
 * pulsar el stop, o al corregir una sesión vieja, la hora real no es la del
 * reloj. Por debajo del mínimo el tramo no entra en el historial, y el modal lo
 * dice antes de aceptar en vez de descartarlo en silencio. */
import { useId, useState } from 'react';
import { duracionEnPalabras, MINIMO_HISTORIAL_MS } from '../logica/ayuno';
import { CampoMomento } from './CampoMomento';
import { Dialogo } from './Dialogo';

interface Props {
  /** Título del modal: «Terminar el ayuno» o «Corregir la sesión». */
  titulo: string;
  /** Objetivo de la sesión, para enseñar si llegó. */
  objetivoMs: number;
  inicio: number;
  fin: number;
  /** Al cerrar la sesión en curso, además de guardar se puede descartar. */
  onDescartar?: () => void;
  onGuardar: (inicio: number, fin: number) => void;
  onCerrar: () => void;
}

export function ModalAyuno({ titulo, objetivoMs, inicio, fin, onDescartar, onGuardar, onCerrar }: Props) {
  const [desde, setDesde] = useState(inicio);
  const [hasta, setHasta] = useState(fin);
  const idTitulo = useId();

  const ordenado = hasta > desde;
  const duracionMs = ordenado ? hasta - desde : 0;
  const guardable = ordenado && duracionMs >= MINIMO_HISTORIAL_MS;
  const llego = objetivoMs > 0 && duracionMs >= objetivoMs;

  return (
    <Dialogo clase="modal--acciones" nombradoPor={idTitulo} onCerrar={onCerrar}>
      <div className="modal__caja">
        <div className="modal__cuerpo">
          <p className="modal__titulo" id={idTitulo}>
            {titulo}
          </p>
          <p className={`ayuno__final${guardable && llego ? ' ayuno__final--cumplido' : ''}`} aria-live="polite">
            {ordenado ? duracionEnPalabras(duracionMs) : '—'}
          </p>
          <div className="ayuno__extremos">
            <CampoMomento titulo="Desde" valor={desde} onCambiar={setDesde} />
            <CampoMomento titulo="Hasta" valor={hasta} onCambiar={setHasta} />
          </div>
          <p className="campo__nota">
            {!ordenado
              ? 'El fin tiene que ser posterior al inicio.'
              : guardable
                ? llego
                  ? 'Entra en el historial y cuenta como cumplido.'
                  : `Entra en el historial; el objetivo era ${Math.round(objetivoMs / 3_600_000)} h.`
                : `Menos de 14 h: no es un ayuno y no entra en el historial.`}
          </p>
        </div>
        <div className="modal__pie">
          {/* Cerrando la sesión en curso, sin mínimo no hay nada que guardar:
              la acción del pie pasa a ser «Descartar», así un tramo corto nunca
              entra al historial y la sesión se cierra igual. */}
          {onDescartar && guardable && (
            <button type="button" className="boton boton--peligro" onClick={onDescartar}>
              Descartar
            </button>
          )}
          <button type="button" className="boton" onClick={onCerrar}>
            {onDescartar ? 'Seguir' : 'Cancelar'}
          </button>
          {onDescartar && !guardable ? (
            <button type="button" className="boton boton--principal" disabled={!ordenado} onClick={onDescartar}>
              Descartar
            </button>
          ) : (
            <button
              type="button"
              className="boton boton--principal"
              disabled={!guardable}
              onClick={() => onGuardar(desde, hasta)}
            >
              Guardar
            </button>
          )}
        </div>
      </div>
    </Dialogo>
  );
}
