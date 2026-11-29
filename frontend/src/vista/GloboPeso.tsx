/* El globo del modo depuración: al pasar el ratón por los puntos de una fila,
 * el peso entero contado parte a parte. El `title` del navegador no vale aquí:
 * tarda un segundo, no admite varias líneas con formato y no se puede pulsar.
 *
 * Se pinta en `document.body` con posición fija: la caja recorta con `overflow`
 * y dentro de ella el globo de la primera fila saldría cortado. La posición se
 * mide en vivo, como hace `Menu`: arriba del nombre si hay sitio, abajo si no. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { conSigno, type Explicacion } from '../logica/desglose';
import { MODOS_ORDEN, type ModoOrden } from '../logica/orden';
// La hoja vive con su componente: solo esta pieza la necesita y así no hay que
// tocar el arranque por un modo que está apagado casi siempre.
import '../estilos/depuracion.css';

/** Cuánto se espera antes de enseñarlo: un pasar de ratón de camino a otra
 *  fila no llena la pantalla de globos. */
const ESPERA = 220;
/** Aire con el borde de la ventana. */
const MARGEN = 8;

export function GloboPeso({ explicacion, modo }: { explicacion: Explicacion; modo: ModoOrden }) {
  const ancla = useRef<HTMLButtonElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [abierto, setAbierto] = useState(false);

  const cancelar = () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
  };
  // Al desmontar no queda un temporizador vivo.
  useEffect(() => cancelar, []);

  /** Abre con la espera; el sitio se calcula después, cuando ya hay medidas. */
  const abrir = () => {
    cancelar();
    temporizador.current = setTimeout(() => setAbierto(true), ESPERA);
  };
  const cerrar = () => {
    cancelar();
    setAbierto(false);
  };

  /** Coloca el globo sobre el nombre: arriba si cabe, abajo si no, y siempre
   *  dentro de la ventana por los lados. La posición se escribe en el nodo y no
   *  con `style={{}}`, como `Menu`: depende de medidas en vivo. */
  useLayoutEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const nodo = globo.current;
      const punto = ancla.current?.getBoundingClientRect();
      if (!nodo || !punto) return;
      const { width, height } = nodo.getBoundingClientRect();
      const arriba = punto.top - height - MARGEN;
      nodo.style.top = `${arriba >= MARGEN ? arriba : Math.min(punto.bottom + MARGEN, window.innerHeight - height - MARGEN)}px`;
      nodo.style.left = `${Math.max(MARGEN, Math.min(punto.left, window.innerWidth - width - MARGEN))}px`;
    };
    colocar();
    window.addEventListener('resize', colocar);
    // La lista rueda y el globo no debe quedarse colgado: se reancla o se cierra.
    window.addEventListener('scroll', colocar, true);
    return () => {
      window.removeEventListener('resize', colocar);
      window.removeEventListener('scroll', colocar, true);
    };
  }, [abierto]);

  const nombreModo = MODOS_ORDEN.find((m) => m.id === modo)?.etiqueta ?? modo;
  return (
    <>
      <button
        type="button"
        className="fila__puntos"
        ref={ancla}
        onPointerEnter={abrir}
        onPointerLeave={cerrar}
        onFocus={abrir}
        onBlur={cerrar}
        // Pulsar también lo abre y lo cierra: en táctil no hay `hover`.
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
        aria-expanded={abierto}
        aria-label={`${explicacion.total} puntos. Ver el desglose`}
      >
        {explicacion.total}
      </button>
      {abierto &&
        createPortal(
          <div
            className="globo"
            role="tooltip"
            ref={globo}
            // El ratón puede pasar del número al globo sin que se cierre.
            onPointerEnter={cancelar}
            onPointerLeave={cerrar}
          >
            <p className="globo__cabeza">
              <span className="globo__total">{explicacion.total} puntos</span>
              <span className="globo__modo">orden {nombreModo.toLowerCase()}</span>
            </p>
            <ul className="globo__lista">
              {explicacion.partes.map((parte) => (
                <li className="globo__parte" key={parte.clave}>
                  <span className={`globo__puntos${parte.puntos === 0 ? ' globo__puntos--cero' : ''}`}>
                    {conSigno(parte.puntos)}
                  </span>
                  <span className="globo__texto">
                    <span className="globo__etiqueta">{parte.etiqueta}</span>
                    <span className="globo__nota">{parte.nota}</span>
                  </span>
                </li>
              ))}
            </ul>
            {modo !== 'inteligente' && <p className="globo__pie">Esta caja no ordena por puntos.</p>}
          </div>,
          document.body,
        )}
    </>
  );
}
