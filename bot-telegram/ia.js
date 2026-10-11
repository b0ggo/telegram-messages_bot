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
            content: `Escreva uma chamada curta e chamativa, em português do Brasil, com emojis, para divulgar esta oferta no Telegram. Máximo de 2 linhas e 200 caracteres. Não inclua link, preço nem hashtags. Responda só com o texto da chamada.\nProduto: ${oferta.titulo}`,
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

async function montarLegenda(oferta) {
  const chamada = (await gerarChamada(oferta)) || `🔥 ${oferta.titulo}`;
  const linhaPreco = oferta.precoOriginal && oferta.desconto > 0
    ? `De R$ ${formatarPreco(oferta.precoOriginal)} por R$ ${formatarPreco(oferta.preco)} (${oferta.desconto}% OFF)`
    : `Por R$ ${formatarPreco(oferta.preco)}`;
  const rodape = `\n\n💰 ${linhaPreco}\n👉 ${oferta.linkAfiliado}`;
  return chamada.slice(0, 1024 - rodape.length) + rodape;
}

module.exports = { montarLegenda };
