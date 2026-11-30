/* Modo depuración: el desglose del peso tiene que contar lo mismo que ordena.
 * Si estas dos cuentas se separan, el globo mentiría y el orden parecería roto. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALGORITMO_DEFECTO } from '../src/logica/algoritmo.ts';
import { explicarPeso, textoExplicacion, type ContextoPeso } from '../src/logica/desglose.ts';
import { comparador, desglosePeso, UMBRALES } from '../src/logica/orden.ts';

const BASE: ContextoPeso = {
  hoy: '2026-11-29',
  momento: 'tarde',
  algoritmo: ALGORITMO_DEFECTO,
  valoracion: { umbrales: UMBRALES.moderado, reinicio: '' },
  modo: 'inteligente',
};

test('el desglose suma lo mismo que el comparador ordena', () => {
  const entradas = [
    { orden: 0, prioridad: 'alta', urgencia: 'urgente' },
    { orden: 1, prioridad: 'muy_baja', urgencia: 'chill', momentos: ['noche'] as const },
    { orden: 2, prioridad: 'media', urgencia: 'normal', fechaMaxima: '2026-11-27', momentos: ['tarde'] as const },
    { orden: 3, prioridad: 'muy_alta', urgencia: 'bloqueante', fechaMaxima: '2026-12-20' },
  ];
  const comparar = comparador('inteligente', BASE.hoy, BASE.algoritmo, BASE.momento);
  // El comparador no expone los pesos, pero con dos entradas siempre manda el
  // de mayor total: se comprueba el signo del resultado contra el desglose.
  for (const a of entradas) {
    for (const b of entradas) {
      const total = (e: typeof a) => desglosePeso(e, BASE.hoy, BASE.momento, BASE.algoritmo).total;
      const esperado = Math.sign(total(b) - total(a));
      const obtenido = Math.sign(comparar(a, b));
      // Los empates caen al desempate por fecha/orden, así que solo se exige
      // que no se contradigan cuando los totales difieren.
      if (esperado !== 0) assert.equal(obtenido, esperado, `«${JSON.stringify(a)}» contra «${JSON.stringify(b)}»`);
    }
  }
});

test('las cinco partes y su total cuadran', () => {
  const e = { orden: 0, prioridad: 'alta', urgencia: 'normal', fechaMaxima: '2026-11-26', momentos: ['tarde'] as const };
  const d = desglosePeso(e, BASE.hoy, BASE.momento, BASE.algoritmo);
  assert.equal(d.urgencia + d.prioridad + d.fecha + d.retraso + d.momento, d.total);
  // Vencida hace 3 días: 400 + 3 × 50 de retraso.
  assert.equal(d.fecha, ALGORITMO_DEFECTO.fecVencida);
  assert.equal(d.retraso, 3 * ALGORITMO_DEFECTO.retrasoDia);
  assert.equal(d.momento, ALGORITMO_DEFECTO.momTardeTarde);
});

test('el globo dice el porqué de cada parte', () => {
  const { partes, total } = explicarPeso(
    { orden: 0, prioridad: 'muy_alta', urgencia: 'urgente', fechaMaxima: '2026-12-20', momentos: ['noche'], inactividad: 3 },
    BASE,
  );
  assert.equal(total, partes.reduce((suma, parte) => suma + parte.puntos, 0));
  const por = (clave: string) => partes.find((p) => p.clave === clave)!;
  assert.equal(por('urgencia').etiqueta, 'Urgencia: Urgente');
  assert.equal(por('urgencia').nota, '3 días sin hacerlo');
  assert.equal(por('prioridad').etiqueta, 'Importancia: Muy alta');
  assert.equal(por('fecha').nota, 'más lejos de esta semana: no suma');
  assert.equal(por('retraso').nota, 'sin días de retraso');
  // Noche vista desde la tarde: un cruce de la tabla, no «en su momento».
  assert.equal(por('momento').nota, 'noche visto desde tarde');
  assert.equal(por('momento').puntos, ALGORITMO_DEFECTO.momNocheTarde);
});

test('un orden que no es el inteligente lo dice en el globo', () => {
  const e = { orden: 0, prioridad: 'alta', urgencia: 'normal' };
  const explicacion = explicarPeso(e, BASE);
  const texto = textoExplicacion(explicacion, 'manual');
  assert.match(texto, /Esta caja no ordena por puntos\./);
  assert.match(texto, /^\d+ puntos/);
  assert.doesNotMatch(textoExplicacion(explicacion, 'inteligente'), /no ordena por puntos/);
});
