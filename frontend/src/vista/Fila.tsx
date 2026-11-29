/* Una fila de la lista, sea tarea o hábito: marca de completar, texto que abre
 * la configuración y racha. El menú de acciones se abre con el clic derecho en
 * la fila; no hay botón visible. Vive aparte de `Lista` para que cada archivo
 * tenga una sola responsabilidad.
 *
 * El cronómetro también vive aquí: el play de la propia fila, el reloj que
 * aparece cuando se está midiendo y el estado que hereda de la vista. */
import { useState } from 'react';
import { aplazadoHasta, aplazoEnHoras, fechaAplazo, HORAS_APLAZO, vueltaEnPalabras } from '../logica/aplazos';
import type { Explicacion } from '../logica/desglose';
import { sumarDias } from '../logica/fechas';
import { diaCorto, proximaRepeticion, rachaDe, type ConFrecuencia } from '../logica/frecuencia';
import type { ColoresNivel } from '../logica/preferencias';
import { leerMomentos } from '../logica/momentos';
import { cumplidoEnCiclo, hechoHoy, ultimoCompletadoDe } from '../logica/seleccion';
import type { Habito } from '../logica/tipos';
import { Calendario } from './Calendario';
import { GloboPeso } from './GloboPeso';
import { IconoDesplegar, IconoPausa, IconoPlay, IconoPlegar } from './Iconos';
import { IconoMomento } from './IconosMomento';
import { Menu } from './Menu';
import { ModalNumero } from './ModalNumero';
import { RelojFila } from './RelojFila';
import { opcionesFila, prioridadDe, type AccionesFila } from './accionesFila';
import { claveFila } from './tiposLista';
import type { Editando } from './usarLista';
import { usarCronometroDeVista } from './usarCronometro';

interface Props {
  fila: NonNullable<Editando>;
  /** Va colgada bajo su padre: se indenta y pierde el punto grande. */
  sub?: boolean;
  saliendo: boolean;
  acciones: AccionesFila;
  grupos: string[];
  /** La pestaña de completados: el menú no se abre, ahí no hay nada que hacer. */
  completados: boolean;
  /** Día de hoy: decide si un hábito está hecho y si sigue aplazado. */
  hoy: string;
  /** Paleta de la usuaria: el menú pinta el círculo de cada nivel. */
  colores: ColoresNivel;
  /** El menú abierto desde el clic derecho de esta fila, y dónde. */
  menuAbierto: { x: number; y: number } | null;
  onMenuAbierto: (punto: { x: number; y: number } | null) => void;
  /** Es la primera fila de la caja (o hija de ella): con «mostrar siempre la
   *  primera» se lee sin velo aunque haya privacidad. */
  primera?: boolean;
  /** Tiene hijos que se pueden plegar: se pinta la flecha de la derecha. */
  plegable?: boolean;
  /** Los hijos se ven; `false` los esconde `Caja`. */
  desplegada?: boolean;
  onPlegar?: () => void;
  /** Modo depuración: el peso de la fila y su desglose al pasar el ratón. */
  explicacion?: Explicacion | null;
  /** Con qué modo ordena la caja, para decirlo en el globo. */
  modoOrden?: 'inteligente' | 'manual' | 'fecha' | 'prioridad';
}

