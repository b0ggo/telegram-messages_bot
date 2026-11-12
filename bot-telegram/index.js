const config = require("./config");
const { coletarOfertas } = require("./scraper");
const { montarLegenda } = require("./ia");
const { enviarOferta } = require("./telegram");
const { jaFoiEnviado, marcarComoEnviado, registrarEnvio } = require("./historico");

async function rodar() {
  const ofertas = await coletarOfertas();
  const novas = ofertas.filter((oferta) => !jaFoiEnviado(oferta.linkProduto));

  if (!novas.length) {
    console.log("Nenhuma oferta nova dentro dos critérios.");
    return;
  }

  let enviadas = 0;
  for (const oferta of novas) {
    if (enviadas >= config.ofertasPorRodada) break;
    try {
      const legenda = await montarLegenda(oferta);
      await enviarOferta(oferta, legenda);
      marcarComoEnviado(oferta.urlOferta, oferta.linkProduto);
      registrarEnvio();
      enviadas++;
      console.log(`Enviado: ${oferta.titulo} (${oferta.desconto}% OFF)`);
    } catch (erro) {
      console.error(`Erro ao enviar "${oferta.titulo}": ${erro.message}`);
    }
  }
}

rodar().catch((erro) => {
  console.error(erro);
  process.exit(1);
});