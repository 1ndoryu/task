/* Vista de la lista: tareas y hábitos en un solo flujo, dentro de una caja
 * con scroll propio. La cabecera lleva las pestañas y el orden; las pestañas
 * parten la lista por panel, y ambos tipos de fila tienen su marca de
 * completar, su menú y su configuración.
 * Con «separar grupos en cajas» cada panel pasa a ser una caja del carril: el
 * mismo contenido, pintado al lado en vez de por turnos.
 *
 * La vista no pregunta por grupos ni por notas: recorre `lista.paneles` y elige
 * qué pinta según `panel.tipo`. Un tipo nuevo es una rama más aquí y nada más.
 * Lo que no es reparto de paneles vive fuera: las ventanas abiertas en
 * `usarVista`, y la barra, los modales y el menú de caja en sus componentes. */
import { useEffect, type ReactNode } from 'react';
import { cerrarCaja } from '../logica/cajasActivas';
import { alternarMinimizada } from '../logica/minimizadas';
import type { Panel } from '../logica/paneles';
import type { TamanoCaja } from '../logica/preferencias';
import { accionesDeLista } from './accionesDeLista';
import { AccionesBarra } from './AccionesBarra';
import { BarraVentana } from './BarraVentana';
import { Carril } from './Carril';
import { ColumnasCarril } from './ColumnasCarril';
import { ContenidoPanel } from './ContenidoPanel';
import { MenuCaja } from './MenuCaja';
import { HilosDependencias } from './HilosDependencias';
import { Modales } from './Modales';
import { PastillaCronometro } from './PastillaCronometro';
import { ProveedorCronometro, TituloCronometro, usarCronometro } from './usarCronometro';
import { calcularRequisitos } from './requisitos';
import { iconoDePanel } from './Paneles';
import { Pestanas } from './Pestanas';

import { usarDiasReloj } from './usarDiasReloj';
import { usarLista } from './usarLista';
import { VIDRIO_INICIAL } from './ConfigVidrio';
import { Cristal } from './Cristal';
import { usarVista } from './usarVista';
import { usarAviso } from './usarAviso';

