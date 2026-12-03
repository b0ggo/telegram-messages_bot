const cheerio = require("cheerio");
const config = require("./config");
const { baixarPagina, resolverDestino, esperar } = require("./http");
const { gerarLinkAfiliado, limparLink, dominioDe, encontrarLoja, ehLinkDeProduto } = require("./afiliados");
const { jaFoiEnviado, horasDesdeUltimoEnvio } = require("./historico");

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
  return (texto || "")
    .replace(/\s*[|–-]\s*Promobit.*$/i, "")
    .replace(/^Por R\$\s*[\d.,]+:\s*/i, "")
    .trim();
}

function limparCupom(cupom) {
  if (typeof cupom !== "string") return null;
  const limpo = cupom.trim();
  return limpo && !/^none$/i.test(limpo) ? limpo : null;
}

function lerData(texto) {
  if (!texto) return null;
  const data = new Date(texto.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  return Number.isNaN(data.getTime()) ? null : data;
}

function dadosDoPromobit(oferta, $) {
  return {
    titulo: limparTitulo(oferta.offerTitle),
    imagem:
      $('meta[property="og:image"]').attr("content") ||
      (oferta.offerPhoto ? `https://i.promobit.com.br/268${oferta.offerPhoto}` : null),
    preco: paraNumero(oferta.offerPrice),
    precoOriginal: paraNumero(oferta.offerOldPrice),
    descontoInformado: paraNumero(oferta.offerDiscontPercentage),
    cliques: paraNumero(oferta.offerClicks) ?? 0,
    curtidas: paraNumero(oferta.offerLikes) ?? 0,
    cupom: limparCupom(oferta.offerCoupon),
    dominioLoja: oferta.storeDomain || null,
    vendedor: oferta.storeMarketplace?.storeMarketplaceName || null,
    publicadaEm: lerData(oferta.offerPublished),
    status: oferta.offerStatusName || null,
    idRedirect: oferta.offerId ? String(oferta.offerId) : null,
  };
}

function dadosGenericos($, embutido, html) {
  const raiz = procurarObjeto(embutido.next, "offer") || embutido.next;
  return {
    titulo: limparTitulo($('meta[property="og:title"]').attr("content") || $("h1").first().text()),
    imagem: $('meta[property="og:image"]').attr("content") || null,
    preco: buscarChave(embutido.ld, ["price", "lowPrice"]) ?? buscarChave(raiz, CHAVES_PRECO),
    precoOriginal: buscarChave(raiz, CHAVES_PRECO_ORIGINAL),
    descontoInformado: buscarChave(raiz, CHAVES_DESCONTO),
    cliques: 0,
    curtidas: buscarChave(raiz, CHAVES_POPULARIDADE) ?? 0,
    cupom: null,
    dominioLoja: null,
    vendedor: null,
    publicadaEm: null,
    status: null,
    idRedirect: (html.match(/Redirect\/to\/(\d+)/i) || [])[1] || null,
  };
}

function extrairDados(html) {
  const $ = cheerio.load(html);
  const embutido = lerJsonEmbutido($);
  const oferta = embutido.next?.props?.pageProps?.serverOffer;
  if (oferta) return dadosDoPromobit(oferta, $);
  return dadosGenericos($, embutido, html);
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

const STATUS_INVALIDOS = /expir|reject|delet|pend|inativ|inactive|remov|cancel|esgot/i;

const IGNORAR = /promobit|promoby|google|facebook|gstatic|doubleclick|twitter|cloudflare|hotjar|clarity/i;

function caminhoDe(link) {
  try {
    return new URL(link).pathname;
  } catch {
    return "";
  }
}

async function descobrirLinkDaLoja(oferta) {
  const id = oferta.idRedirect || idDaOferta(oferta.urlOferta);
  if (!id) throw new Error("id da oferta não encontrado na URL");

  const { html, urlFinal } = await baixarPagina(`${BASE}/Redirect/to/${id}/`);
  if (ehLinkDeProduto(urlFinal)) return urlFinal;

  const urls = extrairUrls(html);
  const daLoja = urls.find((url) => ehLinkDeProduto(url));
  if (daLoja) return daLoja;

  const externas = urls.filter((url) => !IGNORAR.test(url));
  let ultimoDominio = "";
  for (const url of externas.slice(0, 4)) {
    const { url: destino, corpo } = await resolverDestino(url);
    const achados = [destino, ...extrairUrls(destino)];
    const intermediaria = RASTREADORES.test(dominioDe(destino)) || caminhoDe(destino).startsWith("/social/");
    if (intermediaria) achados.push(...extrairUrls(corpo));
    const daLojaFinal = achados.find((link) => ehLinkDeProduto(link));
    if (daLojaFinal) return daLojaFinal;
    ultimoDominio = dominioDe(destino) || ultimoDominio;
  }

  if (ultimoDominio && encontrarLoja(`https://${ultimoDominio}`)) {
    throw new Error(`link de ${ultimoDominio} sem produto identificável (página de perfil ou campanha)`);
  }
  throw new Error(`loja sem afiliado configurado (${ultimoDominio || "redirect não resolvido"})`);
}

async function listarUrlsDeOfertas() {
  const porPagina = [];
  for (const pagina of config.paginasDeOfertas) {
    const urls = new Set();
    try {
      const { html } = await baixarPagina(pagina);
      const $ = cheerio.load(html);
      $('a[href^="/oferta/"]').each((_, el) => {
        urls.add(new URL($(el).attr("href"), BASE).toString());
      });
    } catch (erro) {
      console.error(`Falha ao ler ${pagina}: ${erro.message}`);
    }
    porPagina.push([...urls]);
  }

  const intercaladas = [];
  const vistos = new Set();
  const maior = Math.max(0, ...porPagina.map((lista) => lista.length));
  for (let i = 0; i < maior; i++) {
    for (const lista of porPagina) {
      const url = lista[i];
      if (url && !vistos.has(url)) {
        vistos.add(url);
        intercaladas.push(url);
      }
    }
  }
  return intercaladas;
}

function recusar(dados, motivo, extra = {}) {
  const erro = new Error(motivo);
  erro.loja = dados.dominioLoja;
  return Object.assign(erro, extra);
}

async function lerDadosDaOferta(urlOferta) {
  const { html } = await baixarPagina(urlOferta);
  const dados = extrairDados(html);

  if (!dados.titulo) throw recusar(dados, "sem título");
  if (!dados.imagem) throw recusar(dados, "sem imagem");
  if (dados.preco === null || dados.preco <= 0) throw recusar(dados, "sem preço");
  if (dados.status && STATUS_INVALIDOS.test(dados.status)) throw recusar(dados, `oferta ${dados.status.toLowerCase()}`);

  const ehTerceiro = config.soLojasOficiais && dados.vendedor && !config.vendedorConfiavel.test(dados.vendedor);
  const terceiroValidado = config.terceirosMinimoCliques > 0 && dados.cliques >= config.terceirosMinimoCliques;
  if (ehTerceiro && !terceiroValidado) {
    throw recusar(dados, `vendedor terceiro (${dados.vendedor})`, { terceiro: true });
  }

  if (dados.dominioLoja && !encontrarLoja(`https://${dados.dominioLoja}`)) {
    throw recusar(dados, `loja sem afiliado configurado (${dados.dominioLoja})`);
  }

  const horas = dados.publicadaEm ? (Date.now() - dados.publicadaEm.getTime()) / 3600000 : null;
  if (horas !== null && horas > config.idadeMaximaHoras) {
    throw recusar(dados, `oferta antiga (${Math.round(horas)}h)`);
  }

  return {
    urlOferta,
    idRedirect: dados.idRedirect,
    titulo: dados.titulo,
    imagem: dados.imagem,
    preco: dados.preco,
    precoOriginal: dados.precoOriginal,
    desconto: calcularDesconto(dados.preco, dados.precoOriginal, dados.descontoInformado),
    cliques: dados.cliques,
    curtidas: dados.curtidas,
    cupom: dados.cupom,
    vendedor: dados.vendedor,
    terceiro: Boolean(ehTerceiro),
    dominioLoja: dados.dominioLoja,
    horas,
  };
}

async function completarComLink(oferta) {
  const linkFinal = await descobrirLinkDaLoja(oferta);
  return {
    ...oferta,
    loja: encontrarLoja(linkFinal),
    linkProduto: limparLink(linkFinal),
    linkAfiliado: gerarLinkAfiliado(linkFinal),
  };
}

async function lerOferta(urlOferta) {
  return completarComLink(await lerDadosDaOferta(urlOferta));
}

function pontuar(oferta) {
  const ritmo = oferta.cliques / Math.max(oferta.horas ?? 24, 2);
  return Math.min(oferta.desconto, 40) * 0.3 + Math.log10(ritmo + 1) * 25 + oferta.curtidas * 2;
}

function limitesDeEngajamento(relaxar) {
  return relaxar
    ? { cliques: config.cliquesRelaxados, curtidas: config.curtidasRelaxadas, ritmo: config.ritmoRelaxado }
    : { cliques: config.cliquesMinimos, curtidas: config.curtidasMinimas, ritmo: config.ritmoMinimo };
}

function validadaPelaComunidade(oferta, limites) {
  if (oferta.curtidas < 0) return false;
  const ritmo = oferta.cliques / Math.max(oferta.horas ?? 24, 1);
  return oferta.cliques >= limites.cliques || oferta.curtidas >= limites.curtidas || ritmo >= limites.ritmo;
}

function contarPorLoja(resumo, loja, campo) {
  const chave = loja || "?";
  resumo[chave] = resumo[chave] || { lidas: 0, terceiros: 0, outras: 0 };
  resumo[chave][campo]++;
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
  const resumo = {};
  for (const url of urls.slice(0, config.candidatasPorRodada)) {
    try {
      const oferta = await lerDadosDaOferta(url);
      lidas.push(oferta);
      contarPorLoja(resumo, oferta.dominioLoja, "lidas");
      console.log(
        `Lida: ${oferta.titulo.slice(0, 40)} | R$ ${oferta.preco} | antes: ${oferta.precoOriginal ?? "?"} | ${oferta.desconto}% | ${oferta.cliques} cliques | ${oferta.curtidas} curtidas | ${oferta.horas === null ? "?" : Math.round(oferta.horas)}h${oferta.cupom ? ` | cupom ${oferta.cupom}` : ""} | ${oferta.vendedor ?? "?"} | ${oferta.dominioLoja ?? "?"}`
      );
    } catch (erro) {
      contarPorLoja(resumo, erro.loja, erro.terceiro ? "terceiros" : "outras");
      console.log(`Ignorada: ${nomeCurto(url)} -> ${erro.message} | ${erro.loja ?? "?"}`);
      if (bateuNoLimite(erro)) {
        console.log("Promobit limitou os acessos, parando a leitura");
        break;
      }
    }
    await esperar(config.esperaLeituraMs);
  }

  for (const [loja, n] of Object.entries(resumo)) {
    console.log(`Resumo ${loja}: ${n.lidas} lidas, ${n.terceiros} de vendedor terceiro, ${n.outras} ignoradas por outros motivos`);
  }

  const horasParado = horasDesdeUltimoEnvio();
  const relaxar = config.horasParaRelaxar > 0 && horasParado >= config.horasParaRelaxar;
  const limites = limitesDeEngajamento(relaxar);
  if (relaxar) {
    const texto = Number.isFinite(horasParado) ? `${Math.round(horasParado)}h` : "muito tempo";
    console.log(`Modo flexível: ${texto} sem postar, engajamento mínimo reduzido`);
  }

  const comDesconto = lidas.filter((oferta) => oferta.desconto >= config.descontoMinimo);
  const ranking = comDesconto
    .filter((oferta) => validadaPelaComunidade(oferta, limites))
    .sort((a, b) => pontuar(b) - pontuar(a));
  const vistos = new Set();
  const unicas = ranking.filter((oferta) => {
    const chave = `${oferta.preco}|${oferta.precoOriginal}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
  console.log(
    `${comDesconto.length} passaram no desconto mínimo (${config.descontoMinimo}%), ${ranking.length} com engajamento suficiente (${limites.cliques}+ cliques, ${limites.curtidas}+ curtidas ou ${limites.ritmo}+ cliques/hora), ${unicas.length} sem repetição`
  );

  const prontas = [];
  let tentativas = 0;
  const linksUsados = new Set();
  for (const oferta of unicas) {
    if (prontas.length >= config.ofertasPorRodada + 2) break;
    if (tentativas >= config.tentativasDeLink) break;
    tentativas++;
    try {
      const pronta = await completarComLink(oferta);
      if (linksUsados.has(pronta.linkProduto)) {
        console.log(`Ignorada: ${nomeCurto(oferta.urlOferta)} -> mesmo produto de outra oferta`);
      } else {
        linksUsados.add(pronta.linkProduto);
        prontas.push(pronta);
      }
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

module.exports = { coletarOfertas, listarUrlsDeOfertas, lerOferta, lerDadosDaOferta, extrairDados, extrairUrls, idDaOferta };