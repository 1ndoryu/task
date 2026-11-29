/* Ayuno: sesión que cuenta desde la hora real de la última comida, cierre con
 * un mínimo de 14 h para guardar, corrección y borrado del historial y saneado
 * de lo guardado. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AYUNO_POR_DEFECTO,
  borrarSesion,
  cambiarObjetivo,
  comoUltimaComida,
  corregirSesion,
  descartar,
  duracionEnPalabras,
  iniciar,
  leerEstadoAyuno,
  MAX_HISTORIAL,
  MINIMO_HISTORIAL_MS,
  progreso,
  sesionEntre,
  terminar,
} from '../src/logica/ayuno.ts';

const HORA = 3_600_000;
const ahora = new Date(2026, 10, 28, 12, 0).getTime();

const registro = (inicio: number, fin: number, objetivoHoras = 16) => ({
  inicio,
  fin,
  objetivoMs: objetivoHoras * HORA,
  duracionMs: Math.max(0, fin - inicio),
  completada: fin - inicio >= objetivoHoras * HORA,
});

test('empezar cuenta desde la última comida, si se declaró', () => {
  const desdeComida = iniciar(16, ahora - 4 * HORA, ahora);
  assert.equal(desdeComida?.inicio, ahora - 4 * HORA);
  assert.equal(desdeComida?.objetivoMs, 16 * HORA);
  assert.equal(desdeComida?.ultimaComida, ahora - 4 * HORA);

  // Una hora futura no se cree: cuenta desde ahora.
  const sinComida = iniciar(14, ahora + HORA, ahora);
  assert.equal(sinComida?.inicio, ahora);
  assert.equal(sinComida?.ultimaComida, undefined);
});

test('terminar guarda la sesión delante y marca si llegó', () => {
  const activa = { activa: iniciar(16, undefined, ahora - 17 * HORA), historial: [] };
  const fin = terminar(activa, ahora);
  assert.equal(fin.activa, null);
  assert.equal(fin.historial.length, 1);
  assert.equal(fin.historial[0]?.completada, true);
  assert.equal(fin.historial[0]?.duracionMs, 17 * HORA);

  // Un objetivo corto también entra si el tramo pasa de 14 h, y cuenta cumplido.
  const corta = terminar({ activa: iniciar(10, undefined, ahora - 15 * HORA), historial: [] }, ahora);
  assert.equal(corta.historial[0]?.completada, true);
  assert.equal(corta.historial[0]?.duracionMs, 15 * HORA);
});

test('por debajo de 14 h no se guarda: se descarta sola', () => {
  const justo = terminar({ activa: iniciar(16, undefined, ahora - 14 * HORA), historial: [] }, ahora);
  assert.equal(justo.historial.length, 1);
  assert.equal(justo.activa, null);

  const corto = terminar({ activa: iniciar(16, undefined, ahora - 14 * HORA + 60_000), historial: [] }, ahora);
  assert.equal(corto.historial.length, 0);
  assert.equal(corto.activa, null);
});

test('el fin se corrige al terminar: cuenta hasta la hora real de comer', () => {
  const arrancado = { activa: iniciar(16, undefined, ahora - 18 * HORA), historial: [] };
  const corregido = terminar(arrancado, ahora - 2 * HORA);
  assert.equal(corregido.historial[0]?.fin, ahora - 2 * HORA);
  assert.equal(corregido.historial[0]?.duracionMs, 16 * HORA);
  assert.equal(corregido.historial[0]?.completada, true);

  // Corregir el inicio también vale; si con eso el tramo baja del mínimo, no entra.
  const desdeAntes = terminar(arrancado, ahora, ahora - 15 * HORA);
  assert.equal(desdeAntes.historial[0]?.inicio, ahora - 15 * HORA);
  assert.equal(desdeAntes.historial[0]?.completada, false);
  const desdeDespues = terminar(arrancado, ahora, ahora - 3 * HORA);
  assert.equal(desdeDespues.historial.length, 0);
});

test('sesionEntre avisa cuando el tramo no llega al mínimo', () => {
  const activa = iniciar(16, undefined, ahora - 20 * HORA);
  assert.ok(activa);
  // 5 h de tramo: por debajo del mínimo, no hay sesión.
  assert.equal(sesionEntre(activa, ahora - 10 * HORA, ahora - 5 * HORA), null);
  const buena = sesionEntre(activa, ahora - 20 * HORA, ahora);
  assert.equal(buena?.duracionMs, 20 * HORA);
  assert.equal(buena?.completada, true);
});

test('el historial se corta a MAX_HISTORIAL por delante', () => {
  const lleno = {
    activa: null,
    historial: Array.from({ length: MAX_HISTORIAL }, (_, i) => registro(i, i + 1)),
  };
  const siguiente = terminar({ ...lleno, activa: iniciar(16, undefined, ahora - 16 * HORA) }, ahora);
  assert.equal(siguiente.historial.length, MAX_HISTORIAL);
  assert.equal(siguiente.historial[0]?.fin, ahora);
});

test('corregir una sesión recalcula duración y si llegó', () => {
  const estado = { activa: null, historial: [registro(ahora - 20 * HORA, ahora), registro(ahora - 50 * HORA, ahora - 30 * HORA)] };
  const acortada = corregirSesion(estado, 0, ahora - 20 * HORA, ahora - 5 * HORA);
  assert.equal(acortada.historial[0]?.duracionMs, 15 * HORA);
  assert.equal(acortada.historial[0]?.completada, false);
  // La otra no se toca.
  assert.equal(acortada.historial[1]?.duracionMs, 20 * HORA);

  const estirada = corregirSesion(estado, 1, ahora - 50 * HORA, ahora - 28 * HORA);
  assert.equal(estirada.historial[1]?.duracionMs, 22 * HORA);
  assert.equal(estirada.historial[1]?.completada, true);
  // Un índice que no existe no rompe nada.
  assert.equal(corregirSesion(estado, 9, ahora, ahora).historial.length, 2);
});

test('borrar una sesión deja las demás en su sitio', () => {
  const estado = { activa: null, historial: [registro(ahora - 20 * HORA, ahora), registro(ahora - 50 * HORA, ahora - 30 * HORA)] };
  const sinPrimera = borrarSesion(estado, 0);
  assert.equal(sinPrimera.historial.length, 1);
  assert.equal(sinPrimera.historial[0]?.fin, ahora - 30 * HORA);
});

test('descartar no deja rastro; cambiar el objetivo no corta la sesión', () => {
  const enCurso = { activa: iniciar(16, undefined, ahora), historial: [] };
  assert.equal(descartar(enCurso).activa, null);
  assert.equal(descartar(enCurso).historial.length, 0);

  const estirada = cambiarObjetivo(enCurso, 20);
  assert.equal(estirada.activa?.objetivoMs, 20 * HORA);
  assert.equal(estirada.activa?.inicio, ahora);
});

test('el progreso se corta en 1 al pasarse', () => {
  const activa = iniciar(16, undefined, ahora - 20 * HORA);
  assert.ok(activa);
  const avance = progreso(activa, ahora);
  assert.equal(avance.transcurridoMs, 20 * HORA);
  assert.equal(avance.fraccion, 1);
});

test('lo guardado se sanea campo a campo', () => {
  assert.deepEqual(leerEstadoAyuno(undefined), { ...AYUNO_POR_DEFECTO, historial: [] });
  assert.deepEqual(leerEstadoAyuno('roto'), { ...AYUNO_POR_DEFECTO, historial: [] });

  const sucio = leerEstadoAyuno({
    activa: { inicio: 0, objetivoMs: 16 * HORA }, // inicio 0 no vale
    historial: [
      { inicio: 1, fin: 2, objetivoMs: 3, duracionMs: 1, completada: true },
      { inicio: 1, fin: 2 }, // incompleta: fuera
      'basura',
    ],
    habitoId: 'siete',
  });
  assert.equal(sucio.activa, null);
  assert.equal(sucio.historial.length, 1);
  assert.equal(sucio.historial[0]?.completada, true);
  assert.equal('habitoId' in sucio, false);
});

test('la duración se lee en horas y minutos, con los minutos a dos cifras', () => {
  assert.equal(duracionEnPalabras(3 * HORA + 4 * 60_000), '3 h 04 m');
  assert.equal(duracionEnPalabras(0), '0 h 00 m');
  assert.equal(duracionEnPalabras(-5), '0 h 00 m');
  assert.equal(MINIMO_HISTORIAL_MS, 14 * HORA);
});

test('una hora de comida posterior a ahora se entiende como la de ayer', () => {
  // A las 12:00 del 28, «22:00» del mismo día es de anoche.
  const noche = new Date(2026, 10, 28, 22, 0).getTime();
  const comida = comoUltimaComida(noche, ahora);
  assert.equal(new Date(comida).getDate(), 27);
  assert.equal(new Date(comida).getHours(), 22);
  // Una hora normal no se toca.
  assert.equal(comoUltimaComida(ahora - 4 * HORA, ahora), ahora - 4 * HORA);
});
