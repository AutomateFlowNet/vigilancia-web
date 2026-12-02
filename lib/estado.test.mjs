import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidir, mensaje, comprobarConReintento, latidoPendiente, evaluarPing } from './estado.mjs';

const ahora = new Date('2026-12-01T12:00:00Z');
const haceMin = (m) => new Date(ahora.getTime() - m * 60000);

test('decidir: sin fallos ni issue → nada', () => assert.equal(decidir({ fallos: [], abierta: null, ahora }).accion, 'nada'));
test('decidir: fallos sin issue → abrir', () => assert.equal(decidir({ fallos: ['web /'], abierta: null, ahora }).accion, 'abrir'));
test('decidir: sin fallos con issue → cerrar', () => assert.equal(decidir({ fallos: [], abierta: { numero: 1, actualizada: haceMin(20) }, ahora }).accion, 'cerrar'));
test('decidir: issue tocada hace 5 h 59 min → nada', () => assert.equal(decidir({ fallos: ['web /'], abierta: { numero: 1, actualizada: haceMin(359) }, ahora }).accion, 'nada'));
test('decidir: issue tocada hace 6 h → recordar', () => assert.equal(decidir({ fallos: ['web /'], abierta: { numero: 1, actualizada: haceMin(360) }, ahora }).accion, 'recordar'));

test('mensaje abrir lista los fallos', () => assert.equal(mensaje('abrir', { fallos: ['web /', 'webhook formularios'], desde: ahora, ahora }), '🔴 <b>Web caída</b>\nweb /\nwebhook formularios'));
test('mensaje cerrar dice los minutos', () => assert.ok(mensaje('cerrar', { fallos: [], desde: haceMin(47), ahora }).includes('tras 47 min')));
test('mensaje recordar dice las horas', () => assert.ok(mensaje('recordar', { fallos: ['web /'], desde: haceMin(400), ahora }).startsWith('🔴 Sigue caída desde hace 6 h')));

test('reintento: falla y luego acierta → true', async () => {
  let n = 0;
  assert.equal(await comprobarConReintento(async () => ++n > 1, 0), true);
});
test('reintento: falla dos veces → false', async () => assert.equal(await comprobarConReintento(async () => false, 0), false));
test('reintento: una excepción cuenta como fallo', async () => assert.equal(await comprobarConReintento(async () => { throw new Error('red'); }, 0), false));

test('latido: 29 días → no', () => assert.equal(latidoPendiente(haceMin(29 * 1440), ahora), false));
test('latido: 30 días → sí', () => assert.equal(latidoPendiente(haceMin(30 * 1440), ahora), true));

test('ping: 400 y ok false → bien', () => assert.equal(evaluarPing(400, { ok: false }), true));
test('ping: 200 ok true → alarma', () => assert.equal(evaluarPing(200, { ok: true }), false));
test('ping: 502 sin cuerpo → mal', () => assert.equal(evaluarPing(502, ''), false));
test('decidir: issue abierta sin aviso enviado y sigue caída → reavisar', () => assert.equal(decidir({ fallos: ['web /'], abierta: { numero: 1, actualizada: haceMin(15), pendiente: true }, ahora }).accion, 'reavisar'));
test('decidir: issue sin aviso enviado pero ya recuperada → cerrar', () => assert.equal(decidir({ fallos: [], abierta: { numero: 1, actualizada: haceMin(15), pendiente: true }, ahora }).accion, 'cerrar'));
test('mensaje reavisar es el de la caída', () => assert.equal(mensaje('reavisar', { fallos: ['web /'], desde: ahora, ahora }), '🔴 <b>Web caída</b>\nweb /'));
