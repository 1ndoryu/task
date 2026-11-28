/* Talla de letra elegida con un número: el ajuste enseña el valor actual y un
 * modal con contador para afinarlo. La escala cerrada de antes (pequeña,
 * normal, grande) no dejaba afinar; aquí se escribe el número y se ve a qué
 * sabe antes de aceptar.
 *
 * El modal lleva además los atajos de siempre: el valor por defecto y un paso
 * arriba o abajo. La mayoría de las veces se quiere volver o moverse un punto,
 * no pensar un número. */
import { useState, type CSSProperties } from 'react';
import { ModalNumero } from './ModalNumero';

interface Props {
  /** Título del ajuste en el panel de ajustes. */
  titulo: string;
  valor: number;
  minima: number;
  maxima: number;
  porDefecto: number;
  /** Texto de muestra: se ve la talla antes de aceptar. */
  muestra: string;
  onElegir: (valor: number) => void;
  nota?: string;
}

/** El ajuste: un disparador con el número actual y el modal que lo cambia. */
export function CampoTamano({ titulo, valor, minima, maxima, porDefecto, muestra, onElegir, nota }: Props) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="campo">
      <p className="campo__titulo">{titulo}</p>
      <button type="button" className="campo__valor" onClick={() => setAbierto(true)}>
        <span className="campo__muestra" style={{ '--talla-muestra': `${valor}px` } as CSSProperties}>
          {muestra}
        </span>
        <span className="campo__cifra">
          {valor}
          <span className="campo__unidad">px</span>
        </span>
      </button>
      {nota && <p className="campo__nota">{nota}</p>}
      {abierto && (
        <ModalNumero
          titulo={titulo}
          valor={valor}
          minima={minima}
          maxima={maxima}
          unidad="px"
          porDefecto={porDefecto}
          muestra={() => muestra}
          onAceptar={(elegido) => {
            onElegir(elegido);
            setAbierto(false);
          }}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </div>
  );
}
