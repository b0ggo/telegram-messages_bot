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

function gerarLinkMercadoLivre(linkOriginal) {
  const url = new URL(linkOriginal);
  if (!/MLBU?-?\d{5,}/i.test(url.pathname)) {
    throw new Error("link do Mercado Livre sem produto (página de perfil ou campanha)");
  }
  url.search = "";
  url.hash = "";
  url.searchParams.set("matt_word", process.env.ML_MATT_WORD);
  url.searchParams.set("matt_tool", process.env.ML_MATT_TOOL);
  return url.toString();
}

const LOJAS = {
  "magazineluiza.com.br": gerarLinkMagalu,
  "amazon.com.br": gerarLinkAmazon,
};

if (process.env.ML_MATT_WORD && process.env.ML_MATT_TOOL) {
  LOJAS["mercadolivre.com.br"] = gerarLinkMercadoLivre;
}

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

function ehLinkDeProduto(link) {
  const loja = encontrarLoja(link);
  if (!loja) return false;
  try {
    if (loja === "mercadolivre.com.br") return /MLBU?-?\d{5,}/i.test(new URL(link).pathname);
    if (loja === "amazon.com.br") return extrairAsin(link) !== null;
  } catch {
    return false;
  }
  return true;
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

module.exports = { gerarLinkAfiliado, limparLink, dominioDe, encontrarLoja, ehLinkDeProduto };