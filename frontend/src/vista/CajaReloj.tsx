/* Cajas «Sueño» y «Calorías»: una barra por tramo. La misma pieza sirve a las
 * dos porque solo cambia lo que mide y cómo se parte la barra: el sueño es una
 * sola altura (horas dormidas) y las calorías se apilan en dos colores —lo
 * gastado en ejercicio dentro del total del día—, que es justo lo que hay que
 * distinguir de un vistazo.
 *
 * La ventana y el gesto son los de la caja «Actividad»: escala de día, semana o
 * mes, arrastre horizontal para recorrer el historial y «volver a hoy» cuando se
 * ha movido. El desplazamiento vive aquí y no en los ajustes: al reabrir la
 * caja se mira lo de hoy.
 *
 * No hay ejes: la cifra de la cabecera da la escala y cada barra lleva su valor
 * en el `title` y en el texto accesible. Un tramo sin sincronía se dibuja como
 * un hueco tenue, nunca como un cero: cero sería decir que no se durmió, y lo
 * que pasó es que ahí no hay dato. */
import { useEffect, useRef, useState, type PointerEvent as EventoPuntero, type ReactNode } from 'react';
import { etiquetaDe, fechaEnPalabras, type Escala } from '../logica/actividad';
import {
  barrasDeCalorias,
  barrasDeSueno,
  etiquetaDia,
  horasEnTexto,
  mediaDormida,
  topeAtras,
  VENTANA,
  type BarraDia,
  type DiaReloj,
} from '../logica/relojDias';
import type { TamanoCaja } from '../logica/preferencias';
import { CarcasaCaja } from './CarcasaCaja';
import { serieDeVentana } from './usarDiasReloj';

/** Alto del dibujo, sin la franja de las etiquetas. */
const ALTO = 96;
/** Franja de abajo donde caen los tramos: el dibujo no la pisa. */
const FRANJA_ETIQUETAS = 14;
/** Separación entre barras, en proporción del ancho de cada tramo. */
const HUECO = 0.28;
/** Píxeles por tramo que hay que recorrer para mover la ventana un paso. */
const PASO_ARRASTRE = 28;

const ESCALAS: { id: Escala; etiqueta: string }[] = [
  { id: 'dia', etiqueta: 'Día' },
  { id: 'semana', etiqueta: 'Semana' },
  { id: 'mes', etiqueta: 'Mes' },
];

