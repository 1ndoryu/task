/* La inactividad de un hábito se mide en días de retraso, no de calendario, y
 * la cuadrícula distingue los días que la frecuencia no pedía. El caso real
 * (2026-11-30): un hábito mensual «llevaba 45 días sin cumplirse» a los 45 de
 * haberlo hecho, cuando en realidad llevaba 15 de retraso y otros 30 exentos. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diasDeRetraso, diasQueNoTocaban, tocaHoy, ultimoHecho } from '../src/logica/frecuencia.ts';
import { cuadriculaDe } from '../src/logica/cuadricula.ts';
import { entradaDeHabito, UMBRALES } from '../src/logica/orden.ts';
import type { Habito } from '../src/logica/tipos.ts';

const VALORACION = { umbrales: UMBRALES.moderado, reinicio: '' };

const mensual = (marcas: string[] = []): Habito => ({
  id: 1,
  nombre: 'Mensual',
  frecuencia: { tipo: 'mensual', vecesAlMes: 1 },
  historialCompletados: marcas,
});
const cada = (dias: number, marcas: string[] = []): Habito => ({
  id: 2,
  nombre: 'Cada X',
  frecuencia: { tipo: 'cadaXDias', cadaDias: dias },
  historialCompletados: marcas,
});

test('un mensual cumplido hace 15 días no lleva retraso; a los 45, lleva 15', () => {
  // 31 días el ciclo (noviembre): el retraso empieza el 1 de diciembre.
  const habito = mensual(['2026-11-01']);
  assert.equal(diasDeRetraso(habito, '2026-11-01', '2026-11-16'), 0);
  assert.equal(diasDeRetraso(habito, '2026-11-01', '2026-12-16'), 15);
  assert.equal(entradaDeHabito(habito, '2026-12-16', VALORACION).urgencia, 'bloqueante');
});

test('un mensual no sube de urgencia mientras su ciclo siga vivo', () => {
  const habito = mensual(['2026-11-01']);
  const tranquilo = entradaDeHabito(habito, '2026-11-20', VALORACION);
  assert.equal(tranquilo.inactividad, 0);
  assert.equal(tranquilo.urgencia, 'chill');
});

test('un diario cuenta igual que el calendario', () => {
  const habito: Habito = {
    id: 3,
    nombre: 'Diario',
    frecuencia: 'diario',
    historialCompletados: ['2026-11-27'],
  };
  assert.equal(diasDeRetraso(habito, '2026-11-27', '2026-11-30'), 3);
});

test('sin marca previa todo el tiempo cuenta, aunque sea un mensual', () => {
  // El alta fija el suelo: nadie cumplió nada, así que no hay ciclo que descontar.
  const habito = mensual();
  assert.equal(diasDeRetraso(habito, '2026-11-01', '2026-11-10'), 9);
});

test('cada 7 días: a los 9 transcurridos lleva 2 de retraso', () => {
  const habito = cada(7, ['2026-11-01']);
  assert.equal(diasDeRetraso(habito, '2026-11-01', '2026-11-10'), 2);
});

test('cada 7 días: justo el día que toca no hay retraso', () => {
  const habito = cada(7, ['2026-11-01']);
  assert.equal(tocaHoy(habito, '2026-11-08'), true);
  assert.equal(diasDeRetraso(habito, '2026-11-01', '2026-11-08'), 0);
});

test('los días dentro del ciclo no tocaban; pasados, sí', () => {
  const habito = cada(7, ['2026-11-01']);
  const fuera = diasQueNoTocaban(habito, '2026-11-01', '2026-11-12');
  assert.equal(fuera.has('2026-11-04'), true);
  assert.equal(fuera.has('2026-11-08'), false);
  assert.equal(fuera.has('2026-11-12'), false);
});

test('los días fijos: solo los de la semana cuentan, el resto no tocaba', () => {
  // Lunes y jueves, 2026-11-02 es lunes.
  const habito: Habito = {
    id: 4,
    nombre: 'Fijos',
    frecuencia: { tipo: 'diasEspecificos', diasSemana: ['lunes', 'jueves'] },
    historialCompletados: ['2026-11-02'],
  };
  const fuera = diasQueNoTocaban(habito, '2026-11-02', '2026-11-09');
  assert.equal(fuera.has('2026-11-03'), true); // martes
  assert.equal(fuera.has('2026-11-05'), false); // jueves, tocaba
  assert.equal(fuera.has('2026-11-09'), false); // lunes, toca
});

test('la cuadrícula pinta tenues los días que no tocaban', () => {
  const habito = cada(7, ['2026-11-01']);
  const noTocaba = diasQueNoTocaban(habito, '2026-10-19', '2026-11-30');
  const columnas = cuadriculaDe(['2026-11-01'], [], '2026-11-30', 13, noTocaba);
  const dias = columnas.flatMap((columna) => columna.dias).filter((dia) => dia.fecha !== null);
  const tenue = dias.filter((dia) => dia.noToca).map((dia) => dia.fecha);
  assert.equal(tenue.includes('2026-11-04'), true);
  assert.equal(tenue.includes('2026-11-01'), false); // cumplido
  assert.equal(ultimoHecho(habito), '2026-11-01');
});
