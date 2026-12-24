// Gera os 4 ícones e a imagem de prévia do link (WhatsApp, Facebook...).
// Uso, dentro desta pasta:  npm install   e depois   node gerar.mjs
// Só grava os arquivos se todas as medidas baterem.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
const COR = { amarelo: "#ffcc00", vermelho: "#c8102e", vermelhoEscuro: "#9e0c24", tinta: "#161616" };
const LETREIRO = "Letreiro BP", TEXTO = "Texto BP";
for (const [arquivo, nome] of [["alfa-slab-one-400-latin.woff2", LETREIRO], ["atkinson-hyperlegible-700-latin.woff2", TEXTO]]) {
  // sem esta conferência o canvas trocaria a letra por outra sem avisar
  if (!GlobalFonts.registerFromPath(RAIZ + "fonts/" + arquivo, nome) || !GlobalFonts.has(nome)) throw new Error("Letra não carregou: " + arquivo);
}

const garantir = (ok, texto) => { if (!ok) throw new Error("Medida fora do lugar: " + texto); };

/** Caixa da tinta (o desenho de verdade, sem o espaço em branco da letra), a partir do ponto de escrita. */
function tinta(ctx, texto, fonte, espaco = 0) {
  ctx.font = fonte; ctx.letterSpacing = espaco + "px"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(texto);
  const esq = -m.actualBoundingBoxLeft, dir = m.actualBoundingBoxRight, topo = -m.actualBoundingBoxAscent, base = m.actualBoundingBoxDescent;
  return { esq, topo, larg: dir - esq, alt: base - topo };
}

/** Escreve com a tinta centralizada em cx e o alto da tinta em y. */
function escrever(ctx, texto, fonte, cor, cx, y, espaco = 0) {
  const t = tinta(ctx, texto, fonte, espaco);
  ctx.fillStyle = cor;
  ctx.fillText(texto, cx - t.larg / 2 - t.esq, y - t.topo);
  return t;
}

/** Varre os pixels e devolve a caixa do que tem a cor diferente do fundo (as bordas suavizadas contam a partir da metade). */
function varrer(ctx, x0, y0, w, h, fundo) {
  const d = ctx.getImageData(x0, y0, w, h).data, f = [1, 3, 5].map(i => parseInt(fundo.slice(i, i + 2), 16));
  let a = w, b = h, c = -1, e = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.abs(d[i] - f[0]) + Math.abs(d[i + 1] - f[1]) + Math.abs(d[i + 2] - f[2]) < 150) continue;
    if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y;
  }
  return { esq: x0 + a, topo: y0 + b, dir: x0 + c + 1, base: y0 + e + 1 };
}

/** Ícone "BP" com a faixa. `larguraFaixa` é a parte do lado que a faixa ocupa. */
function icone(lado, larguraFaixa, recorteRedondo) {
  const cv = createCanvas(lado, lado), ctx = cv.getContext("2d");
  const par = n => 2 * Math.round(n / 2);                       // medida par num lado par: sobra igual dos dois lados
  const fw = par(lado * larguraFaixa), fh = Math.round(fw / 10), vao = Math.round(fw * 0.135);
  // tamanho da letra para "BP" ocupar 84% da faixa
  const larg100 = tinta(ctx, "BP", `100px "${LETREIRO}"`).larg;
  const fonte = `${(fw * 0.84 / larg100) * 100}px "${LETREIRO}"`;
  const alt = Math.round(tinta(ctx, "BP", fonte).alt);
  const xFaixa = (lado - fw) / 2;
  let topo = Math.round((lado - (alt + vao + fh)) / 2), yFaixa, letras, tudo;
  const desenhar = () => {
    yFaixa = topo + alt + vao;
    ctx.fillStyle = COR.amarelo; ctx.fillRect(0, 0, lado, lado);
    escrever(ctx, "BP", fonte, COR.tinta, lado / 2, topo);
    ctx.fillStyle = COR.vermelho; ctx.fillRect(xFaixa, yFaixa, fw, fh);
    letras = varrer(ctx, 0, 0, lado, yFaixa, COR.amarelo); tudo = varrer(ctx, 0, 0, lado, lado, COR.amarelo);
  };
  desenhar();
  // a borda suavizada da letra pode comer 1px: mede o que saiu e desenha de novo já corrigido
  const desvio = Math.trunc((lado - tudo.base - tudo.topo) / 2);
  if (desvio) { topo += desvio; desenhar(); }

  const sobras = c => [c.esq, lado - c.dir, c.topo, lado - c.base];
  const [le, ld] = sobras(letras), [e, d, t, b] = sobras(tudo);
  garantir(Math.abs(le - ld) <= 1, `ícone ${lado}: letras com sobra ${le} e ${ld}`);
  garantir(e === d, `ícone ${lado}: faixa com sobra ${e} e ${d}`);
  garantir(Math.abs(t - b) <= 1, `ícone ${lado}: em cima ${t}, embaixo ${b}`);
  let raio = 0;
  if (recorteRedondo) {
    // o Android recorta em círculo: por Pitágoras, todo canto da arte fica a no máximo 40% do lado do centro
    const cantos = [[letras.esq, letras.topo], [letras.dir, letras.topo], [xFaixa, yFaixa + fh], [xFaixa + fw, yFaixa + fh]];
    raio = Math.max(...cantos.map(([x, y]) => Math.hypot(x - lado / 2, y - lado / 2)));
    garantir(raio <= 0.4 * lado, `ícone redondo: canto a ${raio.toFixed(1)}px do centro, limite ${0.4 * lado}`);
  }
  console.log(`ícone ${lado}${recorteRedondo ? " redondo" : ""}: letras ${le}|${ld}, faixa ${e}|${d}, em cima ${t}, embaixo ${b}${raio ? `, canto a ${raio.toFixed(1)} de ${0.4 * lado}` : ""}`);
  return cv.toBuffer("image/png");
}

