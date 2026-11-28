/* Plugins: catálogo, ids que ya no existen y encender/apagar sin tocar el resto. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { esPanelDeSistema, panelDePlugin, panelesDe } from '../src/logica/paneles.ts';
import {
  alternarEncendido,
  leerEncendidos,
  PLUGINS,
  pluginConocido,
  pluginDeCaja,
} from '../src/logica/plugins.ts';

test('el catálogo trae el ayuno y su caja', () => {
  assert.equal(PLUGINS.length, 1);
  assert.equal(PLUGINS[0]?.id, 'ayuno');
  assert.equal(pluginDeCaja('ayuno')?.id, 'ayuno');
  assert.equal(pluginDeCaja('diario'), undefined);
});

test('lo guardado se sanea: sin duplicados y sin plugins retirados', () => {
  assert.deepEqual(leerEncendidos(['ayuno', 'ayuno', 'fantasma']), ['ayuno']);
  assert.deepEqual(leerEncendidos('ayuno'), []);
  assert.deepEqual(leerEncendidos(undefined), []);
});

test('encender añade al final; apagar quita solo ese', () => {
  assert.deepEqual(alternarEncendido([], 'ayuno', true), ['ayuno']);
  assert.deepEqual(alternarEncendido(['ayuno'], 'ayuno', false), []);
  // Un id desconocido no se enciende aunque se pida.
  assert.deepEqual(alternarEncendido([], 'fantasma', true), []);
});

test('solo se conoce un plugin del catálogo', () => {
  assert.equal(pluginConocido('ayuno'), true);
  assert.equal(pluginConocido('otro'), false);
  assert.equal(pluginConocido(3), false);
});

test('la caja del plugin existe solo con el plugin encendido', () => {
  const base = { gruposDeFilas: [], gruposConocidos: [], notas: [] };
  const sinPlugin = panelesDe(base);
  assert.equal(sinPlugin.some((p) => p.tipo === 'ayuno'), false);

  const conPlugin = panelesDe({
    ...base,
    cajasDePlugins: [{ id: panelDePlugin('ayuno'), tipo: 'ayuno', etiqueta: 'Ayuno' }],
  });
  const caja = conPlugin.find((p) => p.tipo === 'ayuno');
  assert.equal(caja?.id, 'sistema:ayuno');
  assert.equal(caja?.fija, true);
});

test('los ids de sistema no son nombres de grupo', () => {
  assert.equal(esPanelDeSistema('sistema:ayuno'), true);
  assert.equal(esPanelDeSistema('completados'), true);
  assert.equal(esPanelDeSistema('MN INMOBILIARIA'), false);
  assert.equal(esPanelDeSistema(''), false);
});
