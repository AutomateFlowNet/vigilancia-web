import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modoDe, peticionDisparo } from './disparo.mjs';

test('cron de cada 15 min → vigilar', () => assert.equal(modoDe('4,19,34,49 * * * *'), 'vigilar'));
test('cron de las 6:37 → prueba', () => assert.equal(modoDe('37 6 * * *'), 'prueba'));
test('la petición lanza vigilar.yml en main con el modo', () => {
  const { url, opciones } = peticionDisparo('prueba', 'TOKEN');
  assert.equal(url, 'https://api.github.com/repos/AutomateFlowNet/vigilancia-web/actions/workflows/vigilar.yml/dispatches');
  assert.equal(opciones.method, 'POST');
  assert.equal(opciones.headers.Authorization, 'Bearer TOKEN');
  assert.ok(opciones.headers['User-Agent']);
  assert.deepEqual(JSON.parse(opciones.body), { ref: 'main', inputs: { modo: 'prueba', simular: false } });
});
