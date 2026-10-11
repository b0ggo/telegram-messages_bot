const fs = require("fs");
const { baixarPagina, resolverUrlFinal } = require("./http");
const { listarUrlsDeOfertas, extrairUrls, idDaOferta } = require("./scraper");

async function depurar() {
  const ofertas = await listarUrlsDeOfertas();
  const id = idDaOferta(ofertas[0]);
  const { html } = await baixarPagina(`https://www.promobit.com.br/Redirect/to/${id}/`);
  fs.writeFileSync("debug-redirect.html", html);
  console.log(`Página de redirect da oferta ${id} salva em debug-redirect.html (${html.length} caracteres)`);

  const urls = [...new Set(extrairUrls(html))];
  console.log("URLs encontradas dentro da página:");
  for (const url of urls) console.log(" ", url.slice(0, 160));

  const gatilhos = html.match(/.{0,80}(location|href|redirect|window\.open).{0,120}/gi) || [];
  console.log("\nTrechos com location/href/redirect:");
  for (const trecho of gatilhos.slice(0, 8)) console.log(" ", trecho.replace(/\s+/g, " "));
}

depurar().catch(console.error);