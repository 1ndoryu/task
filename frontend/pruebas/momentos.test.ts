/* «Cuándo es mejor hacer»: lectura, elección y peso de los momentos del día. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALGORITMO_DEFECTO, leerAlgoritmo } from '../src/logica/algoritmo.ts';
import { aplicarMomentos, distanciaMomentos, elegirMomento, leerMomentos, momentoDe, type Momento } from '../src/logica/momentos.ts';

test('el momento del día sale de la hora', () => {
  const a = (hora: number) => momentoDe(new Date(2026, 9, 26, hora), ALGORITMO_DEFECTO);
  assert.deepEqual([a(4), a(5), a(11), a(12), a(18), a(19), a(23), a(0)], [
    'noche', 'temprano', 'temprano', 'tarde', 'tarde', 'noche', 'noche', 'noche',
  ]);
});

test('las horas de cada momento se pueden cambiar', () => {
  const horas = { ...ALGORITMO_DEFECTO, horaTemprano: 6, horaTarde: 14, horaNoche: 21 };
  const a = (hora: number) => momentoDe(new Date(2026, 9, 26, hora), horas);
  assert.deepEqual([a(5), a(6), a(13), a(14), a(20), a(21), a(0)], [
    'noche', 'temprano', 'temprano', 'tarde', 'tarde', 'noche', 'noche',
  ]);
});

test('los escalones salen del algoritmo, no de números fijos', () => {
  const a = { ...ALGORITMO_DEFECTO, momAqui: 30, momVecino: 10, momLejano: -5 };
  assert.equal(aplicarMomentos(300, ['tarde'], 'tarde', a), 330);
  assert.equal(aplicarMomentos(-200, ['tarde'], 'tarde', a), -170);
  assert.equal(aplicarMomentos(300, ['temprano'], 'tarde', a), 310);
  assert.equal(aplicarMomentos(300, ['temprano'], 'noche', a), 295);
});

test('lo guardado del algoritmo se lee tolerante: lo roto vuelve a fábrica', () => {
  assert.deepEqual(leerAlgoritmo(undefined), ALGORITMO_DEFECTO);
  const leido = leerAlgoritmo({ urgUrgente: 700, priAlta: 'x', fecHoy: 99999, horaTemprano: 20 });
  assert.equal(leido.urgUrgente, 700);
  assert.equal(leido.priAlta, ALGORITMO_DEFECTO.priAlta);
  assert.equal(leido.fecHoy, 5000);
  // Horas fuera de orden: las tres vuelven a las de fábrica.
  assert.deepEqual([leido.horaTemprano, leido.horaTarde, leido.horaNoche], [5, 12, 19]);
});

test('lo guardado se lee tolerante: descarta lo desconocido y deja un solo momento', () => {
  assert.deepEqual(leerMomentos(['noche', 'x', 3, 'temprano', 'noche']), ['temprano']);
  assert.deepEqual(leerMomentos(['x', 3]), []);
  assert.deepEqual(leerMomentos(undefined), []);
});

test('elegir cambia el momento; pulsar el activo lo quita', () => {
  assert.deepEqual(elegirMomento('noche', 'temprano'), ['temprano']);
  assert.deepEqual(elegirMomento('noche', 'noche'), []);
  assert.deepEqual(elegirMomento(undefined, 'tarde'), ['tarde']);
});

test('en su momento suma más que el vecino, y el vecino más que el lejano', () => {
  assert.equal(aplicarMomentos(300, ['tarde'], 'tarde', ALGORITMO_DEFECTO), 1300);
  assert.equal(aplicarMomentos(300, ['tarde'], 'noche', ALGORITMO_DEFECTO), 800);
  assert.equal(aplicarMomentos(300, ['tarde'], 'temprano', ALGORITMO_DEFECTO), 800);
  assert.equal(aplicarMomentos(300, ['noche'], 'temprano', ALGORITMO_DEFECTO), 500);
  assert.equal(aplicarMomentos(300, undefined, 'tarde'), 300);
});

test('la distancia en el orden del día: temprano y noche quedan siempre a dos', () => {
  assert.equal(distanciaMomentos('temprano', 'temprano'), 0);
  assert.equal(distanciaMomentos('tarde', 'temprano'), 1);
  assert.equal(distanciaMomentos('noche', 'temprano'), 2);
  assert.equal(distanciaMomentos('temprano', 'noche'), 2);
  assert.equal(distanciaMomentos('tarde', 'noche'), 1);
  assert.equal(distanciaMomentos('noche', 'tarde'), 1);
});

test('si quedaron varios de antes, solo cuenta el primero del día', () => {
  assert.equal(aplicarMomentos(300, ['temprano', 'tarde'], 'temprano', ALGORITMO_DEFECTO), 1300);
  assert.equal(aplicarMomentos(300, ['temprano', 'tarde'], 'tarde', ALGORITMO_DEFECTO), 800);
});

test('un peso negativo también sube al acercarse su momento', () => {
  // Un hábito en racha (chill) de noche: de noche queda por encima de uno de
  // temprano, y de mañana no adelanta a los de la mañana.
  const peso = (m: Momento) => aplicarMomentos(-200, [m], 'noche', ALGORITMO_DEFECTO);
  assert.equal(peso('noche'), 800);
  assert.equal(peso('tarde'), 300);
  assert.equal(peso('temprano'), 0);
});

test('la tabla 10/5/2 se cumple en las tres horas', () => {
  const A = { ...ALGORITMO_DEFECTO, momAqui: 1000, momVecino: 500, momLejano: 200 };
  const tabla = (ahora: Momento) =>
    (['temprano', 'tarde', 'noche'] as Momento[]).map((m) => aplicarMomentos(0, [m], ahora, A));
  assert.deepEqual(tabla('temprano'), [1000, 500, 200]);
  assert.deepEqual(tabla('tarde'), [500, 1000, 500]);
  assert.deepEqual(tabla('noche'), [200, 500, 1000]);
});

test('elegir a mano cambia el momento que ordena, sin tocar el reloj', () => {
  const algoritmo = { horaTemprano: 6, horaTarde: 13, horaNoche: 19 };
  const reloj = new Date(2026, 10, 11, 10, 0);
  assert.equal(momentoDe(reloj, algoritmo), 'temprano');
  // La vista usa el elegido si lo hay; aquí el valor por defecto del reloj y el manual.
  const efectivo = (manual: Momento | null) => manual ?? momentoDe(reloj, algoritmo);
  assert.equal(efectivo(null), 'temprano');
  assert.equal(efectivo('noche'), 'noche');
});
