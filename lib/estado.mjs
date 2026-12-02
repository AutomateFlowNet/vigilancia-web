// Lógica pura del vigilante: qué hacer con los fallos de esta pasada y qué mensaje mandar.
const HORA = 3600000;
export const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function decidir({ fallos, abierta, ahora }) {
  if (!abierta) return { accion: fallos.length ? 'abrir' : 'nada' };
  if (!fallos.length) return { accion: 'cerrar' };
  // La issue se abrió pero el aviso de Telegram no salió: se reintenta en cada pasada
  if (abierta.pendiente) return { accion: 'reavisar' };
  return { accion: ahora - abierta.actualizada >= 6 * HORA ? 'recordar' : 'nada' };
}

export function mensaje(accion, { fallos, desde, ahora }) {
  if (accion === 'abrir' || accion === 'reavisar') return `🔴 <b>Web caída</b>\n${esc(fallos.join('\n'))}`;
  if (accion === 'cerrar') return `🟢 <b>Web recuperada</b> tras ${Math.round((ahora - desde) / 60000)} min`;
  if (accion === 'recordar') return `🔴 Sigue caída desde hace ${Math.floor((ahora - desde) / HORA)} h:\n${esc(fallos.join('\n'))}`;
  return '';
}

// Devuelve true si va bien o el motivo del fallo (texto) tras un segundo intento
export async function comprobarConReintento(fn, esperaMs = 30000) {
  const intento = async () => { try { return (await fn()) ? true : 'fallo'; } catch (e) { return String(e?.message || 'fallo').slice(0, 150); } };
  if ((await intento()) === true) return true;
  await new Promise((r) => setTimeout(r, esperaMs));
  return intento();
}

// Motivo por el que una página no está bien, o null. «Falta el texto» suele ser un cambio en la web, no una caída
export function revisarPagina(status, html, texto) {
  if (status !== 200) return `HTTP ${status}`;
  if (!String(html).includes(texto)) return `falta el texto «${texto}» (¿se ha cambiado en la web?)`;
  return null;
}

// Aviso de la prueba diaria (null si todo va bien) y versión para el log público, sin los mensajes de error
export function mensajePrueba(resumen) {
  if (resumen.ok) return null;
  const lineas = Object.entries(resumen).filter(([k, v]) => k !== 'ok' && v !== 'ok').map(([k, v]) => `${k}: ${v}`);
  return `⚠️ <b>Prueba diaria de entrega</b>\n${esc(lineas.join('\n'))}`;
}
export const resumenPublico = (resumen) => Object.fromEntries(Object.entries(resumen).map(([k, v]) => [k, k === 'ok' ? v : v === 'ok' ? 'ok' : 'fallo']));

// Control de que la prueba diaria (06:37 UTC) se ha hecho: una vez al día, en la pasada de las 10:00 UTC
export const enVentanaControl = (ahora) => ahora.getUTCHours() === 10 && ahora.getUTCMinutes() < 15;
export const pruebaPerdida = (runs, ahora) => !runs.some((r) => r.display_title === 'Prueba diaria' && String(r.created_at).startsWith(ahora.toISOString().slice(0, 10)));

export const latidoPendiente = (ultimoCommit, ahora) => ahora - ultimoCommit >= 30 * 24 * HORA;

export const evaluarPing = (status, cuerpo) => status === 400 && typeof cuerpo === 'object' && cuerpo !== null && cuerpo.ok === false;
