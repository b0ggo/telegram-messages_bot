const cheerio = require("cheerio");
const config = require("./config");
const { baixarPagina, resolverDestino, esperar } = require("./http");
const { gerarLinkAfiliado, limparLink, dominioDe, encontrarLoja } = require("./afiliados");
const { jaFoiEnviado } = require("./historico");

const BASE = "https://www.promobit.com.br";

const CHAVES_PRECO = ["offerPrice", "price", "currentPrice"];
const CHAVES_PRECO_ORIGINAL = ["offerOldPrice", "oldPrice", "originalPrice", "priceFrom", "fullPrice"];
const CHAVES_DESCONTO = ["discountPercentage", "discountPercent", "offerDiscount", "discount"];
const CHAVES_POPULARIDADE = ["offerLikes", "likes", "upvotes", "votes", "views", "clicks"];

function paraNumero(valor) {
  if (typeof valor === "number") return valor;
  if (typeof valor !== "string") return null;
  const limpo = valor.replace(/[^\d.,]/g, "");
  if (!limpo) return null;
  const numero = limpo.includes(",")
    ? parseFloat(limpo.replace(/\./g, "").replace(",", "."))
    : parseFloat(limpo);
  return Number.isFinite(numero) ? numero : null;
}

function procurar(no, nome) {
  if (!no || typeof no !== "object") return null;
  if (Object.prototype.hasOwnProperty.call(no, nome)) {
    const numero = paraNumero(no[nome]);
    if (numero !== null) return numero;
  }
  for (const valor of Object.values(no)) {
    const achado = procurar(valor, nome);
    if (achado !== null) return achado;
  }
  return null;
}

function buscarChave(no, nomes) {
  for (const nome of nomes) {
    const achado = procurar(no, nome);
    if (achado !== null) return achado;
  }
  return null;
}

function procurarObjeto(no, nome) {
  if (!no || typeof no !== "object") return null;
  const candidato = no[nome];
  if (candidato && typeof candidato === "object" && !Array.isArray(candidato)) return candidato;
  for (const valor of Object.values(no)) {
    const achado = procurarObjeto(valor, nome);
    if (achado) return achado;
  }
  return null;
}

function lerJsonEmbutido($) {
  let next = null;
  try {
    next = JSON.parse($("#__NEXT_DATA__").text());
  } catch {}
  const ld = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      ld.push(JSON.parse($(el).text()));
    } catch {}
  });
  return { next, ld };
}

function limparTitulo(texto) {
  return (texto || "").replace(/\s*[|–-]\s*Promobit.*$/i, "").trim();
}

function extrairDados(html) {
  const $ = cheerio.load(html);
  const titulo = limparTitulo($('meta[property="og:title"]').attr("content") || $("h1").first().text());
  const imagem = $('meta[property="og:image"]').attr("content") || null;
  const embutido = lerJsonEmbutido($);
  const raiz = procurarObjeto(embutido.next, "offer") || embutido.next;
  const preco = buscarChave(embutido.ld, ["price", "lowPrice"]) ?? buscarChave(raiz, CHAVES_PRECO);
  const precoOriginal = buscarChave(raiz, CHAVES_PRECO_ORIGINAL);
  const descontoInformado = buscarChave(raiz, CHAVES_DESCONTO);
  const popularidade = buscarChave(raiz, CHAVES_POPULARIDADE) ?? 0;
  const links = $("a[href]").map((_, el) => $(el).attr("href")).get();
  return { titulo, imagem, preco, precoOriginal, descontoInformado, popularidade, links };
}

function calcularDesconto(preco, original, informado) {
  if (original && original > preco) return Math.round((1 - preco / original) * 100);
  if (informado && informado > 0 && informado < 100) return Math.round(informado);
  return 0;
}

function idDaOferta(urlOferta) {
  const achado = urlOferta.match(/-(\d+)\/?$/);
  return achado ? achado[1] : null;
}

