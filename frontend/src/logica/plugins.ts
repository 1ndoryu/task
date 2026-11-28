/* Plugins de la vista: piezas opcionales que se encienden y se apagan sin que
 * la app tenga que recompilarse ni perder datos.
 *
 * Un plugin es un registro puro —id, nombre, nota y la caja que aporta—, no un
 * store. La decisión de cuáles están encendidos vive en las `Preferencias`, que
 * ya viajan al servidor: así un plugin encendido en un equipo se recompone en el
 * otro y sobrevive a una reinstalación sin código de sincronía propio. Apagar un
 * plugin solo quita su caja de la vista: su estado sigue guardado para cuando
 * vuelva.
 *
 * Sin imports de valor: este módulo se prueba con `node --test`. */
import type { TipoPanel } from './paneles';

/** Un plugin disponible. `caja` es el tipo de panel que aporta a la vista; un
 *  plugin sin caja sería invisible y no se registraría así. */
export interface Plugin {
  id: string;
  nombre: string;
  /** Una línea para Ajustes: qué hace y qué se pierde al apagarlo. */
  descripcion: string;
  /** Tipo de panel que aporta. Debe estar en `TipoPanel`. */
  caja: TipoPanel;
  /** Necesita una configuración propia para funcionar (p. ej. un hábito
   *  enlazado); la caja lo explica en vez de quedarse vacía. */
  requiereConfiguracion?: boolean;
}

/** El catálogo. Encender un plugin nuevo es añadir su registro aquí y su vista
 *  en `ContenidoPanel`. */
export const PLUGINS: Plugin[] = [
  {
    id: 'ayuno',
    nombre: 'Ayuno',
    descripcion:
      'Un temporizador de ayuno intermitente: objetivo de horas, progreso en anillo, historial y la opción de marcar un hábito al cumplirlo. Apagado, su historial se conserva.',
    caja: 'ayuno',
  },
];

/** Encendidos de fábrica: ninguno. Un plugin es una decisión, no una sorpresa. */
export const PLUGINS_POR_DEFECTO: string[] = [];

/** El plugin que aporta un tipo de caja, o `undefined` si no es de ninguno. */
export function pluginDeCaja(caja: TipoPanel): Plugin | undefined {
  return PLUGINS.find((plugin) => plugin.caja === caja);
}

/** ¿Sigue existiendo este plugin? Un id guardado de una versión con un plugin
 *  que ya no está no debe encender nada. */
export function pluginConocido(id: unknown): id is string {
  return typeof id === 'string' && PLUGINS.some((plugin) => plugin.id === id);
}

/** Lista guardada, sin duplicados y sin nombres que ya no existan. Se conserva
 *  el orden en que se encendieron: la primera encendida va delante en la vista. */
export function leerEncendidos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [...PLUGINS_POR_DEFECTO];
  const salida: string[] = [];
  for (const id of valor) if (pluginConocido(id) && !salida.includes(id)) salida.push(id);
  return salida;
}

/** Encender o apagar sin tocar el resto: el array nuevo es lo que se guarda. */
export function alternarEncendido(encendidos: readonly string[], id: string, valor: boolean): string[] {
  const resto = encendidos.filter((otro) => otro !== id);
  return valor && pluginConocido(id) ? [...resto, id] : resto;
}
