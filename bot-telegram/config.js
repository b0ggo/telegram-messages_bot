require("dotenv").config();

const paginasDeOfertas = [
  "https://www.promobit.com.br/promocoes/loja/magazine-luiza/",
  "https://www.promobit.com.br/promocoes/loja/amazon/",
];

if (process.env.ML_MATT_WORD && process.env.ML_MATT_TOOL) {
  paginasDeOfertas.push("https://www.promobit.com.br/promocoes/loja/mercado-livre/");
}

module.exports = {
  token: process.env.TELEGRAM_TOKEN,
  chatId: process.env.TELEGRAM_CHAT_ID || "@canalmelhoresofertas",
  paginasDeOfertas,
  descontoMinimo: Number(process.env.DESCONTO_MINIMO || 20),
  candidatasPorRodada: Number(process.env.CANDIDATAS_POR_RODADA || 40),
  ofertasPorRodada: 1,
  tentativasDeLink: 6,
  esperaLeituraMs: Number(process.env.ESPERA_LEITURA_MS || 1500),
  idadeMaximaHoras: 48,
  soLojasOficiais: true,
  vendedorConfiavel:
    /oficial|autorizada|magalu|amazon|mercado livre|mercadolivre|\b(samsung|asus|acer|lg|apple|motorola|dell|lenovo|hp|philips|electrolux|brastemp|consul|tcl|hisense|xiaomi|jbl|sony|kabum|huawei|positivo|multilaser|intelbras|midea|panasonic|oster|philco|mondial|britania|tramontina|bosch)\b/i,
  cliquesMinimos: Number(process.env.CLIQUES_MINIMOS || 30),
  curtidasMinimas: Number(process.env.CURTIDAS_MINIMAS || 5),
  ritmoMinimo: Number(process.env.RITMO_MINIMO || 15),
  horasParaRelaxar: Number(process.env.HORAS_PARA_RELAXAR || 3),
  cliquesRelaxados: Number(process.env.CLIQUES_RELAXADOS || 10),
  curtidasRelaxadas: Number(process.env.CURTIDAS_RELAXADAS || 3),
  ritmoRelaxado: Number(process.env.RITMO_RELAXADO || 8),
};