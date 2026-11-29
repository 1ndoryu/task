/* Lo que el front le pide al backend sobre el reloj: leer los días ya
 * resumidos. Escribirlos no es cosa de la vista —de eso se encarga el
 * recolector del portátil, que es quien habla con la pulsera—, así que aquí
 * solo hay una lectura y su tipo.
 *
 * `pedir` ya resuelve la sesión por cookie; en invitado no hay servidor y la
 * llamada falla: el hook la trata como «sin datos», no como un error de la app. */
import { pedir } from './cliente';
import type { DiaReloj } from './relojDias';

/** Días que se piden de una vez. La caja pinta 14: pedir de más no cuesta y de
 *  menos dejaría el borde sin barras. */
export const DIAS_PEDIDOS = 30;

/** La ventana tal como la devuelve el servidor: los días y el «hoy» con el que
 *  la armó. `hoy` viaja desde el cliente al pedir y vuelve en la respuesta, así
 *  la caja usa la misma fecha que el servidor y no inventa una si no hay datos. */
export interface VentanaReloj {
  hoy: string;
  dias: DiaReloj[];
}

export async function leerDiasReloj(dias = DIAS_PEDIDOS): Promise<VentanaReloj> {
  const respuesta = await pedir<{ success: boolean; hoy: string; dias: DiaReloj[] }>(`/reloj?dias=${dias}`);
  return { hoy: respuesta.hoy, dias: respuesta.dias };
}