/** Prévia do link, 1200×630. */
function previa() {
  const W = 1200, H = 630, FAIXA = 44, cv = createCanvas(W, H), ctx = cv.getContext("2d");
  ctx.fillStyle = COR.amarelo; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COR.vermelho; ctx.fillRect(0, H - FAIXA, W, FAIXA);
  const linhas = [
    { t: "Lanchonete", f: `64px "${LETREIRO}"`, cor: COR.vermelhoEscuro, esp: 3, vao: 36 },
    { t: "Bate Papo", f: `203px "${LETREIRO}"`, cor: COR.tinta, esp: -2, vao: 16 },
    { t: "Escolha seu lanche e peça pelo WhatsApp", f: `46px "${TEXTO}"`, cor: COR.tinta, esp: 0, vao: 30 },
  ];
  const pil = { t: "Matão-SP · (16) 3382-3518", f: `40px "${TEXTO}"`, alt: 78, lado: 34 };
  const altas = linhas.map(l => tinta(ctx, l.t, l.f, l.esp).alt);
  const bloco = altas.reduce((s, a, i) => s + a + linhas[i].vao, 0) + pil.alt;
  let y = Math.round((H - FAIXA - bloco) / 2);
  linhas.forEach((l, i) => { escrever(ctx, l.t, l.f, l.cor, W / 2, y, l.esp); y += altas[i] + l.vao; });
  y = Math.round(y);
  // etiqueta: duas meias-voltas (π) de raio igual à metade da altura, ligadas por retas
  const tp = tinta(ctx, pil.t, pil.f), pw = 2 * Math.round((tp.larg + 2 * pil.lado) / 2), px = (W - pw) / 2, r = pil.alt / 2;
  ctx.fillStyle = COR.tinta; ctx.beginPath();
  ctx.arc(px + r, y + r, r, Math.PI / 2, Math.PI * 1.5); ctx.arc(px + pw - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.closePath(); ctx.fill();
  const meio = tinta(ctx, "3382", pil.f);                       // centraliza pela altura dos números, não pelos parênteses
  ctx.fillStyle = COR.amarelo; ctx.fillText(pil.t, W / 2 - tp.larg / 2 - tp.esq, y + r - meio.topo - meio.alt / 2);

  const c = varrer(ctx, 0, 0, W, H - FAIXA, COR.amarelo), emb = H - FAIXA - c.base;
  garantir(Math.abs(c.esq - (W - c.dir)) <= 1, `prévia: esquerda ${c.esq}, direita ${W - c.dir}`);
  garantir(Math.abs(c.topo - emb) <= 1, `prévia: em cima ${c.topo}, embaixo ${emb}`);
  const jpg = cv.toBuffer("image/jpeg", 88);
  garantir(jpg.length <= 100 * 1024, `prévia: ${Math.round(jpg.length / 1024)} KB, limite 100`);
  console.log(`prévia: esquerda ${c.esq}, direita ${W - c.dir}, em cima ${c.topo}, embaixo ${emb}, ${Math.round(jpg.length / 1024)} KB`);
  return jpg;
}

const prontos = [
  ["icones/icone-180.png", icone(180, 0.655)], ["icones/icone-192.png", icone(192, 0.655)], ["icones/icone-512.png", icone(512, 0.655)],
  ["icones/icone-maskable-512.png", icone(512, 0.52, true)], ["compartilhar.jpg", previa()],
];
const destino = process.argv[2] ? process.argv[2].replace(/[\\/]*$/, "/") : RAIZ;
for (const [nome, dados] of prontos) writeFileSync(destino + nome, dados);
console.log("Gravadas em " + destino);
