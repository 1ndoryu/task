/* Un hábito no lleva inactivo antes de existir. El caso real (2026-11-29): un
 * hábito recién creado decía «33 días sin hacerlo» porque la valoración se
 * había reiniciado el 2026-10-27 y el hábito no tenía historial. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALGORITMO_DEFECTO } from '../src/logica/algoritmo.ts';
import { comparador, entradaDeHabito, UMBRALES } from '../src/logica/orden.ts';
import type { Habito } from '../src/logica/tipos.ts';

const HOY = '2026-11-29';
// La valoración reiniciada mucho antes del alta: lo que destapaba el fallo.
const VALORACION = { umbrales: UMBRALES.muyEstricto, reinicio: '2026-10-27' };

const habito = (extra: Partial<Habito> = {}): Habito => ({ id: 1, nombre: 'Test habito nuevo', ...extra });

test('un hábito creado hoy no lleva días de inactividad', () => {
  const entrada = entradaDeHabito(habito({ fechaCreacion: HOY }), HOY, VALORACION);
  assert.equal(entrada.inactividad, 0);
  assert.equal(entrada.urgencia, 'chill');
});

test('un hábito creado hace tres días cuenta desde el alta, no desde el reinicio', () => {
  const entrada = entradaDeHabito(habito({ fechaCreacion: '2026-11-26' }), HOY, VALORACION);
  assert.equal(entrada.inactividad, 3);
  assert.equal(entrada.urgencia, 'bloqueante');
});

test('sin fecha de creación se sigue contando desde el reinicio', () => {
  const entrada = entradaDeHabito(habito(), HOY, VALORACION);
  assert.equal(entrada.inactividad, 33);
});

test('el alta no pisa un último completado posterior a ella', () => {
  const entrada = entradaDeHabito(
    habito({ fechaCreacion: '2026-11-20', historialCompletados: ['2026-11-28'] }),
    HOY,
    VALORACION,
  );
  assert.equal(entrada.inactividad, 1);
});

test('un alta con hora (`YYYY-MM-DDTHH:MM`) también se lee por su día', () => {
  const entrada = entradaDeHabito(habito({ fechaCreacion: '2026-11-29T08:15' }), HOY, VALORACION);
  assert.equal(entrada.inactividad, 0);
});

test('el orden inteligente también deja arriba lo que de verdad lleva más tiempo', () => {
  // El fallo no era solo del globo: el peso de un hábito recién creado salía
  // con la urgencia de 33 días. Se compara con el comparador real.
  const nuevo = entradaDeHabito(habito({ id: 1, fechaCreacion: HOY }), HOY, VALORACION);
  const viejo = entradaDeHabito(habito({ id: 2, fechaCreacion: '2026-10-01' }), HOY, VALORACION);
  const ordenar = comparador('inteligente', HOY, ALGORITMO_DEFECTO, 'tarde');
  assert.ok(ordenar(viejo, nuevo) < 0, 'el hábito de dos meses va antes que el recién creado');
  assert.ok(ordenar(nuevo, viejo) > 0);
});
