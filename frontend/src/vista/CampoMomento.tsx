/* Campo de un instante: el día con el calendario de la app y la hora en un
 * campo de texto `HH:MM`. Sustituye al `datetime-local` nativo, que traía su
 * propio control (y su tipografía) a un modal que ya tiene el suyo.
 *
 * El valor viaja en milisegundos; aquí solo se traduce a lo que se ve y se
 * vuelve a leer al confirmar. Una hora a medio escribir no se aplica: al salir
 * del campo se repone la última válida en vez de guardar basura. */
import { useState } from 'react';
import { fechaEnPalabras, hoyLogico } from '../logica/fechas';
import { Calendario } from './Calendario';

interface Props {
  /** Rótulo del campo: «Desde», «Hasta». */
  titulo: string;
  valor: number;
  onCambiar: (ms: number) => void;
  /** Último día elegible en el calendario (`YYYY-MM-DD`); por defecto, hoy. */
  max?: string;
}

/** `YYYY-MM-DD` local del instante, sin pasar por UTC. */
function diaDe(ms: number): string {
  const d = new Date(ms);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** `HH:MM` local del instante. */
function horaDe(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** El instante del día dado a esa hora, o `null` si la hora no se entiende. */
function componer(dia: string, hora: string): number | null {
  const partes = hora.split(':');
  if (partes.length !== 2) return null;
  const [h, m] = partes.map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  const [anio, mes, d] = dia.split('-').map(Number);
  return new Date(anio, mes - 1, d, h, m).getTime();
}

export function CampoMomento({ titulo, valor, onCambiar, max }: Props) {
  const [calendario, setCalendario] = useState(false);
  // Borrador del texto de la hora: mientras se escribe no manda sobre el valor.
  const [texto, setTexto] = useState<string | null>(null);
  const dia = diaDe(valor);
  const hoy = hoyLogico();

  const confirmarHora = () => {
    if (texto === null) return;
    const ms = componer(dia, texto);
    if (ms !== null) onCambiar(ms);
    setTexto(null);
  };

  return (
    <div className="campo">
      <span className="campo__titulo">{titulo}</span>
      <div className="momento__fila">
        {/* El día, con el mismo disparador que la fecha límite de una tarea. */}
        <button
          type="button"
          className="selector__disparador"
          aria-haspopup="dialog"
          aria-label={`${titulo}: día`}
          onClick={() => setCalendario(true)}
        >
          <span className="selector__valor">{fechaEnPalabras(dia)}</span>
        </button>
        <input
          className="momento__hora"
          type="text"
          inputMode="numeric"
          maxLength={5}
          value={texto ?? horaDe(valor)}
          aria-label={`${titulo}: hora`}
          onChange={(evento) => setTexto(evento.target.value)}
          onBlur={confirmarHora}
          onKeyDown={(evento) => evento.key === 'Enter' && evento.currentTarget.blur()}
        />
      </div>
      {calendario && (
        <Calendario
          titulo={titulo}
          valor={dia}
          hoy={hoy}
          max={max ?? hoy}
          onElegir={(elegido) => {
            // Cambiar el día conserva la hora: lo que se corrige es la fecha.
            const [anio, mes, d] = elegido.split('-').map(Number);
            const antes = new Date(valor);
            onCambiar(new Date(anio, mes - 1, d, antes.getHours(), antes.getMinutes()).getTime());
            setCalendario(false);
          }}
          onCerrar={() => setCalendario(false)}
        />
      )}
    </div>
  );
}
