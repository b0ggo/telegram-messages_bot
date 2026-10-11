const cabecalhos = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept-Language": "pt-BR,pt;q=0.9",
  Accept: "text/html,application/xhtml+xml",
};

async function baixarPagina(url) {
  const resposta = await fetch(url, { headers: cabecalhos, redirect: "follow" });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url}`);
  return { html: await resposta.text(), urlFinal: resposta.url };
}

async function resolverUrlFinal(url) {
  const resposta = await fetch(url, { headers: cabecalhos, redirect: "follow" });
  return resposta.url;
}

async function resolverDestino(url) {
  const resposta = await fetch(url, { headers: cabecalhos, redirect: "follow" });
  const corpo = await resposta.text().catch(() => "");
  return { url: resposta.url, corpo };
}

function esperar(ms) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

module.exports = { baixarPagina, resolverUrlFinal, resolverDestino, esperar };