interface Props {
  idPanel: string;
  tipo: 'sueno' | 'calorias';
  dias: DiaReloj[];
  hoy: string | null;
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
  dias,
  hoy,
  hayDatos,
  titulo,
  tamano,
  onTamano,
  minimizada,
  botonMinimizar,
  onContexto,
}: Props) {
  const { nodo, ancho } = useAncho();
  const [escala, setEscala] = useState<Escala>('dia');
  const [desplazamiento, setDesplazamiento] = useState(0);
  // Arrastre en curso: el punto de partida y los pasos ya aplicados. Va en un
  // ref porque cambia en cada movimiento; el booleano que pinta el cursor sí es
  // estado, para que el `data-arrastrando` se vea.
  const arrastre = useRef<{ x: number; aplicados: number } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const esSueno = tipo === 'sueno';
  const serie = serieDeVentana(dias, escala, hoy, desplazamiento);
  const barras = esSueno ? barrasDeSueno(serie) : barrasDeCalorias(serie);
  // La escala la manda el tramo más alto, no un número fijo: con una semana
  // floja las barras no se quedan enanas contra un techo fijo.
  const maximo = Math.max(1, ...barras.map((barra) => barra.total));
  const ultimo = [...barras].reverse().find((barra) => barra.presente);
  const media = esSueno ? mediaDormida(serie) : null;
  const atras = hoy ? topeAtras(dias, escala, hoy) : 0;

  const paso = barras.length > 0 ? ancho / barras.length : 0;
  const grueso = Math.max(1, paso * (1 - HUECO));

  /** Mover la ventana `pasos` hacia atrás, sin salirse del historial ni de hoy. */
  const mover = (pasos: number) => setDesplazamiento((actual) => Math.min(0, Math.max(-atras, actual - pasos)));

  const empezar = (evento: EventoPuntero<HTMLDivElement>) => {
    arrastre.current = { x: evento.clientX, aplicados: 0 };
    setArrastrando(true);
    // El puntero se captura para seguir el gesto aunque salga del gráfico; sin
    // puntero activo (un evento sintético, un navegador sin captura) no pasa nada.
    try {
      evento.currentTarget.setPointerCapture(evento.pointerId);
    } catch {
      /* El arrastre funciona igual por `pointermove` sobre el propio gráfico. */
    }
  };
  const seguir = (evento: EventoPuntero<HTMLDivElement>) => {
    const inicio = arrastre.current;
    if (!inicio) return;
    // Hacia la derecha se va al pasado: el gráfico sigue al dedo, no al revés.
    const pasos = Math.trunc((evento.clientX - inicio.x) / PASO_ARRASTRE);
    if (pasos !== inicio.aplicados) {
      mover(pasos - inicio.aplicados);
      inicio.aplicados = pasos;
    }
  };
  const soltar = () => {
    arrastre.current = null;
    setArrastrando(false);
  };

  const detalle = (barra: BarraDia) => {
    if (!barra.presente) return 'sin sincronía';
    if (esSueno) return escala === 'dia' ? `${horasEnTexto(barra.total)} dormidas` : `${horasEnTexto(barra.total)} dormidas en total`;
    const ejercicio = barra.partes.find((parte) => parte.clase === 'ejercicio')?.valor ?? 0;
    return `${Math.round(barra.total)} kcal · ${Math.round(ejercicio)} de ejercicio`;
  };

  // La etiqueta del tramo: con la escala fina, el número del día y el mes en los
  // extremos; con semana o mes, la misma que usa la caja «Actividad».
  const etiqueta = (fecha: string, extremo: boolean) =>
    escala === 'dia' ? etiquetaDia(fecha, extremo) : etiquetaDe(fecha, escala);
  const nombreLargo = (fecha: string) =>
    escala === 'dia' ? etiquetaDia(fecha, true) : fechaEnPalabras(fecha, escala);
  const unidad = escala === 'dia' ? 'por día' : escala === 'semana' ? 'por semana' : 'por mes';

  return (
    <CarcasaCaja
      clases={['caja--reloj', `caja--${tipo}`]}
      idPanel={idPanel}
      tamano={tamano}
      onTamano={onTamano}
      minimizada={minimizada}
      etiqueta={esSueno ? 'Sueño' : 'Calorías'}
      onContextMenu={(evento) => {
        if (!onContexto) return;
        // Los botones de escala son suyos; el menú nace del aire de la caja.
        if ((evento.target as HTMLElement).closest('button')) return;
        evento.preventDefault();
        onContexto({ x: evento.clientX, y: evento.clientY });
      }}
      cabecera={
        <header className="barra">
          {titulo}
          <div className="barra__acciones">
            <div className="actividad__escalas" role="radiogroup" aria-label="Escala del gráfico">
              {ESCALAS.map((opcion) => (
                <button
                  key={opcion.id}
                  type="button"
                  role="radio"
                  aria-checked={escala === opcion.id}
                  className={`actividad__escala${escala === opcion.id ? ' actividad__escala--activa' : ''}`}
                  onClick={() => {
                    setEscala(opcion.id);
                    setDesplazamiento(0);
                  }}
                >
                  {opcion.etiqueta}
                </button>
              ))}
            </div>
            {botonMinimizar}
          </div>
        </header>
      }
    >
      <div className="reloj">
        <div className="reloj__cifra">
          {ultimo ? (
            <>
              <span className="reloj__total">{esSueno ? horasEnTexto(ultimo.total) : `${Math.round(ultimo.total)}`}</span>
              <span className="reloj__unidad">{esSueno ? 'dormidas' : 'kcal'}</span>
              {media !== null && media > 0 && <span className="reloj__media">{horasEnTexto(media)} de media</span>}
            </>
          ) : (
            <span className="reloj__vacio">{hayDatos ? 'sin dato reciente' : 'sin sincronizar'}</span>
          )}
          {desplazamiento < 0 && (
            <button type="button" className="reloj__hoy" onClick={() => setDesplazamiento(0)}>
              volver a hoy
            </button>
          )}
        </div>
        {/* `data-sin-arrastre`: el gesto de aquí es del gráfico, no de la caja;
            sin esto, arrastrar las barras movía la caja por el carril. */}
        <div
          ref={nodo}
          className="reloj__grafico"
          data-arrastrando={arrastrando}
          data-sin-arrastre
          onPointerDown={empezar}
          onPointerMove={seguir}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          {ancho > 0 && (
            <svg
              className="reloj__barras"
              width={ancho}
              height={ALTO + FRANJA_ETIQUETAS}
              role="img"
              aria-label={`${esSueno ? 'Horas dormidas' : 'Calorías'} ${unidad}: ${barras
                .map((barra) => `${nombreLargo(barra.fecha)} ${detalle(barra)}`)
                .join(', ')}`}
            >
              {barras.map((barra, i) => {
                const x = i * paso + (paso - grueso) / 2;
                // Las partes se apilan de abajo arriba: el ejercicio queda
                // pegado a la base para que se compare solo entre tramos.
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
                      // Hueco: la base de un tramo sin dato, para que se vea que
                      // ahí faltó algo y no que se durmió cero.
                      <rect className="reloj__barra reloj__barra--hueco" x={x} y={ALTO - 2} width={grueso} height={2} />
                    )}
                    <rect className="reloj__alcance" x={i * paso} y={0} width={Math.max(1, paso)} height={ALTO + FRANJA_ETIQUETAS}>
                      <title>{`${nombreLargo(barra.fecha)} · ${detalle(barra)}`}</title>
                    </rect>
                    <text
                      className="reloj__etiqueta"
                      x={i * paso + paso / 2}
                      y={ALTO + 11}
                      textAnchor={i === 0 ? 'start' : i === barras.length - 1 ? 'end' : 'middle'}
                    >
                      {etiqueta(barra.fecha, i === 0 || i === barras.length - 1)}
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
          <span className="reloj__ventana">
            {VENTANA[escala]} {escala === 'dia' ? 'días' : escala === 'semana' ? 'semanas' : 'meses'}
          </span>
        </p>
      </div>
    </CarcasaCaja>
  );
}
