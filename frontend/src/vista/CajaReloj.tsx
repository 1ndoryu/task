/* Cajas «Sueño» y «Calorías»: una barra por día. La misma pieza sirve a las dos
 * porque solo cambia lo que mide y cómo se parte la barra: el sueño es una
 * sola altura (horas dormidas) y las calorías se apilan en dos colores —lo
 * gastado en ejercicio dentro del total del día—, que es justo lo que hay que
 * distinguir de un vistazo.
 *
 * No hay ejes: la cifra de la cabecera da la escala de hoy y cada barra lleva
 * su valor en el `title` y en el texto accesible. Un día sin sincronía se
 * dibuja como un hueco tenue, nunca como un cero: cero sería decir que no se
 * durmió, y lo que pasó es que ese día no hay dato. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  barrasDeCalorias,
  barrasDeSueno,
  etiquetaDia,
  horasEnTexto,
  mediaDormida,
  type BarraDia,
  type DiaSerie,
} from '../logica/relojDias';
import type { TamanoCaja } from '../logica/preferencias';
import { CarcasaCaja } from './CarcasaCaja';

/** Alto del dibujo, sin la franja de las etiquetas. */
const ALTO = 96;
/** Franja de abajo donde caen los días: el dibujo no la pisa. */
const FRANJA_ETIQUETAS = 14;
/** Separación entre barras, en proporción del ancho de cada tramo. */
const HUECO = 0.28;

interface Props {
  idPanel: string;
  tipo: 'sueno' | 'calorias';
  serie: DiaSerie[];
  hayDatos: boolean;
  /** El título de la caja, ya pintado por la vista (ver `TituloPanel`). */
  titulo: ReactNode;
  tamano?: TamanoCaja;
  onTamano?: (tamano: TamanoCaja | undefined) => void;
  minimizada?: boolean;
  botonMinimizar?: ReactNode;
  /** Clic derecho: el menú del panel, como en toda caja. */
  onContexto?: (punto: { x: number; y: number }) => void;
}

/** Lo que mide la zona del dibujo. Se mide en vivo (ResizeObserver): el SVG no
 *  sabe de porcentajes en sus puntos y las barras necesitan píxeles reales. */
function useAncho() {
  const nodo = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const elemento = nodo.current;
    if (!elemento) return;
    const observar = new ResizeObserver(([entrada]) => setAncho(Math.round(entrada.contentRect.width)));
    observar.observe(elemento);
    return () => observar.disconnect();
  }, []);
  return { nodo, ancho };
}

