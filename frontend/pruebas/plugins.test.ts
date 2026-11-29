/* Plugins: catálogo, ids que ya no existen y encender/apagar sin tocar el resto. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { esPanelDeSistema, panelDePlugin, panelesDe, type TipoPanel } from '../src/logica/paneles.ts';
import {
  alternarEncendido,
  cajasEncendidas,
  leerEncendidos,
  PLUGINS,
  pluginConocido,
  pluginDeCaja,
} from '../src/logica/plugins.ts';

test('el catálogo trae el ayuno y el reloj, cada uno con sus cajas', () => {
  assert.equal(PLUGINS.length, 2);
  assert.equal(PLUGINS[0]?.id, 'ayuno');
  assert.deepEqual(PLUGINS[0]?.cajas, [{ tipo: 'ayuno', etiqueta: 'Ayuno' }]);
  // El reloj es un solo plugin con dos cajas: encenderlo enciende las dos.
  assert.deepEqual(
    PLUGINS[1]?.cajas.map((c) => c.tipo),
    ['sueno', 'calorias'],
  );
  assert.equal(pluginDeCaja('ayuno')?.id, 'ayuno');
  assert.equal(pluginDeCaja('sueno')?.id, 'reloj');
  assert.equal(pluginDeCaja('calorias')?.id, 'reloj');
  assert.equal(pluginDeCaja('diario'), undefined);
});

test('lo guardado se sanea: sin duplicados y sin plugins retirados', () => {
  assert.deepEqual(leerEncendidos(['ayuno', 'ayuno', 'fantasma']), ['ayuno']);
  assert.deepEqual(leerEncendidos(['reloj', 'ayuno', 'reloj']), ['reloj', 'ayuno']);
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
  assert.equal(pluginConocido('reloj'), true);
  assert.equal(pluginConocido('otro'), false);
  assert.equal(pluginConocido(3), false);
});

test('las cajas de un plugin encendido salen todas, y ninguna de uno apagado', () => {
  assert.deepEqual(cajasEncendidas([]), []);
  const reloj = cajasEncendidas(['reloj']);
  assert.deepEqual(reloj.map((c) => c.id), ['sistema:sueno', 'sistema:calorias']);
  assert.deepEqual(
    reloj.map((c) => c.tipo),
    ['sueno', 'calorias'],
  );
  // El orden es el del catálogo, no el de encendido: las pestañas no cambian
  // de sitio según el orden en que se encendieron los plugins.
  assert.deepEqual(
    cajasEncendidas(['reloj', 'ayuno']).map((c) => c.tipo),
    ['ayuno', 'sueno', 'calorias'],
  );
});

test('la caja del plugin existe solo con el plugin encendido', () => {
  const base = { gruposDeFilas: [], gruposConocidos: [], notas: [] };
  const sinPlugin = panelesDe(base);
  assert.equal(sinPlugin.some((p) => p.tipo === 'ayuno'), false);

  const conPlugin = panelesDe({
    ...base,
    cajasDePlugins: [{ id: panelDePlugin('ayuno' as TipoPanel), tipo: 'ayuno', etiqueta: 'Ayuno' }],
  });
  const caja = conPlugin.find((p) => p.tipo === 'ayuno');
  assert.equal(caja?.id, 'sistema:ayuno');
  assert.equal(caja?.fija, true);
});

test('el reloj enciende dos paneles, uno por caja, con su nombre cada uno', () => {
  const conReloj = panelesDe({
    gruposDeFilas: [],
    gruposConocidos: [],
    notas: [],
    cajasDePlugins: cajasEncendidas(['reloj']),
  });
  const sueno = conReloj.find((p) => p.tipo === 'sueno');
  const calorias = conReloj.find((p) => p.tipo === 'calorias');
  assert.equal(sueno?.id, 'sistema:sueno');
  assert.equal(sueno?.etiqueta, 'Sueño');
  assert.equal(calorias?.id, 'sistema:calorias');
  assert.equal(calorias?.etiqueta, 'Calorías');
  // Las dos son de sistema: se mueven y se cierran como cualquier caja.
  assert.equal(sueno?.fija && sueno?.mueve, true);
  assert.equal(calorias?.fija && calorias?.mueve, true);
});

test('los ids de sistema no son nombres de grupo', () => {
  assert.equal(esPanelDeSistema('sistema:ayuno'), true);
  assert.equal(esPanelDeSistema('sistema:sueno'), true);
  assert.equal(esPanelDeSistema('completados'), true);
  assert.equal(esPanelDeSistema('MN INMOBILIARIA'), false);
  assert.equal(esPanelDeSistema(''), false);
});
