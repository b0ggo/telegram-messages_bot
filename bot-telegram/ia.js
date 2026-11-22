require("dotenv").config();

async function gerarChamada(oferta) {
  if (!process.env.GROQ_API_KEY) return null;
  try {
    const resposta = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_tokens: 600,
        reasoning_effort: "low",
        messages: [
          {
            role: "user",
            content: `Escreva um texto de venda curto e persuasivo, em português do Brasil, para divulgar este produto no Telegram. Destaque 1 ou 2 benefícios do produto, com tom animado e de 2 a 3 emojis. Máximo de 2 frases e 220 caracteres. Não inclua preço, link, hashtags, nem promessas de estoque, prazo ou desconto. Responda só com o texto.\nProduto: ${oferta.titulo}`,
          },
        ],
      }),
    });
    const data = await resposta.json();
    const texto = data.choices?.[0]?.message?.content?.trim();
    return texto || null;
  } catch (erro) {
    console.error("Groq falhou, usando legenda padrão:", erro.message);
    return null;
  }
}

function formatarPreco(valor) {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const CABECALHOS = [
  "🔥 OFERTA IMPERDÍVEL!",
  "🚨 ACHADO DO DIA!",
  "💥 OLHA ESSA OFERTA!",
  "🛒 PROMOÇÃO DA HORA!",
];

async function montarLegenda(oferta) {
  const cabecalho = CABECALHOS[Math.floor(Math.random() * CABECALHOS.length)];
  const chamada = (await gerarChamada(oferta)) || oferta.titulo;
  const ehAmazon = oferta.loja === "amazon.com.br";

  const linhas = [];
  linhas.push(ehAmazon ? "🛒 Confira o preço atualizado na Amazon" : `💰 Por apenas R$ ${formatarPreco(oferta.preco)}!!`);
  if (oferta.cupom) linhas.push(`🎟️ Use o cupom: ${oferta.cupom}`);
  if (!ehAmazon) linhas.push("ℹ️ Valor pode variar (cupom, Pix e frete).");
  linhas.push("", `👉 Garanta o seu: ${oferta.linkAfiliado}`);

  const topo = `${cabecalho}\n\n`;
  const rodape = `\n\n${linhas.join("\n")}`;
  const limite = 1024 - topo.length - rodape.length;
  return topo + chamada.slice(0, Math.max(limite, 0)) + rodape;
}

module.exports = { montarLegenda };