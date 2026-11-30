/* Pestaña «Momentos» de los ajustes: la tabla de puntos del orden inteligente,
 * una fila por momento del ítem y una columna por momento de ahora. Es una
 * tabla propia y no tres escalones porque los cruces no son simétricos: la
 * noche puede valer poco desde la tarde y la tarde mucho desde la noche.
 *
 * Se guarda al salir de cada casilla, como el resto de «Algoritmo»; lo que
 * difiere de fábrica va en negrita. */
import { useState } from 'react';
import { ALGORITMO_DEFECTO, limitar, type Algoritmo, type ClaveAlgoritmo } from '../logica/algoritmo';
import { CRUCES_MOMENTO, MOMENTOS, type Momento } from '../logica/momentos';

/** Las nueve casillas con sus valores de fábrica, para el botón de restablecer. */
function tablaDeFabrica(): Partial<Algoritmo> {
  const tabla: Partial<Algoritmo> = {};
  for (const item of MOMENTOS) {
    for (const ahora of MOMENTOS) {
      const clave = CRUCES_MOMENTO[item.id as Momento][ahora.id as Momento] as ClaveAlgoritmo;
      tabla[clave] = ALGORITMO_DEFECTO[clave];
    }
  }
  return tabla;
}

/** Una casilla de la tabla: su punto (ítem) visto desde una hora (ahora). */
function Casilla({
  clave,
  valor,
  etiqueta,
  onElegir,
}: {
  clave: ClaveAlgoritmo;
  valor: number;
  etiqueta: string;
  onElegir: (valor: number) => void;
}) {
  // Se teclea como texto y se confirma al soltar: así se puede borrar y reescribir.
  const [texto, setTexto] = useState<string | null>(null);
  const confirmar = () => {
    const numero = limitar(clave, Number(texto));
    if (texto !== null && texto.trim() !== '' && numero !== undefined) onElegir(numero);
    setTexto(null);
  };
  return (
    <td className="momentos__celda">
      <input
        className="momentos__entrada"
        type="number"
        inputMode="numeric"
        step={50}
        value={texto ?? String(valor)}
        aria-label={etiqueta}
        data-cambiado={valor !== ALGORITMO_DEFECTO[clave]}
        onChange={(evento) => setTexto(evento.target.value)}
        onBlur={confirmar}
        onKeyDown={(evento) => evento.key === 'Enter' && evento.currentTarget.blur()}
      />
    </td>
  );
}

export function PanelMomentos({ algoritmo, onCambiar }: { algoritmo: Algoritmo; onCambiar: (algoritmo: Algoritmo) => void }) {
  // «Ahora» encabeza las filas y el ítem, las columnas: se lee como la pregunta
  // «estoy en X y miro un ítem de Y», que es el caso que se quiere juzgar.
  // Un solo guardado por toque: el ajuste entero viaja junto y se sube una vez.
  const fijar = (clave: ClaveAlgoritmo) => (numero: number) => onCambiar({ ...algoritmo, [clave]: numero });
  const igualAFabrica = MOMENTOS.every((item) =>
    MOMENTOS.every((ahora) => {
      const clave = CRUCES_MOMENTO[item.id as Momento][ahora.id as Momento] as ClaveAlgoritmo;
      return algoritmo[clave] === ALGORITMO_DEFECTO[clave];
    }),
  );
  return (
    <>
      <div className="campo">
        <p className="campo__titulo">Puntos de cada momento</p>
        <table className="momentos">
          <thead>
            <tr>
              <th scope="col" className="momentos__esquina">
                Ahora ↓ / ítem →
              </th>
              {MOMENTOS.map((item) => (
                <th scope="col" key={item.id}>
                  {item.etiqueta}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MOMENTOS.map((ahora) => (
              <tr key={ahora.id}>
                <th scope="row">{ahora.etiqueta}</th>
                {MOMENTOS.map((item) => {
                  const clave = CRUCES_MOMENTO[item.id as Momento][ahora.id as Momento] as ClaveAlgoritmo;
                  return (
                    <Casilla
                      key={item.id}
                      clave={clave}
                      valor={algoritmo[clave]}
                      etiqueta={`ítem de ${item.etiqueta.toLowerCase()}, ahora en ${ahora.etiqueta.toLowerCase()}`}
                      onElegir={fijar(clave)}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="campo__nota">
          La fila es el momento en que se mira; la columna, el momento de la tarea o el hábito. La diagonal es el bono
          de hacerlo cuando toca.
        </p>
      </div>
      <div className="campo">
        <button
          type="button"
          className="boton"
          disabled={igualAFabrica}
          onClick={() => onCambiar({ ...algoritmo, ...tablaDeFabrica() })}
        >
          Volver a la tabla de siempre
        </button>
      </div>
    </>
  );
}
