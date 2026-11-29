/* Reloj de 24 h: de la hora al ángulo y del punto del puntero a la hora. Lo
 * que se prueba es la ida y la vuelta: arrastrar hasta arriba tiene que dar
 * medianoche, no otra cosa. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ajustarAMinutos, anguloDe, horaEnTexto, minutosDesdePunto, MINUTOS_DIA } from '../src/logica/reloj.ts';

test('arriba es medianoche y abajo del todo son las 12', () => {
  assert.equal(anguloDe(0), -90);
  assert.equal(anguloDe(720), 90);
  // Un cuarto de vuelta desde arriba, 06:00, cae a la derecha.
  assert.equal(Math.round(anguloDe(360)), 0);
});

test('el punto del puntero se lee como hora del día', () => {
  assert.equal(minutosDesdePunto(0, -100), 0); // arriba
  assert.equal(minutosDesdePunto(100, 0), 360); // derecha: 06:00
  assert.equal(minutosDesdePunto(0, 100), 720); // abajo: 12:00
  assert.equal(minutosDesdePunto(-100, 0), 1080); // izquierda: 18:00
});

test('el redondeo se queda en la marca y no se sale del día', () => {
  assert.equal(ajustarAMinutos(722, 5), 720);
  assert.equal(ajustarAMinutos(722, 1), 722);
  // 1438 con paso 5 redondea a 1440, que vuelve a ser 00:00.
  assert.equal(ajustarAMinutos(1438, 5), 0);
  assert.ok(ajustarAMinutos(1437, 7) < MINUTOS_DIA);
});

test('la hora se pinta a dos cifras y da la vuelta por los dos lados', () => {
  assert.equal(horaEnTexto(0), '00:00');
  assert.equal(horaEnTexto(9 * 60 + 5), '09:05');
  assert.equal(horaEnTexto(MINUTOS_DIA), '00:00');
  assert.equal(horaEnTexto(-60), '23:00');
});
