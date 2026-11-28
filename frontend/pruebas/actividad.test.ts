/* Actividad: agrupación por día, semana y mes, ventana que se mueve y tope
 * atrás. Las fechas se construyen locales, como en la lógica. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  claveDelTramo,
  contarPorTramo,
  etiquetaDe,
  serieDe,
  topeAtras,
  tramosDe,
} from '../src/logica/actividad.ts';
import type { Dashboard } from '../src/logica/tipos.ts';

const hoy = '2026-11-28';

const datos = (fechasTareas: string[], fechasHabitos: string[]) =>
  ({
    tareas: fechasTareas.map((fecha, i) => ({ id: i, nombre: 't', configuracion: { fechaCompletado: fecha } })),
    habitos: fechasHabitos.map((fecha, i) => ({ id: i, nombre: 'h', historialCompletados: [fecha], subhabitos: [] })),
  }) as unknown as Dashboard;

test('la semana empieza el lunes y el mes el día 1', () => {
  // 2026-11-28 es sábado: su lunes es el 23.
  assert.equal(claveDelTramo('2026-11-28', 'semana'), '2026-11-23');
  assert.equal(claveDelTramo('2026-11-28', 'mes'), '2026-11-01');
  assert.equal(claveDelTramo('2026-11-28', 'dia'), '2026-11-28');
  // Domingo pertenece a la semana que empezó el lunes anterior.
  assert.equal(claveDelTramo('2026-11-29', 'semana'), '2026-11-23');
});

test('cuenta tareas y hábitos por separado, también subhábitos', () => {
  const d = {
    tareas: [{ configuracion: { fechaCompletado: '2026-11-28' } }],
    habitos: [
      { historialCompletados: ['2026-11-28'], subhabitos: [{ historialCompletados: ['2026-11-28'] }] },
    ],
  } as unknown as Dashboard;
  const cuenta = contarPorTramo(d, 'dia');
  assert.deepEqual(cuenta.get('2026-11-28'), { tareas: 1, habitos: 2 });
});

test('la serie rellena ceros y el día se corre día a día', () => {
  const d = datos(['2026-11-27'], []);
  const serie = serieDe(d, 'dia', hoy, 0);
  assert.equal(serie.length, 7);
  assert.equal(serie[serie.length - 1]?.fecha, '2026-11-28');
  assert.equal(serie[serie.length - 1]?.total, 0);
  assert.equal(serie[serie.length - 2]?.total, 1);

  // Un paso atrás mueve la ventana un solo día.
  const atras = serieDe(d, 'dia', hoy, -1);
  assert.equal(atras[atras.length - 1]?.fecha, '2026-11-27');
  assert.equal(atras[atras.length - 1]?.total, 1);
});

test('la semana se mueve de siete en siete y el mes por calendario', () => {
  const semanas = tramosDe('semana', hoy, 0);
  assert.equal(semanas.length, 12);
  assert.equal(semanas[semanas.length - 1], '2026-11-23');
  assert.equal(tramosDe('semana', hoy, -1).at(-1), '2026-11-16');

  const meses = tramosDe('mes', hoy, 0);
  assert.equal(meses.length, 6);
  assert.equal(meses[meses.length - 1], '2026-11-01');
  assert.equal(meses[0], '2026-06-01');
});

test('el tope atrás llega a lo más viejo completado', () => {
  const d = datos(['2026-11-28'], ['2026-11-20']);
  // Día: ocho días de diferencia.
  assert.equal(topeAtras(d, 'dia', hoy), 8);
  // Semana: la del 20 y la del 28 son la misma semana (lunes 16 vs 23) → una.
  assert.equal(topeAtras(d, 'semana', hoy), 1);
  // Sin historial no se arrastra al vacío.
  assert.equal(topeAtras(datos([], []), 'dia', hoy), 0);
});

test('las etiquetas son cortas y sin puntos', () => {
  assert.equal(etiquetaDe('2026-11-28', 'dia'), '28');
  assert.equal(etiquetaDe('2026-11-23', 'semana'), '23');
  assert.ok(!etiquetaDe('2026-11-01', 'mes').includes('.'));
});
