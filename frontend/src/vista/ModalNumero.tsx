/* Un número elegido con un contador: la talla de letra y las horas de un
 * aplazo. El modal enseña el valor actual, deja escribir otro y avisa cuando
 * se sale del rango en vez de rechazarlo en silencio. Vive aparte de
 * `CampoTamano` porque el aplazo lo abre desde el menú de una fila. */
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';

interface Props {
  titulo: string;
  valor: number;
  minima: number;
  maxima: number;
  /** Unidad del número: «px», «horas». */
  unidad: string;
  /** Texto de muestra que se ve ya con el borrador: la talla, la vuelta. */
  muestra?: (valor: number) => string;
  /** Atajo de la cifra de siempre; sin él, ese botón no sale. */
  porDefecto?: number;
  /** Nota bajo el campo; por defecto, el rango. */
  ayuda?: (valor: number, fuera: boolean) => string;
  onAceptar: (valor: number) => void;
  onCerrar: () => void;
}

/** Deja el valor dentro de lo que se puede pedir y lo redondea. */
const acotar = (valor: number, minima: number, maxima: number) =>
  Math.min(maxima, Math.max(minima, Math.round(valor)));

export function ModalNumero({ titulo, valor, minima, maxima, unidad, muestra, porDefecto, ayuda, onAceptar, onCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  // Borrador: mientras no se acepta, lo de fuera no cambia.
  const [borrador, setBorrador] = useState(String(valor));
  const idTitulo = useId();

  useEffect(() => {
    const nodo = dialogo.current;
    if (!nodo) return;
    nodo.showModal();
    const entrada = campo.current;
    // Sin `preventScroll`: el navegador arrastraría el carril para enseñar el campo.
    entrada?.focus({ preventScroll: true });
    entrada?.select();
    const alCerrar = () => onCerrar();
    // Escape y el cierre nativo avisan por aquí; `onCerrar` solo desmonta.
    nodo.addEventListener('cancel', alCerrar);
    return () => nodo.removeEventListener('cancel', alCerrar);
  }, [onCerrar]);

  const numero = Number(borrador.replace(',', '.'));
  const valido = Number.isFinite(numero) && borrador.trim() !== '';
  const elegido = valido ? acotar(numero, minima, maxima) : valor;
  const fuera = valido && (numero < minima || numero > maxima);

  const mover = (paso: number) => setBorrador(String(acotar(elegido + paso, minima, maxima)));

  return (
    <dialog
      ref={dialogo}
      className="modal modal--numero"
      aria-labelledby={idTitulo}
      onClose={onCerrar}
      onClick={(evento) => {
        if (evento.target === dialogo.current) dialogo.current?.close();
      }}
    >
      <div className="modal__caja">
        <p className="modal__titulo" id={idTitulo}>
          {titulo}
        </p>
        {muestra && (
          // La muestra cambia con el borrador: se decide viendo, no imaginando.
          // La talla solo la usa el ajuste de letra; el aplazo enseña texto.
          <p
            className="numero__muestra"
            style={unidad === 'px' ? ({ '--talla-muestra': `${elegido}px` } as CSSProperties) : undefined}
            aria-live="polite"
          >
            {muestra(elegido)}
          </p>
        )}
        <div className="numero__fila">
          <button type="button" className="numero__paso" aria-label={`Un ${unidad} menos`} disabled={elegido <= minima} onClick={() => mover(-1)}>
            −
          </button>
          <label className="numero__caja">
            <input
              ref={campo}
              className="numero__campo"
              type="number"
              inputMode="numeric"
              min={minima}
              max={maxima}
              step={1}
              value={borrador}
              aria-label={`${titulo}, en ${unidad}`}
              onChange={(evento) => setBorrador(evento.target.value)}
              onKeyDown={(evento) => {
                if (evento.key === 'Enter' && valido) onAceptar(elegido);
              }}
            />
            <span className="numero__unidad">{unidad}</span>
          </label>
          <button type="button" className="numero__paso" aria-label={`Un ${unidad} más`} disabled={elegido >= maxima} onClick={() => mover(1)}>
            +
          </button>
        </div>
        <p className="campo__nota">
          {ayuda ? ayuda(elegido, fuera) : fuera ? `Se queda en ${elegido} ${unidad}: aquí va de ${minima} a ${maxima}.` : `De ${minima} a ${maxima} ${unidad}.`}
        </p>
        <div className="modal__pie">
          {porDefecto !== undefined && (
            <button type="button" className="boton" onClick={() => setBorrador(String(porDefecto))}>
              El de siempre ({porDefecto})
            </button>
          )}
          <button type="button" className="boton" onClick={() => dialogo.current?.close()}>
            Cancelar
          </button>
          <button type="button" className="boton numero__aceptar" disabled={!valido} onClick={() => onAceptar(elegido)}>
            Aplicar
          </button>
        </div>
      </div>
    </dialog>
  );
}
