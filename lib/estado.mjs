// Lógica pura del vigilante: qué hacer con los fallos de esta pasada y qué mensaje mandar.
const HORA = 3600000;

export function decidir({ fallos, abierta, ahora }) {
  if (!abierta) return { accion: fallos.length ? 'abrir' : 'nada' };
  if (!fallos.length) return { accion: 'cerrar' };
  // La issue se abrió pero el aviso de Telegram no salió: se reintenta en cada pasada
  if (abierta.pendiente) return { accion: 'reavisar' };
  return { accion: ahora - abierta.actualizada >= 6 * HORA ? 'recordar' : 'nada' };
}

export function mensaje(accion, { fallos, desde, ahora }) {
  if (accion === 'abrir' || accion === 'reavisar') return `🔴 <b>Web caída</b>\n${fallos.join('\n')}`;
  if (accion === 'cerrar') return `🟢 <b>Web recuperada</b> tras ${Math.round((ahora - desde) / 60000)} min`;
  if (accion === 'recordar') return `🔴 Sigue caída desde hace ${Math.floor((ahora - desde) / HORA)} h:\n${fallos.join('\n')}`;
  return '';
}

export async function comprobarConReintento(fn, esperaMs = 30000) {
  const intento = async () => { try { return Boolean(await fn()); } catch { return false; } };
  if (await intento()) return true;
  await new Promise((r) => setTimeout(r, esperaMs));
  return intento();
}

export const latidoPendiente = (ultimoCommit, ahora) => ahora - ultimoCommit >= 30 * 24 * HORA;

export const evaluarPing = (status, cuerpo) => status === 400 && typeof cuerpo === 'object' && cuerpo !== null && cuerpo.ok === false;
