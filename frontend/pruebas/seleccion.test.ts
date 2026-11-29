/* Pestaña «Completados»: qué entra. La regla no es «hecho hoy» sino «hecho en
 * su ciclo», para que un hábito que no toca a diario no desaparezca de la caja
 * en cuanto pasa el día en que se marcó. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cadenciaDias, cumplidoEnCiclo, seleccionar, ultimoCompletadoDe } from '../src/logica/seleccion.ts';

/** Un hábito mínimo: lo que `cumplidoEnCiclo` mira. */
const habito = (frecuencia: unknown, historial: string[], nombre = 'h') => ({
  id: 1,
  nombre,
  frecuencia: frecuencia as never,
  historialCompletados: historial,
});

test('la cadencia dice cada cuántos días vuelve a tocar', () => {
  assert.equal(cadenciaDias(habito('diario', []), '2026-11-29'), 1);
  assert.equal(cadenciaDias(habito({ tipo: 'cadaXDias', cadaDias: 3 }, []), '2026-11-29'), 3);
  assert.equal(cadenciaDias(habito('semanal', []), '2026-11-29'), 7);
  assert.equal(cadenciaDias(habito({ tipo: 'diasEspecificos', diasSemana: ['lunes'] }, []), '2026-11-29'), 7);
  // Noviembre tiene 30 días; 4 veces al mes, uno cada 7.
  assert.equal(cadenciaDias(habito({ tipo: 'mensual', vecesAlMes: 4 }, []), '2026-11-29'), 7);
});

test('la fecha de la última marca ignora la hora y cae al respaldo viejo', () => {
  assert.equal(ultimoCompletadoDe(habito('diario', ['2026-11-25', '2026-11-27T22:10:00'])), '2026-11-27');
  assert.equal(ultimoCompletadoDe({ ...habito('diario', []), ultimoCompletado: '2026-11-20' }), '2026-11-20');
  assert.equal(ultimoCompletadoDe(habito('diario', [])), '');
});

test('un hábito de cada 3 días sigue en Completados aunque hoy vuelva a tocar', () => {
  const cadaTres = habito({ tipo: 'cadaXDias', cadaDias: 3 }, ['2026-11-27']);
  // Hecho el 27: el 28 y el 29 (que ya toca otra vez) sigue estando cumplido.
  assert.equal(cumplidoEnCiclo(cadaTres, '2026-11-28'), true);
  assert.equal(cumplidoEnCiclo(cadaTres, '2026-11-29'), true);
  // Pasados los tres días su ciclo está saldado: fuera hasta la próxima marca.
  assert.equal(cumplidoEnCiclo(cadaTres, '2026-11-30'), false);
});

test('un diario solo cuenta si se hizo hoy', () => {
  const diario = habito('diario', ['2026-11-28']);
  assert.equal(cumplidoEnCiclo(diario, '2026-11-28'), true);
  assert.equal(cumplidoEnCiclo(diario, '2026-11-29'), false);
});

test('los días fijos solo cuentan el día que toca', () => {
  // 2026-11-29 es domingo: el hábito solo toca los domingos.
  const domingos = habito({ tipo: 'diasEspecificos', diasSemana: ['domingo'] }, ['2026-11-29']);
  assert.equal(cumplidoEnCiclo(domingos, '2026-11-29'), true);
  // El viernes no toca: la marca del domingo no lo deja «cumplido» toda la semana.
  assert.equal(cumplidoEnCiclo(domingos, '2026-12-04'), false);
});

test('nunca hecho no está en Completados', () => {
  assert.equal(cumplidoEnCiclo(habito('semanal', []), '2026-11-29'), false);
});

test('Completados ordena por la fecha real de la marca, no por hoy', () => {
  const datos = {
    tareas: [{ id: 1, texto: 't', completado: false }],
    proyectos: [],
    habitos: [
      { id: 10, nombre: 'cada tres', frecuencia: { tipo: 'cadaXDias', cadaDias: 3 }, historialCompletados: ['2026-11-27'] },
      { id: 11, nombre: 'diario', frecuencia: 'diario', historialCompletados: ['2026-11-29'] },
    ],
  };
  const vista = seleccionar(datos as never, { orden: 'inteligente', completados: true, hoy: '2026-11-29' });
  // Lo de hoy arriba; el de cada tres días, en el sitio de su día.
  assert.deepEqual(
    vista.filas.map((f) => (f.tipo === 'habito' ? f.habito.nombre : '')),
    ['diario', 'cada tres'],
  );
});

test('en Completados solo cuelgan los subhábitos cumplidos', () => {
  const datos = {
    tareas: [],
    proyectos: [],
    habitos: [
      {
        id: 10,
        nombre: 'padre',
        frecuencia: 'diario',
        historialCompletados: ['2026-11-29'],
        subhabitos: [
          { id: 1, nombre: 'hecho ayer', frecuencia: 'diario', historialCompletados: ['2026-11-28'] },
          { id: 2, nombre: 'hecho hoy', frecuencia: 'diario', historialCompletados: ['2026-11-29'] },
        ],
      },
    ],
  };
  const vista = seleccionar(datos as never, { orden: 'inteligente', completados: true, hoy: '2026-11-29' });
  const padre = vista.filas.find((f) => f.tipo === 'habito');
  assert.ok(padre && padre.tipo === 'habito');
  assert.deepEqual(
    (padre.hijos ?? []).map((h) => (h.tipo === 'subhabito' ? h.subhabito.nombre : '')),
    ['hecho hoy'],
  );
});
