const TelegramBot = require("node-telegram-bot-api");
const config = require("./config");

const bot = new TelegramBot(config.token, { polling: false });

async function enviarOferta(oferta, legenda) {
  try {
    await bot.sendPhoto(config.chatId, oferta.imagem, { caption: legenda });
  } catch (erro) {
    console.warn(`Foto falhou (${erro.message}), enviando só o texto`);
    await bot.sendMessage(config.chatId, legenda);
  }
}

module.exports = { enviarOferta };
