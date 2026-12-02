#!/usr/bin/env node
// Vigilante de automateflow.es. Lo lanza .github/workflows/vigilar.yml.
//   node vigilar.mjs vigilar [--simular]  → comprueba páginas y webhook; abre, cierra o recuerda la issue de caída
//   node vigilar.mjs prueba               → prueba diaria de las vías de entrega (flujo «Web · vigilancia» de n8n)
// Entorno: TELEGRAM_TOKEN, TELEGRAM_CHAT, VIGILANCIA_CLAVE, GITHUB_TOKEN, GITHUB_REPOSITORY.
import { readFileSync } from 'node:fs';
import { decidir, mensaje, comprobarConReintento, evaluarPing } from './lib/estado.mjs';

const config = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8'));
const [modo = 'vigilar'] = process.argv.slice(2);
const simular = process.argv.includes('--simular');
const { TELEGRAM_TOKEN, TELEGRAM_CHAT, VIGILANCIA_CLAVE, GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
const ESPERA = Number(process.env.ESPERA_REINTENTO_MS ?? 30000);

const conTiempo = (url, opciones = {}) => fetch(url, { ...opciones, signal: AbortSignal.timeout(15000) });

async function telegram(texto) {
  const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TELEGRAM_CHAT, text: texto, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error(`Telegram ${r.status}: ${await r.text()}`);
}

async function github(metodo, ruta, cuerpo) {
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!r.ok) throw new Error(`GitHub ${metodo} ${ruta} → ${r.status}`);
  return r.json();
}

async function comprobar() {
  const paginas = [...config.paginas];
  if (simular) paginas.push({ nombre: 'web /pagina-que-no-existe/ (simulada)', url: 'https://automateflow.es/pagina-que-no-existe/', texto: 'x' });
  const pruebas = paginas.map((p) => [p.nombre, async () => {
    const r = await conTiempo(p.url);
    return r.status === 200 && (await r.text()).includes(p.texto);
  }]);
  pruebas.push([config.ping.nombre, async () => {
    // Cuerpo vacío: el flujo lo rechaza con 400 sin entregar nada
    const r = await conTiempo(config.ping.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    let cuerpo = null;
    try { cuerpo = await r.json(); } catch { /* sin JSON */ }
    return evaluarPing(r.status, cuerpo);
  }]);
  const resultados = await Promise.all(pruebas.map(async ([nombre, fn]) => [nombre, await comprobarConReintento(fn, ESPERA)]));
  return resultados.filter(([, bien]) => !bien).map(([nombre]) => nombre);
}

async function vigilar() {
  const fallos = await comprobar();
  const abiertas = await github('GET', `/issues?state=open&labels=${config.etiqueta}&per_page=1`);
  const issue = abiertas[0];
  const ahora = new Date();
  const PENDIENTE = 'sin-avisar';
  const abierta = issue ? { numero: issue.number, actualizada: new Date(issue.updated_at), pendiente: issue.labels.some((l) => l.name === PENDIENTE) } : null;
  const { accion } = decidir({ fallos, abierta, ahora });
  const desde = issue ? new Date(issue.created_at) : ahora;
  const texto = mensaje(accion, { fallos, desde, ahora });
  console.log(`Fallos: ${fallos.join(', ') || 'ninguno'} → ${accion}`);
  if (accion === 'nada') return;
  // Primero se escribe en GitHub (el estado) y después se avisa: si GitHub falla no hay aviso y la Action sale en rojo;
  // si falla Telegram, la issue queda con la etiqueta «sin-avisar» y la siguiente pasada lo reintenta.
  if (accion === 'abrir') {
    const nueva = await github('POST', '/issues', { title: `Caída: ${fallos.join(', ')}`, body: texto.replace(/<\/?b>/g, '**'), labels: [config.etiqueta, PENDIENTE] });
    await telegram(texto);
    await github('DELETE', `/issues/${nueva.number}/labels/${PENDIENTE}`);
  }
  if (accion === 'reavisar') {
    await telegram(texto);
    await github('DELETE', `/issues/${issue.number}/labels/${PENDIENTE}`);
  }
  if (accion === 'recordar') {
    await github('POST', `/issues/${issue.number}/comments`, { body: `Sigue caída: ${fallos.join(', ')}` });
    await telegram(texto);
  }
  if (accion === 'cerrar') {
    await github('POST', `/issues/${issue.number}/comments`, { body: texto.replace(/<\/?b>/g, '**') });
    await github('PATCH', `/issues/${issue.number}`, { state: 'closed' });
    await telegram(texto);
  }
}

async function prueba() {
  let resumen;
  try {
    const r = await conTiempo(config.prueba, { method: 'POST', headers: { 'X-Vigilancia': VIGILANCIA_CLAVE, 'Content-Type': 'application/json' }, body: '{}' });
    resumen = r.ok ? await r.json() : { ok: false, flujo: `HTTP ${r.status}` };
  } catch (e) {
    resumen = { ok: false, flujo: `sin respuesta (${e.message})` };
  }
  console.log(JSON.stringify(resumen));
  if (resumen.ok) return;
  const lineas = Object.entries(resumen).filter(([k, v]) => k !== 'ok' && v !== 'ok').map(([k, v]) => `${k}: ${v}`);
  await telegram(`⚠️ <b>Prueba diaria de entrega</b>\n${lineas.join('\n').replace(/</g, '&lt;')}`);
}

await (modo === 'prueba' ? prueba() : vigilar());
