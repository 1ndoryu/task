/* Mutaciones de fila de la lista: alta, completar, mover de grupo y aplazar.
 * Comparten las mismas dependencias —los datos vivos, el estado, la escritura—
 * y no tocan paneles ni preferencias; viven aparte para que `usarLista` quede
 * como lo que es: el pegamento entre la carga, la disposición y estas acciones. */
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { hoyLogico } from '../logica/fechas';
import { anotarGrupos } from '../logica/grupos';
import { ordenesNuevos, ordenarSubhabitos, reordenarEntre } from '../logica/reordenar';
import { habitoDesdeSubhabito } from '../logica/subhabitos';
import { desmarcarHabito, editarHabito, marcarHabito } from '../logica/habitos';
import { fijarCompletado, fijarDiaHabito, fijarMarcaSubhabito } from '../logica/marcas';
import { importanciaDeHabito } from '../logica/importancia';
import { hechoHoy } from '../logica/seleccion';
import { mensajeFalta } from '../logica/dependencias';
import { faltaAntes } from './requisitos';
import { editarTarea } from '../logica/tareas';
import type { Dashboard, Habito, RefDependencia, Tarea } from '../logica/tipos';
import type { NuevaFila } from './NuevaFila';
import { claveFila, idNuevo, type Editando, type Estado } from './tiposLista';

interface Dependencias {
  /** Última foto de los datos: una acción tarde no trabaja sobre una copia vieja. */
  datosRef: { current: Dashboard };
  setEstado: Dispatch<SetStateAction<Estado>>;
  setGruposConocidos: Dispatch<SetStateAction<string[]>>;
  /** Filas saliendo tras completarse, para la animación de salida. */
  setSaliendo: Dispatch<SetStateAction<ReadonlySet<string>>>;
  escribirTarea: (id: number, cambiar: (tarea: Tarea) => Tarea) => Promise<void>;
  escribirHabito: (id: number, cambiar: (habito: Habito) => Habito) => Promise<void>;
  /** Aviso al usuario: aquí, lo que falta antes de poder completar una fila. */
  avisar: (texto: string) => void;
  hoy: string;
}

