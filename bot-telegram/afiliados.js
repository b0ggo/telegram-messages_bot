require("dotenv").config();

function gerarLinkMagalu(linkOriginal) {
  const partner = process.env.MAGALU_PARTNER_ID || "3440";
  const promoter = process.env.MAGALU_PROMOTER_ID || "1572768";
  const url = new URL(linkOriginal);
  url.search = "";
  url.hash = "";
  url.searchParams.set("partner_id", partner);
  url.searchParams.set("promoter_id", promoter);
  url.searchParams.set("utm_source", "divulgador");
  url.searchParams.set("utm_medium", "magalu");
  url.searchParams.set("utm_campaign", promoter);
  return url.toString();
}

function extrairAsin(link) {
  const achado = new URL(link).pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|d)\/([A-Z0-9]{10})(?:\/|$)/i);
  return achado ? achado[1].toUpperCase() : null;
}

function gerarLinkAmazon(linkOriginal) {
  const asin = extrairAsin(linkOriginal);
  if (!asin) throw new Error("link da Amazon sem produto");
  const tag = process.env.AMAZON_TAG || "showdeofer0da-20";
  return `https://www.amazon.com.br/dp/${asin}?tag=${tag}`;
}

const LOJAS = {
  "magazineluiza.com.br": gerarLinkMagalu,
  "amazon.com.br": gerarLinkAmazon,
};

function dominioDe(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function encontrarLoja(link) {
  const dominio = dominioDe(link);
  return (
    Object.keys(LOJAS).find((loja) => dominio === loja || dominio.endsWith(`.${loja}`)) || null
  );
}

function gerarLinkAfiliado(link) {
  const loja = encontrarLoja(link);
  return loja ? LOJAS[loja](link) : null;
}

function limparLink(link) {
  const url = new URL(link);
  if (encontrarLoja(link) === "amazon.com.br") {
    const asin = extrairAsin(link);
    if (asin) return `https://www.amazon.com.br/dp/${asin}`;
  }
  url.search = "";
  url.hash = "";
  return url.toString();
}

module.exports = { gerarLinkAfiliado, limparLink, dominioDe, encontrarLoja };