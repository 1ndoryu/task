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

/** Alto del dibujo cuando la caja no dice otra cosa (caja recién abierta). */
const ALTO = 96;
/** Tope: en una caja muy alta las barras no se estiran hasta ser columnas. */
const ALTO_MAXIMO = 180;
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
 *  sabe de porcentajes en sus puntos y las barras necesitan píxeles reales.
 *  También el alto: con un alto fijo el dibujo desbordaba al encoger la caja y
 *  el pie («7 días») acababa pegado a la cifra. */
function useMedidas() {
  const nodo = useRef<HTMLDivElement>(null);
  const [medidas, setMedidas] = useState({ ancho: 0, alto: 0 });
  useEffect(() => {
    const elemento = nodo.current;
    if (!elemento) return;
    const observar = new ResizeObserver(([entrada]) => {
      const caja = entrada.contentRect;
      // Nunca por encima de lo medido: así el SVG encoge con la caja en vez de
      // desbordarla y tapar el pie; el tope evita que se estire en una caja alta.
      const alto = Math.max(4, Math.min(Math.floor(caja.height) - FRANJA_ETIQUETAS, ALTO_MAXIMO));
      setMedidas({ ancho: Math.round(caja.width), alto: Math.round(alto) });
    });
    observar.observe(elemento);
    return () => observar.disconnect();
  }, []);
  return { nodo, medidas };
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
  const { nodo, medidas } = useMedidas();
  const ancho = medidas.ancho;
  const alto = medidas.alto > 0 ? medidas.alto : ALTO;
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
  // El sueño se resume con la media del tramo, no con la última noche: una sola
  // noche dice poco y la cifra de la caja tiene que ser el resumen, como en
  // Actividad (donde el número es el total del tramo).
  const media = esSueno ? mediaDormida(serie) : null;
  const atras = hoy ? topeAtras(dias, escala, hoy) : 0;

  const paso = barras.length > 0 ? ancho / barras.length : 0;
  const grueso = Math.max(1, paso * (1 - HUECO));

  // La línea del sueño va por el centro de cada tramo, y se corta donde falta
  // el dato: unir dos noches separadas por días sin sincronía sería inventar
  // que se durmió entre medias.
  const puntos = barras.map((barra, i) => ({
    ...barra,
    x: i * paso + paso / 2,
    y: alto - Math.max(0, Math.min(1, barra.total / maximo)) * alto,
  }));
  const tramos: typeof puntos[] = [];
  for (const punto of puntos) {
    if (!punto.presente) {
      tramos.push([]);
      continue;
    }
    const ultimoTramo = tramos[tramos.length - 1];
    if (ultimoTramo) ultimoTramo.push(punto);
    else tramos.push([punto]);
  }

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

  // La etiqueta del tramo: con la escala fina, solo el número del día (el mes
  // estorba en el pie y ya lo dice el globo); con semana o mes, la de Actividad.
  const etiqueta = (fecha: string) => (escala === 'dia' ? etiquetaDia(fecha, false) : etiquetaDe(fecha, escala));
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
          {esSueno && media !== null && media > 0 ? (
            <>
              <span className="reloj__total">{horasEnTexto(media)}</span>
              <span className="reloj__unidad">de media</span>
            </>
          ) : !esSueno && ultimo ? (
            <>
              <span className="reloj__total">{Math.round(ultimo.total)}</span>
              <span className="reloj__unidad">kcal</span>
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
            /* Fuera del flujo: si el SVG ocupa sitio, su alto alimenta el alto
             * que se mide y el dibujo no encoge al encoger la caja. */
            <svg
              className="reloj__barras"
              style={{ position: 'absolute', top: 0, left: 0 }}
              width={ancho}
              height={alto + FRANJA_ETIQUETAS}
              role="img"
              aria-label={`${esSueno ? 'Horas dormidas' : 'Calorías'} ${unidad}: ${barras
                .map((barra) => `${nombreLargo(barra.fecha)} ${detalle(barra)}`)
                .join(', ')}`}
            >
              {/* La media del tramo, dibujada: solo cuenta las noches con dato
                  (un día sin sincronía no es una noche de cero) y sirve de
                  referencia para ver de un golpe qué noches van por encima. */}
              {esSueno && media !== null && media > 0 && (
                <line
                  className="reloj__media-linea"
                  x1={0}
                  x2={ancho}
                  y1={alto - (media / maximo) * alto}
                  y2={alto - (media / maximo) * alto}
                />
              )}
              {esSueno &&
                tramos.map((tramo) => {
                  if (tramo.length === 0) return null;
                  return (
                    <g key={tramo[0]!.fecha}>
                      <polyline
                        className="reloj__trazo"
                        points={tramo.map((punto) => `${punto.x.toFixed(1)},${punto.y.toFixed(1)}`).join(' ')}
                      />
                      {tramo.map((punto) => (
                        <circle key={punto.fecha} className="reloj__punto" cx={punto.x} cy={punto.y} r={1.8} />
                      ))}
                    </g>
                  );
                })}
              {barras.map((barra, i) => {
                const x = i * paso + (paso - grueso) / 2;
                // Las partes se apilan de abajo arriba: el ejercicio queda
                // pegado a la base para que se compare solo entre tramos.
                let altoAcumulado = 0;
                return (
                  <g key={barra.fecha}>
                    {!esSueno &&
                      (barra.presente ? (
                        barra.partes.map((parte) => {
                          const altoParte = (parte.valor / maximo) * alto;
                          const y = alto - altoAcumulado - altoParte;
                          altoAcumulado += altoParte;
                          if (parte.valor <= 0) return null;
                          return (
                            <rect
                              key={parte.clase}
                              className={`reloj__barra reloj__barra--${parte.clase}`}
                              x={x}
                              y={y}
                              width={grueso}
                              height={altoParte}
                              rx={1}
                            />
                          );
                        })
                      ) : (
                        // Hueco: la base de un tramo sin dato, para que se vea que
                        // ahí faltó algo y no que se durmió cero.
                        <rect className="reloj__barra reloj__barra--hueco" x={x} y={alto - 2} width={grueso} height={2} />
                      ))}
                    <rect className="reloj__alcance" x={i * paso} y={0} width={Math.max(1, paso)} height={alto + FRANJA_ETIQUETAS}>
                      <title>{`${nombreLargo(barra.fecha)} · ${detalle(barra)}`}</title>
                    </rect>
                    <text
                      className="reloj__etiqueta"
                      x={i * paso + paso / 2}
                      y={alto + 11}
                      textAnchor={i === 0 ? 'start' : i === barras.length - 1 ? 'end' : 'middle'}
                    >
                      {etiqueta(barra.fecha)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
        <p className="reloj__pie">
          <span className="reloj__ventana">
            {VENTANA[escala]} {escala === 'dia' ? 'días' : escala === 'semana' ? 'semanas' : 'meses'}
          </span>
        </p>
      </div>
    </CarcasaCaja>
  );
}
