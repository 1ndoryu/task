/* Cuadrícula de actividad del hábito: columnas de semana que acaban hoy,
 * futuro sin casilla, etiquetas de mes sin amontonarse y fechas civiles (sin
 * desfase por zona horaria). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIRE_CASILLA,
  ANCHO_DIAS,
  cuadriculaDe,
  etiquetasDeMes,
  fechaDeCasilla,
  LADO_CASILLA,
  lunesDe,
  resumenCuadricula,
  SEMANAS_MAXIMAS,
  SEMANAS_VISIBLES,
  semanasQueCaben,
} from '../src/logica/cuadricula.ts';

/** Las fechas de una cuadrícula, columna a columna. */
const fechas = (columnas: ReturnType<typeof cuadriculaDe>) =>
  columnas.map((c) => c.dias.map((d) => d.fecha));

test('lunesDe lleva cualquier día de la semana a su lunes', () => {
  // 2026-11-28 es sábado; su semana empieza el lunes 23.
  assert.equal(lunesDe('2026-11-28'), '2026-11-23');
  assert.equal(lunesDe('2026-11-23'), '2026-11-23');
  // Domingo: su lunes es el de seis días antes, no el día siguiente.
  assert.equal(lunesDe('2026-11-29'), '2026-11-23');
});

test('la cuadrícula acaba en la semana de hoy y la fila de arriba es el lunes', () => {
  const columnas = cuadriculaDe([], [], '2026-11-28');
  assert.equal(columnas.length, SEMANAS_VISIBLES);
  // Primera columna: el lunes 13 semanas antes.
  assert.equal(columnas[0].dias[0].fecha, '2026-08-31');
  assert.equal(columnas[columnas.length - 1].dias[0].fecha, '2026-11-23');
  assert.equal(columnas[columnas.length - 1].dias[5].fecha, '2026-11-28');
});

test('el futuro no es una casilla: la última semana se queda corta', () => {
  const columnas = cuadriculaDe([], [], '2026-11-28');
  const ultima = columnas[columnas.length - 1].dias;
  // Sábado fue lo último: el domingo 29 aún no existe.
  assert.equal(ultima[5].fecha, '2026-11-28');
  assert.equal(ultima[6].fecha, null);
  assert.equal(resumenCuadricula(columnas).hechos, 0);
});

test('cada día marcado cae en su casilla, y ninguna fecha se pierde', () => {
  const columnas = cuadriculaDe(
    ['2026-11-28', '2026-11-23', '2026-09-01'],
    [],
    '2026-11-28',
  );
  const planas = columnas.flatMap((c) => c.dias);
  const buscado = (fecha: string) => planas.find((d) => d.fecha === fecha)?.hecho;
  assert.equal(buscado('2026-11-28'), true); // sábado, última semana
  assert.equal(buscado('2026-11-23'), true); // lunes, tercera por abajo
  assert.equal(buscado('2026-09-01'), true); // dos meses atrás, dentro
  assert.equal(buscado('2026-11-24'), false);
  assert.equal(resumenCuadricula(columnas).hechos, 3);
});

test('un marcado fuera de la ventana o con hora no rompe nada', () => {
  // Con hora se recorta al día; fuera de las 13 semanas, no entra en ninguna.
  const columnas = cuadriculaDe(['2026-11-28T22:10:00', '2025-01-01'], [], '2026-11-28');
  assert.equal(resumenCuadricula(columnas).hechos, 1);
});

test('pospuesto se cuenta aparte y no como cumplido', () => {
  const columnas = cuadriculaDe(['2026-11-27'], ['2026-11-26', '2026-11-25'], '2026-11-28');
  assert.deepEqual(resumenCuadricula(columnas), { hechos: 1, pospuestos: 2 });
});

test('un día cumplido gana a uno pospuesto de la misma fecha', () => {
  const columnas = cuadriculaDe(['2026-11-27'], ['2026-11-27'], '2026-11-28');
  const casilla = columnas.flatMap((c) => c.dias).find((d) => d.fecha === '2026-11-27');
  assert.equal(casilla?.hecho, true);
  assert.deepEqual(resumenCuadricula(columnas), { hechos: 1, pospuestos: 0 });
});

