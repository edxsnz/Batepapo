/* Lanchonete Bate Papo — carregador que mantém o site sempre atualizado.

   Por que existe: hospedagens grátis (GitHub Pages) deixam o navegador guardar os arquivos por uns 10 minutos.
   Quem já visitou o site continuava vendo preços antigos até "forçar a atualização".

   O que faz, a cada visita:
   1. Pergunta ao servidor se a página ou os scripts mudaram (pergunta leve: se nada mudou, vem só "304 não mudou").
   2. Carrega os scripts já atualizados.
   3. Se a própria página (index.html) mudou desde a última visita, recarrega UMA vez sozinho.
   Se estiver sem internet ou o servidor demorar, o cardápio abre normalmente com o que o navegador já tem.

   Este arquivo é pequeno e quase nunca muda. Para mudar preços: só o cardapio.js. */
(function () {
  "use strict";
  var el = document.currentScript;
  var lista = ((el && el.getAttribute("data-scripts")) || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  var pagina = location.href.split("#")[0];
  var chave = "bp-versao:" + location.pathname;

  function hash(s) {                                   // impressão digital curta do conteúdo
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + "." + s.length;
  }
  function ler(k, sess) { try { return (sess ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } }
  function gravar(k, v, sess) { try { (sess ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} }

  var comecou = false;
  function iniciar(versoes, depois) {                   // baixa todos os scripts JUNTOS; async=false faz eles rodarem na ordem da lista
    if (comecou) return; comecou = true;
    var faltam = lista.length;
    lista.forEach(function (nome, i) {
      var s = document.createElement("script");
      s.async = false;
      // com a impressão digital no endereço, o navegador nunca usa um script velho guardado
      s.src = nome + (versoes && versoes[i] ? "?v=" + versoes[i] : "");
      s.onload = s.onerror = function () { if (--faltam === 0 && depois) depois(); };
      document.body.appendChild(s);
    });
  }
  function buscar(url) {
    return fetch(url, { cache: "no-cache", credentials: "same-origin" }).then(function (r) { return r.ok ? r.text() : ""; }, function () { return ""; });
  }

  // Recarregar com o cliente no meio do pedido faria ele perder o que estava escolhendo.
  // Então, se o cardápio já está na tela, espera ele terminar (janela fechada e campo vazio) antes de atualizar.
  function ocupado() {
    var a = document.activeElement;
    return (document.body && document.body.classList.contains("lock")) ||
      !!(a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA") && a.value);
  }
  function recarregarQuandoPuder() {
    if (!ocupado()) { location.reload(); return; }
    var t = setInterval(function () { if (!ocupado()) { clearInterval(t); location.reload(); } }, 1000);
  }

  if (!window.fetch || !window.Promise) { iniciar(); return; }

  // Primeira visita: não há versão anterior para comparar, então não espera a conferência.
  // O cardápio abre direto, e a versão é anotada depois lendo o que o navegador acabou de guardar
  // (cache "force-cache": não baixa de novo; antes cada script vinha duas vezes no celular).
  if (!ler(chave)) {
    iniciar(null, function () {
      var guardado = function (u) {
        return fetch(u, { cache: "force-cache", credentials: "same-origin" }).then(function (r) { return r.ok ? r.text() : ""; }, function () { return ""; });
      };
      Promise.all([guardado(pagina)].concat(lista.map(guardado))).then(function (r) {
        if (r.every(Boolean) && !ler(chave)) gravar(chave, hash(r[0]) + "|" + hash(r.slice(1).join("#separador#")));
      });
    });
    return;
  }

  var espera = setTimeout(function () { iniciar(); }, 2500);               // servidor lento: não deixa o cardápio esperando
  var versoes = null;

  Promise.all([buscar(pagina)].concat(lista.map(buscar))).then(function (r) {
    clearTimeout(espera);
    var pg = r[0], scripts = r.slice(1);
    if (pg && scripts.every(Boolean)) {                 // só decide se conseguiu ler tudo (sem internet, não mexe em nada)
      versoes = scripts.map(function (t) { return hash(t).replace(".", "-"); });
      var nova = hash(pg) + "|" + hash(scripts.join("#separador#")), antiga = ler(chave);
      var mudouPagina = antiga && antiga.split("|")[0] !== nova.split("|")[0];
      var mudouScripts = antiga && antiga.split("|")[1] !== nova.split("|")[1];
      var jaRodou = comecou;                            // se os scripts já rodaram (servidor lento), podem ser os velhos
      var agora = Date.now();
      var recentes = (ler("bp-recarregou", true) || "").split(",").map(Number).filter(function (n) { return n && agora - n < 60000; });
      if ((mudouPagina || (jaRodou && mudouScripts)) && recentes.length < 2) {   // no máximo 2 recargas por minuto: nunca entra em laço
        recentes.push(agora); gravar("bp-recarregou", recentes.join(","), true);
        gravar(chave, nova);
        if (jaRodou) recarregarQuandoPuder(); else location.reload();
        return;
      }
      // no limite de recargas a versão nova NÃO é marcada como vista: a próxima visita tenta atualizar de novo
      if (!(mudouPagina || (jaRodou && mudouScripts))) gravar(chave, nova);
      // scripts iguais aos da última conferência: a conferência acabou de revalidar o que está guardado,
      // então o endereço simples sai do próprio celular. O "?v=" fica só para quando algo mudou.
      if (!mudouScripts) versoes = null;
    }
    iniciar(versoes);
  });
})();
