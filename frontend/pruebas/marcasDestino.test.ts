/* Marcas por estado destino: repetir la misma marca no cambia nada. Así, un 409
 * reaplicado sobre la copia nueva no desmarca lo que otra pestaña ya marcó. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fijarCompletado, fijarDiaHabito, fijarMarcaSubhabito } from '../src/logica/marcas.ts';
import type { Habito, SubHabito, Tarea } from '../src/logica/tipos.ts';

const tarea = { id: 1, texto: 'x', completado: false, configuracion: {} } as Tarea;
const sub = { id: 7, nombre: 'y' } as SubHabito;
const habito = { id: 3, nombre: 'z', historialCompletados: ['2026-11-20', '2026-11-22'] } as Habito;

test('completar dos veces la misma tarea da lo mismo que una', () => {
  const una = fijarCompletado(tarea, true, '2026-10-28');
  assert.deepEqual(fijarCompletado(una, true, '2026-10-28'), una);
});

test('desmarcar una tarea ya desmarcada no toca su configuración', () => {
  assert.deepEqual(fijarCompletado(tarea, false, '2026-10-28'), tarea);
});

test('marcar un subhábito dos veces deja un solo día en su historial', () => {
  const uno = fijarMarcaSubhabito(sub, true, '2026-10-28');
  const dos = fijarMarcaSubhabito(uno, true, '2026-10-28');
  assert.deepEqual(dos.historialCompletados, ['2026-10-28']);
  assert.equal(dos.ultimoCompletado, '2026-10-28');
});

test('desmarcar un subhábito que no está marcado hoy no quita otros días', () => {
  const conAyer = { ...sub, historialCompletados: ['2026-10-27'] } as SubHabito;
  assert.deepEqual(fijarMarcaSubhabito(conAyer, false, '2026-10-28').historialCompletados, ['2026-10-27']);
});

test('marcar un día pasado del hábito lo inserta en orden y mueve ultimoCompletado', () => {
  const marca = fijarDiaHabito(habito, '2026-11-21', true);
  assert.deepEqual(marca.historialCompletados, ['2026-11-20', '2026-11-21', '2026-11-22']);
  assert.equal(marca.ultimoCompletado, '2026-11-22');
  assert.deepEqual(fijarDiaHabito(habito, '2026-11-25', true).ultimoCompletado, '2026-11-25');
});

test('desmarcar un día cumplido lo quita del historial y retrocede ultimoCompletado', () => {
  const sin = fijarDiaHabito(habito, '2026-11-22', false);
  assert.deepEqual(sin.historialCompletados, ['2026-11-20']);
  assert.equal(sin.ultimoCompletado, '2026-11-20');
  // Sin días queda `null`, no `undefined`: el respaldo de `ultimoHecho` lo espera.
  const vacio = fijarDiaHabito({ ...habito, historialCompletados: ['2026-11-20'] } as Habito, '2026-11-20', false);
  assert.deepEqual(vacio.historialCompletados, []);
  assert.equal(vacio.ultimoCompletado, null);
});

test('marcar un día que estaba pospuesto lo pasa a cumplido, no lo deja en los dos', () => {
  const pospuesto = { ...habito, historialPospuestos: ['2026-11-24'] } as Habito;
  const marca = fijarDiaHabito(pospuesto, '2026-11-24', true);
  assert.ok(marca.historialCompletados?.includes('2026-11-24'));
  assert.deepEqual(marca.historialPospuestos, []);
});

test('desmarcar un día pospuesto lo quita del historial de aplazos', () => {
  const pospuesto = { ...habito, historialPospuestos: ['2026-11-24'] } as Habito;
  assert.deepEqual(fijarDiaHabito(pospuesto, '2026-11-24', false).historialPospuestos, []);
});

test('repetir la misma marca de un día no duplica nada', () => {
  const una = fijarDiaHabito(habito, '2026-11-21', true);
  assert.deepEqual(fijarDiaHabito(una, '2026-11-21', true), una);
});
