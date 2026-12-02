// Qué lanzar en GitHub según el cron de Cloudflare que ha saltado.
export const CRON_PRUEBA = '37 6 * * *';
export const modoDe = (cron) => (cron === CRON_PRUEBA ? 'prueba' : 'vigilar');

export function peticionDisparo(modo, token) {
  return {
    url: 'https://api.github.com/repos/AutomateFlowNet/vigilancia-web/actions/workflows/vigilar.yml/dispatches',
    opciones: {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'vigilancia-web-disparador', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { modo, simular: false } }),
    },
  };
}