export function Fila({
  fila,
  sub = false,
  saliendo,
  acciones,
  grupos,
  colores,
  completados,
  hoy,
  menuAbierto,
  onMenuAbierto,
  primera = false,
  plegable = false,
  desplegada = true,
  onPlegar,
  explicacion = null,
  modoOrden = 'inteligente',
}: Props) {
  const [calendario, setCalendario] = useState<'aplazo' | 'limite' | null>(null);
  // El aplazo por horas a mano se elige aquí, con el mismo contador que la talla.
  const [horasAbiertas, setHorasAbiertas] = useState(false);
  // El cronómetro llega por contexto: la fila no sabe de qué caja cuelga.
  const cronometro = usarCronometroDeVista();
  const esTarea = fila.tipo === 'tarea';
  const esSub = fila.tipo === 'subhabito';
  // El subhábito se lee como un hábito: mismo punto de nivel, misma racha.
  // Lo único propio es que su historial vive en el payload del padre.
  const habito: ConFrecuencia | null = fila.tipo === 'habito' ? fila.habito : esSub ? fila.subhabito : null;
  // El aplazo solo existe en el padre: el subhábito no trae `pospuestoHasta`.
  const conAplazo: Habito | null = fila.tipo === 'habito' ? fila.habito : null;
  const nivel = prioridadDe(fila);
  // El momento configurado va como icono dentro del círculo; sin él, el círculo liso.
  const momentosGuardados = fila.tipo === 'tarea' ? fila.tarea.configuracion?.momentos : fila.tipo === 'habito' ? fila.habito.momentos : undefined;
  const [momento] = leerMomentos(momentosGuardados);
  const hecho = fila.tipo === 'tarea' ? fila.tarea.completado : habito !== null && hechoHoy(habito, hoy);
  // En «Completados» la marca la lleva lo cumplido en su ciclo, que no siempre
  // es hoy: uno de cada tres días hecho ayer está cumplido y hoy vuelve a tocar.
  const cumplido = completados && habito !== null && cumplidoEnCiclo(habito, hoy);
  const texto = fila.tipo === 'tarea' ? fila.tarea.texto : (habito?.nombre ?? '');
  // Se mide la tarea y el hábito, como en el legacy: el subhábito no tiene
  // fila propia y su id solo vale dentro del padre, así que su play sería el
  // de otra fila. Lo hecho ya no se mide, ni en completados.
  const medible = !completados && !hecho && !esSub && !!cronometro;
  const entidad = esTarea ? 'tarea' : 'habito';
  const entidadId = esTarea ? fila.tarea.id : fila.tipo === 'habito' ? fila.habito.id : 0;
  const midiendo = medible && !!cronometro?.mide(entidad, entidadId);
  // La racha se cuenta del historial: el `racha` del payload es del front viejo.
  const racha = habito !== null ? rachaDe(habito, hoy) : 0;
  // Lo ya hecho de un hábito no sale de la lista (solo se tacha), así que se
  // dice cuándo vuelve: sin eso, marcarlo parece no hacer nada. Un subhábito
  // no se aplaza por separado: hereda la vuelta de su padre, así que no dice nada.
  const vuelve = habito !== null && esSub === false && hecho ? proximaRepeticion(habito, hoy) : null;
  // Aplazado: lo que la fila dice en vez de «vuelve el …», que es lo mismo.
  // Fecha límite: solo la tarea la tiene.
  const limite = fila.tipo === 'tarea' ? (fila.tarea.configuracion?.fechaMaxima ?? null) : null;
  const aplazado = conAplazo !== null ? aplazadoHasta(conAplazo, hoy) : null;

  return (
    <li
      className={[
        'fila',
        esTarea ? 'fila--tarea' : esSub ? 'fila--subhabito' : 'fila--habito',
        sub && 'fila--sub',
        primera && 'fila--primera',
        `fila--nivel-${nivel}`,
        (hecho || cumplido) && 'fila--hecho',
        midiendo && 'fila--midiendo',
        saliendo && 'fila--saliendo',
      ]
        .filter(Boolean)
        .join(' ')}
      // Los hilos de dependencias buscan la marca de la fila por esta clave.
      data-fila={claveFila(fila)}
      // El arrastre de un subhábito lo limita a sus hermanos: mismo padre y
      // mismo nivel. Son sus únicos datos fuera de la clave.
      data-padre={esSub ? fila.padre.id : undefined}
      data-nivel={esSub ? nivel : undefined}
      data-id={esSub ? fila.subhabito.id : undefined}
      // Clic derecho: el menú de acciones, en el punto pulsado.
      onContextMenu={(evento) => {
        evento.preventDefault();
        if (!completados) onMenuAbierto({ x: evento.clientX, y: evento.clientY });
      }}
    >
      <button
        type="button"
        className="fila__marca"
        // Atributo y no clase: la hoja quita el relleno y pinta el icono solo si hay momento.
        data-momento={momento}
        aria-label={`Completar ${texto}`}
        title="Completar"
        onClick={() => {
          // Marcar por su propia marca también cierra el reloj, como el legacy:
          // una fila hecha no sigue sumando. Solo al marcar y solo si la marca
          // se aplicó (un requisito sin hacer la deja pendiente).
          // En «Completados» un hábito puede estar cumplido sin marca de hoy: se
          // quita el día que lo cumple, no se alterna el de hoy.
          const quitarDia = cumplido && !hecho ? ultimoCompletadoDe(habito as ConFrecuencia) : undefined;
          // Pulsar lo ya cumplido desmarca, aunque no haya marca de hoy que
          // alternar: si no, el clic en «Completados» volvía a marcar.
          const aplicada = acciones.completar(fila, quitarDia, cumplido && !hecho);
          if (aplicada && !hecho) cronometro?.cerrarSiMide(entidad, entidadId);
        }}
      >
        {momento && <IconoMomento momento={momento} />}
      </button>
      <button
        type="button"
        className="fila__texto"
        aria-label={`Configurar ${texto}`}
        title="Configurar"
        onClick={() => acciones.editar(fila)}
      >
        {texto}
      </button>
      {/* Modo depuración: los puntos que la ordenan, al lado del nombre. */}
      {explicacion && <GloboPeso explicacion={explicacion} modo={modoOrden} />}
      {midiendo && <RelojFila />}
      {aplazado !== null ? (
        // Sin «vuelve»: en la caja «Aplazado» el título ya lo dice, y cada
        // palabra de más le come ancho al nombre.
        <span className="fila__nota fila__nota--corta" title={`Vuelve ${vueltaEnPalabras(aplazado, hoy)}`}>
          {vueltaEnPalabras(aplazado, hoy)}
        </span>
      ) : (
        vuelve !== null && vuelve !== hoy && <span className="fila__nota">vuelve el {diaCorto(vuelve)}</span>
      )}
      {limite && !hecho && (
        <span className={`fila__nota${limite < hoy ? ' fila__nota--vencida' : ''}`}>vence el {diaCorto(limite)}</span>
      )}
      {racha > 1 && <span className="fila__nota">{racha} días</span>}
      {/* Play del cronómetro: va pegado a la izquierda de la flecha de plegar y
          no ocupa sitio hasta que la fila se mira (`cronometro.css`). */}
      {medible && (
        <button
          type="button"
          className="fila__play"
          data-midiendo={midiendo}
          aria-pressed={midiendo}
          aria-label={midiendo ? `Detener el cronómetro de ${texto}` : `Cronometrar ${texto}`}
          title={midiendo ? 'Detener el cronómetro' : 'Cronometrar'}
          onClick={() => {
            if (!cronometro) return;
            // Volver a pulsarla cierra sin completar, como el botón del legacy.
            if (midiendo) cronometro.cancelar();
            else cronometro.iniciar(entidad, entidadId, texto);
          }}
        >
          {midiendo ? <IconoPausa tam={11} /> : <IconoPlay tam={11} />}
        </button>
      )}
      {/* La flecha es del padre: dice cuántos hijos hay y los pliega. Va a la
          derecha, después de las notas, para no moverse con ellas. */}
      {plegable && (
        <button
          type="button"
          className="fila__plegar"
          aria-expanded={desplegada}
          aria-label={`${desplegada ? 'Ocultar' : 'Mostrar'} lo que cuelga de ${texto}`}
          title={desplegada ? 'Ocultar subtareas' : 'Mostrar subtareas'}
          onClick={() => onPlegar?.()}
        >
          {desplegada ? <IconoDesplegar /> : <IconoPlegar />}
        </button>
      )}
      {/* Sin disparador: el ancla es el punto del clic derecho. */}
      <Menu
        etiqueta={null}
        titulo={`Acciones de ${texto}`}
        items={opcionesFila(fila, grupos, colores, aplazado !== null, medible ? (midiendo ? 'midiendo' : 'detenido') : 'nada')}
        abierto={menuAbierto !== null}
        onAbierto={(abierto) => {
          if (!abierto) onMenuAbierto(null);
        }}
        enPunto={menuAbierto}
        onElegir={(id) => {
          if (id === 'editar') acciones.editar(fila);
          else if (id === 'cronometro') {
            if (!cronometro) return;
            if (midiendo) cronometro.cancelar();
            else cronometro.iniciar(entidad, entidadId, texto);
          } else if (id === 'borrar') acciones.borrar(fila);
          else if (id === 'dependencias') acciones.dependencias(fila);
          else if (id === 'aplazar-quitar') acciones.aplazar(fila, null);
          else if (id === 'aplazar-fecha') setCalendario('aplazo');
          else if (id === 'aplazar-horas') setHorasAbiertas(true);
          else if (id === 'fecha-elegir') setCalendario('limite');
          else if (id === 'fecha-quitar') acciones.fechaLimite(fila, null);
          else if (id.startsWith('aplazar-')) acciones.aplazar(fila, fechaAplazo(hoy, id.slice('aplazar-'.length)));
          else if (id === 'grupo-') acciones.mover(fila, null);
          else if (id.startsWith('grupo-')) acciones.mover(fila, id.slice('grupo-'.length));
          else acciones.prioridad(fila, id.replace('prioridad-', ''));
        }}
      />
      {calendario === 'aplazo' && (
        <Calendario
          titulo={`Aplazar ${texto}`}
          valor={aplazado}
          hoy={hoy}
          min={sumarDias(hoy, 1)}
          onElegir={(dia) => {
            acciones.aplazar(fila, dia);
            setCalendario(null);
          }}
          onCerrar={() => setCalendario(null)}
        />
      )}
      {horasAbiertas && (
        <ModalNumero
          titulo={`Aplazar ${texto}`}
          valor={2}
          minima={HORAS_APLAZO.minima}
          maxima={HORAS_APLAZO.maxima}
          unidad="horas"
          // Aquí sí hay ancho: dos puntos para que «29 · 09:00» se lea como la hora de vuelta.
          muestra={(horas) => `Vuelve el ${vueltaEnPalabras(aplazoEnHoras(horas), hoy, false)}`}
          onAceptar={(horas) => {
            acciones.aplazar(fila, aplazoEnHoras(horas));
            setHorasAbiertas(false);
          }}
          onCerrar={() => setHorasAbiertas(false)}
        />
      )}
      {calendario === 'limite' && (
        <Calendario
          titulo={`Fecha límite de ${texto}`}
          valor={limite}
          hoy={hoy}
          onElegir={(dia) => {
            acciones.fechaLimite(fila, dia);
            setCalendario(null);
          }}
          onCerrar={() => setCalendario(null)}
        />
      )}
    </li>
  );
}
