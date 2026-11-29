/* Lo que el front le pide al backend sobre el reloj: leer los días ya
 * resumidos. Escribirlos no es cosa de la vista —de eso se encarga el
 * recolector del portátil, que es quien habla con la pulsera—, así que aquí
 * solo hay una lectura y su tipo.
 *
 * `pedir` ya resuelve la sesión por cookie; en invitado no hay servidor y la
 * llamada falla: el hook la trata como «sin datos», no como un error de la app. */
import { pedir } from './cliente';
import { DIAS_PEDIDOS, type DiaReloj } from './relojDias';

export { DIAS_PEDIDOS };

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

/** Pide al backend que lance el recolector del portátil. La descarga del reloj
 *  tarda minutos, así que el servidor solo arranca el proceso y contesta: quien
 *  llama pregunta por su estado hasta que acaba. */
export async function sincronizarReloj(): Promise<{ enMarcha: boolean }> {
  return pedir<{ success: boolean; enMarcha: boolean }>('/reloj/sincronizar-ahora', { method: 'POST' });
}

/** ¿Sigue el recolector trabajando? Es la señal buena: comparar los valores de
 *  los días no sirve cuando la sincronía no trae nada nuevo (parece que no
 *  acabó nunca) ni cuando trae un día sin cambios visibles. */
export async function estadoSincroniaReloj(): Promise<boolean> {
  const respuesta = await pedir<{ success: boolean; enMarcha: boolean }>('/reloj/sincronizando');
  return respuesta.enMarcha;
}
