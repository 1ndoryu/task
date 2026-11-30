/* Separar subhábitos: cada hijo pasa a ser un hábito propio con lo que heredaba
 * del padre, pero conservando lo que ya era suyo (importancia, frecuencia e
 * historial). El padre no presta su actividad: el hijo solo se lleva la suya. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { habitoDesdeSubhabito } from '../src/logica/subhabitos.ts';
import type { Habito } from '../src/logica/tipos.ts';

const padre: Habito = {
  id: 10,
  nombre: 'Padre',
  importancia: 'Alta',
  frecuencia: { tipo: 'cadaXDias', cadaDias: 5 },
  orden: 3,
  grupoEjecucion: 'Casa',
  fechaCreacion: '2026-11-01',
  momentos: ['temprano'],
  dependencias: [{ tipo: 'tarea', id: 7 }],
  historialCompletados: ['2026-11-28', '2026-11-29'],
  subhabitos: [],
};

test('hereda del padre lo que no era suyo', () => {
  const nuevo = habitoDesdeSubhabito(padre, { id: 1, nombre: 'Regar' }, 999);
  assert.equal(nuevo.id, 999);
  assert.equal(nuevo.nombre, 'Regar');
  assert.equal(nuevo.importancia, 'Alta');
  assert.equal(nuevo.grupoEjecucion, 'Casa');
  assert.equal(nuevo.fechaCreacion, '2026-11-01');
  assert.equal(nuevo.orden, 3);
  assert.deepEqual(nuevo.momentos, padre.momentos);
  assert.deepEqual(nuevo.dependencias, padre.dependencias);
  assert.deepEqual(nuevo.frecuencia, padre.frecuencia);
});

test('no se lleva la actividad del padre', () => {
  const nuevo = habitoDesdeSubhabito(padre, { id: 1, nombre: 'Regar' }, 999);
  assert.deepEqual(nuevo.historialCompletados, []);
  assert.deepEqual(nuevo.historialPospuestos, []);
});

test('lo propio del hijo manda: importancia, frecuencia e historial', () => {
  const nuevo = habitoDesdeSubhabito(
    padre,
    {
      id: 1,
      nombre: 'Regar',
      importancia: 'Baja',
      frecuencia: { tipo: 'semanal' },
      historialCompletados: ['2026-11-30'],
      historialPospuestos: ['2026-11-27'],
      ultimoCompletado: '2026-11-30',
    },
    999,
  );
  assert.equal(nuevo.importancia, 'Baja');
  assert.deepEqual(nuevo.frecuencia, { tipo: 'semanal' });
  assert.deepEqual(nuevo.historialCompletados, ['2026-11-30']);
  assert.deepEqual(nuevo.historialPospuestos, ['2026-11-27']);
  assert.equal(nuevo.ultimoCompletado, '2026-11-30');
  // Copia, no la misma lista: cambiar el hijo no toca al padre.
  nuevo.historialCompletados!.push('2026-12-01');
  assert.deepEqual(padre.historialCompletados, ['2026-11-28', '2026-11-29']);
});
