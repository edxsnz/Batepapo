/* Lanchonete Bate Papo — funcionamento do cardápio (busca, lanche numa tela só, pedido e envio pelo WhatsApp).
   Para mudar preços e lanches, edite o cardapio.js. */
(function () {
  "use strict";
  const BP = window.BP;
  const $ = id => document.getElementById(id);
  if (!BP) { $("menu").innerHTML = '<div class="nores"><strong>Não foi possível carregar o cardápio</strong>Atualize a página. Se continuar assim, fale com a lanchonete pelo WhatsApp.</div>'; return; }
  const cat = BP.catalogo(window.CARDAPIO);
  const NUMERO = String(window.WHATSAPP || "").replace(/\D/g, "");
  const NUMERO_OK = /^55\d{10,11}$/.test(NUMERO);
  const { fold, slug, brl, limpar, LIMITES } = BP;

  /* ---------------- utilidades ---------------- */
  const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const etiqueta = c => {
    const i = Math.floor(c / 100), ct = String(c % 100).padStart(2, "0");
    return `<span class="price" aria-label="${i} reais${ct !== "00" ? " e " + ct + " centavos" : ""}"><span class="cur">R$</span>${i},${ct}</span>`;
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const juntar = xs => xs.length <= 1 ? (xs[0] || "") : xs.slice(0, -1).join(", ") + " e " + xs[xs.length - 1];
  const copia = s => s.map(l => ({ ...l, adds: [...l.adds], sem: [...(l.sem || [])] }));

  /* ---------------- pedido (estado) ---------------- */
  const CHAVE = "bp-sacola-v3", CHAVE_V2 = "bp-sacola-v2";
  let salva = store.get(CHAVE, null);
  if (salva === null) {                              // quem já usou o site antes: traz o pedido da versão anterior (a observação vira recado)
    salva = store.get(CHAVE_V2, []);
    try { localStorage.removeItem(CHAVE_V2); } catch (e) {}
  }
  let sacola = BP.validarSacola(salva, cat);
  // lanche que saiu do cardápio (ou mudou de nome) desde a última visita: sai do pedido, mas o cliente fica sabendo
  const semSumiu = BP.semPerdidos(salva, cat);         // ingrediente que mudou de nome: o "sem" não vale mais
  const saiuDoCardapio = (Array.isArray(salva) ? salva : []).filter(l => l && typeof l.id === "string" && l.id.includes("/") && !cat.itens[l.id]).length;
  // pedido que já foi enviado há horas não fica preso no botão "Ver pedido" (o "Pedir de novo" continua disponível)
  const ENVIADO_VALE = 3 * 60 * 60 * 1000;
  const marcaPedido = s => s.map(l => BP.chave(l) + "#" + l.qtd).sort().join("|");
  (function () {
    const em = Number(store.get("bp-enviado-em", 0)) || 0;
    if (!sacola.length || !em || Date.now() - em < ENVIADO_VALE) return;
    if (marcaPedido(BP.validarSacola(store.get("bp-ultimo", []), cat)) === marcaPedido(sacola)) sacola = [];
  })();

  // Sempre relê o que está salvo antes de mudar (outra aba pode ter mexido) e valida depois.
  // Se o navegador não consegue guardar, vale o pedido da memória (reler faria "esquecer" o que acabou de entrar).
  let gravando = true;
  function mudar(fn) {
    const atual = BP.validarSacola(gravando ? store.get(CHAVE, sacola) : sacola, cat);
    sacola = BP.validarSacola(fn(copia(atual)), cat); salvar(); atualizarTudo();
  }
  function salvar() {
    const ok = store.set(CHAVE, sacola);
    if (!ok && gravando && sacola.length) setTimeout(() => avisar("Seu navegador não está guardando o pedido. Ele continua aqui, mas some se você recarregar a página.", 6000), 0);
    gravando = ok;
  }
  const qtdNaSacola = id => sacola.filter(l => l.id === id).reduce((s, l) => s + l.qtd, 0);
  const restante = () => LIMITES.itensSacola - BP.contar(sacola);

  /* ---------------- busca tolerante a erros ---------------- */
  const PARADAS = new Set(["de", "da", "do", "e", "com", "o", "a", "um", "uma", "no", "na", "em", "sem", "quero", "lanche", "lanches"]);
  const SINONIMOS = Object.assign(Object.create(null), { xis: "x", xes: "x", xese: "x", xs: "x", xiz: "x", bacom: "bacon", beicon: "bacon", beicom: "bacon",
    ovos: "ovo", eg: "ovo", amburgers: "amburger", burgers: "burger", frangos: "frango", porsoes: "porcao", porcoes: "porcao",
    calabresas: "calabresa", queijos: "queijo", files: "file" });
  function som(w) {
    w = fold(w).replace(/[^a-z0-9]/g, "");
    w = w.replace(/ph/g, "f").replace(/ch/g, "x").replace(/sh/g, "x").replace(/lh/g, "l").replace(/nh/g, "n")
         .replace(/qu/g, "c").replace(/gu(?=[ei])/g, "g").replace(/k/g, "c").replace(/y/g, "i").replace(/w/g, "v")
         .replace(/z/g, "s").replace(/c(?=[ei])/g, "s").replace(/^h/, "").replace(/(.)\1+/g, "$1");
    return SINONIMOS[w] || w;
  }
  const palavras = s => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
  function distancia(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    const d = []; for (let i = 0; i <= m; i++) d[i] = [i]; for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  const tolera = len => len <= 3 ? 0 : len <= 5 ? 1 : 2;
  function compara(q, t) {
    if (q === t) return 1;
    if (q.length === 1) return 0;
    if (t.startsWith(q)) return 0.9;
    if (q.length >= 4 && t.includes(q)) return 0.7;
    const tol = tolera(q.length); if (!tol) return 0;
    if (Math.abs(q.length - t.length) <= tol && distancia(q, t) <= tol) return 0.65;
    if (t.length > q.length && distancia(q, t.slice(0, q.length)) <= 1) return 0.5;
    return 0;
  }
  const INDICE = new Map();
  cat.lista.forEach(it => {
    const nome = palavras(it.nome).map(som), n = [...new Set([...nome, nome.join("")])];
    for (let i = 0; i < nome.length - 1; i++) n.push(nome[i] + nome[i + 1]);
    INDICE.set(it.id, { nome: n, cat: palavras(it.categoria).map(som), ing: palavras(it.ingredientes).map(som), exato: fold(it.nome).replace(/[^a-z0-9]/g, "") });
  });
  function buscar(texto) {
    const qs = palavras(String(texto).slice(0, 60)).filter(w => !PARADAS.has(w)).slice(0, 6).map(som).filter(Boolean);
    if (!qs.length) return [];
    const out = [];
    cat.lista.forEach(it => {
      const ix = INDICE.get(it.id); let total = 0, noNome = 0;
      for (const q of qs) {
        let best = 0, nm = false;
        for (const t of ix.nome) { const s = compara(q, t) * 3; if (s > best) { best = s; nm = true; } }
        for (const t of ix.cat) { const s = compara(q, t) * 1.5; if (s > best) { best = s; nm = false; } }
        for (const t of ix.ing) { const s = compara(q, t); if (s > best) { best = s; nm = false; } }
        if (!best) return;
        total += best; if (nm) noNome++;
      }
      if (ix.exato === qs.join("")) total += 5;
      out.push({ it, score: total + noNome * 0.5 - it.nome.length * 0.01 });
    });
    return out.sort((a, b) => b.score - a.score).map(r => r.it);
  }

  /* ingredientes como uma frase fácil de ler: "Pão, filé, queijo, alface, tomate e batata palha."
     Os molhos vão numa linha à parte. Só muda a tela; o texto no cardapio.js continua igual. */
  const NOMES_PROPRIOS = /^(catupiry)$/i;
  const DESC_CACHE = new Map();
  const MOLHOS_RE = /,?\s*(Maionese,\s*Ketchup e Mostarda)\s*$/i;
  function descHtml(txt, semMolhos) {
    txt = String(txt || ""); const chave = (semMolhos ? "1|" : "0|") + txt; if (DESC_CACHE.has(chave)) return DESC_CACHE.get(chave);
    const m = MOLHOS_RE.exec(txt);
    const base = m ? txt.slice(0, m.index) : txt;
    const partes = base.split(",").map(s => s.trim()).filter(Boolean)
      .map((s, i) => i === 0 ? s : s.split(" ").map(w => NOMES_PROPRIOS.test(w) ? w : w.toLowerCase()).join(" "));
    let frase = "";
    if (partes.length === 1) frase = partes[0];
    else if (/\se\s/.test(partes[partes.length - 1])) frase = partes.join(", ");          // o último já tem "e" ("calabresa e tomate")
    else frase = partes.slice(0, -1).join(", ") + " e " + partes[partes.length - 1];
    // termos que não podem se separar na quebra de linha ("batata / palha")
    for (const t of ["batata palha", "filé de frango", "contra filé", "2 hambúrgueres", "2 ovos"]) frase = frase.split(t).join(t.replace(/ /g, "\u00a0"));
    const out = `<span class="ings">${esc(frase)}${frase ? "." : ""}</span>` + (m && !semMolhos ? `<span class="molhos">Com maionese, ketchup e mostarda.</span>` : "");
    DESC_CACHE.set(chave, out); return out;
  }

  /* ---------------- desenhar cardápio ---------------- */
  const tagSacola = id => `<span class="incart" data-incart="${esc(id)}" hidden></span>`;
  const btnAdd = it => `<button class="add" type="button" data-id="${esc(it.id)}" aria-label="Pedir ${esc(it.nome)}">${PLUS}<span>Pedir</span></button>`;
  const linhaItem = (it, mostrarCat, semMolhos) => `
    <div class="item" data-id="${esc(it.id)}">
      <div class="item-txt">
        ${mostrarCat ? `<div class="cat-label">${esc(it.categoria)}</div>` : ""}
        <div class="top"><span class="name">${esc(it.nome)}</span>${etiqueta(it.preco)}</div>
        ${it.destaque ? `<span class="selo">${esc(it.destaque)}</span>` : ""}
        ${it.ingredientes ? `<div class="desc">${descHtml(it.ingredientes, semMolhos)}</div>` : ""}
        ${tagSacola(it.id)}
      </div>
      ${btnAdd(it)}
    </div>`;

  const C = Array.isArray(window.CARDAPIO) ? window.CARDAPIO : [];
  // o id é montado igual ao catalogo() do core.js (mesma limpeza do nome); lanche repetido aparece uma vez só
  const idDe = (c, i) => slug(limpar(c && c.categoria, 60)) + "/" + slug(limpar(i && i.nome, 60));
  const secoes = C.map(c => ({ c, id: "sec-" + slug(limpar(c && c.categoria, 60)), itens: [...new Set((c && Array.isArray(c.itens) ? c.itens : []).map(i => cat.itens[idDe(c, i)]).filter(Boolean))] }))
    .filter(s => s.id !== "sec-" && s.itens.length);

  $("cats").innerHTML = secoes.map(s => `<a href="#${s.id}">${esc(s.c.categoria)}</a>`).join("");

  const destaques = cat.lista.filter(it => it.destaque);
  const casa = destaques.map(it => `
    <article class="casa" data-id="${esc(it.id)}">
      <div class="casa-selo">${esc(it.destaque)}</div>
      <h2>${esc(it.nome)}</h2>
      ${it.ingredientes ? `<div class="desc">${descHtml(it.ingredientes)}</div>` : ""}
      ${tagSacola(it.id)}
      <div class="casa-pe"><span class="casa-preco">${brl(it.preco)}</span><button class="add" type="button" data-id="${esc(it.id)}" aria-label="Pedir ${esc(it.nome)}">${PLUS}<span>Pedir este</span></button></div>
    </article>`).join("");

  $("menu").innerHTML = (cat.lista.length ? "" : `<div class="nores"><strong>Cardápio indisponível</strong>Tente de novo em instantes.</div>`) + casa +
    secoes.map(({ c, id, itens }) => {
      // se todos os lanches da seção vêm com os mesmos molhos, isso é dito uma vez só, embaixo do título
      const todosMolhos = itens.length > 1 && itens.every(it => MOLHOS_RE.test(String(it.ingredientes || "")));
      const head = `<div class="sec-head"><h2>${esc(c.categoria)}</h2>${c.subtitulo ? `<p class="sec-sub">${esc(c.subtitulo)}</p>` : ""}${todosMolhos ? `<p class="sec-nota">Todos vêm com maionese, ketchup e mostarda.</p>` : ""}</div>`;
      let body;
      if (c.icone === "porcao") body = `<div class="cards">${itens.map(it => `
        <div class="pcard" data-id="${esc(it.id)}"><div class="top"><span class="name">${esc(it.nome)}</span></div>
          ${it.ingredientes ? `<div class="desc">${descHtml(it.ingredientes)}</div>` : ""}
          ${tagSacola(it.id)}
          <div class="row">${etiqueta(it.preco)}${btnAdd(it)}</div></div>`).join("")}</div>`;
      else if (c.icone === "mais") body = `<p class="sec-sub">Para pôr a mais, toque em Pedir no lanche e marque o que quiser.</p><div class="chips">${itens.map(it => `<div class="chip"><span class="name">${esc(it.nome)}</span>${etiqueta(it.preco)}</div>`).join("")}</div>`;
      else body = `<div class="list">${itens.map(it => linhaItem(it, false, todosMolhos)).join("")}</div>`;
      return `<section id="${id}">${head}${body}</section>`;
    }).join("");

  /* busca na tela */
  const busca = $("busca");
  function mostrarBusca() {
    const q = busca.value.trim();
    $("limpar").hidden = !q; desenharRepetir();
    $("menu").hidden = !!q; $("resultados").hidden = !q; $("cats").hidden = !!q;
    if (!q) { $("resultados").innerHTML = ""; return; }
    const r = buscar(q);
    $("resultados").innerHTML = r.length
      ? `<div class="results-head" role="status"><b>${r.length}</b> ${r.length === 1 ? "resultado" : "resultados"} para “${esc(q.slice(0, 60))}”</div><div class="list">${r.map(it => linhaItem(it, true)).join("")}</div>`
      : `<div class="nores" role="status"><strong>Nada encontrado</strong>Tente outro nome, como “x-tudo”, “frango” ou “bacon”.</div>`;
    marcarSacola(); agendarAjuste();
  }
  busca.addEventListener("input", () => {
    mostrarBusca();
    const topo = document.querySelector(".placa").offsetHeight;   // a busca fica logo abaixo da placa
    if (window.scrollY > topo) window.scrollTo({ top: topo, behavior: "auto" });
  });
  busca.addEventListener("keydown", e => { if (e.key === "Enter") busca.blur(); if (e.key === "Escape") { busca.value = ""; mostrarBusca(); } });
  $("limpar").addEventListener("click", () => { busca.value = ""; mostrarBusca(); busca.focus(); });

  /* parte do cardápio que está na tela fica marcada na barra */
  const links = [...document.querySelectorAll(".cats a")];
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => {
        const on = a.getAttribute("href") === "#" + e.target.id;
        a.classList.toggle("on", on);
        if (on) { const bar = a.parentElement; bar.scrollTo({ left: a.offsetLeft - bar.offsetLeft - bar.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" }); }
      });
    }), { rootMargin: "-160px 0px -60% 0px" });
    document.querySelectorAll("#menu section").forEach(s => io.observe(s));
  }

  /* ---------------- avisos ---------------- */
  let toastT, medirBag = () => {};
  /* altura real do botão "Ver pedido" em --bag-h: o aviso fica sempre acima dele e o foco não se esconde atrás */
  (function () {
    const bb = $("bagbtn"), raiz = document.documentElement;
    const medir = () => raiz.style.setProperty("--bag-h", (bb.hidden ? 0 : bb.offsetHeight + 12) + "px");
    if ("ResizeObserver" in window) new ResizeObserver(medir).observe(bb);
    window.addEventListener("resize", medir); medir();
    medirBag = medir;
  })();
  // aviso com título curto (em destaque) e, opcional, uma linha menor embaixo
  let desfazerFn = null;
  function avisar(t, ms, sub, desfazer) {
    const el = $("toast");
    desfazerFn = typeof desfazer === "function" ? desfazer : null;
    const titulo = String(t).startsWith("✓") ? `<span class="ok" aria-hidden="true">✓</span>${esc(String(t).slice(1).trim())}` : esc(t);
    el.innerHTML = `<b>${titulo}</b>${sub ? `<small>${esc(sub)}</small>` : ""}${desfazerFn ? `<button class="desfazer" type="button" data-desfazer>Desfazer</button>` : ""}`;
    el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; desfazerFn = null; }, ms || 3200);
  }
  // tocar no aviso só fecha o aviso (o toque não "atravessa" para o lanche de baixo); "Desfazer" devolve o que saiu
  $("toast").addEventListener("click", e => {
    e.stopPropagation(); clearTimeout(toastT); $("toast").hidden = true;
    const f = e.target.closest("[data-desfazer]") ? desfazerFn : null; desfazerFn = null;
    if (f) f();
  });
  // tira algo do pedido com a chance de desfazer (toque errado acontece, principalmente com o dedo grande)
  function tirarComDesfazer(fn, texto) {
    const antes = copia(sacola);
    mudar(fn);
    avisar(texto, 6000, null, () => { mudar(() => antes); avisar("Pronto, voltou para o seu pedido."); });
  }

  /* ---------------- janelas (com botão voltar do celular) ---------------- */
  let travaCliqueAte = 0, ultimoFoco = null, abertaEm = 0;
  const aberta = () => ["ovItem", "ovBag"].find(id => !$(id).hidden) || null;
  function abrir(ov) {
    if (aberta() === ov) return;
    abertaEm = Date.now();
    ultimoFoco = document.activeElement;
    $("toast").hidden = true;                       // aviso antigo não fica por cima da janela que abriu
    $(ov).hidden = false; document.body.classList.add("lock");
    try { history.pushState({ bp: ov, n: 0 }, ""); } catch (e) {}
    try { $(ov).querySelector("[data-close]").focus({ preventScroll: true }); } catch (e) {}
  }
  function trocarPasso(ov, p) {
    const st = history.state;
    if (st && st.bp === ov) try { history.replaceState({ ...st, passo: p }, ""); } catch (e) {}
  }
  // Voltar no histórico é assíncrono. Toques em rajada (dedo tremendo, toque duplo) somariam vários "voltar"
  // e poderiam tirar a pessoa do site. Por isso: um voltar de cada vez, e toques no meio dele são ignorados.
  let historiaPendente = false, historiaT = 0;
  function voltarHistoria(n, planoB) {
    if (historiaPendente) return;
    historiaPendente = true;
    clearTimeout(historiaT);
    historiaT = setTimeout(() => { if (historiaPendente) { historiaPendente = false; planoB(); } }, 800);   // navegador não respondeu: faz direto
    history.go(-n);
  }
  function esconder(ov) {
    if ($(ov).hidden) return;
    $(ov).hidden = true; travaCliqueAte = Date.now() + 400;
    if (ov === "ovItem") F = null;
    if (!aberta()) document.body.classList.remove("lock");
    if (ultimoFoco && document.contains(ultimoFoco)) try { ultimoFoco.focus({ preventScroll: true }); } catch (e) {}
  }
  function fechar(ov) {
    const st = history.state;
    if (historiaPendente) return;
    if (st && st.bp === ov) voltarHistoria((st.n || 0) + 1, () => esconder(ov));   // o popstate esconde
    else esconder(ov);
  }
  window.addEventListener("popstate", () => {
    historiaPendente = false; clearTimeout(historiaT);
    const st = history.state, bp = st && st.bp;
    // "Avançar" do navegador cai numa marca de janela que já fechou: apaga a marca, senão o próximo "fechar" volta para ela.
    if (bp && $(bp) && $(bp).hidden) try { history.replaceState(null, ""); } catch (e) {}
    ["ovItem", "ovBag"].forEach(id => { if (id !== bp) esconder(id); });
    if (bp === "ovBag" && !$("ovBag").hidden) passo(st.passo === "Ok" ? "Ok" : "Bag");
  });
  if (history.state && history.state.bp) try { history.replaceState(null, ""); } catch (e) {}

  document.querySelectorAll(".overlay").forEach(ov => {
    ov.addEventListener("click", e => {
      if (e.target === ov && Date.now() - abertaEm < 450) return;      // 2º toque do toque duplo não fecha a janela
      if (e.target === ov || e.target.closest("[data-close]")) fechar(ov.id);
    });
  });
  document.addEventListener("keydown", e => {
    const ov = aberta(); if (!ov) return;
    if (e.key === "Escape") { e.preventDefault(); fechar(ov); return; }
    if (e.key === "Tab") {                                          // mantém o foco dentro da janela
      const f = [...$(ov).querySelectorAll('button:not([disabled]),a[href],input,summary,[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (i === -1) { e.preventDefault(); f[0].focus(); return; }
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------------- o lanche: tudo numa tela só ---------------- */
  const maxQtd = () => Math.max(1, Math.min(LIMITES.qtdItem, restante()));
  let F = null;                                     // lanche aberto: { it, qtd, adds, sem, obs, outros, adicionando }

  function abrirItem(id) {
    const it = cat.itens[id]; if (!it || it.tipo === "adicional") return;
    if (restante() < 1) { avisar(`Seu pedido já tem ${LIMITES.itensSacola} itens, que é o máximo por pedido. Para mais, fale direto com a lanchonete no WhatsApp.`, 6000); return; }
    F = { it, qtd: 1, adds: new Set(), sem: new Set(), obs: "", outros: false, adicionando: false };
    $("itNome").textContent = it.nome;
    $("itPreco").textContent = brl(it.preco) + (it.tipo === "lanche" ? " cada" : "");
    renderItem(); abrir("ovItem");
    $("itBody").scrollTop = 0;
  }
  const linhasDoLanche = () => BP.validarSacola([{ id: F.it.id, qtd: F.qtd, adds: [...F.adds], sem: [...F.sem], obs: F.obs }], cat);
  const botaoSem = t => `<button class="sem" type="button" data-sem="${esc(t.id)}" aria-pressed="${F.sem.has(t.id)}"><span class="mk">${CHECK}</span>Sem ${esc(t.nome.toLowerCase())}</button>`;

  function renderItem() {
    const it = F.it, rolagem = $("itBody").scrollTop;
    let body = it.ingredientes ? `<p class="it-desc">${descHtml(it.ingredientes)}</p>` : "";
    body += `<div class="grupo"><h3 id="qtdT">Quantos?</h3>
      <div class="stepper" role="group" aria-labelledby="qtdT">
        <button type="button" data-qd="-1" aria-label="Diminuir"${F.qtd <= 1 ? " disabled" : ""}>−</button><output aria-live="polite">${F.qtd}</output><button type="button" data-qd="1" aria-label="Aumentar"${F.qtd >= maxQtd() ? " disabled" : ""}>+</button>
      </div>
      ${F.qtd >= 6 ? `<p class="aviso-qtd">São ${F.qtd} ${esc(it.nome)}. Confira se é isso mesmo.</p>` : ""}</div>`;
    if (it.tipo === "lanche") {
      const comuns = it.tiraveis.filter(t => t.comum), outros = it.tiraveis.filter(t => !t.comum);
      const verOutros = F.outros || outros.some(t => F.sem.has(t.id));
      if (it.tiraveis.length) body += `<div class="grupo"><h3>Quer tirar alguma coisa? <small>toque para tirar</small></h3>
        <div class="opts">${(verOutros ? comuns.concat(outros) : comuns).map(botaoSem).join("")}</div>
        ${outros.length && !verOutros ? `<button class="link tirar-outro" type="button" data-outros>Tirar outra coisa</button>` : ""}</div>`;
      body += `<div class="grupo"><h3>Quer algo a mais? <small>toque para pôr</small></h3>
        <div class="opts">${cat.adicionais.map(a => `<button class="opt" type="button" data-add="${esc(a.id)}" aria-pressed="${F.adds.has(a.id)}"><span class="mk">${CHECK}</span>${esc(a.nome)} <em>+ ${brl(a.preco)}</em></button>`).join("")}</div>
        <p class="nota" id="nota">${nota()}</p></div>`;
    }
    body += `<div class="grupo"><label class="label" for="recado">Algum recado para a cozinha? <small>opcional</small></label>
      <input class="field" id="recado" data-obs="c" maxlength="${LIMITES.obs}" value="${esc(F.obs)}" placeholder="Ex: bem passado" autocomplete="off" enterkeyhint="done">
      <div id="dicas"></div></div>`;
    $("itBody").innerHTML = body;
    $("itFoot").innerHTML = `<button class="btn cheio colocar" type="button" data-acao="confirmar"><span>Colocar no pedido</span><span class="nw" id="itTotal"></span></button>`;
    atualizarItem();
    $("itBody").scrollTop = rolagem;
  }
  function nota() {
    const partes = [];
    const ad = [...F.adds].map(a => cat.itens[a].nome.toLowerCase()), sm = F.it.tiraveis.filter(t => F.sem.has(t.id)).map(t => t.nome.toLowerCase());
    if (ad.length) partes.push("com " + juntar(ad) + " a mais");
    if (sm.length) partes.push("sem " + juntar(sm));
    if (!partes.length) return F.qtd > 1 ? `Sem marcar nada, os ${F.qtd} vêm do jeito do cardápio.` : "Sem marcar nada, vem do jeito do cardápio.";
    return (F.qtd > 1 ? `Cada um dos ${F.qtd} vem ` : "Vem ") + esc(partes.join(" e ")) + ".";
  }
  // atualiza total, frase e dicas sem redesenhar a tela (o teclado não fecha enquanto a pessoa escreve o recado)
  function atualizarItem() {
    if (!F) return;
    const t = $("itTotal"); if (t) t.textContent = brl(BP.totalSacola(linhasDoLanche(), cat));
    const n = $("nota"); if (n) n.innerHTML = nota();
    const d = $("dicas"); if (!d) return;
    const dicas = BP.dicasObs(F.it, [...F.adds], F.obs, F.qtd, F.qtd > 1, cat, [...F.sem]);
    const vistos = new Set();
    d.innerHTML = dicas.filter(x => !vistos.has(x.texto) && vistos.add(x.texto)).map(x => {
      let texto = esc(x.texto), acao = "";
      if (x.tipo === "add") acao = `<button class="btn" type="button" data-dica="add" data-alvo="${esc(x.add)}">Pôr ${esc(cat.itens[x.add].nome.toLowerCase())} a mais</button>`;
      else if (x.tipo === "conflito") acao = `<button class="btn" type="button" data-dica="tirar" data-alvo="${esc(x.add)}">Tirar o adicional</button>`;
      else if (x.tipo === "sem") { const tv = F.it.tiraveis.find(t => t.id === x.sem); acao = `<button class="btn" type="button" data-dica="sem" data-alvo="${esc(x.sem)}">Marcar sem ${esc(tv ? tv.nome.toLowerCase() : "")}</button>`; }
      else if (x.tipo === "separar") { texto = "Pelo que você escreveu, nem todos vão iguais. Coloque 1 de cada vez: deixe a quantidade em 1, coloque no pedido e depois peça o outro do jeito dele."; acao = `<button class="btn" type="button" data-dica="um">Deixar 1</button>`; }
      return `<div class="dica" role="status"><p>${texto}</p>${acao}</div>`;
    }).join("");
  }
  // recado que era só "tomate" (ou "sem tomate e alface") vira os botões marcados e o campo fica vazio
  function recadoVirouBotao() {
    let resto = " " + fold(F.obs).replace(/[^a-z0-9]+/g, " ") + " ";
    F.it.tiraveis.filter(t => F.sem.has(t.id)).sort((a, b) => b.nome.length - a.nome.length)
      .forEach(t => { const n = fold(t.nome).replace(/[^a-z0-9]+/g, " ").trim(); resto = resto.split(" " + n + "s ").join("  ").split(" " + n + " ").join("  "); });
    if (!resto.replace(/ (e|sem|tirar|tira|retirar|o|a|os|as|nao|quero) /g, " ").replace(/ (e|sem|tirar|tira|retirar|o|a|os|as|nao|quero) /g, " ").trim()) {
      F.obs = ""; const r = $("recado"); if (r) r.value = "";
    }
  }

  const sheetItem = $("ovItem");
  const marcar = (attr, v, on) => sheetItem.querySelectorAll(`[${attr}]`).forEach(b => { if (b.getAttribute(attr) === v) b.setAttribute("aria-pressed", String(on)); });
  sheetItem.addEventListener("click", e => {
    if (!F || historiaPendente) return;
    const t = e.target.closest("button"); if (!t || !sheetItem.contains(t)) return;
    if (t.dataset.qd) {
      const antes = F.qtd; F.qtd = Math.min(Math.max(1, F.qtd + Number(t.dataset.qd)), maxQtd()); renderItem();
      if (F.qtd !== antes) { const o = sheetItem.querySelector(".stepper output"); if (o) o.classList.add("mudou"); }
      return;
    }
    if (t.hasAttribute("data-outros")) { F.outros = true; renderItem(); return; }
    if (t.dataset.sem && F.it.tiraveis.some(x => x.id === t.dataset.sem)) {
      F.sem.has(t.dataset.sem) ? F.sem.delete(t.dataset.sem) : F.sem.add(t.dataset.sem);
      if (F.sem.has(t.dataset.sem)) F.adds.forEach(a => { if (BP.tiravelDoAdicional(F.it, cat.itens[a]) === t.dataset.sem) { F.adds.delete(a); marcar("data-add", a, false); } });   // "sem bacon" desmarca "bacon a mais"
      t.setAttribute("aria-pressed", String(F.sem.has(t.dataset.sem))); atualizarItem(); return;
    }
    if (t.dataset.add && cat.itens[t.dataset.add] && cat.itens[t.dataset.add].tipo === "adicional") {
      F.adds.has(t.dataset.add) ? F.adds.delete(t.dataset.add) : F.adds.add(t.dataset.add);
      const tira = F.adds.has(t.dataset.add) && BP.tiravelDoAdicional(F.it, cat.itens[t.dataset.add]);
      if (tira && F.sem.delete(tira)) marcar("data-sem", tira, false);                       // "bacon a mais" desmarca "sem bacon"
      t.setAttribute("aria-pressed", String(F.adds.has(t.dataset.add))); atualizarItem(); return;
    }
    if (t.dataset.dica) {
      const alvo = t.dataset.alvo;
      if (t.dataset.dica === "um") F.qtd = 1;
      else if (t.dataset.dica === "add" && cat.itens[alvo]) F.adds.add(alvo);
      else if (t.dataset.dica === "tirar") F.adds.delete(alvo);
      else if (t.dataset.dica === "sem" && F.it.tiraveis.some(x => x.id === alvo)) { F.sem.add(alvo); F.outros = F.outros || !F.it.tiraveis.find(x => x.id === alvo).comum; recadoVirouBotao(); }
      renderItem(); return;
    }
    if (t.dataset.acao === "confirmar") confirmarItem();
  });
  sheetItem.addEventListener("input", e => {
    if (!F || e.target.id !== "recado") return;
    F.obs = e.target.value.slice(0, LIMITES.obs); atualizarItem();
  });
  sheetItem.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "recado") { e.preventDefault(); e.target.blur(); } });

  function confirmarItem() {
    if (!F || F.adicionando) return; F.adicionando = true;           // evita pôr duas vezes no toque duplo
    const ls = linhasDoLanche(), pedido = BP.contar(ls), nome = F.it.nome, id = F.it.id;
    const bt = $("itFoot").querySelector('[data-acao="confirmar"]'), de = bt ? bt.getBoundingClientRect() : null;
    const chaves = new Set(sacola.map(BP.chave));
    const juntou = ls.some(l => chaves.has(BP.chave(l)));
    const antes = BP.contar(sacola);
    mudar(s => s.concat(ls));
    const entrou = BP.contar(sacola) - antes;
    fechar("ovItem");
    if (entrou < pedido) avisar(`Só cabem ${LIMITES.itensSacola} itens por pedido. Entraram ${entrou}.`, 6000);
    else if (juntou) avisar(`✓ Agora são ${qtdNaSacola(id)} ${nome} no seu pedido`, 5000, "Quando terminar, toque em Ver pedido e enviar.");
    else avisar(`✓ ${entrou} ${nome} no seu pedido`, 5000, "Quando terminar, toque em Ver pedido e enviar.");
    const bb = $("bagbtn");
    const bater = () => { bb.classList.remove("bump"); void bb.offsetWidth; bb.classList.add("bump"); };
    if (entrou > 0 && de) voarComanda(de, `+${entrou} ${nome}`, bater); else bater();
  }
  // A "comanda" amarela voa do botão até a barra do pedido: a pessoa vê para onde o lanche foi.
  // Só enfeite visual (aria-hidden): quem usa leitor de tela recebe o aviso escrito.
  const semMovimento = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function voarComanda(de, texto, chegou) {
    const bb = $("bagbtn");
    if (semMovimento() || bb.hidden || !document.body.animate) { chegou(); return; }
    const para = bb.getBoundingClientRect();
    const c = document.createElement("div");
    c.className = "comanda"; c.setAttribute("aria-hidden", "true"); c.textContent = texto;
    document.body.appendChild(c);
    const w = c.offsetWidth, h = c.offsetHeight;
    const x0 = Math.max(8, Math.min(innerWidth - w - 8, de.left + de.width / 2 - w / 2)), y0 = de.top + de.height / 2 - h / 2;
    const x1 = para.left + 18, y1 = para.top + para.height / 2 - h / 2;
    let fim = false; const terminar = () => { if (fim) return; fim = true; c.remove(); chegou(); };
    const a = c.animate([
      { transform: `translate(${x0}px,${y0}px) scale(1)`, opacity: 1 },
      { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 60}px) scale(1.08)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${x1}px,${y1}px) scale(.55)`, opacity: .2 }
    ], { duration: 650, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" });
    a.onfinish = terminar; a.oncancel = terminar;
    setTimeout(terminar, 1200);                                       // plano B: nunca fica uma comanda presa na tela
  }

  document.addEventListener("click", e => {
    if (Date.now() < travaCliqueAte || aberta() || historiaPendente) return;
    const alvo = e.target.closest(".add, .item, .pcard, .casa"); if (!alvo) return;
    abrirItem(alvo.dataset.id);
  });

  /* ---------------- o pedido: lista, nome e envio na mesma tela ---------------- */
  let passoAtual = "Bag";
  function passo(p) {
    passoAtual = p;
    ["Bag", "Ok"].forEach(s => { $("step" + s).hidden = s !== p; $("foot" + s).hidden = s !== p; });
    $("bagTitle").textContent = p === "Ok" ? "Pedido pronto" : "Seu pedido";
    if (p === "Bag") desenharSacola();
  }
  function detalhes(l) {
    const it = cat.itens[l.id], out = [];
    const ad = l.adds.map(a => cat.itens[a].nome.toLowerCase());
    const sm = (l.sem || []).map(s => { const t = it.tiraveis.find(x => x.id === s); return t ? t.nome.toLowerCase() : s; });
    if (ad.length) out.push(`<div class="ex">${l.qtd > 1 ? "Cada um com " : "Com "}${esc(juntar(ad))} a mais</div>`);
    if (sm.length) out.push(`<div class="ex tira">Sem ${esc(juntar(sm))}</div>`);
    if (l.obs) out.push(`<div class="ex">Recado: ${esc(l.obs)}</div>`);
    if (!out.length && it.tipo === "lanche") out.push(`<div class="ex">Do jeito do cardápio</div>`);
    return out.join("");
  }
  function desenharSacola() {
    const vazia = !sacola.length;
    ["esvaziar", "blocoNome", "blocoMsg", "footBag"].forEach(id => { $(id).hidden = vazia || (id === "footBag" && passoAtual !== "Bag"); });
    if (vazia) { $("lines").innerHTML = `<p class="vazio">Seu pedido ainda está vazio. Feche esta janela e toque em <b>Pedir</b> no lanche que você quer.</p>`; $("msgLongo").hidden = true; return; }
    $("lines").innerHTML = BP.agrupar(sacola).map(l => {
      const it = cat.itens[l.id], k = esc(BP.chave(l));
      return `<div class="line">
        <div class="ln-top"><span class="nm">${l.qtd}x ${esc(it.nome)}</span><span class="lp">${brl(BP.precoLinha(l, cat))}</span></div>
        ${detalhes(l)}
        <div class="ctl">
          <div class="stepper sm" role="group" aria-label="Quantidade de ${esc(it.nome)}">
            <button type="button" data-q="-1" data-k="${k}" aria-label="Diminuir">−</button><output>${l.qtd}</output><button type="button" data-q="1" data-k="${k}" aria-label="Aumentar"${l.qtd >= LIMITES.qtdItem || restante() < 1 ? " disabled" : ""}>+</button>
          </div>
          <button class="link" type="button" data-rm="${k}">Tirar do pedido</button>
        </div></div>`;
    }).join("");
    atualizarMsg();
  }
  // linhas são achadas pela chave (não pela posição), então outra aba mexendo não faz remover o item errado
  $("lines").addEventListener("click", e => {
    const q = e.target.closest("[data-q]"), r = e.target.closest("[data-rm]");
    const nomeDe = k => { const l = sacola.find(x => BP.chave(x) === k); return l ? cat.itens[l.id].nome : "Lanche"; };
    if (q) {
      const l = sacola.find(x => BP.chave(x) === q.dataset.k);
      if (l && l.qtd + Number(q.dataset.q) <= 0) tirarComDesfazer(s => s.filter(x => BP.chave(x) !== q.dataset.k), `${nomeDe(q.dataset.k)} saiu do pedido.`);
      else mudar(s => { const x = s.find(y => BP.chave(y) === q.dataset.k); if (x) x.qtd += Number(q.dataset.q); return s.filter(y => y.qtd > 0); });
    } else if (r) tirarComDesfazer(s => s.filter(x => BP.chave(x) !== r.dataset.rm), `${nomeDe(r.dataset.rm)} saiu do pedido.`);
  });
  const nomeSalvo = () => limpar(store.get("bp-nome", ""), LIMITES.nome);
  $("bagbtn").onclick = () => {
    $("toast").hidden = true;
    if (!$("nome").value) $("nome").value = nomeSalvo();
    $("nomeErr").hidden = true;
    passo("Bag"); abrir("ovBag");
  };
  $("esvaziar").onclick = () => tirarComDesfazer(() => [], "Pedido limpo.");

  const textoPedido = () => BP.mensagem(sacola, $("nome").value, cat);
  const linkWhats = () => BP.urlWhats(NUMERO, textoPedido());
  function atualizarMsg() {
    const txt = textoPedido(), l = BP.urlWhats(NUMERO, txt);
    $("msg").innerHTML = esc(txt).replace(/\*([^*\n]+)\*/g, "<b>$1</b>");
    $("msgLongo").hidden = !l.longo;
    $("enviar").href = NUMERO_OK ? l.url : "#";
  }
  $("nome").addEventListener("input", () => { $("nomeErr").hidden = true; atualizarMsg(); });
  $("nome").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("enviar").click(); } });

  let ultimoEnvio = 0;
  $("enviar").addEventListener("click", e => {
    const nome = limpar($("nome").value, LIMITES.nome);
    if (!NUMERO_OK) { e.preventDefault(); avisar("WhatsApp da lanchonete não configurado."); return; }
    if (!sacola.length) { e.preventDefault(); passo("Bag"); return; }
    if (nome.length < 2) { e.preventDefault(); $("nomeErr").hidden = false; $("nome").focus(); return; }
    if (Date.now() - ultimoEnvio < 2000) { e.preventDefault(); return; }   // evita abrir duas vezes
    ultimoEnvio = Date.now();
    store.set("bp-nome", nome);
    store.set("bp-ultimo", copia(sacola));
    store.set("bp-enviado-em", Date.now());
    $("enviar").href = linkWhats().url;                                     // monta com o pedido mais recente
    setTimeout(() => { passo("Ok"); trocarPasso("ovBag", "Ok"); }, 300);
  });
  $("reabrir").onclick = () => { if (sacola.length) window.open(linkWhats().url, "_blank", "noopener"); };
  // Plano B: copiar o pedido para colar na conversa (WhatsApp que não abre, computador sem WhatsApp, pedido grande)
  function copiar(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt);
    return new Promise((ok, erro) => {
      const ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? ok() : erro(); } catch (e) { erro(e); } finally { ta.remove(); }
    });
  }
  document.querySelectorAll("[data-copiar]").forEach(b => b.addEventListener("click", () => {
    if (!sacola.length) return;
    copiar(textoPedido()).then(() => avisar("Pedido copiado! Cole na conversa do WhatsApp."), () => avisar("Não consegui copiar. Toque em Ver a mensagem, segure o texto e escolha copiar."));
  }));
  $("novo").onclick = () => { mudar(() => []); fechar("ovBag"); avisar("Tudo certo! Bom apetite!"); };

  /* ---------------- repetir o último pedido ---------------- */
  const repetirEl = $("repetir");
  const ultimoPedido = () => BP.validarSacola(store.get("bp-ultimo", []), cat);
  function desenharRepetir() {
    const u = ultimoPedido();
    repetirEl.hidden = !u.length || sacola.length > 0 || !!busca.value.trim();
    if (repetirEl.hidden) return;
    const nomes = u.map(l => l.qtd + "x " + cat.itens[l.id].nome);
    $("repetirTxt").textContent = nomes.slice(0, 3).join(", ") + (nomes.length > 3 ? " e mais " + (nomes.length - 3) : "");
  }
  $("repetirBtn").onclick = () => {
    const u = ultimoPedido(); if (!u.length) { desenharRepetir(); return; }
    store.set("bp-enviado-em", 0);                 // pedido recolocado ainda não foi enviado: não pode sumir ao recarregar
    mudar(() => u); $("bagbtn").onclick();
    if (BP.semPerdidos(store.get("bp-ultimo", []), cat)) avisar("Confira seu pedido: um ingrediente mudou no cardápio, então o que você tinha mandado tirar pode ter voltado.", 8000);
  };

  /* Nome do lanche e preço sempre na mesma linha no celular: se um nome comprido não couber,
     a letra dos nomes diminui um pouco, igual para todos, em vez de quebrar a linha. */
  function ajustarNomes() {
    const tops = [...document.querySelectorAll("#menu .item .top, #resultados .item .top")];
    const nomes = tops.map(t => t.querySelector(".name"));
    nomes.forEach(n => { if (n) { n.style.removeProperty("--fs-nome"); n.style.whiteSpace = ""; } });
    const ativos = tops.filter((t, i) => nomes[i] && getComputedStyle(nomes[i]).whiteSpace === "nowrap");   // só no celular
    if (!ativos.length) return;
    const sobra = t => { const n = t.querySelector(".name"); return n.scrollWidth > n.clientWidth + 1 || t.scrollWidth > t.clientWidth + 1; };
    // 1) descobre o tamanho que o nome mais comprido precisa para caber; 2) usa esse MESMO tamanho em todos (lista alinhada)
    const base = parseFloat(getComputedStyle(ativos[0].querySelector(".name")).fontSize) || 21;
    let fs = base;
    for (const t of ativos) {
      const n = t.querySelector(".name");
      while (sobra(t) && fs > 14) { fs -= 0.5; n.style.setProperty("--fs-nome", fs + "px"); }
    }
    // a lista toda diminui no máximo 25%; se mesmo assim algum nome não couber, só ele diminui mais (até 14px)
    const comum = Math.max(fs, Math.round(base * 0.75 * 2) / 2);
    ativos.forEach(t => {
      const n = t.querySelector(".name");
      let f = comum; if (f < base) n.style.setProperty("--fs-nome", f + "px");
      while (sobra(t) && f > 14) { f -= 0.5; n.style.setProperty("--fs-nome", f + "px"); }
      if (sobra(t)) n.style.whiteSpace = "normal";   // último recurso (tela minúscula + fonte enorme): quebra o nome, nunca o preço
    });
  }
  let ajusteAgendado = 0;
  const agendarAjuste = () => { cancelAnimationFrame(ajusteAgendado); ajusteAgendado = requestAnimationFrame(ajustarNomes); };
  if ("ResizeObserver" in window) new ResizeObserver(agendarAjuste).observe(document.documentElement);
  else addEventListener("resize", agendarAjuste);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(agendarAjuste);

  /* ---------------- atualizar tela ---------------- */
  function marcarSacola() {
    document.querySelectorAll("[data-incart]").forEach(el => {
      const q = qtdNaSacola(el.dataset.incart); el.hidden = !q; if (q) el.textContent = "✓ " + q + " no seu pedido";
    });
  }
  function atualizarTudo() {
    const n = BP.contar(sacola), tot = BP.totalSacola(sacola, cat);
    $("bagbtn").hidden = !n; medirBag();
    $("bagN").textContent = n;
    $("bagV").textContent = brl(tot);
    $("bagSub").textContent = n === 1 ? "1 item" : n + " itens";
    $("tot").textContent = brl(tot);
    marcarSacola(); desenharRepetir();
    if (aberta() === "ovBag" && passoAtual === "Bag") desenharSacola();
    if (F) renderItem();                            // o limite de quantidade pode ter mudado (outra aba)
  }

  // outra aba mudou o pedido: atualiza esta também
  window.addEventListener("storage", e => {
    if (e.key !== CHAVE && e.key !== null) return;
    sacola = BP.validarSacola(store.get(CHAVE, []), cat); atualizarTudo();
  });

  if (!NUMERO_OK) console.warn("WHATSAPP inválido em cardapio.js: use 55 + DDD + número, só dígitos.");
  salvar();
  // tela clara/escura: o tema.js já pintou a página; aqui só o botão do rodapé (sem tema.js, ele fica escondido)
  if (window.BP_TEMA) {
    const rotuloTema = () => {
      const r = BP_TEMA.atual() === "escuro" ? "Deixar a tela clara" : "Deixar a tela escura";
      $("temaTxt").textContent = r; $("temaTopo").setAttribute("aria-label", r);
    };
    // "acender a luz": a cor nova se espalha em círculo a partir do botão tocado (onde o navegador sabe fazer)
    const trocarTema = e => {
      const novo = BP_TEMA.atual() === "escuro" ? "claro" : "escuro";
      if (!document.startViewTransition || semMovimento()) { BP_TEMA.escolher(novo); return; }
      const r = e.currentTarget.getBoundingClientRect(), raiz = document.documentElement.style;
      raiz.setProperty("--luz-x", Math.round(r.left + r.width / 2) + "px"); raiz.setProperty("--luz-y", Math.round(r.top + r.height / 2) + "px");
      try { document.startViewTransition(() => BP_TEMA.escolher(novo)); } catch (err) { BP_TEMA.escolher(novo); }
    };
    rotuloTema(); $("tema").hidden = false; $("temaTopo").hidden = false;
    $("tema").addEventListener("click", trocarTema); $("temaTopo").addEventListener("click", trocarTema);
    document.addEventListener("bp-tema", rotuloTema);
  }
  atualizarTudo();
  // cliente digitou (ou o navegador restaurou o campo) antes do cardápio terminar de carregar.
  // Fica aqui no fim de propósito: a busca usa partes da tela que só existem depois de tudo montado.
  if (busca.value) mostrarBusca();
  if (saiuDoCardapio) avisar(saiuDoCardapio === 1 ? "Um lanche do seu pedido saiu do cardápio e foi retirado." : `${saiuDoCardapio} lanches do seu pedido saíram do cardápio e foram retirados.`, 7000);
  else if (semSumiu) avisar("Confira seu pedido: um ingrediente mudou no cardápio, então o que você tinha mandado tirar pode ter voltado.", 8000);
})();
