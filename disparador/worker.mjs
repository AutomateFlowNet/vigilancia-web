// Disparador del vigilante: el cron de GitHub Actions no arrancaba en este repo (02/12/2026), así que lo lanza
// un Worker de Cloudflare con Cron Triggers. Solo dispara; las comprobaciones, issues y avisos siguen en la Action.
// Secreto: GITHUB_DISPARO (token fine-grained, solo este repo, Actions: read and write).
import { modoDe, peticionDisparo } from './disparo.mjs';

export default {
  async scheduled(evento, env) {
    const { url, opciones } = peticionDisparo(modoDe(evento.cron), env.GITHUB_DISPARO);
    const r = await fetch(url, opciones);
    if (r.status !== 204) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
  },
};