test('las etiquetas de mes no se pegan: la primera se cae si el mes dura menos de 3', () => {
  // Cuadrícula de tres columnas: 31 ago, 7 sep y 14 sep.
  const columnas = cuadriculaDe([], [], '2026-09-20', 3);
  const meses = etiquetasDeMes(cuadriculaDe([], [], '2026-09-20', 3)).map((c) => c.mes);
  // «ago» a una columna de «sep» se leería como una palabra sola: se quita.
  assert.deepEqual(meses, [null, 'sep', null]);
  assert.equal(columnas.length, 3);
});

test('la etiqueta de mes va en la columna que lo abre, no en todas', () => {
  const columnas = cuadriculaDe([], [], '2026-11-28');
  const conMes = columnas.map((c, i) => (c.mes ? i : -1)).filter((i) => i >= 0);
  // Hay menos etiquetas que meses tocados y ninguna seguida de otra.
  for (let i = 1; i < conMes.length; i += 1) assert.ok(conMes[i] - conMes[i - 1] >= 3);
  assert.ok(conMes.length >= 2);
});

test('la última etiqueta no se queda sola al borde', () => {
  // Con la ventana justo abierta en un mes, su etiqueta no entra si le quedan
  // menos de tres columnas.
  const columnas = etiquetasDeMes(cuadriculaDe([], [], '2026-11-01', 8));
  const ultima = columnas.map((c) => c.mes).filter((m) => m !== null).pop();
  assert.ok(ultima === 'oct' || ultima === 'nov');
  const posicion = columnas.map((c) => c.mes).lastIndexOf(ultima ?? '');
  assert.ok(columnas.length - posicion >= 3);
});

test('la fecha de la casilla se dice en palabras y en español', () => {
  assert.equal(fechaDeCasilla('2026-11-28'), 'sábado, 28 de noviembre');
  assert.equal(fechaDeCasilla('2026-03-02'), 'lunes, 2 de marzo');
});

test('caben más semanas cuanto más ancho, entre el trimestre y el año', () => {
  // Un modal estrecho no encoge la rejilla por debajo de las 13 semanas.
  assert.equal(semanasQueCaben(150), SEMANAS_VISIBLES);
  assert.equal(semanasQueCaben(10), SEMANAS_VISIBLES);
  // Un modal ancho no pasa de 53.
  assert.equal(semanasQueCaben(5000), SEMANAS_MAXIMAS);
  // Con el ancho del modal de verdad caben más que el mínimo.
  assert.ok(semanasQueCaben(374) > SEMANAS_VISIBLES);
  // Nunca bajan al ensancharse, y nunca salen de los topes.
  let anterior = 0;
  for (let ancho = 100; ancho <= 900; ancho += 10) {
    const semanas = semanasQueCaben(ancho);
    assert.ok(semanas >= anterior);
    assert.ok(semanas >= SEMANAS_VISIBLES && semanas <= SEMANAS_MAXIMAS);
    anterior = semanas;
  }
  // La cuenta nunca se pasa del ancho: si se pasara, el modal sacaría scroll.
  for (const ancho of [374, 430, 500, 620, 720]) {
    const semanas = semanasQueCaben(ancho);
    const usado = ANCHO_DIAS + semanas * LADO_CASILLA + (semanas + 1) * AIRE_CASILLA;
    assert.ok(usado <= ancho, `se pasa en ${ancho}: ${usado}`);
  }
});

test('la víspera de un día 1 no descoloca la columna de ese mes', () => {
  // 2026-03-01 es domingo: su columna empieza el lunes 23 de febrero, así que
  // la etiqueta de esa columna es «feb», y «mar» abre la siguiente.
  const columnas = cuadriculaDe([], [], '2026-03-10', 3);
  assert.deepEqual(
    columnas.map((c) => c.dias[0].fecha),
    ['2026-02-23', '2026-03-02', '2026-03-09'],
  );
  assert.deepEqual(columnas.map((c) => c.mes), [null, 'mar', null]);
});
