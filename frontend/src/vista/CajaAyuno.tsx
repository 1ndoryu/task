/* Caja «Ayuno», la del plugin. Toma del legacy lo que funcionaba —el anillo de
 * progreso, las duraciones de un toque, la hora de la última comida y el
 * historial corto— y lo pinta con la vista nueva: tinta sobre papel, sin
 * tarjetas ni sombras.
 *
 * El anillo lleva un play/stop: el play arranca y el stop termina, como el
 * legacy, con el modal de finalizar para corregir las horas. Un tramo de menos
 * de 14 h no se guarda: se descarta solo.
 *
 * El reloj es un intervalo de un segundo mientras la sesión vive; apagado no
 * consume nada. El estado no se guarda aquí: viaja por `onCambiar` hasta las
 * preferencias, que ya se respaldan en el servidor. */
import { useEffect, useState, type ReactNode } from 'react';
import {
  AYUNO_POR_DEFECTO,
  borrarSesion,
  cambiarObjetivo,
  corregirSesion,
  descartar,
  duracionEnPalabras,
  DURACIONES,
  DURACION_POR_DEFECTO,
  iniciar,
  leerEstadoAyuno,
  progreso,
  terminar,
  type EstadoAyuno,
} from '../logica/ayuno';
import type { TamanoCaja } from '../logica/preferencias';
import { CarcasaCaja } from './CarcasaCaja';
import { IconoPlay, IconoStop } from './Iconos';
import { Menu } from './Menu';
import { IconoBorrar, IconoEditar } from './MenuOpciones';
import { ModalAyuno } from './ModalAyuno';
import { ModalInicioAyuno } from './ModalInicioAyuno';
import { ModalNumero } from './ModalNumero';

/** Radio del anillo en unidades del `viewBox`, y su perímetro. */
const RADIO = 44;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;
/** Cuántas sesiones se pintan de entrada y cuántas añade cada «Ver más»: en
 *  una caja del mínimo solo caben cuatro o cinco, y pintar sesenta filas que
 *  no se ven es trabajo tirado en cada segundo del reloj. */
const HISTORIAL_VISIBLE = 5;

/** Qué sesión tiene abierto el modal: la de marcha o una del historial. */
type Editando = { tipo: 'activa' } | { tipo: 'historial'; indice: number };

interface Props {
  idPanel: string;
  /** Estado guardado del plugin, ya saneado por quien lo lee. */
  estado: EstadoAyuno;
  onCambiar: (estado: EstadoAyuno) => void;
  /** El título de la caja, ya pintado por la vista (ver `TituloPanel`). */
  titulo: ReactNode;
  tamano?: TamanoCaja;
  onTamano?: (tamano: TamanoCaja | undefined) => void;
  minimizada?: boolean;
  botonMinimizar?: ReactNode;
  /** La caja del carril se pinta con menú de panel; el plugin no lo tiene. */
  onContexto?: (punto: { x: number; y: number }) => void;
}

