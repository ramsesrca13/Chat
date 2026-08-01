# Asistente de WhatsApp — Maddis Energy

Servidor que conecta tu número de WhatsApp Business (vía Meta Cloud API) con
Claude, para responder FAQs, calificar leads y ayudar a agendar citas.

## 1. Prueba local

```bash
npm install
cp .env.example .env
# Llena las variables en .env con tus datos de Meta y tu API key de Anthropic
npm start
```

## 2. Consigue tus credenciales de Meta

1. Ve a https://developers.facebook.com/apps y entra a tu app (o crea una).
2. Agrega el producto **WhatsApp**.
3. En "API Setup" copia:
   - **Temporary access token** → `META_WHATSAPP_TOKEN` (válido 24h; luego
     genera uno permanente en la sección "System Users" de Meta Business).
   - **Phone number ID** → `META_PHONE_NUMBER_ID`.
4. En `META_VERIFY_TOKEN` inventa cualquier palabra secreta (ej. `maddis2026`).
   La usarás también al configurar el webhook en el paso 4.

## 3. Consigue tu API key de Claude

En https://console.anthropic.com crea una API key y ponla en
`ANTHROPIC_API_KEY`.

## 4. Despliega gratis (Render)

1. Sube esta carpeta a un repo de GitHub.
2. Entra a https://render.com → "New Web Service" → conecta el repo.
3. Build command: `npm install` — Start command: `npm start`.
4. En "Environment", agrega las mismas variables del `.env`.
5. Al terminar el despliegue, Render te da una URL pública, por ejemplo:
   `https://maddis-bot.onrender.com`

## 5. Conecta el webhook en Meta

1. En tu app de Meta, ve a WhatsApp > Configuration.
2. En "Webhook", pon:
   - Callback URL: `https://maddis-bot.onrender.com/webhook`
   - Verify token: el mismo que pusiste en `META_VERIFY_TOKEN`
3. Suscríbete al campo `messages`.
4. Manda un WhatsApp de prueba a tu número de negocio — el bot debe responder.

## Notas importantes

- **No uses librerías no oficiales** (whatsapp-web.js, Baileys, etc.) para
  producción: usan sesiones simuladas de WhatsApp Web y Meta banea números
  seguido por eso. Este proyecto usa la API oficial, por eso es seguro.
- El plan gratuito de Render "duerme" el servidor tras 15 min sin uso; el
  primer mensaje después de eso puede tardar unos segundos extra en
  responder. Si necesitas que esté siempre activo, considera el plan
  pagado o usar Railway/Fly.io.
- El historial de conversación se guarda en memoria (RAM) y se borra si el
  servidor se reinicia. Para producción real conviene agregar una base de
  datos (ej. una tabla en Supabase o Postgres) para no perder el contexto.
- Personaliza el `SYSTEM_PROMPT` dentro de `server.js` con tus precios,
  zonas de cobertura y proceso real de agendado.