export function CajaReloj({
  idPanel,
  tipo,
  serie,
  hayDatos,
  titulo,
  tamano,
  onTamano,
  minimizada,
  botonMinimizar,
  onContexto,
}: Props) {
  const { nodo, ancho } = useAncho();
  const esSueno = tipo === 'sueno';
  const barras = esSueno ? barrasDeSueno(serie) : barrasDeCalorias(serie);
  // La escala la manda el día más alto, no un número fijo: con una semana
  // floja las barras no se quedan enanos contra un techo de 8 h.
  const maximo = Math.max(1, ...barras.map((barra) => barra.total));
  const ultimo = [...serie].reverse().find((dia) => dia.presente);
  const media = esSueno ? mediaDormida(serie) : null;

  const paso = barras.length > 0 ? ancho / barras.length : 0;
  const grueso = Math.max(1, paso * (1 - HUECO));

  const detalle = (barra: BarraDia) => {
    if (!barra.presente) return 'sin sincronía';
    if (esSueno) return `${horasEnTexto(barra.total)} dormidas`;
    const ejercicio = barra.partes.find((parte) => parte.clase === 'ejercicio')?.valor ?? 0;
    return `${Math.round(barra.total)} kcal · ${Math.round(ejercicio)} de ejercicio`;
  };

  return (
    <CarcasaCaja
      clases={['caja--reloj', `caja--${tipo}`]}
      idPanel={idPanel}
      tamano={tamano}
      onTamano={onTamano}
      minimizada={minimizada}
      etiqueta={esSueno ? 'Sueño' : 'Calorías'}
      onContextMenu={
        onContexto &&
        ((evento) => {
          evento.preventDefault();
          onContexto({ x: evento.clientX, y: evento.clientY });
        })
      }
      cabecera={
        <header className="barra">
          {titulo}
          <div className="barra__acciones">{botonMinimizar}</div>
        </header>
      }
    >
      <div className="reloj">
        <div className="reloj__cifra">
          {ultimo ? (
            <>
              <span className="reloj__total">{esSueno ? horasEnTexto(ultimo.dormidoMin) : `${Math.round(ultimo.kcalTotal)}`}</span>
              <span className="reloj__unidad">{esSueno ? 'dormidas' : 'kcal'}</span>
              {media !== null && media > 0 && <span className="reloj__media">{horasEnTexto(media)} de media</span>}
            </>
          ) : (
            <span className="reloj__vacio">{hayDatos ? 'sin dato reciente' : 'sin sincronizar'}</span>
          )}
        </div>
        <div ref={nodo} className="reloj__grafico">
          {ancho > 0 && (
            <svg
              className="reloj__barras"
              width={ancho}
              height={ALTO + FRANJA_ETIQUETAS}
              role="img"
              aria-label={`${esSueno ? 'Horas dormidas' : 'Calorías'} por día: ${barras
                .map((barra) => `${etiquetaDia(barra.fecha, true)} ${detalle(barra)}`)
                .join(', ')}`}
            >
              {barras.map((barra, i) => {
                const x = i * paso + (paso - grueso) / 2;
                // Las partes se apilan de abajo arriba: el ejercicio queda
                // pegado a la base para que se compare solo entre días.
                let altoAcumulado = 0;
                return (
                  <g key={barra.fecha}>
                    {barra.presente ? (
                      barra.partes.map((parte) => {
                        const alto = (parte.valor / maximo) * ALTO;
                        const y = ALTO - altoAcumulado - alto;
                        altoAcumulado += alto;
                        if (parte.valor <= 0) return null;
                        return (
                          <rect
                            key={parte.clase}
                            className={`reloj__barra reloj__barra--${parte.clase}`}
                            x={x}
                            y={y}
                            width={grueso}
                            height={alto}
                            rx={1}
                          />
                        );
                      })
                    ) : (
                      // Hueco: la base de un día sin dato, para que se vea que
                      // ahí faltó algo y no que se durmió cero.
                      <rect className="reloj__barra reloj__barra--hueco" x={x} y={ALTO - 2} width={grueso} height={2} />
                    )}
                    <rect className="reloj__alcance" x={i * paso} y={0} width={Math.max(1, paso)} height={ALTO + FRANJA_ETIQUETAS}>
                      <title>{`${etiquetaDia(barra.fecha, true)} · ${detalle(barra)}`}</title>
                    </rect>
                    <text
                      className="reloj__etiqueta"
                      x={i * paso + paso / 2}
                      y={ALTO + 11}
                      textAnchor={i === 0 ? 'start' : i === barras.length - 1 ? 'end' : 'middle'}
                    >
                      {etiquetaDia(barra.fecha, i === 0 || i === barras.length - 1)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
        <p className="reloj__pie">
          {esSueno ? (
            <span className="reloj__clave">
              <span className="reloj__muestra reloj__muestra--sueno" aria-hidden="true" />
              dormido
            </span>
          ) : (
            <span className="reloj__clave">
              <span className="reloj__muestra reloj__muestra--ejercicio" aria-hidden="true" />
              ejercicio
              <span className="reloj__muestra reloj__muestra--resto" aria-hidden="true" />
              resto
            </span>
          )}
          <span className="reloj__ventana">14 días</span>
        </p>
      </div>
    </CarcasaCaja>
  );
}
