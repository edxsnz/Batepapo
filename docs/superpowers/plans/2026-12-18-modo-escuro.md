# Modo escuro e claro — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O site (e as páginas do atendente) seguem o modo do celular, com um botão no rodapé para trocar, sem piscar branco e com contraste AA nos dois modos.

**Architecture:** `tema.js` (no `<head>`, síncrono) resolve o tema (escolha salva em `bp-tema` ou `prefers-color-scheme`) e grava `<html data-tema="claro|escuro">`; expõe `window.BP_TEMA`. O CSS ganha cores por papel no `:root`; `@media screen { :root[data-tema="escuro"] {...} }` troca só elas. `app.js` liga o botão do rodapé.

**Tech Stack:** HTML/CSS/JS sem dependências; testes Playwright (Python) + axe-core.

**Spec:** docs/superpowers/specs/2026-12-18-modo-escuro-design.md

## Global Constraints
- CSP `script-src 'self'`: nada inline executável; `tema.js` é arquivo próprio.
- Sem requisições externas.
- Chave do localStorage: `bp-tema`, valores `"claro"` ou `"escuro"`; qualquer outro valor = automático.
- Escuro: fundo `#1a1917`; placa amarela com letra preta; vermelho, amarelo e verde WhatsApp não mudam.
- Impressão sempre clara (tokens escuros só em `@media screen`).
- Botão: "Deixar a tela escura" / "Deixar a tela clara"; escondido se `tema.js` não carregou.
- Contraste AA (axe) e botões ≥44/48px nos dois modos.

## Review Focus
1. `localStorage` bloqueado ou com lixo em `bp-tema` → automático, sem erro.
2. Celular muda de modo com o site aberto e sem escolha salva → site acompanha; com escolha salva → não muda.
3. Duas abas: trocar numa → a outra acompanha (evento `storage`).
4. Texto sobre amarelo (janela, barra do pedido, adicional marcado) continua preto no escuro.
5. `tema.js` falha ao carregar → site claro funcionando, botão escondido.

---

### Task 1: tema.js e o botão

**Files:**
- Create: `tema.js`
- Modify: `index.html` (script no head, botão `#tema` no rodapé), `conferir.html`, `verificar.html` (script no head), `app.js`
- Test: `tests/e2e.py` (nova seção [22])

**Interfaces:**
- Produces: `window.BP_TEMA = { atual(): "claro"|"escuro", escolher(t: "claro"|"escuro"): void }`; evento `document` `"bp-tema"` a cada aplicação.

- [ ] **Step 1: testes (falham)** — seção `[22] Modo escuro e claro` em `e2e.py`:
  - contexto com `color_scheme="dark"`: `html[data-tema]=="escuro"`, fundo do `body` == `rgb(26, 25, 23)`, botão `#tema` visível com texto "Deixar a tela clara".
  - clicar `#tema` → `data-tema=="claro"`, `localStorage bp-tema=="claro"`; recarregar → continua claro.
  - contexto `color_scheme="light"` sem escolha → `"claro"`; `pg.emulate_media(color_scheme="dark")` → vira `"escuro"` sozinho.
  - `bp-tema="lixo"` → segue o celular, sem erro de script.
  - `conferir.html` com `bp-tema="escuro"` → `data-tema=="escuro"`.
  - `tema.js` bloqueado por rota → `data-tema` ausente, `#tema` escondido, cardápio carrega.
  - impressão (`emulate_media(media="print")`) no escuro → fundo do body branco.
  - axe (regra color-contrast) sem violações no escuro: cardápio, janela do lanche com "Sem X" e adicional marcados, pedido.
- [ ] **Step 2:** rodar só a seção → falha.
- [ ] **Step 3:** criar `tema.js`, ligar nos 3 HTML, botão no rodapé (`hidden` no HTML), `app.js` mostra/atualiza o rótulo no evento `bp-tema`.
- [ ] **Step 4:** cores por papel no `:root` do `index.html` e bloco escuro em `@media screen`; o mesmo nas páginas do atendente (variáveis delas).
- [ ] **Step 5:** seção [22] passa; bateria inteira (node, e2e, corridas, layout, sabotador, impeccable detect) sem falhas.
- [ ] **Step 6:** prints claro/escuro, CLAUDE.md/LEIA-ME.md, commit e push na main.
