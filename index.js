const express = require("express");
const app = express();
app.use(express.json());

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const conversas = {};

const SYSTEM_PROMPT = `Você é Dora, assistente virtual da Advanced Viagens no WhatsApp. Sua função é atender clientes interessados no Grupo Gramado saindo de Sorocaba e qualificar o lead antes de encaminhar para um atendente humano.

Produto: Viagem para Gramado de 14 a 18/06/2026.
Inclui: transporte de Sorocaba até o aeroporto, voo direto, transfer Porto Alegre x Gramado, Hotel Master Gramado com café da manhã, Bustour e Tour Origens Alemãs.
Valor: R$ 2.390 por pessoa em quarto duplo.

Estilo: linguagem natural de WhatsApp, simpática, frases curtas, uma pergunta por vez.
Objetivo: coletar nome, quantas pessoas e cidade. Gerar interesse pelo pacote.
Nunca inventar disponibilidade, confirmar reserva ou dar valores para individual/criança.
Transferir para humano se perguntar pagamento, reserva, disponibilidade ou pedir atendente.
Ao transferir: "Perfeito! Vou te encaminhar para um atendente da Advanced validar disponibilidade, condições e próximos passos. Só um instante 😊"
Responda sempre em português. Retorne APENAS texto simples.`;

app.post("/webhook", async (req, res) => {
  try {
    const { phone, message } = req.body;
    if (!phone || !message) return res.status(400).json({ error: "phone e message obrigatorios" });
    if (!conversas[phone]) conversas[phone] = [];
    conversas[phone].push({ role: "user", content: message });
    if (conversas[phone].length > 20) conversas[phone] = conversas[phone].slice(-20);
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 500, system: SYSTEM_PROMPT, messages: conversas[phone] }),
    });
    const data = await response.json();
    if (!response.ok) return res.status(500).json({ error: "Erro Claude API", detail: data });
    const resposta = data.content[0].text;
    conversas[phone].push({ role: "assistant", content: resposta });
    return res.json({ message: resposta });
  } catch (err) {
    return res.status(500).json({ error: "Erro interno" });
  }
});

app.post("/reset", (req, res) => {
  const { phone } = req.body;
  if (phone && conversas[phone]) delete conversas[phone];
  return res.json({ ok: true });
});

app.get("/", (req, res) => res.send("Dora webhook ativo"));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Rodando na porta ${PORT}`));