function extrairUrls(texto) {
  const normalizado = texto
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/&amp;/g, "&");
  const brutas = normalizado.match(/https?:\/\/[^\s"'<>\\)]+/g) || [];
  const urls = [];
  for (const bruta of brutas) {
    urls.push(bruta);
    try {
      const decodificada = decodeURIComponent(bruta);
      if (decodificada !== bruta) {
        urls.push(...(decodificada.match(/https?:\/\/[^\s"'<>\\&)]+/g) || []));
      }
    } catch {}
  }
  return urls;
}

const RASTREADORES = /linksynergy|awin1|zanox|lomadee|rakuten|sjv\.io|pntra|tkqlhce|redirect/i;

const IGNORAR = /promobit|promoby|google|facebook|gstatic|doubleclick|twitter|cloudflare|hotjar|clarity/i;

async function descobrirLinkDaLoja(urlOferta) {
  const id = idDaOferta(urlOferta);
  if (!id) throw new Error("id da oferta não encontrado na URL");

  const { html, urlFinal } = await baixarPagina(`${BASE}/Redirect/to/${id}/`);
  if (encontrarLoja(urlFinal)) return urlFinal;

  const urls = extrairUrls(html);
  const daLoja = urls.find((url) => encontrarLoja(url));
  if (daLoja) return daLoja;

  const externas = urls.filter((url) => !IGNORAR.test(url));
  let ultimoDominio = "";
  for (const url of externas.slice(0, 4)) {
    const { url: destino, corpo } = await resolverDestino(url);
    const achados = [destino, ...extrairUrls(destino)];
    if (RASTREADORES.test(dominioDe(destino))) achados.push(...extrairUrls(corpo));
    const daLojaFinal = achados.find((link) => encontrarLoja(link));
    if (daLojaFinal) return daLojaFinal;
    ultimoDominio = dominioDe(destino) || ultimoDominio;
  }
  throw new Error(`loja sem afiliado configurado (${ultimoDominio || "redirect não resolvido"})`);
}

async function listarUrlsDeOfertas() {
  const urls = new Set();
  for (const pagina of config.paginasDeOfertas) {
    try {
      const { html } = await baixarPagina(pagina);
      const $ = cheerio.load(html);
      $('a[href^="/oferta/"]').each((_, el) => {
        urls.add(new URL($(el).attr("href"), BASE).toString());
      });
    } catch (erro) {
      console.error(`Falha ao ler ${pagina}: ${erro.message}`);
    }
  }
  return [...urls];
}

async function lerDadosDaOferta(urlOferta) {
  const { html } = await baixarPagina(urlOferta);
  const dados = extrairDados(html);

  if (!dados.titulo) throw new Error("sem título");
  if (!dados.imagem) throw new Error("sem imagem");
  if (dados.preco === null) throw new Error("sem preço");

  return {
    urlOferta,
    titulo: dados.titulo,
    imagem: dados.imagem,
    preco: dados.preco,
    precoOriginal: dados.precoOriginal,
    desconto: calcularDesconto(dados.preco, dados.precoOriginal, dados.descontoInformado),
    popularidade: dados.popularidade,
  };
}

async function completarComLink(oferta) {
  const linkFinal = await descobrirLinkDaLoja(oferta.urlOferta);
  return {
    ...oferta,
    linkProduto: limparLink(linkFinal),
    linkAfiliado: gerarLinkAfiliado(linkFinal),
  };
}

async function lerOferta(urlOferta) {
  return completarComLink(await lerDadosDaOferta(urlOferta));
}

function pontuar(oferta) {
  return oferta.desconto + Math.log10(oferta.popularidade + 1) * 5;
}

function nomeCurto(url) {
  return url.split("/oferta/")[1] || url;
}

function bateuNoLimite(erro) {
  return /HTTP 429/.test(erro.message);
}

async function coletarOfertas() {
  const urls = (await listarUrlsDeOfertas()).filter((url) => !jaFoiEnviado(url));
  console.log(`${urls.length} ofertas novas na listagem`);

  const lidas = [];
  for (const url of urls.slice(0, config.candidatasPorRodada)) {
    try {
      const oferta = await lerDadosDaOferta(url);
      lidas.push(oferta);
      console.log(
        `Lida: ${oferta.titulo.slice(0, 45)} | R$ ${oferta.preco} | antes: ${oferta.precoOriginal ?? "?"} | ${oferta.desconto}% | popularidade ${oferta.popularidade}`
      );
    } catch (erro) {
      console.log(`Ignorada: ${nomeCurto(url)} -> ${erro.message}`);
      if (bateuNoLimite(erro)) {
        console.log("Promobit limitou os acessos, parando a leitura");
        break;
      }
    }
    await esperar(1500);
  }

  const ranking = lidas
    .filter((oferta) => oferta.desconto >= config.descontoMinimo)
    .sort((a, b) => pontuar(b) - pontuar(a));
  console.log(`${ranking.length} ofertas passaram no filtro de desconto (mínimo ${config.descontoMinimo}%)`);

  const prontas = [];
  for (const oferta of ranking) {
    if (prontas.length >= config.ofertasPorRodada + 2) break;
    try {
      prontas.push(await completarComLink(oferta));
    } catch (erro) {
      console.log(`Ignorada: ${nomeCurto(oferta.urlOferta)} -> ${erro.message}`);
      if (bateuNoLimite(erro)) {
        console.log("Promobit limitou os acessos, parando a busca de links");
        break;
      }
    }
    await esperar(3000);
  }
  return prontas;
}

module.exports = { coletarOfertas, listarUrlsDeOfertas, lerOferta, extrairDados, extrairUrls, idDaOferta };