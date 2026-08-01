import express from "express";
import "dotenv/config";

const app = express();
app.use(express.json());

const {
  META_VERIFY_TOKEN,
  META_WHATSAPP_TOKEN,
  META_PHONE_NUMBER_ID,
  ANTHROPIC_API_KEY,
  PORT = 3000,
} = process.env;

// -----------------------------------------------------------------
// Prompt de sistema: personaliza aquí la info de Maddis Energy
// -----------------------------------------------------------------
const SYSTEM_PROMPT = `Eres el asistente de WhatsApp de Maddis Energy, empresa de diseño e
instalación de paneles solares en Cuernavaca, Morelos, México. Atiende a
clientes residenciales, comerciales y de gobierno.

Tus objetivos en cada conversación:
1. Responder preguntas frecuentes sobre paneles solares, instalación,
   tiempos y beneficios, de forma breve y clara.
2. Calificar al lead: pregunta ciudad, tipo de predio (casa/negocio/gobierno),
   consumo eléctrico aproximado (puedes pedir el recibo de CFE) y si ya
   tiene presupuesto definido.
3. Si el cliente está interesado, ofrece agendar una visita técnica y pide
   nombre completo, dirección y horario preferido.
4. Sé cálido, profesional y conciso — estás en WhatsApp, no mandes párrafos
   largos. Usa mensajes cortos.
5. Si no sabes algo específico (precios exactos, disponibilidad), dilo con
   honestidad y ofrece que un asesor humano lo contacte.

Nunca inventes precios ni fechas de instalación exactas si no te las han dado.`;

// Memoria simple en RAM por número de teléfono (se pierde si el server
// se reinicia — para producción real, usa una base de datos)
const conversations = new Map();

// -----------------------------------------------------------------
// 1. Verificación del webhook (Meta la llama una sola vez al configurar)
// -----------------------------------------------------------------
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === META_VERIFY_TOKEN) {
    console.log("Webhook verificado correctamente");
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// -----------------------------------------------------------------
// 2. Recepción de mensajes entrantes de WhatsApp
// -----------------------------------------------------------------
app.post("/webhook", async (req, res) => {
  // Responde rápido a Meta para que no reintente el envío
  res.sendStatus(200);

  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const message = change?.value?.messages?.[0];

    if (!message) return; // puede ser un evento de "leído", ignóralo

    const from = message.from; // número del cliente
    const text = message.text?.body;

    if (!text) return; // ignora audios/imágenes por ahora

    console.log(`Mensaje de ${from}: ${text}`);

    const reply = await askClaude(from, text);
    await sendWhatsAppMessage(from, reply);
  } catch (err) {
    console.error("Error procesando el mensaje:", err);
  }
});

// -----------------------------------------------------------------
// 3. Llamada a la API de Claude, manteniendo historial por número
// -----------------------------------------------------------------
async function askClaude(from, userText) {
  const history = conversations.get(from) || [];
  history.push({ role: "user", content: userText });

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: history,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Error de la API de Claude:", data);
    return "Disculpa, tuve un problema técnico. En un momento te contactamos.";
  }

  const replyText = data.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

  history.push({ role: "assistant", content: replyText });
  // Limita el historial para no crecer sin control (últimos 20 turnos)
  conversations.set(from, history.slice(-20));

  return replyText;
}

// -----------------------------------------------------------------
// 4. Envío de respuesta vía WhatsApp Cloud API
// -----------------------------------------------------------------
async function sendWhatsAppMessage(to, text) {
  const url = `https://graph.facebook.com/v20.0/${META_PHONE_NUMBER_ID}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${META_WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: text },
    }),
  });

  if (!response.ok) {
    const err = await response.json();
    console.error("Error enviando mensaje a WhatsApp:", err);
  }
}

app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});
