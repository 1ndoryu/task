/* Reloj de 24 h que se arrastra para elegir una hora, como el del legacy: la
 * aguja va de arriba a arriba y los marcadores de 6 en 6 horas dan la escala.
 * Se usa al empezar un ayuno y al corregir sus horas.
 *
 * Arriba, en el centro, el dígito se puede teclear: arrastrar da la hora fina y
 * el teclado la exacta, que son dos gestos para lo mismo. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ajustarAMinutos, anguloDe, horaEnTexto, minutosDesdePunto, MINUTOS_DIA } from '../logica/reloj';

interface Props {
  /** Minutos del día que marca el reloj (0–1439). */
  minutos: number;
  onCambiar: (minutos: number) => void;
  /** A qué minutos salta el arrastre; 1 para el minuto exacto. */
  paso?: number;
  /** Tamaño del dibujo en píxeles. */
  tamano?: number;
  /** Rótulo accesible del control. */
  etiqueta?: string;
}

export function Reloj24({ minutos, onCambiar, paso = 5, tamano = 168, etiqueta = 'Hora' }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  // Texto del dígito mientras se teclea: no manda hasta confirmar.
  const [texto, setTexto] = useState<string | null>(null);

  const centro = tamano / 2;
  const radio = centro - 10;
  const angulo = anguloDe(minutos);
  const rad = (angulo * Math.PI) / 180;
  const agujaX = centro + radio * Math.cos(rad);
  const agujaY = centro + radio * Math.sin(rad);

  /** Los minutos del puntero, ya ajustados al paso. Se mide contra el recuadro
   *  del SVG, no contra el dibujo: así vale con el tamaño que le dé la caja. */
  const minutosDelPunto = useCallback(
    (clientX: number, clientY: number) => {
      const nodo = svg.current;
      if (!nodo) return null;
      const caja = nodo.getBoundingClientRect();
      const dx = clientX - (caja.left + caja.width / 2);
      const dy = clientY - (caja.top + caja.height / 2);
      return ajustarAMinutos(minutosDesdePunto(dx, dy), paso);
    },
    [paso],
  );

  const empezar = (evento: React.PointerEvent<SVGSVGElement>) => {
    evento.preventDefault();
    evento.stopPropagation();
    // El puntero se captura en el SVG: el arrastre sigue fuera del círculo en
    // vez de cortarse al salirse, que es como se usa un reloj.
    evento.currentTarget.setPointerCapture(evento.pointerId);
    setArrastrando(true);
    const nuevos = minutosDelPunto(evento.clientX, evento.clientY);
    if (nuevos !== null) onCambiar(nuevos);
  };

  // Soltar cierra el arrastre aunque el puntero ya no sea del SVG.
  useEffect(() => {
    if (!arrastrando) return;
    const soltar = () => setArrastrando(false);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    return () => {
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
  }, [arrastrando]);

  // La hora no se selecciona sola: el modal se abre con el reloj listo y nadie
  // va a reescribir el campo. `showModal` del diálogo enfoca después de los
  // efectos de los hijos, así que se corrige detrás de un temporizador.
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => {
      const campo = input.current;
      if (campo && document.activeElement === campo) campo.blur();
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const confirmarTexto = () => {
    if (texto === null) return;
    const partes = texto.split(':');
    const h = Number(partes[0]);
    const m = Number(partes[1] ?? 0);
    if (Number.isInteger(h) && Number.isInteger(m) && h >= 0 && h < 24 && m >= 0 && m < 60) {
      onCambiar(h * 60 + m);
    }
    setTexto(null);
  };

  const marcadores = Array.from({ length: 24 }, (_, i) => {
    const radMarca = (((i / 24) * 360 - 90) * Math.PI) / 180;
    const principal = i % 6 === 0;
    const largo = principal ? 0.09 : 0.05;
    return { i, principal, radMarca, largo };
  });

  return (
    // `data-sin-arrastre`: el arrastre del carril mueve cajas y, sin esta marca,
    // tomaría el gesto del reloj y arrastraría la caja entera.
    <div className="reloj24" data-sin-arrastre>
      <div className="reloj24__caja">
        <div className="reloj24__digital" aria-hidden={texto !== null}>
          <input
            ref={input}
            className="reloj24__hora"
            type="text"
            inputMode="numeric"
            maxLength={5}
            value={texto ?? horaEnTexto(minutos)}
            aria-label={etiqueta}
            onFocus={(evento) => {
              setTexto(horaEnTexto(minutos));
              evento.currentTarget.select();
            }}
            onChange={(evento) => setTexto(evento.target.value)}
            onBlur={confirmarTexto}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter') evento.currentTarget.blur();
              if (evento.key === 'Escape') setTexto(null);
            }}
          />
        </div>
        <svg
          ref={svg}
          width={tamano}
          height={tamano}
          viewBox={`0 0 ${tamano} ${tamano}`}
          className={`reloj24__svg${arrastrando ? ' reloj24__svg--arrastrando' : ''}`}
          role="slider"
          tabIndex={0}
          aria-label={etiqueta}
          aria-valuemin={0}
          aria-valuemax={MINUTOS_DIA - 1}
          aria-valuenow={minutos}
          aria-valuetext={horaEnTexto(minutos)}
          onPointerDown={empezar}
          onPointerMove={(evento) => {
            if (!arrastrando) return;
            const nuevos = minutosDelPunto(evento.clientX, evento.clientY);
            if (nuevos !== null) onCambiar(nuevos);
          }}
          // El teclado mueve la hora sin arrastrar: flechas de 5 min, o de 1 h con Mayús.
          onKeyDown={(evento) => {
            const salto = evento.shiftKey ? 60 : 5;
            if (evento.key === 'ArrowRight' || evento.key === 'ArrowUp') {
              evento.preventDefault();
              onCambiar((minutos + salto) % MINUTOS_DIA);
            } else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowDown') {
              evento.preventDefault();
              onCambiar((minutos - salto + MINUTOS_DIA) % MINUTOS_DIA);
            }
          }}
        >
          <circle className="reloj24__fondo" cx={centro} cy={centro} r={radio} />
          {marcadores.map(({ i, principal, radMarca, largo }) => (
            <line
              key={i}
              className={`reloj24__marca${principal ? ' reloj24__marca--principal' : ''}`}
              x1={centro + radio * (1 - largo * 2) * Math.cos(radMarca)}
              y1={centro + radio * (1 - largo * 2) * Math.sin(radMarca)}
              x2={centro + radio * Math.cos(radMarca)}
              y2={centro + radio * Math.sin(radMarca)}
            />
          ))}
          <line className="reloj24__aguja" x1={centro} y1={centro} x2={agujaX} y2={agujaY} />
          <circle className="reloj24__punto" cx={agujaX} cy={agujaY} r={7} />
          <circle className="reloj24__centro" cx={centro} cy={centro} r={3} />
        </svg>
      </div>
    </div>
  );
}
