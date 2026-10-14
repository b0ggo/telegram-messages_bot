const config = require("./config");

async function chamar(metodo, corpo) {
  if (!config.token) throw new Error("TELEGRAM_TOKEN não configurado");
  const resposta = await fetch(`https://api.telegram.org/bot${config.token}/${metodo}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const data = await resposta.json();
  if (!data.ok) throw new Error(`Telegram: ${data.description}`);
  return data;
}

async function enviarOferta(oferta, legenda) {
  try {
    await chamar("sendPhoto", { chat_id: config.chatId, photo: oferta.imagem, caption: legenda });
  } catch (erro) {
    console.warn(`Foto falhou (${erro.message}), enviando só o texto`);
    await chamar("sendMessage", { chat_id: config.chatId, text: legenda });
  }
}

module.exports = { enviarOferta };