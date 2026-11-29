/* Días de la pulsera: la serie que se pinta, las barras y las cifras de la
 * caja. Lo que se comprueba es que un día sin sincronía no se confunda con un
 * día de cero, que las calorías sumen el total, que los tramos de semana y mes
 * agrupen como la caja «Actividad» y que las horas se lean bien. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  barrasDeCalorias,
  barrasDeSueno,
  etiquetaDia,
  horasEnTexto,
  hoyLocal,
  mediaDormida,
  serieDe,
  serieDeEscala,
  topeAtras,
  type DiaReloj,
} from '../src/logica/relojDias.ts';
import { tramosDe } from '../src/logica/actividad.ts';

const dia = (fecha: string, extra: Partial<DiaReloj> = {}): DiaReloj => ({
  fecha,
  dormidoMin: 0,
  kcalEjercicio: 0,
  kcalTotal: 0,
  pasos: 0,
  pulsoReposo: null,
  dispositivo: 'mi-band-6',
  ...extra,
});

test('la serie trae los días pedidos, del más viejo al más nuevo y sin huecos', () => {
  const serie = serieDe([dia('2026-11-29', { dormidoMin: 400 })], '2026-11-29', 3);
  assert.deepEqual(
    serie.map((d) => d.fecha),
    ['2026-11-27', '2026-11-28', '2026-11-29'],
  );
  assert.deepEqual(
    serie.map((d) => d.presente),
    [false, false, true],
  );
  // El día sin fila entra con ceros, pero marcado: la caja lo pinta hueco.
  assert.equal(serie[0]?.dormidoMin, 0);
  assert.equal(serie[0]?.presente, false);
});

test('la serie cruza el cambio de mes y de año sin saltarse días', () => {
  const finDeAnio = serieDe([], '2027-01-01', 3);
  assert.deepEqual(
    finDeAnio.map((d) => d.fecha),
    ['2026-12-30', '2026-12-31', '2027-01-01'],
  );
  const finDeMes = serieDe([], '2026-03-01', 3);
  assert.deepEqual(
    finDeMes.map((d) => d.fecha),
    ['2026-02-27', '2026-02-28', '2026-03-01'],
  );
});

test('una fila que no cae en la ventana no entra en la serie', () => {
  const serie = serieDe([dia('2026-01-01', { dormidoMin: 100 })], '2026-11-29', 2);
  assert.equal(serie.every((d) => !d.presente), true);
});

test('la ventana de día pinta siete tramos y las demás las de Actividad', () => {
  assert.equal(serieDeEscala([], 'dia', '2026-11-29').length, 7);
  assert.deepEqual(
    serieDeEscala([], 'semana', '2026-11-29').map((d) => d.fecha),
    tramosDe('semana', '2026-11-29'),
  );
  assert.deepEqual(
    serieDeEscala([], 'mes', '2026-11-29').map((d) => d.fecha),
    tramosDe('mes', '2026-11-29'),
  );
});

test('la semana suma sus días en un solo tramo y anota cuál tuvo dato', () => {
  // Sábado 28 y domingo 29 caen en la semana que abre el lunes 23.
  const serie = serieDeEscala(
    [dia('2026-11-23', { dormidoMin: 400 }), dia('2026-11-29', { dormidoMin: 500 })],
    'semana',
    '2026-11-29',
  );
  const semana = serie.find((d) => d.fecha === '2026-11-23');
  assert.equal(semana?.dormidoMin, 900);
  assert.equal(semana?.presente, true);
  // La semana anterior no trae días: se pinta hueca, no en cero con dato.
  const anterior = serie.find((d) => d.fecha === '2026-11-16');
  assert.equal(anterior?.presente, false);
});

test('el mes agrupa por calendario y no por ventana móvil', () => {
  const serie = serieDeEscala(
    [dia('2026-11-01', { kcalTotal: 2000 }), dia('2026-11-29', { kcalTotal: 1800 })],
    'mes',
    '2026-11-29',
  );
  const noviembre = serie.find((d) => d.fecha === '2026-11-01');
  assert.equal(noviembre?.kcalTotal, 3800);
  assert.equal(noviembre?.presente, true);
});

test('el desplazamiento retrocede tramos y se corta en el día más viejo', () => {
  const dias = [dia('2026-11-22'), dia('2026-11-29')];
  assert.equal(topeAtras(dias, 'dia', '2026-11-29'), 7);
  assert.equal(topeAtras([], 'dia', '2026-11-29'), 0);
  const atras = serieDeEscala(dias, 'dia', '2026-11-29', -7);
  assert.equal(atras[atras.length - 1]?.fecha, '2026-11-22');
});

test('las barras del sueño miden los minutos dormidos, una sola parte', () => {
  const serie = serieDe([dia('2026-11-29', { dormidoMin: 462 })], '2026-11-29', 1);
  const barras = barrasDeSueno(serie);
  assert.deepEqual(barras[0]?.partes, [{ valor: 462, clase: 'sueno' }]);
  assert.equal(barras[0]?.total, 462);
});

test('las calorías se parten en ejercicio y resto, y suman el total', () => {
  const serie = serieDe([dia('2026-11-29', { kcalEjercicio: 145.6, kcalTotal: 2100 })], '2026-11-29', 1);
  const barra = barrasDeCalorias(serie)[0]!;
  assert.equal(barra.partes.length, 2);
  assert.equal(barra.partes[0]?.clase, 'ejercicio');
  assert.equal(barra.partes[0]?.valor, 145.6);
  assert.equal(barra.partes[1]?.clase, 'resto');
  // La suma de las partes es el total: la barra no miente sobre lo gastado.
  assert.equal(barra.partes[0]!.valor + barra.partes[1]!.valor, barra.total);
  assert.equal(barra.total, 2100);
});

test('un ejercicio mayor que el total no rompe la barra: se recorta al total', () => {
  const serie = serieDe([dia('2026-11-29', { kcalEjercicio: 500, kcalTotal: 300 })], '2026-11-29', 1);
  const barra = barrasDeCalorias(serie)[0]!;
  assert.equal(barra.partes[0]?.valor, 300);
  assert.equal(barra.partes[1]?.valor, 0);
  assert.equal(barra.total, 300);
});

test('la media dormida cuenta solo los tramos con dato', () => {
  const serie = serieDe(
    [dia('2026-11-28', { dormidoMin: 480 }), dia('2026-11-29', { dormidoMin: 420 })],
    '2026-11-29',
    3,
  );
  assert.equal(mediaDormida(serie), 450);
  // Sin ninguna noche con dato no hay media que enseñar.
  assert.equal(mediaDormida(serieDe([], '2026-11-29', 3)), null);
});

test('un día con cero sueño no cuenta como noche dormida', () => {
  // 2026-11-28 traía kcal y pasos pero 0 min de sueño (la pulsera sin poner en
  // la muñeca): no es una noche de cero y no debe hundir la media ni el trazo.
  const serie = serieDe(
    [dia('2026-11-28', { kcalTotal: 1921.5, dormidoMin: 0 }), dia('2026-11-29', { dormidoMin: 502 })],
    '2026-11-29',
    2,
  );
  assert.equal(barrasDeSueno(serie)[0]?.presente, false);
  assert.equal(mediaDormida(serie), 502);
});

test('las horas se leen en horas y minutos, sin decimales', () => {
  assert.equal(horasEnTexto(0), '0 h');
  assert.equal(horasEnTexto(45), '45 min');
  assert.equal(horasEnTexto(60), '1 h');
  assert.equal(horasEnTexto(462), '7 h 42 min');
  assert.equal(horasEnTexto(605), '10 h 05 min');
});

test('la etiqueta del día lleva el mes solo cuando se pide', () => {
  assert.equal(etiquetaDia('2026-11-03', false), '3');
  assert.match(etiquetaDia('2026-11-03', true), /^3 \S+/);
});

test('hoy se calcula en la zona local, no en UTC', () => {
  // Un 1 de enero a las 00:30 locales en UTC+2 es todavía el 31 en UTC: la
  // fecha que se manda al servidor tiene que ser la local.
  const madrugada = new Date(2027, 0, 1, 0, 30);
  assert.equal(hoyLocal(madrugada), '2027-01-01');
});
