/* Caja «Actividad»: cuántas tareas y hábitos se completaron en el tiempo. Una
 * línea sin ejes dibujados —el alto ya dice la cantidad y el pie, el tramo— con
 * la escala arriba (día, semana, mes) y arrastre horizontal para recorrer el
 * historial. No guarda nada: todo sale del historial que ya está en los datos.
 *
 * El desplazamiento es estado de la vista y vive aquí: no es un ajuste que haya
 * que recordar entre sesiones, y al reabrir la caja se mira lo de hoy. */
import { useEffect, useRef, useState, type PointerEvent as EventoPuntero, type ReactNode } from 'react';
import {
  etiquetaDe,
  fechaEnPalabras,
  serieDe,
  topeAtras,
  VENTANA,
  type Escala,
} from '../logica/actividad';
import type { Dashboard } from '../logica/tipos';
import type { TamanoCaja } from '../logica/preferencias';
import { CarcasaCaja } from './CarcasaCaja';

const ESCALAS: { id: Escala; etiqueta: string }[] = [
  { id: 'dia', etiqueta: 'Día' },
  { id: 'semana', etiqueta: 'Semana' },
  { id: 'mes', etiqueta: 'Mes' },
];

/** Píxeles por tramo que hay que recorrer para mover la ventana un paso. */
const PASO_ARRASTRE = 28;
/** Aire a los lados del trazado, para que el primer y el último punto no se
 *  corten contra el borde. */
const AIRE = 3;
/** Franja de abajo donde van los días y meses: el trazado no la pisa. */
const FRANJA_ETIQUETAS = 15;
/** Tope del alto del dibujo: en una caja grande la línea no se estira hasta
 *  ser una valla; el aire sobrante se queda debajo, con el pie. */
const ALTO_MAXIMO = 180;

interface Props {
  idPanel: string;
  datos: Dashboard;
  hoy: string;
  /** El título de la caja, ya pintado por la vista (ver `TituloPanel`): todas
   *  las cajas lo reciben así para que la cabecera mida lo mismo. */
  titulo: ReactNode;
  tamano?: TamanoCaja;
  onTamano?: (tamano: TamanoCaja | undefined) => void;
  minimizada?: boolean;
  botonMinimizar?: ReactNode;
  /** Clic derecho: el menú del panel, como en toda caja. */
  onContexto?: (punto: { x: number; y: number }) => void;
}

/** Lo que mide la zona del dibujo. Se mide en vivo (ResizeObserver): el SVG no
 *  sabe de porcentajes en sus puntos y el trazado necesita píxeles reales. */
function useMedidas(altoTope: number) {
  const nodo = useRef<HTMLDivElement>(null);
  const [medidas, setMedidas] = useState({ ancho: 0, alto: 0 });
  useEffect(() => {
    const elemento = nodo.current;
    if (!elemento) return;
    const observar = new ResizeObserver(([entrada]) => {
      const caja = entrada.contentRect;
      // Nunca por encima de lo medido: así el dibujo encoge con la caja en vez
      // de desbordarla y tapar el pie.
      const alto = Math.max(4, Math.min(Math.floor(caja.height) - FRANJA_ETIQUETAS, altoTope));
      setMedidas({ ancho: Math.round(caja.width), alto: Math.round(alto) });
    });
    observar.observe(elemento);
    return () => observar.disconnect();
  }, [altoTope]);
  return { nodo, medidas };
}

