/* Los dos iconos de las cajas nuevas, con el mismo contrato que `Iconos.tsx`:
 * SVG dentro del componente, del tamaño de la pestaña que los lleva. */

interface PropsIcono {
  tam?: number;
}

/** Barras de alturas distintas: lo completado en el tiempo. */
export function IconoActividad({ tam = 12 }: PropsIcono) {
  return (
    <svg
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 19v-5M12 19V6M19 19v-9" />
    </svg>
  );
}

/** Un reloj dentro de un anillo abierto: el ayuno, tiempo que corre hasta el
 *  objetivo. */
export function IconoAyuno({ tam = 12 }: PropsIcono) {
  return (
    <svg
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20 12a8 8 0 1 1-4-6.9" />
      <path d="M12 8v4l3 2" />
    </svg>
  );
}
