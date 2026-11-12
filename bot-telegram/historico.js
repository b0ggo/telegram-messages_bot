const fs = require("fs");

const arquivo = "./enviados.json";
const arquivoEstado = "./estado.json";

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

function registrarEnvio() {
  fs.writeFileSync(arquivoEstado, JSON.stringify({ ultimoEnvio: new Date().toISOString() }, null, 2));
}

function horasDesdeUltimoEnvio() {
  try {
    const { ultimoEnvio } = JSON.parse(fs.readFileSync(arquivoEstado, "utf8"));
    const horas = (Date.now() - new Date(ultimoEnvio).getTime()) / 3600000;
    return Number.isFinite(horas) ? horas : Infinity;
  } catch {
    return Infinity;
  }
}

module.exports = { jaFoiEnviado, marcarComoEnviado, registrarEnvio, horasDesdeUltimoEnvio };