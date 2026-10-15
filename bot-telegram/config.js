require("dotenv").config();

module.exports = {
  token: process.env.TELEGRAM_TOKEN,
  chatId: "@canalDeVendasTeste",
  paginasDeOfertas: ["https://www.promobit.com.br/promocoes/loja/magazine-luiza/"],
  descontoMinimo: Number(process.env.DESCONTO_MINIMO || 20),
  candidatasPorRodada: 20,
  ofertasPorRodada: 1,
  tentativasDeLink: 6,
  idadeMaximaHoras: 48,
  soLojasOficiais: true,
  cliquesMinimos: Number(process.env.CLIQUES_MINIMOS || 30),
  curtidasMinimas: Number(process.env.CURTIDAS_MINIMAS || 5),
};