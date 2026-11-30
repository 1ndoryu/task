/* Una casilla de la cuadrícula de actividad: un botón que marca o desmarca su
 * día y, al pasar el ratón, un globo con la fecha en palabras y lo que hará el
 * clic. El `title` del navegador no vale aquí: tarda un segundo, no dice si el
 * día está marcado y no se puede pulsar.
 *
 * El globo va en un portal con posición fija: la cuadrícula vive dentro del
 * cuerpo con scroll del modal, que recorta con `overflow`. El destino es el
 * propio `<dialog>` —no `document.body`—, porque un diálogo abierto está en la
 * capa superior del navegador y taparía cualquier portal de fuera. El sitio se
 * mide en vivo. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fechaDeCasilla } from '../logica/cuadricula';
// La receta del globo (`.globo`) vive con `GloboPeso`; esta pieza reutiliza la
// misma capa y así el globo se ve igual en toda la app.
import '../estilos/depuracion.css';

/** Cuánto se espera antes de enseñarlo: recorrer la rejilla con el ratón no
 *  llena la pantalla de globos. */
const ESPERA = 180;
/** Aire con el borde de la ventana. */
const MARGEN = 8;

interface Props {
  /** `YYYY-MM-DD` del día. */
  fecha: string;
  hecho: boolean;
  pospuesto: boolean;
  /** La frecuencia no pedía este día: se pinta tenue y no cuenta como hueco. */
  noToca?: boolean;
  /** Escribe el día con su estado nuevo (`hecho` = marcarlo). */
  onAlternar: (fecha: string, hecho: boolean) => void;
}

export function CeldaActividad({ fecha, hecho, pospuesto, noToca = false, onAlternar }: Props) {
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

  const abrir = () => {
    cancelar();
    temporizador.current = setTimeout(() => setAbierto(true), ESPERA);
  };
  const cerrar = () => {
    cancelar();
    setAbierto(false);
  };

  /** Sobre la casilla si cabe, debajo si no, y siempre dentro de la ventana. La
   *  posición se escribe en el nodo y no con `style={{}}`: depende de medidas. */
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
    // El modal rueda y el globo no debe quedarse colgado: se reancla.
    window.addEventListener('scroll', colocar, true);
    return () => {
      window.removeEventListener('resize', colocar);
      window.removeEventListener('scroll', colocar, true);
    };
  }, [abierto]);

  // El estado dice por qué la casilla está como está: un hueco tenue no es un
  // fallo, es un día que la frecuencia no pedía.
  const estado = hecho ? 'Cumplido' : pospuesto ? 'Pospuesto' : noToca ? 'No tocaba' : 'Sin registro';
  // Pospuesto también se marca: el clic lleva al estado que se ve, no a un
  // tercero escondido.
  const accion = `Pulsa para ${hecho ? 'desmarcarlo' : 'marcarlo'}`;

  return (
    <>
      <button
        type="button"
        ref={ancla}
        // Sin modificador, la casilla es la vacía: el color base ya es el suyo.
        className={`cuadricula__casilla${hecho ? ' cuadricula__casilla--hecho' : pospuesto ? ' cuadricula__casilla--pospuesto' : noToca ? ' cuadricula__casilla--no-toca' : ''}`}
        aria-pressed={hecho}
        aria-label={`${fechaDeCasilla(fecha)}, ${estado.toLowerCase()}. ${accion}`}
        onPointerEnter={abrir}
        onPointerLeave={cerrar}
        onFocus={abrir}
        onBlur={cerrar}
        onClick={() => {
          cerrar();
          onAlternar(fecha, !hecho);
        }}
      />
      {abierto &&
        /* Dentro del propio `<dialog>`, no en `document.body`: un modal abierto
         * vive en la capa superior del navegador y tapa cualquier portal de
         * fuera, por mucho `z-index` que lleve. La posición sigue siendo fija
         * respecto a la ventana. */
        createPortal(
          <div className="globo globo--dia" role="tooltip" ref={globo} onPointerEnter={cancelar} onPointerLeave={cerrar}>
            <p className="globo__dia-fecha">{fechaDeCasilla(fecha)}</p>
            <p className="globo__nota">
              {estado} · {accion.toLowerCase()}
            </p>
          </div>,
          ancla.current?.closest('dialog') ?? document.body,
        )}
    </>
  );
}
