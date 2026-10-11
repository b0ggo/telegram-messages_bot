const fs = require("fs");
const { baixarPagina } = require("./http");
const { listarUrlsDeOfertas, coletarOfertas } = require("./scraper");

async function depurar() {
  const urls = await listarUrlsDeOfertas();
  console.log(`Ofertas encontradas na listagem: ${urls.length}`);
  if (!urls.length) return;

  const { html } = await baixarPagina(urls[0]);
  fs.writeFileSync("debug-oferta.html", html);
  console.log("HTML da primeira oferta salvo em debug-oferta.html");

  const ofertas = await coletarOfertas();
  console.table(
    ofertas.map((oferta) => ({
      titulo: oferta.titulo.slice(0, 40),
      preco: oferta.preco,
      desconto: oferta.desconto,
      link: oferta.linkAfiliado.slice(0, 70),
    }))
  );
}

depurar().catch(console.error);