# vigilancia-web

Vigila `automateflow.es` desde GitHub Actions, fuera del servidor donde corren los formularios, y avisa por Telegram.

- **Cada 15 minutos:** comprueba que tres páginas responden con su texto esperado y que el webhook de formularios rechaza un envío vacío (400). Un fallo cuenta solo si se repite a los 30 segundos.
- **Si algo cae:** manda «🔴 Web caída» y abre una *issue* con la etiqueta `caida`. Mientras siga caído, recuerda cada 6 horas. Al recuperarse, manda «🟢 Web recuperada» y cierra la *issue*. Las *issues* son el historial de caídas.
- **Una vez al día:** llama al flujo de prueba de las vías de entrega (correo, CRM y Telegram) y avisa solo si algo falla.
- **Latido:** un commit cada 30 días para que GitHub no desactive las Actions programadas.

## Probar

Pestaña Actions → «Vigilar» → Run workflow:
- `simular` marcado: añade una página que no existe. Debe llegar «🔴 Web caída». Después se lanza sin `simular` y debe llegar «🟢 Web recuperada».
- `modo: prueba`: lanza la prueba diaria.

Pruebas de la lógica: `npm test` (Node 22, sin dependencias).

## Secretos

`TELEGRAM_TOKEN`, `TELEGRAM_CHAT` y `VIGILANCIA_CLAVE`, en Settings → Secrets and variables → Actions. Nunca en el código.
