const fs = require("fs");

const arquivo = "./enviados.json";

function lerHistorico() {
  if (!fs.existsSync(arquivo)) return [];
  try {
    return JSON.parse(fs.readFileSync(arquivo, "utf8"));
  } catch {
    return [];
  }
}

function jaFoiEnviado(chave) {
  return lerHistorico().includes(chave);
}

function marcarComoEnviado(...chaves) {
  const historico = lerHistorico();
  fs.writeFileSync(arquivo, JSON.stringify([...historico, ...chaves].slice(-500), null, 2));
}

module.exports = { jaFoiEnviado, marcarComoEnviado };
