/* Tamaño de una caja: qué es el tamaño de fábrica, cómo se lleva a píxeles y
 * cómo se escribe en la caja. El de fábrica no se guarda ni se duplica como
 * número: es un token de la hoja (`--ancho`, `--alto-caja`, `--ancho-cajas`,
 * `--alto-cajas`, `--alto-cajas-max`), y aquí solo se traduce a píxeles para el
 * imán y para el tope del arrastre.
 *
 * En el carril el de fábrica es el mínimo del asa: una caja nueva abre del
 * tamaño más pequeño. El tope del alto es otro token, porque crecer sí se puede. */
import { ALTO_CAJA_MINIMO, ANCHO_CAJA_MINIMO, type TamanoCaja } from '../logica/preferencias';

/** Imán al soltar cerca del tamaño de fábrica: por debajo de esto, la caja
 *  encaja exacta en el tamaño por defecto. Es la «asistencia» para volver. */
export const IMAN_DEFECTO = 24;

/** Un tamaño de la hoja (`32rem`, `80dvh`, `400px`) llevado a píxeles de la
 *  ventana actual. Se recalcula en cada gesto: `dvh` depende del alto visible. */
export function aPixeles(valor: string): number {
  const numero = Number.parseFloat(valor);
  if (!Number.isFinite(numero)) return 0;
  if (valor.endsWith('rem')) return numero * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  if (valor.endsWith('dvh') || valor.endsWith('vh')) return (numero * window.innerHeight) / 100;
  return numero;
}

/** Los dos lados de fábrica de una caja, en píxeles de ahora, y hasta dónde
 *  puede crecer el alto. En el carril el de fábrica es el mínimo del asa (la
 *  caja nueva abre pequeña) y el tope es el suyo, más alto que el de una caja
 *  suelta porque el carril lleva su propio aire arriba y abajo. */
export function tamanoDefecto(caja: HTMLElement): { ancho: number; alto: number; altoTope: number } {
  const estilo = getComputedStyle(caja);
  const enCarril = Boolean(caja.closest('.carril'));
  return {
    ancho: aPixeles(estilo.getPropertyValue(enCarril ? '--ancho-cajas' : '--ancho')),
    alto: aPixeles(estilo.getPropertyValue(enCarril ? '--alto-cajas' : '--alto-caja')),
    altoTope: aPixeles(estilo.getPropertyValue(enCarril ? '--alto-cajas-max' : '--alto-caja')),
  };
}

/** Deja un tamaño dentro de lo que se puede pedir: el alto llega hasta el tope
 *  y ninguno baja del suelo. `undefined` es «de fábrica». */
export function acotarTamano(
  tamano: TamanoCaja,
  defecto: { ancho: number; alto: number; altoTope?: number },
): TamanoCaja {
  const redondo = (valor: number | undefined, minimo: number, maximo: number) =>
    valor === undefined ? undefined : Math.min(maximo, Math.max(minimo, Math.round(valor)));
  const tope = Math.max(ALTO_CAJA_MINIMO, defecto.altoTope ?? defecto.alto);
  const acotado: TamanoCaja = {
    ancho: redondo(tamano.ancho, ANCHO_CAJA_MINIMO, Math.max(ANCHO_CAJA_MINIMO, defecto.ancho)),
    alto: redondo(tamano.alto, ALTO_CAJA_MINIMO, tope),
  };
  // Un tamaño igual al de fábrica es no tener tamaño: así «volver al defecto»
  // no deja una entrada guardada que diga lo mismo con otro número.
  if (acotado.ancho === Math.round(defecto.ancho)) delete acotado.ancho;
  if (acotado.alto === Math.round(defecto.alto)) delete acotado.alto;
  return acotado;
}

/* El ancho solo tiene suelo y el de la ventana; el alto tiene además el tope de
 * fábrica. Los dos viajan como variables propias (`--*-usuario`) para no pisar
 * los tokens de la hoja, que siguen siendo el valor de fábrica. Cada una se
 * escribe como clave literal en el `style` de la caja: así el objeto solo
 * define custom properties. */
export const anchoUsuario = (tamano?: TamanoCaja) =>
  tamano?.ancho !== undefined ? `${tamano.ancho}px` : undefined;
export const altoUsuario = (tamano?: TamanoCaja) =>
  tamano?.alto !== undefined ? `${tamano.alto}px` : undefined;
