const fs = require("fs");
const { baixarPagina } = require("./http");
const { coletarOfertas } = require("./scraper");

async function depurar() {
  const ofertas = await coletarOfertas();
  if (!ofertas.length) {
    console.log("Nenhuma oferta passou nos critérios.");
    return;
  }

  console.table(
    ofertas.map((oferta) => ({
      titulo: oferta.titulo.slice(0, 40),
      preco: oferta.preco,
      desconto: oferta.desconto,
    }))
  );
  for (const oferta of ofertas) {
    console.log(`\n${oferta.titulo}\n${oferta.linkAfiliado}`);
  }

  const { html } = await baixarPagina(ofertas[0].urlOferta);
  fs.writeFileSync("debug-oferta.html", html);
  console.log(`\nHTML da melhor oferta (${ofertas[0].titulo}) salvo em debug-oferta.html`);
}

depurar().catch(console.error);