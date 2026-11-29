/* Antes de arrancar, la hora de la última comida: como en el legacy, el ayuno
 * cuenta desde que se come, no desde que se pulsa el play. Se puede haber
 * empezado horas antes de acordarse, así que el inicio se elige a mano.
 *
 * Se elige con el reloj de 24 h —el mismo del legacy— y un campo `HH:MM` al
 * lado para teclearla exacta. Solo se corrige la hora: el día sale de ella, y
 * si cae en el futuro se entiende que fue ayer, que es lo que hacía el legacy. */
import { useId, useState } from 'react';
import { comoUltimaComida, duracionEnPalabras } from '../logica/ayuno';
import { horaEnTexto } from '../logica/reloj';
import { Dialogo } from './Dialogo';
import { Reloj24 } from './Reloj24';

interface Props {
  /** Objetivo de la sesión que va a arrancar, para decir a qué hora se cumple. */
  objetivoMs: number;
  onIniciar: (ultimaComida: number) => void;
  onCerrar: () => void;
}

export function ModalInicioAyuno({ objetivoMs, onIniciar, onCerrar }: Props) {
  // Se arranca en «ahora»: quien come y pulsa en el acto no toca nada.
  const [elegido, setElegido] = useState(() => Date.now());
  const idTitulo = useId();
  const ahora = Date.now();
  const ultimaComida = comoUltimaComida(elegido, ahora);
  const minutos = new Date(ultimaComida).getHours() * 60 + new Date(ultimaComida).getMinutes();
  const transcurridoMs = Math.max(0, ahora - ultimaComida);
  const esAyer = new Date(ultimaComida).getDate() !== new Date(ahora).getDate();
  const restaMs = Math.max(0, objetivoMs - transcurridoMs);

  /** Del reloj al instante: el día es el de hoy si la hora ya pasó, ayer si no. */
  const cambiarMinutos = (nuevos: number) => {
    const base = new Date(ahora);
    base.setHours(Math.floor(nuevos / 60), nuevos % 60, 0, 0);
    setElegido(base.getTime());
  };

  return (
    <Dialogo clase="modal--acciones" nombradoPor={idTitulo} onCerrar={onCerrar}>
      <div className="modal__caja">
        <div className="modal__cuerpo">
          <p className="modal__titulo" id={idTitulo}>
            Empezar el ayuno
          </p>
          <p className="campo__nota">{esAyer ? 'Última comida: ayer' : 'Última comida: hoy'}</p>
          <Reloj24 minutos={minutos} onCambiar={cambiarMinutos} paso={5} etiqueta="Última comida" />
          <p className="campo__nota">
            {transcurridoMs > 0
              ? `Llevas ${duracionEnPalabras(transcurridoMs)} sin comer; `
              : 'Empieza a contar ahora; '}
            {restaMs > 0
              ? `el objetivo se cumple en ${duracionEnPalabras(restaMs)}.`
              : 'el objetivo ya está cumplido.'}
          </p>
        </div>
        <div className="modal__pie">
          <button type="button" className="boton" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className="boton boton--principal" onClick={() => onIniciar(ultimaComida)}>
            {/* La hora elegida va en el botón: el gesto confirma lo que se ve. */}
            Iniciar a las {horaEnTexto(minutos)}
          </button>
        </div>
      </div>
    </Dialogo>
  );
}
