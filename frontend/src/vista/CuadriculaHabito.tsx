/* Actividad del hábito, al final de su configuración: una casilla por día en
 * columnas de semana (lunes arriba), como el mapa de contribuciones de GitHub
 * pero en el tamaño de una nota al pie. Se lee de un vistazo qué días cumplió
 * y se corrige a mano: pulsar una casilla la marca o la desmarca, y el globo
 * dice qué día es sin tener que contarlo.
 *
 * Va como tabla y no como un dibujo: una tabla la anuncia el lector de pantalla
 * («fila, columna, texto de la casilla») sin necesitar foco propio ni
 * navegación con flechas. Los meses van en la cabecera y los días en la primera
 * columna; la casilla es color y su texto accesible. */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  cuadriculaDe,
  DIAS_CUADRICULA,
  resumenCuadricula,
  SEMANAS_VISIBLES,
  semanasQueCaben,
} from '../logica/cuadricula';
import { diasQueNoTocaban, type ConFrecuencia } from '../logica/frecuencia';
import { CeldaActividad } from './CeldaActividad';

interface Props {
  completados?: string[];
  pospuestos?: string[];
  /** La frecuencia del hábito: los días que no pedía se pintan tenues. */
  habito: ConFrecuencia;
  /** Día de hoy (`YYYY-MM-DD`): cierra la cuadrícula y deja el futuro vacío. */
  hoy: string;
  /** Marca o desmarca un día pasado del historial. */
  onMarcarDia: (fecha: string, hecho: boolean) => void;
}

/** El día de la semana en la primera columna. Solo algunos llevan letra, como
 *  en GitHub: siete rótulos en una cuadrícula pequeña es ruido. */
const ROTULOS = ['L', '', 'X', '', 'V', '', ''];

export function CuadriculaHabito({ completados, pospuestos, habito, hoy, onMarcarDia }: Props) {
  // La rejilla cubre el ancho del modal: cuántas semanas entran depende de él,
  // así que se mide en vez de fijarlo. Arranca en el mínimo para no pintar una
  // rejilla enorme en el primer cuadro.
  const marco = useRef<HTMLDivElement>(null);
  const [semanas, setSemanas] = useState(SEMANAS_VISIBLES);

  useEffect(() => {
    const nodo = marco.current;
    if (!nodo) return;
    // `clientWidth` ya descuenta su relleno: es el ancho disponible para la
    // tabla.
    const medir = () => {
      // Un modal cerrado mide 0: medir ahí dejaría la rejilla en el mínimo hasta
      // el siguiente cambio de tamaño.
      if (nodo.clientWidth > 0) setSemanas(semanasQueCaben(nodo.clientWidth));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);

  const columnas = useMemo(() => {
    // El primer día de la rejilla: la ventana de «no tocaba» empieza ahí.
    const primero = cuadriculaDe(completados, pospuestos, hoy, semanas)
      .flatMap((columna) => columna.dias)
      .find((dia) => dia.fecha !== null)?.fecha;
    const noTocaba = primero ? diasQueNoTocaban(habito, primero, hoy) : new Set<string>();
    return cuadriculaDe(completados, pospuestos, hoy, semanas, noTocaba);
  }, [completados, pospuestos, habito, hoy, semanas]);
  const { hechos, pospuestos: pospuestosTotal } = resumenCuadricula(columnas);

  return (
    <div className="campo" ref={marco}>
      <p className="campo__titulo">Actividad</p>
      <table className="cuadricula">
        <caption className="sr-solo">
          Actividad de las últimas {semanas} semanas, de {DIAS_CUADRICULA[0]} a{' '}
          {DIAS_CUADRICULA[6]}. Pulsa una casilla para marcar o desmarcar ese día.
        </caption>
        <thead>
          <tr>
            {/* Esquina de la cabecera: no hay nada que rotular. */}
            <td />
            {columnas.map((columna, indice) => (
              <th key={indice} scope="col">
                {/* Absoluto para que «nov» no ensanche su columna de 10 px. */}
                {columna.mes && <span>{columna.mes}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DIAS_CUADRICULA.map((dia, fila) => (
            <tr key={dia}>
              <th scope="row" className="cuadricula__dia">
                {ROTULOS[fila]}
              </th>
              {columnas.map((columna, indice) => {
                const casilla = columna.dias[fila];
                // El futuro no es una casilla vacía: no existe todavía.
                if (casilla.fecha === null) {
                  return <td key={indice} className="cuadricula__celda cuadricula__celda--fuera" />;
                }
                return (
                  <td key={indice} className="cuadricula__celda">
                    <CeldaActividad
                      fecha={casilla.fecha}
                      hecho={casilla.hecho}
                      pospuesto={casilla.pospuesto}
                      noToca={casilla.noToca}
                      onAlternar={onMarcarDia}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="campo__nota">
        {hechos} {hechos === 1 ? 'día cumplido' : 'días cumplidos'} en {semanas} semanas
        {pospuestosTotal > 0 &&
          ` · ${pospuestosTotal} ${pospuestosTotal === 1 ? 'pospuesto' : 'pospuestos'}`}
      </p>
    </div>
  );
}