/** Las acciones que cambian una fila, ya atadas a sus dependencias. */
export function usarFilas(d: Dependencias) {
  const { datosRef, setEstado, setGruposConocidos, setSaliendo, escribirTarea, escribirHabito, avisar, hoy } = d;

  /** Recuerda el grupo de una fila, para que la pestaña no desaparezca al mover
   * la última fila. */
  const anotarGrupo = useCallback((nombre: string | null) => {
    if (!nombre) return;
    setGruposConocidos((previos) => {
      if (previos.includes(nombre)) return previos;
      anotarGrupos([nombre]);
      return [...previos, nombre];
    });
  }, []);

  const moverGrupo = useCallback(
    (fila: NonNullable<Editando>, destino: string | null) => {
      if (fila.tipo === 'tarea') void escribirTarea(fila.tarea.id, (t) => editarTarea(t, { texto: t.texto, grupoEjecucion: destino }));
      else if (fila.tipo === 'habito') void escribirHabito(fila.habito.id, (h) => editarHabito(h, { nombre: h.nombre, grupoEjecucion: destino }));
      // El subhábito manda el grupo de su padre: no tiene uno propio.
      else void escribirHabito(fila.padre.id, (h) => editarHabito(h, { nombre: h.nombre, grupoEjecucion: destino }));
      anotarGrupo(destino);
    },
    [escribirTarea, escribirHabito, anotarGrupo],
  );

  /** Alta: la fila aparece ya en la lista y se manda con el mismo PUT que un
   * cambio, porque el backend no tiene POST de creación (una fila con id
   * nuevo es un upsert). Si el envío falla, queda como pendiente. */
  const crear = useCallback(
    (nueva: NuevaFila) => {
      const id = idNuevo();
      const grupoNuevo = nueva.grupo;
      anotarGrupo(grupoNuevo);
      const previas = datosRef.current;
      // Va al final del grupo: el orden manual no se reescribe al dar de alta.
      const ordenAlta = Math.max(-1, ...previas.tareas.map((t) => t.orden ?? 0), ...previas.habitos.map((h) => h.orden ?? 0)) + 1;
      const fecha = hoyLogico();
      if (nueva.tipo === 'tarea') {
        const tarea: Tarea = {
          id,
          texto: nueva.texto,
          completado: false,
          prioridad: nueva.prioridad,
          urgencia: 'normal',
          orden: ordenAlta,
          grupoEjecucion: grupoNuevo,
          fechaCreacion: fecha,
          configuracion: {},
        };
        setEstado((previo) =>
          previo.fase === 'listo' ? { fase: 'listo', datos: { ...previo.datos, tareas: [...previo.datos.tareas, tarea] } } : previo,
        );
        datosRef.current = { ...previas, tareas: [...previas.tareas, tarea] };
        // Un alta va por la cola como cualquier cambio: sin versión, el servidor la crea o la acepta.
        void escribirTarea(id, (t) => t);
        return;
      }
      const habito: Habito = {
        id,
        nombre: nueva.texto,
        // El hábito guarda su escala como texto (`Muy Alta`), no como id.
        importancia: importanciaDeHabito(nueva.prioridad),
        orden: ordenAlta,
        grupoEjecucion: grupoNuevo,
        frecuencia: { ...nueva.frecuencia },
        historialCompletados: [],
        // El alta no es inactividad: el hábito empieza a contar hoy.
        fechaCreacion: fecha,
      };
      setEstado((previo) =>
        previo.fase === 'listo' ? { fase: 'listo', datos: { ...previo.datos, habitos: [...previo.datos.habitos, habito] } } : previo,
      );
      datosRef.current = { ...previas, habitos: [...previas.habitos, habito] };
      void escribirHabito(id, (h) => h);
    },
    [escribirTarea, escribirHabito, anotarGrupo],
  );

  /** Escribe un día concreto del historial: el payload (lo que pinta la lista y
   *  la cuadrícula) y la ruta del historial detallado, que es su propia vía.
   *  Desmarcar borra la fecha de completados y de pospuestos a la vez: el
   *  `DELETE` del servidor hace lo mismo y las dos copias tienen que coincidir. */
  const escribirDia = useCallback(
    (id: number, dia: string, hecho: boolean) => {
      void escribirHabito(id, (h) => fijarDiaHabito(h, dia, hecho));
      const peticion = hecho ? marcarHabito(id, dia, 'completado') : desmarcarHabito(id, dia);
      void peticion.catch(() => {
        /* Queda en memoria: la próxima carga lo trae del servidor. */
      });
    },
    [escribirHabito],
  );

  /** Marca o desmarca un día pasado desde la cuadrícula de actividad. No es
   *  `completar`: ahí el estado sale de hoy, y marcar un día anterior con hoy
   *  cumplido se leería como desmarcar. Devuelve si se hizo. */
  const marcarDia = useCallback(
    (fila: NonNullable<Editando>, dia: string, hecho: boolean): boolean => {
      if (fila.tipo !== 'habito') return false;
      // Un requisito sin hacer impide marcar; desmarcar siempre se puede.
      const faltan = hecho ? faltaAntes(datosRef.current, { tipo: 'habito', id: fila.habito.id }, hoy) : [];
      if (faltan.length) {
        avisar(mensajeFalta(datosRef.current, faltan));
        return false;
      }
      escribirDia(fila.habito.id, dia, hecho);
      return true;
    },
    [datosRef, avisar, hoy, escribirDia],
  );

  /** Marca o desmarca; devuelve si se hizo. Lo usa el cronómetro: si la fila
   *  no se pudo completar —le falta un requisito—, el reloj no se cierra. */
  const completar = useCallback(
    (fila: NonNullable<Editando>, quitarDia?: string, desmarcar?: boolean): boolean => {
      const clave = claveFila(fila);
      // El subhábito no tiene fila en el backend: la ruta de historial solo
      // existe para hábitos de verdad. Se marca dentro del payload del padre,
      // que es donde vive, con un solo PUT.
      if (fila.tipo === 'subhabito') {
        const { id: idSub } = fila.subhabito;
        // El estado destino sale de lo que se ve al clic: reaplicarlo tras un 409
        // no desmarca lo que otra pestaña ya marcó (`vista/colaEscritura.ts`).
        const quedaHecho = !(fila.subhabito.historialCompletados ?? []).includes(hoy);
        void escribirHabito(fila.padre.id, (h) => ({
          ...h,
          subhabitos: (h.subhabitos ?? []).map((s) => (s.id === idSub ? fijarMarcaSubhabito(s, quedaHecho, hoy) : s)),
        }));
        return true;
      }
      const quedaHecha =
        fila.tipo === 'tarea' ? !fila.tarea.completado : desmarcar ? false : !hechoHoy(fila.habito, hoy);
      // Un requisito sin hacer impide completar; desmarcar siempre se puede. La fila ya muestra el «antes: …».
      const ref: RefDependencia = fila.tipo === 'tarea' ? { tipo: 'tarea', id: fila.tarea.id } : { tipo: 'habito', id: fila.habito.id };
      const faltan = quedaHecha ? faltaAntes(datosRef.current, ref, hoy) : [];
      if (faltan.length) {
        avisar(mensajeFalta(datosRef.current, faltan));
        return false;
      }
      // Solo sale de la lista la tarea: el hábito se queda todo el día, tachado,
      // así que animarle la salida sería un parpadeo sin efecto.
      if (quedaHecha && fila.tipo === 'tarea') {
        // Se queda en pantalla el tiempo de la animación y luego se retira.
        setSaliendo((previo) => new Set(previo).add(clave));
        window.setTimeout(() => {
          setSaliendo((previo) => {
            const resto = new Set(previo);
            resto.delete(clave);
            return resto;
          });
        }, 320);
      }
      if (fila.tipo === 'tarea') {
        void escribirTarea(fila.tarea.id, (t) => fijarCompletado(t, quedaHecha, hoy));
        return true;
      }
      // El hábito marca el día de hoy en su historial, no el campo `completado`.
      // Un `quitarDia` llega desde «Completados»: ahí la marca visible puede ser
      // de ayer y hay que quitar esa, no la de hoy.
      // El historial es su propia ruta; el cambio del payload no lo escribe.
      escribirDia(fila.habito.id, quitarDia ?? hoy, quedaHecha);
      return true;
    },
    [escribirTarea, escribirHabito, escribirDia, avisar, hoy],
  );

  /** Aplazar escribe las dos mitades que el legacy dejó: la fecha de vuelta en
   * el payload y el día de hoy en el historial de pospuestos. La fila sale de
   * su pestaña en el acto —`seleccionar` mira `pospuestoHasta`— y aparece en la
   * caja «Aplazado». Quitarlo deshace las dos. */
  const aplazar = useCallback(
    (fila: NonNullable<Editando>, hasta: string | null) => {
      if (fila.tipo !== 'habito') return;
      const id = fila.habito.id;
      void escribirHabito(id, (h) => {
        const historial = new Set(h.historialPospuestos ?? []);
        if (hasta === null) historial.delete(hoy);
        else historial.add(hoy);
        const base: Habito = { ...h, historialPospuestos: [...historial].sort() };
        // El campo se borra del payload al quitarlo: dejarlo vacío no es lo
        // mismo que no tenerlo, y el legacy interpreta la ausencia.
        if (hasta === null) delete base.pospuestoHasta;
        else base.pospuestoHasta = hasta;
        return base;
      });
      // El historial detallado es su propia ruta; el payload no lo escribe.
      const peticion = hasta === null ? desmarcarHabito(id, hoy) : marcarHabito(id, hoy, 'pospuesto');
      void peticion.catch(() => {
        /* Queda en memoria: la próxima carga lo trae del servidor. */
      });
    },
    [escribirHabito, hoy],
  );

  /** Orden manual: `filas` ya viene en su orden nuevo. Reparte entre ellas los
   * mismos números de `orden` que tenían (tareas y hábitos comparten espacio) y
   * solo escribe a las que cambian de número. */
  const reordenar = useCallback(
    (filas: NonNullable<Editando>[]) => {
      const propias = filas.flatMap((f) => (f.tipo === 'tarea' || f.tipo === 'habito' ? [f] : []));
      const { tareas, habitos } = datosRef.current;
      const actuales = propias.map((f) =>
        f.tipo === 'tarea' ? (tareas.find((t) => t.id === f.tarea.id)?.orden ?? 0) : (habitos.find((h) => h.id === f.habito.id)?.orden ?? 0),
      );
      const nuevos = ordenesNuevos(actuales);
      propias.forEach((f, i) => {
        if (nuevos[i] === actuales[i]) return;
        if (f.tipo === 'tarea') void escribirTarea(f.tarea.id, (t) => ({ ...t, orden: nuevos[i] }));
        else void escribirHabito(f.habito.id, (h) => ({ ...h, orden: nuevos[i] }));
      });
    },
    [escribirTarea, escribirHabito],
  );
  /** Orden manual de los subhábitos: viven en el payload del padre, así que el
   *  orden nuevo se escribe ahí. `reordenarEntre` deja quietos a los que no
   *  estaban en pantalla (pausados o ya hechos); los que sí venían viajan en el
   *  orden que dejó el gesto, siempre dentro de su nivel. */
  const reordenarSubs = useCallback(
    (padreId: number, ids: number[]) => {
      void escribirHabito(padreId, (h) => {
        // La lista guardada se ordena por nivel antes de tocar nada: lo que
        // escribe el gesto es el orden dentro de un nivel, y así no queda un
        // array con los niveles mezclados.
        const porNivel = ordenarSubhabitos(h.subhabitos ?? []);
        return { ...h, subhabitos: reordenarEntre(porNivel, ids) };
      });
    },
    [escribirHabito],
  );
  /** Lo que debe hacerse antes de una fila: va en su payload, así que viaja con
   * el mismo PUT que cualquier cambio. Vacío borra el campo, no lo deja en `[]`. */
  const separarSubhabitos = useCallback(
    (fila: NonNullable<Editando>) => {
      if (fila.tipo !== 'habito') return;
      const padre = datosRef.current.habitos.find((h) => h.id === fila.habito.id);
      if (!padre) return;
      const hijos = padre.subhabitos ?? [];
      if (!hijos.length) return;
      const nuevos = hijos.map((sub) => habitoDesdeSubhabito(padre, sub, idNuevo()));
      const previas = datosRef.current;
      setEstado((previo) =>
        previo.fase === 'listo'
          ? { fase: 'listo', datos: { ...previo.datos, habitos: [...previo.datos.habitos, ...nuevos] } }
          : previo,
      );
      datosRef.current = { ...previas, habitos: [...previas.habitos, ...nuevos] };
      // El subhábito no tiene fila en el backend: cada nuevo estrena la suya
      // con el PUT de alta. Salen primero, para que un fallo no deje al hijo
      // sin padre; el padre los pierde cuando ya existen como hábitos.
      nuevos.forEach((nuevo) => void escribirHabito(nuevo.id, (h) => h));
      void escribirHabito(padre.id, (h) => {
        const { subhabitos: _separados, ...resto } = h;
        return resto;
      });
    },
    [datosRef, setEstado, escribirHabito],
  );

  const dependencias = useCallback(
    (objetivo: RefDependencia, lista: RefDependencia[]) => {
      const poner = <T extends { dependencias?: RefDependencia[] }>(fila: T): T => {
        const { dependencias: _previas, ...resto } = fila;
        return (lista.length ? { ...resto, dependencias: lista } : resto) as T;
      };
      if (objetivo.tipo === 'tarea') void escribirTarea(objetivo.id, poner);
      else void escribirHabito(objetivo.id, poner);
    },
    [escribirTarea, escribirHabito],
  );
  return { anotarGrupo, moverGrupo, crear, completar, marcarDia, aplazar, reordenar, reordenarSubs, separarSubhabitos, dependencias };
}
