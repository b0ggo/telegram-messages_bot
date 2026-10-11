require("dotenv").config();

function gerarLinkMagalu(linkOriginal) {
  const partner = process.env.MAGALU_PARTNER_ID;
  const promoter = process.env.MAGALU_PROMOTER_ID;
  if (!partner || !promoter) {
    throw new Error("MAGALU_PARTNER_ID e MAGALU_PROMOTER_ID não configurados");
  }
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

const LOJAS = {
  "magazineluiza.com.br": gerarLinkMagalu,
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
  url.search = "";
  url.hash = "";
  return url.toString();
}

module.exports = { gerarLinkAfiliado, limparLink, dominioDe, encontrarLoja };
