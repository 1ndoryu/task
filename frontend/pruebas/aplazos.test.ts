/* Aplazos: por horas contra el reloj, por días contra el calendario y la
 * vuelta en palabras para la fila. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  APLAZOS,
  aplazadoHasta,
  aplazoEnHoras,
  fechaAplazo,
  horaAplazo,
  marcaDeTiempo,
  proximoVencimiento,
  tieneHora,
  vueltaEnPalabras,
} from '../src/logica/aplazos.ts';
import type { Habito } from '../src/logica/tipos.ts';

const ahora = new Date(2026, 10, 28, 10, 0);
const habito = (pospuestoHasta?: string) => ({ id: 1, nombre: 'x', pospuestoHasta }) as Habito;

test('el menú va de 2 horas a 1 mes, en ese orden', () => {
  assert.deepEqual(
    APLAZOS.map((a) => a.etiqueta),
    ['2 horas', '4 horas', '8 horas', '1 día', '2 días', '7 días', '1 mes'],
  );
});

test('2 horas desde las 10:00 vuelve a las 12:00 del mismo día', () => {
  assert.equal(fechaAplazo('2026-11-28', '2h', ahora), '2026-11-28T12:00');
});

test('8 horas cruza la medianoche al día siguiente', () => {
  const tarde = new Date(2026, 10, 28, 20, 30);
  assert.equal(fechaAplazo('2026-11-28', '8h', tarde), '2026-11-29T04:30');
});

test('por días se guarda la fecha sola, como el legacy', () => {
  assert.equal(fechaAplazo('2026-11-28', '1d', ahora), '2026-11-29');
  assert.equal(fechaAplazo('2026-11-28', '7d', ahora), '2026-12-05');
});

test('un mes es de calendario y cruza el cambio de año', () => {
  assert.equal(fechaAplazo('2026-12-15', '1mes', ahora), '2027-01-15');
});

test('marcaDeTiempo no lleva segundos', () => {
  assert.equal(marcaDeTiempo(new Date(2026, 10, 28, 9, 5, 42)), '2026-11-28T09:05');
});

test('un aplazo con hora se compara contra el reloj, no contra el día', () => {
  // Vence a las 12:00: a las 11:59 sigue aplazado y a las 12:00 ya no.
  assert.equal(aplazadoHasta(habito('2026-11-28T12:00'), '2026-11-28', new Date(2026, 10, 28, 11, 59)), '2026-11-28T12:00');
  assert.equal(aplazadoHasta(habito('2026-11-28T12:00'), '2026-11-28', new Date(2026, 10, 28, 12, 0)), null);
});

test('un aplazo por días sigue la regla del texto: vive mientras sea futuro', () => {
  assert.equal(aplazadoHasta(habito('2026-11-29'), '2026-11-28'), '2026-11-29');
  assert.equal(aplazadoHasta(habito('2026-11-28'), '2026-11-28'), null);
  assert.equal(aplazadoHasta(habito(), '2026-11-28'), null);
});

test('tieneHora distingue las dos formas guardadas', () => {
  assert.equal(tieneHora('2026-11-29'), false);
  assert.equal(tieneHora('2026-11-28T12:00'), true);
  assert.equal(horaAplazo('2026-11-28T12:00'), '12:00');
  assert.equal(horaAplazo('2026-11-29'), null);
});

test('la vuelta se lee corta: con hora solo el número, sin ella el día y el número', () => {
  assert.equal(vueltaEnPalabras('2026-11-28T14:35', '2026-11-28'), 'hoy · 14:35');
  assert.equal(vueltaEnPalabras('2026-11-29T09:00', '2026-11-28'), '29 · 09:00');
  assert.equal(vueltaEnPalabras('2026-11-29', '2026-11-28'), 'dom 29');
});

test('la forma larga lleva el día de la semana cuando la hora se lee sin apretar', () => {
  assert.equal(vueltaEnPalabras('2026-11-29T09:00', '2026-11-28', false), 'dom 29 · 09:00');
  assert.equal(vueltaEnPalabras('2026-11-29', '2026-11-28', false), 'dom 29');
});

test('el próximo vencimiento es el del aplazo por horas más cercano', () => {
  const lista = [habito('2026-11-28T12:00'), habito('2026-11-29'), habito('2026-11-28T11:00')];
  assert.equal(proximoVencimiento(lista, ahora), new Date(2026, 10, 28, 11, 0).getTime());
});

test('los vencidos y los de solo día no cuentan para el reloj', () => {
  const yaPaso = new Date(2026, 10, 28, 12, 0);
  assert.equal(proximoVencimiento([habito('2026-11-28T11:00'), habito('2026-11-29')], yaPaso), null);
  assert.equal(proximoVencimiento([], ahora), null);
});

test('aplazoEnHoras acepta un rato a mano, redondeado a minutos', () => {
  assert.equal(aplazoEnHoras(1, ahora), '2026-11-28T11:00');
  assert.equal(aplazoEnHoras(26, ahora), '2026-11-29T12:00');
});