export function CajaActividad({
  idPanel,
  datos,
  hoy,
  titulo,
  tamano,
  onTamano,
  minimizada,
  botonMinimizar,
  onContexto,
}: Props) {
  const [escala, setEscala] = useState<Escala>('dia');
  const [desplazamiento, setDesplazamiento] = useState(0);
  // Arrastre en curso: el punto de partida y los pasos ya aplicados. Va en un
  // ref porque cambia en cada movimiento; el booleano que pinta el cursor sí es
  // estado, para que el `data-arrastrando` se vea.
  const arrastre = useRef<{ x: number; aplicados: number } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const { nodo, medidas } = useMedidas(ALTO_MAXIMO);

  const serie = serieDe(datos, escala, hoy, desplazamiento);
  const atras = topeAtras(datos, escala, hoy);
  const maximo = Math.max(1, ...serie.map((p) => p.total));
  const total = serie.reduce((suma, p) => suma + p.total, 0);

  // Un punto por tramo: el último cae en el borde derecho y el primero en el
  // izquierdo, así la línea ocupa todo el ancho disponible.
  const anchoTrazado = Math.max(1, medidas.ancho - AIRE * 2);
  const paso = serie.length > 1 ? anchoTrazado / (serie.length - 1) : 0;
  const altoTrazado = Math.max(1, medidas.alto - AIRE * 2);
  const puntos = serie.map((punto, i) => ({
    ...punto,
    x: AIRE + i * paso,
    // Con cero el punto cae en la base: es el suelo del gráfico.
    y: medidas.alto - AIRE - (punto.total / maximo) * altoTrazado,
  }));
  const trazado = puntos.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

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

  return (
    <CarcasaCaja
      clases={['caja--actividad']}
      idPanel={idPanel}
      tamano={tamano}
      onTamano={onTamano}
      minimizada={minimizada}
      etiqueta="Actividad"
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
      <div className="actividad">
        <div className="actividad__cifra">
          <span className="actividad__total">{total}</span>
          <span className="actividad__unidad">completados</span>
          {desplazamiento < 0 && (
            <button type="button" className="actividad__hoy" onClick={() => setDesplazamiento(0)}>
              volver a hoy
            </button>
          )}
        </div>
        {/* `data-sin-arrastre`: el gesto de aquí es de la línea, no de la caja;
            sin esto, arrastrar el gráfico movía la caja por el carril. */}
        <div
          ref={nodo}
          className="actividad__grafico"
          data-arrastrando={arrastrando}
          data-sin-arrastre
          onPointerDown={empezar}
          onPointerMove={seguir}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          {medidas.ancho > 0 && (
            /* Fuera del flujo: si el SVG ocupa sitio, su alto alimenta el alto
             * que se mide y el dibujo no encoge al encoger la caja. */
            <svg
              className="actividad__linea"
              style={{ position: 'absolute', top: 0, left: 0 }}
              width={medidas.ancho}
              height={medidas.alto + FRANJA_ETIQUETAS}
              role="img"
              aria-label={`Completados por ${escala === 'dia' ? 'día' : escala === 'semana' ? 'semana' : 'mes'}: ${serie
                .map((p) => `${etiquetaDe(p.fecha, escala)} ${p.total}`)
                .join(', ')}`}
            >
              <polyline className="actividad__trazado" points={trazado} />
              {puntos.map((punto, i) => (
                <g key={punto.fecha}>
                  <circle className="actividad__punto" cx={punto.x} cy={punto.y} r={1.8} />
                  {/* La franja invisible da el alcance del ratón por tramo: es
                      la que lleva el detalle en el `title`. */}
                  <rect
                    className="actividad__alcance"
                    x={punto.x - paso / 2}
                    y={0}
                    width={Math.max(1, paso)}
                    height={medidas.alto + FRANJA_ETIQUETAS}
                  >
                    <title>{`${fechaEnPalabras(punto.fecha, escala)} · ${punto.total} (${punto.tareas} tareas, ${punto.habitos} hábitos)`}</title>
                  </rect>
                  <text
                    className="actividad__etiqueta"
                    x={punto.x}
                    y={medidas.alto + 11}
                    textAnchor={i === 0 ? 'start' : i === puntos.length - 1 ? 'end' : 'middle'}
                  >
                    {etiquetaDe(punto.fecha, escala)}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>
        <p className="actividad__pie">
          <span className="actividad__ventana">
            {VENTANA[escala]} {escala === 'dia' ? 'días' : escala === 'semana' ? 'semanas' : 'meses'}
          </span>
        </p>
      </div>
    </CarcasaCaja>
  );
}