export function CajaAyuno({
  idPanel,
  estado,
  onCambiar,
  titulo,
  tamano,
  onTamano,
  minimizada,
  botonMinimizar,
  onContexto,
}: Props) {
  const [ahora, setAhora] = useState(() => Date.now());
  const [horasManuales, setHorasManuales] = useState(false);
  // Objetivo elegido mientras no hay sesión: es de la vista, no un ajuste que
  // haya que guardar, y arranca el play sin pasar por las preferencias.
  const [horasElegidas, setHorasElegidas] = useState<number | null>(null);
  const [editando, setEditando] = useState<Editando | null>(null);
  // El play no arranca en seco: abre la hora de la última comida, que puede
  // haber sido horas antes. De ahí sale el inicio real de la sesión.
  const [eligiendoInicio, setEligiendoInicio] = useState(false);
  // Menú del historial: el índice que lo abrió y el punto del clic derecho.
  const [menu, setMenu] = useState<{ indice: number; x: number; y: number } | null>(null);
  // Cuántas sesiones del historial se ven: crece de cinco en cinco. Vuelve a
  // cinco al recargar, como cualquier lista larga dentro de una caja.
  const [visibles, setVisibles] = useState(HISTORIAL_VISIBLE);
  const activa = estado.activa;

  // Un solo intervalo mientras hay sesión: el anillo y el reloj avanzan solos y
  // al parar no queda un temporizador vivo.
  useEffect(() => {
    if (!activa) return;
    const reloj = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(reloj);
  }, [activa]);

  const objetivoHoras = activa
    ? Math.round(activa.objetivoMs / 3_600_000)
    : (horasElegidas ?? DURACION_POR_DEFECTO);
  const avance = activa ? progreso(activa, ahora) : null;
  const cumplido = avance !== null && avance.fraccion >= 1;
  const sesionCorregida = editando?.tipo === 'historial' ? estado.historial[editando.indice] : undefined;

  return (
    <CarcasaCaja
      clases={['caja--ayuno']}
      idPanel={idPanel}
      tamano={tamano}
      onTamano={onTamano}
      minimizada={minimizada}
      etiqueta="Ayuno"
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
      <div className="ayuno">
        <div className="ayuno__anillo">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="ayuno__fondo" cx="50" cy="50" r={RADIO} />
            {/* El trazo arranca arriba y crece en el sentido del reloj. */}
            <circle
              className="ayuno__progreso"
              cx="50"
              cy="50"
              r={RADIO}
              strokeDasharray={CIRCUNFERENCIA}
              strokeDashoffset={CIRCUNFERENCIA * (1 - (avance?.fraccion ?? 0))}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className="ayuno__centro">
            {activa ? (
              <>
                <span className={`ayuno__tiempo${cumplido ? ' ayuno__tiempo--cumplido' : ''}`}>
                  {duracionEnPalabras(avance?.transcurridoMs ?? 0)}
                </span>
                <span className="ayuno__nota">
                  {cumplido
                    ? `objetivo de ${objetivoHoras} h cumplido`
                    : `faltan ${duracionEnPalabras(activa.objetivoMs - (avance?.transcurridoMs ?? 0))}`}
                </span>
              </>
            ) : (
              <>
                <span className="ayuno__tiempo">{objetivoHoras} h</span>
                <span className="ayuno__nota">objetivo</span>
              </>
            )}
            {/* La marcha vive dentro del anillo, bajo el objetivo: el play
                arranca y el stop termina (abre el modal de la sesión). */}
            <button
              type="button"
              className="ayuno__marcha"
              aria-label={activa ? 'Terminar el ayuno' : 'Empezar el ayuno'}
              title={activa ? 'Terminar' : 'Empezar'}
              onClick={() => {
                if (activa) setEditando({ tipo: 'activa' });
                else setEligiendoInicio(true);
              }}
            >
              {activa ? <IconoStop tam={10} /> : <IconoPlay tam={11} />}
            </button>
          </div>
        </div>

        <div className="ayuno__acciones">
          <div className="ayuno__duraciones" role="radiogroup" aria-label="Objetivo en horas">
            {DURACIONES.map((horas) => (
              <button
                key={horas}
                type="button"
                role="radio"
                aria-checked={objetivoHoras === horas}
                className={`ayuno__duracion${objetivoHoras === horas ? ' ayuno__duracion--activa' : ''}`}
                // Parado, elegir horas solo prepara el objetivo que arranca el
                // play; en marcha, estira el de la sesión sin cortarla.
                onClick={() =>
                  activa ? onCambiar(cambiarObjetivo(estado, horas)) : setHorasElegidas(horas)
                }
              >
                {horas}h
              </button>
            ))}
            <button
              type="button"
              className="ayuno__duracion"
              aria-label="Otra duración"
              title="Otra duración"
              onClick={() => setHorasManuales(true)}
            >
              …
            </button>
          </div>
        </div>

        {estado.historial.length > 0 && (
          <div className="ayuno__historial">
            <p className="ayuno__subtitulo">Historial</p>
            <ul className="ayuno__sesiones">
              {estado.historial.slice(0, visibles).map((sesion, indice) => {
                const dia = new Date(sesion.fin).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace(/\./g, '');
                const hora = (ms: number) =>
                  new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
                return (
                  <li key={`${sesion.inicio}-${sesion.fin}`}>
                    <button
                      type="button"
                      className={`ayuno__sesion${sesion.completada ? ' ayuno__sesion--completada' : ''}`}
                      title={`${dia} · ${hora(sesion.inicio)}–${hora(sesion.fin)} · objetivo ${Math.round(sesion.objetivoMs / 3_600_000)} h · clic derecho para corregir o borrar`}
                      onContextMenu={(evento) => {
                        evento.preventDefault();
                        setMenu({ indice, x: evento.clientX, y: evento.clientY });
                      }}
                      onClick={() => setEditando({ tipo: 'historial', indice })}
                    >
                      <span className="ayuno__sesion-dia">{dia}</span>
                      <span className="ayuno__sesion-duracion">{duracionEnPalabras(sesion.duracionMs)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {estado.historial.length > visibles && (
              <button
                type="button"
                className="ayuno__ver-mas"
                onClick={() => setVisibles((n) => n + HISTORIAL_VISIBLE)}
              >
                Ver más
              </button>
            )}
          </div>
        )}
      </div>

      {/* El menú vive fuera del historial: dentro de un `overflow` se recortaría. */}
      <Menu
        etiqueta={null}
        titulo="Sesión del historial"
        items={[
          { id: 'corregir', etiqueta: 'Corregir las horas', accion: true, icono: <IconoEditar /> },
          { id: 'borrar', etiqueta: 'Borrar del historial', accion: true, peligro: true, icono: <IconoBorrar /> },
        ]}
        abierto={menu !== null}
        onAbierto={(abierto) => {
          if (!abierto) setMenu(null);
        }}
        enPunto={menu}
        onElegir={(id) => {
          if (!menu) return;
          if (id === 'corregir') setEditando({ tipo: 'historial', indice: menu.indice });
          else onCambiar(borrarSesion(estado, menu.indice));
        }}
      />

      {/* Terminar la sesión en curso: las dos horas se corrigen y, por debajo de
          las 14 h, el modal avisa de que no se guarda. */}
      {eligiendoInicio && !activa && (
        <ModalInicioAyuno
          objetivoMs={objetivoHoras * 3_600_000}
          onIniciar={(ultimaComida) => {
            onCambiar({ ...estado, activa: iniciar(objetivoHoras, ultimaComida) });
            setEligiendoInicio(false);
          }}
          onCerrar={() => setEligiendoInicio(false)}
        />
      )}

      {editando?.tipo === 'activa' && activa && (
        <ModalAyuno
          titulo="Terminar el ayuno"
          objetivoMs={activa.objetivoMs}
          inicio={activa.inicio}
          fin={Date.now()}
          onDescartar={() => {
            onCambiar(descartar(estado));
            setEditando(null);
          }}
          onGuardar={(inicio, fin) => {
            onCambiar(terminar(estado, fin, inicio));
            setEditando(null);
          }}
          onCerrar={() => setEditando(null)}
        />
      )}

      {sesionCorregida && (
        <ModalAyuno
          titulo="Corregir la sesión"
          objetivoMs={sesionCorregida.objetivoMs}
          inicio={sesionCorregida.inicio}
          fin={sesionCorregida.fin}
          onGuardar={(inicio, fin) => {
            if (editando?.tipo !== 'historial') return;
            onCambiar(corregirSesion(estado, editando.indice, inicio, fin));
            setEditando(null);
          }}
          onCerrar={() => setEditando(null)}
        />
      )}

      {horasManuales && (
        <ModalNumero
          titulo="Horas de ayuno"
          valor={objetivoHoras}
          minima={1}
          maxima={72}
          unidad="horas"
          muestra={(horas) => `${horas} h de objetivo`}
          onAceptar={(horas) => {
            // Parado, la duración elegida es la que usará el play; en marcha,
            // solo se estira el objetivo de la sesión en curso.
            if (activa) onCambiar(cambiarObjetivo(estado, horas));
            else setHorasElegidas(horas);
            setHorasManuales(false);
          }}
          onCerrar={() => setHorasManuales(false)}
        />
      )}
    </CarcasaCaja>
  );
}

/** El estado del plugin listo para usar: lo guardado, saneado, o el de fábrica. */
export function estadoDeAyuno(guardado: unknown): EstadoAyuno {
  return guardado === undefined ? AYUNO_POR_DEFECTO : leerEstadoAyuno(guardado);
}
