const fs = require("fs");
const cheerio = require("cheerio");

const html = fs.readFileSync("debug-oferta.html", "utf8");
const $ = cheerio.load(html);
const links = $("a[href]").map((_, el) => $(el).attr("href")).get();
const candidatos = [...new Set(links.filter((l) => /redirect|promoby|\/out\/|\/go\/|loja|magazine|amazon|shopee/i.test(l)))];
console.log("Links candidatos:", candidatos);

(async () => {
  for (const link of candidatos.slice(0, 5)) {
    const url = link.startsWith("http") ? link : new URL(link, "https://www.promobit.com.br").toString();
    try {
      const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } });
      const corpo = await res.text();
      console.log("\n", url, "->", res.status, res.url);
      console.log(corpo.slice(0, 300).replace(/\s+/g, " "));
    } catch (erro) {
      console.log(url, "erro", erro.message);
    }
  }
})();