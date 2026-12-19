/* Tela clara ou escura.
   Roda no <head>, antes de desenhar a página, para o site não piscar branco no celular escuro.
   Segue o modo do celular; se a pessoa tocou no botão do rodapé, vale a escolha dela (guardada em "bp-tema"). */
(function () {
  var raiz = document.documentElement, CHAVE = "bp-tema";
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function guardado() {
    try { var t = localStorage.getItem(CHAVE); return t === "claro" || t === "escuro" ? t : null; } catch (e) { return null; }
  }
  function atual() { return guardado() || (mq && mq.matches ? "escuro" : "claro"); }
  function aplicar() {
    var t = atual();
    raiz.setAttribute("data-tema", t);
    try { document.dispatchEvent(new CustomEvent("bp-tema", { detail: t })); } catch (e) {}
  }
  function escolher(t) {
    if (t !== "claro" && t !== "escuro") return;
    try { localStorage.setItem(CHAVE, t); } catch (e) {}
    raiz.setAttribute("data-tema", t);                        // vale mesmo se o navegador não deixar guardar
    try { document.dispatchEvent(new CustomEvent("bp-tema", { detail: t })); } catch (e) {}
  }
  aplicar();
  if (mq) {
    var mudou = function () { if (!guardado()) aplicar(); };   // celular trocou de modo e a pessoa não escolheu nada
    if (mq.addEventListener) mq.addEventListener("change", mudou); else if (mq.addListener) mq.addListener(mudou);
  }
  window.addEventListener("storage", function (e) { if (e.key === CHAVE || e.key === null) aplicar(); });   // outra aba trocou
  window.BP_TEMA = Object.freeze({ atual: function () { return raiz.getAttribute("data-tema") || atual(); }, escolher: escolher });
})();