export function Lista() {
  // Parámetros del cristal de la barra y del panel de Cajas (ver Cristal.tsx).
  const vidrio = VIDRIO_INICIAL;
  const [aviso, avisar] = usarAviso();
  const lista = usarLista(avisar);
  // Los días de la pulsera se leen una vez y los comparten las dos cajas del
  // plugin: dos peticiones para el mismo dato sobrarían.
  const reloj = usarDiasReloj();

  /** Completa una fila por su identidad, como la pide la pastilla del
   *  cronómetro. Se busca la fila viva en los datos: la sesión guarda un id y
   *  un tipo, no una copia que podría estar vieja. Devuelve si se hizo, para
   *  que el reloj no se cierre con una fila que sigue pendiente. */
  const completarPorId = (tipo: 'tarea' | 'habito', id: number): boolean => {
    if (lista.estado.fase !== 'listo') return false;
    const datosVivos = lista.estado.datos;
    if (tipo === 'tarea') {
      const tarea = datosVivos.tareas.find((t) => t.id === id);
      return tarea ? lista.completar({ tipo: 'tarea', tarea }) : false;
    }
    const habito = datosVivos.habitos.find((h) => h.id === id);
    return habito ? lista.completar({ tipo: 'habito', habito }) : false;
  };
  // El cronómetro de la vista: uno solo por sesión, guardado en el equipo.
  const cronometro = usarCronometro(completarPorId);
  /** Envuelve la vista con el cronómetro y cuelga de él la pastilla del pie y
   *  el título de la ventana. Las dos van fuera de `main` porque son fijas (o
   *  invisibles) y así no cuentan para su reparto. */
  const conCronometro = (contenido: ReactNode) => (
    <ProveedorCronometro control={cronometro}>
      {contenido}
      <TituloCronometro />
      <PastillaCronometro />
    </ProveedorCronometro>
  );
  // Lo que no es dato de la lista: qué menú, modal o renombrado está abierto.
  const vista = usarVista({
    renombrarPanel: lista.renombrarPanel,
    cambiarGrupo: lista.cambiarGrupo,
    archivarNota: lista.archivarNota,
    archivarGrupo: lista.archivarGrupo,
    // El plegado se recuerda como un ajuste más; su lectura vive en `usarLista`.
    plegadasGuardadas: lista.preferencias.plegadas,
    cambiarPreferencias: lista.cambiarPreferencias,
    // Cerrar desde el menú es el mismo apagado del explorador: un solo cambio
    // de preferencias para los dos gestos.
    cerrarPanel: (panel: Panel) => {
      const cambio = cerrarCaja(panel, lista.todosPaneles, lista.preferencias);
      if (!cambio) return false;
      lista.cambiarPreferencias(cambio);
      return true;
    },
    // El recolector vive en el portátil; el front solo pide lanzarlo y espera.
    sincronizarReloj: reloj.sincronizar,
    avisar,
  });

  // El tema se escribe en `<html>` y no en un contenedor: así lo heredan el
  // `body`, el `<dialog>` —que se pinta en la capa superior, fuera del árbol—
  // y las barras de scroll. `color-scheme` va con él, en la hoja.
  const tema = lista.preferencias.tema;
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  /* [por que] En la app de escritorio la ventana no lleva decoración de
   * Windows: el fondo del marco arrastra la ventana y los botones de minimizar,
   * maximizar y cerrar los pinta la página. Tauri inyecta su API global en el
   * documento que carga desde el backend del equipo; en el navegador no existe
   * y aquí no cambia nada. */
  const escritorio = Boolean((globalThis as { __TAURI__?: { window?: unknown } }).__TAURI__?.window);

  if (lista.estado.fase === 'cargando') {
    return (
      <main className={`marco${escritorio ? ' marco--escritorio' : ''}`} data-tauri-drag-region>
        <BarraVentana />
        <div className="caja">
          {/* Centrado en la caja entera y con su pulso: es la única cosa viva
              mientras llega la lista. */}
          <p className="cargando" role="status">
            <span className="cargando__punto" />
            Cargando…
          </p>
        </div>
      </main>
    );
  }

  if (lista.estado.fase === 'error') {
    return (
      <main className={`marco${escritorio ? ' marco--escritorio' : ''}`} data-tauri-drag-region>
        <BarraVentana />
        <div className="caja">
          <p className="aviso aviso--error" role="alert">
            {lista.estado.mensaje}
          </p>
        </div>
      </main>
    );
  }

  const datos = lista.estado.datos;
  const proyectos = datos.proyectos;
  const { preferencias } = lista;
  // Grupos de verdad para el menú de la fila y el alta: sin «Tareas», sin
  // «Completados» y sin notas, que no son grupos que una fila pueda llevar.
  const grupos = lista.grupos;
  // Cuántas filas lleva cada grupo, para decirlo antes de borrarlo.
  const cuenta: Record<string, number> = {};
  for (const nombre of [...datos.tareas.map((t) => t.grupoEjecucion), ...datos.habitos.map((h) => h.grupoEjecucion)]) {
    if (nombre) cuenta[nombre] = (cuenta[nombre] ?? 0) + 1;
  }
  // Dos formas de la misma lista: por turnos (una caja) o todas al lado.
  const enCajas = preferencias.separarGrupos;
  const { acciones, guardarCambios } = accionesDeLista(lista, vista.setDependenciasDe);
  // Lo que espera a otra cosa: los hilos lo dibujan.
  const requisitos = calcularRequisitos(datos, lista.hoy);

  /** Crear una nota: en cajas, el carril la centra; en pestañas, se abre. Es
   *  lo mismo desde el botón de la barra en las dos formas de la vista. */
  // Una caja nueva no necesita tamaño guardado: en el carril ya abre en el
  // mínimo del asa, y en pestañas no hay tamaño que poner.
  const agregarGrupo = (nombre: string) => {
    lista.crearGrupo(nombre);
  };
  const agregarNota = async () => {
    const id = await lista.crearNota();
    if (!id) return;
    vista.setNotaNueva(id);
    if (!enCajas) lista.cambiarGrupo(id);
  };

  const accionesBarra = (
    <AccionesBarra
      enCajas={enCajas}
      orden={lista.orden}
      onOrden={lista.cambiarOrden}
      onNota={() => void agregarNota()}
      gruposAbiertos={vista.gruposAbiertos}
      onAbrirGrupos={() => vista.setGruposAbiertos(true)}
      preferencias={preferencias}
      onCambiar={lista.cambiarPreferencias}
      ajustesAbiertos={lista.ajustesAbiertos}
      onAbrirAjustes={lista.abrirAjustes}
      todosPaneles={lista.todosPaneles}
      vidrio={vidrio}
    />
  );

  const modales = (
    <Modales
      ajustesAbiertos={lista.ajustesAbiertos}
      preferencias={preferencias}
      onCambiar={lista.cambiarPreferencias}
      onAbrirAjustes={lista.abrirAjustes}
      gruposAbiertos={vista.gruposAbiertos}
      grupos={grupos}
      cuenta={cuenta}
      onCrearGrupo={agregarGrupo}
      onRenombrarGrupo={lista.renombrarGrupo}
      onBorrarGrupo={lista.borrarGrupo}
      onCerrarGrupos={() => vista.setGruposAbiertos(false)}
      editando={lista.editando}
      proyectos={proyectos}
      colores={preferencias.colores}
      onGuardar={guardarCambios}
      hoy={lista.hoy}
      onCompletar={lista.completar}
      onMarcarDia={lista.marcarDia}
      onOperarSubhabitos={lista.operarSubhabitos}
      onCerrarEdicion={() => lista.abrirEdicion(null)}
      dependenciasDe={vista.dependenciasDe}
      datos={datos}
      onAbrirDependencias={vista.setDependenciasDe}
      onDependencias={lista.dependencias}
      borrando={vista.borrando}
      onBorrarNota={() => vista.borrando && lista.borrarNota(vista.borrando.panel.id)}
      onBorrarPanelGrupo={(conFilas) => vista.borrando && lista.borrarGrupo(vista.borrando.panel.id, conFilas)}
      onCerrarBorrado={() => vista.setBorrando(null)}
    />
  );
  const hilos = <HilosDependencias hilos={requisitos.hilos} />;
  // Aviso de lo que falta antes de completar: abajo, sin tapar la lista.
  const toast = aviso && <p className="toast" role="status" aria-live="polite">{aviso}</p>;

  /** Lo que va dentro de una caja, según su tipo. Cada panel lo pinta
   *  `ContenidoPanel`; aquí solo se le pasan los datos y los ayudantes. */
  // Un tamaño igual al de fábrica sale de las preferencias: así la caja sigue
  // al tamaño de siempre si la ventana cambia. Lo usan todas las cajas, también
  // la de archivados.
  const cambiarTamano = (id: string, tamano: TamanoCaja | undefined) => {
    const tamanos = { ...preferencias.tamanos };
    if (tamano) tamanos[id] = tamano;
    else delete tamanos[id];
    lista.cambiarPreferencias({ tamanos });
  };

  const contenido = (panel: Panel) => (
    <ContenidoPanel
      panel={panel}
      datos={datos}
      preferencias={preferencias}
      grupos={grupos}
      acciones={acciones}
      ordenDe={lista.ordenDe}
      cambiarOrdenCaja={lista.cambiarOrdenCaja}
      crear={lista.crear}
      hoy={lista.hoy}
      momento={lista.momento}
      elegirMomento={lista.elegirMomento}
      saliendo={lista.saliendo}
      nota={lista.nota}
      diario={lista.diario}
      reloj={reloj}
      archivados={{
        grupos: lista.gruposArchivados,
        notas: lista.notasArchivadas,
        onDesarchivarGrupo: lista.desarchivarGrupo,
        onRecuperarNota: lista.recuperarNota,
      }}
      titulo={vista.titulo}
      contextoDe={vista.contextoDe}
      menuAbierto={vista.menuAbierto}
      onMenuAbierto={vista.setMenuAbierto}
      plegadas={vista.plegadas}
      onPlegar={vista.alternarPlegada}
      // Solo en el carril: es donde las cajas se ven de una en una y tienen
      // sitio para crecer. En la caja única el ancho lo manda la pantalla.
      pluginsEstado={preferencias.pluginsEstado}
      // El estado de un plugin viaja con las preferencias: un solo camino de
      // guardado (y de respaldo en el servidor) para todo lo de la vista.
      onPluginEstado={(id, estado) =>
        lista.cambiarPreferencias({ pluginsEstado: { ...preferencias.pluginsEstado, [id]: estado } })
      }
      redimensionable={enCajas}
      onTamano={cambiarTamano}
      onMinimizar={enCajas ? (id) => lista.cambiarPreferencias({ minimizadas: alternarMinimizada(preferencias.minimizadas, id) }) : undefined}
    />
  );

  // Modo cajas: una por panel, en fila. Cada una se pinta con su propio grupo o
  // su propio texto, así que la que se esté mirando no depende de la activa.
  if (enCajas) {
    // El carril centra columnas, no cajas: la nota nueva es la de su columna.
    const indiceNueva = vista.notaNueva ? lista.columnas.findIndex((c) => c.includes(vista.notaNueva ?? '')) : -1;
    return conCronometro(
      <main className={`marco marco--cajas${escritorio ? ' marco--escritorio' : ''}`} data-tauri-drag-region>
        <BarraVentana />
        {/* La pastilla flotante: cristal líquido o plana, según `CRISTAL_ACTIVO`. Su
         * posición va en CSS (`.barra--carril`), no en `style`. */}
        <Cristal className="barra--carril" vidrio={vidrio}>
          <div className="barra barra--carril-iconos">{accionesBarra}</div>
        </Cristal>
        <Carril
          etiqueta="Paneles en cajas"
          // La nota nueva se centra sola; después manda el gesto de quien mira.
          indiceActivo={indiceNueva >= 0 ? indiceNueva : undefined}
          onMover={lista.moverPanel}
          onSoltar={(movida, apilado) => {
            lista.soltarPanel(movida, apilado);
            // La nota ya está en su sitio: no vuelve a centrarse al soltar.
            vista.setNotaNueva(null);
          }}
          /* Toda caja se arrastra, también «Tareas», «Hábitos», «Aplazado» y
             «Completados»: ser de sistema solo quita renombrar y borrar. */
          fija={(pieza) => !lista.paneles.find((p) => p.id === (pieza.dataset.panel ?? null))?.mueve}
        >
          {/* Cada panel pinta su propia `section.caja`, la pieza que se arrastra;
              el carril mide las columnas que las agrupan. */}
          <ColumnasCarril columnas={lista.columnas} paneles={lista.paneles} contenido={contenido} />
        </Carril>
        {/* El menú de la caja se pinta aquí, fuera de su `section`: es la
            pieza que el carril arrastra y nada más. */}
        <MenuCaja
          menuPanel={vista.menuPanel}
          onCerrar={() => vista.setMenuPanel(null)}
          onAccion={(panel, accion) => vista.accionPanel(panel, accion, cuenta)}
        />
        {modales}
        {hilos}
        {toast}
      </main>,
    );
  }

  const activo = lista.paneles.find((p) => p.id === lista.grupo) ?? lista.paneles[0];
  const pestanasPaneles = lista.paneles.map((panel) => ({
    id: panel.id,
    etiqueta: (
      <span className={`pestana__cuerpo pestana__cuerpo--${panel.tipo}`}>
        {iconoDePanel(panel)}
        {vista.titulo(panel, 'pestana__titulo', 'doble')}
      </span>
    ),
  }));

  return conCronometro(
    <main className={`marco${escritorio ? ' marco--escritorio' : ''}`} data-tauri-drag-region>
      <BarraVentana />
      <section className="marco__unica" aria-label="Tareas y hábitos">
        {/* Las acciones vuelven donde estaban: sobre la esquina derecha de la
            caja, sin ocupar altura. Los paneles cuelgan aparte, a la izquierda. */}
        <div className="barra barra--superior barra--acciones-suelta">{accionesBarra}</div>
        {/* Los paneles, al costado de la caja: una columna a la izquierda con
            su nombre recortado, y la caja centrada con ellos. */}
        <header className="barra barra--costado barra--paneles">
          <Pestanas
            titulo="Panel de la lista"
            valor={lista.grupo}
            orientacion="costado"
            opciones={pestanasPaneles}
            onElegir={lista.cambiarGrupo}
            onMover={lista.moverPestana}
            esFija={(id) => !lista.paneles.find((p) => p.id === id)?.mueve}
            panelDe={(id) => lista.paneles.find((p) => p.id === id)}
            onAccion={(id, accion) => {
              const panel = lista.paneles.find((p) => p.id === id);
              if (panel) vista.accionPanel(panel, accion, cuenta);
            }}
            claseDe={(id) => {
              const tipo = lista.paneles.find((p) => p.id === id)?.tipo;
              return tipo ? `pestana--${tipo}` : undefined;
            }}
          />
        </header>
        {contenido(activo)}
        {/* El menú de la caja única: en las pestañas va dentro de su lista; en
            la caja, aquí, porque su `section` no es envoltorio del menú. */}
        <MenuCaja
          menuPanel={vista.menuPanel}
          onCerrar={() => vista.setMenuPanel(null)}
          onAccion={(panel, accion) => vista.accionPanel(panel, accion, cuenta)}
        />
      </section>
      {modales}
      {hilos}
      {toast}
    </main>,
  );
}
