# Site novo da Lanchonete Bate Papo (visual + jeito de pedir)

## Context
O Edson quer refazer o site inteiro: visual totalmente diferente do quadro de feltro e um jeito de pedir mais simples ("tudo em geral" confunde). Defeito concreto: o campo livre "Quer tirar alguma coisa?" faz a pessoa escrever só "tomate", e a mensagem chega `Obs: tomate` (a cozinha não sabe se é sem ou com mais). Ele deixou o visual e o fluxo para eu decidir. Pediu também para usar a skill **impeccable** (pbakaus/impeccable, Apache-2.0).

Público continua o mesmo: pessoas mais velhas, Android simples, fonte grande.

## Decisões (minhas, com o aval "decida você")
- **Visual "placa pintada"**: letreiro de lanchonete de bairro. Amarelo forte, vermelho e preto, fundo creme, letras grossas, contraste alto. Fontes locais novas (OFL): uma de letreiro (candidata: Alfa Slab One) + **Atkinson Hyperlegible** no texto (feita para baixa visão). Baixadas para `fonts/`, nada carregado de fora.
- **Fluxo de 4 toques**: lanche → **uma tela só** (quantidade, botões "Sem X", adicionais, recado, "Colocar no pedido · R$") → barra fixa "Ver pedido e enviar" → **uma tela** com lista + nome + "Enviar pelo WhatsApp" → "Quase lá!". Sai a pergunta "vão todos iguais?" e o modo "cada um de um jeito" (lanche diferente = pedir de novo).
- **Tirar ingrediente**: botões "Sem X" montados dos ingredientes do lanche. Aparecem direto só os que o povo costuma tirar: salada (alface, tomate, cebola, milho), batata palha e molhos (maionese, ketchup, mostarda). Os outros ingredientes ficam atrás de um botão "Tirar outra coisa". Nunca aparecem "Pão" nem a carne que dá nome ao lanche (hambúrguer no X-Salada, filé no Filé Salada, frango no Frango Salada), porque sem ela sobra pão com queijo. Assim o X-Especial, com 13 ingredientes, não vira uma parede de botões. O campo livre passa a se chamar "Algum recado para a cozinha? (ex: bem passado)".

## Approaches (escolhido: B)
- A. Tudo do zero, inclusive `core.js`: jogaria fora lógica testada (centavos, mensagem sem preço, `lerMensagem`). Descartado.
- **B. Mantém o miolo, reescreve a tela**: `core.js`, `cardapio.js`, `carregar.js`, `conferir.*`, `verificar.*` ficam (com ajustes). `index.html` e `app.js` reescritos do zero. Testes de tela adaptados.
- C. Só repintar o `index.html` atual: não resolve o fluxo. Descartado.

## Etapas

### 0. Ferramentas
- Gravar o design em `docs/superpowers/specs/2026-12-18-site-novo-design.md` e commitar só esse arquivo. Depois disso, chamar superpowers:writing-plans e executar eu mesmo (executing-plans), sem subagentes, a não ser que o Edson peça.
- Instalar o impeccable no projeto: `npx impeccable install --providers=claude --scope=project`. Ele vai para `.claude/skills/` e fica só como ferramenta local, nada dele vai para o site. **Uma skill instalada no meio da sessão não aparece até reiniciar**, então paro aqui e peço ao Edson para reiniciar o Claude Code. Na volta, rodo `/impeccable init` (gera o `PRODUCT.md`) e `/impeccable shape` antes de escrever a tela. A etapa 1 não depende dele e pode seguir antes. O `npx -y impeccable detect` já funciona sem instalar nada.

### 1. Lógica (`core.js`), teste primeiro
- Linha do pedido ganha `sem: []` (ingredientes tirados, validados contra os ingredientes do lanche) e `obs` passa a ser o recado. Nova `BP.removiveis(it)` (lista de ingredientes tiráveis, sem "Pão", sem número na frente).
- `mensagem()`: `   sem tomate, sem alface` e `   Recado: bem passado` (sai "Obs:"). Continua sem preço e terminando em `Obrigado!`.
- `chave()` inclui `sem`; `frase()` cita os tirados; `validarSacola()` limpa `sem` inválido.
- `lerMensagem()` entende "sem ..." e "Recado:" (e ainda "Obs:" de mensagens antigas); `conferir.js` mostra os dois.
- `dicasObs()` adaptada: recado com "sem tomate" sugere tocar no botão; recado com nome de adicional sugere marcar o adicional.
- Sacola nova `bp-sacola-v3`, migrando a v2 (obs vira recado).
- Testes novos em `tests/unit.test.js`: "Obs: tomate" nunca mais aparece sozinho; tirar fora da lista é ignorado; conferir lê o formato novo e o antigo.

### 2. Tela nova (`index.html` + `app.js` do zero)
- Visual placa pintada com tokens no `:root`, CSS inline, CSP igual.
- Mantém: busca, atalhos das seções, nome e preço na mesma linha, ingredientes em frase, molhos uma vez por seção, destaque "Especial da casa", desfazer, botão voltar do celular por tela (`voltarHistoria` serializado), "Pedir de novo" (zera `bp-enviado-em`), regra das 3 h, lanche que saiu do cardápio, plano B "Copiar pedido", avaliação no Google (2 links), rodapé "Matão-SP · WhatsApp (16) 3382-3518", `esc()`/`limpar()` em tudo que é digitado.
- "Como pedir por aqui" vira uma linha curta no topo (o fluxo novo dispensa o tutorial).
- **Ponto de checagem**: antes de reescrever os testes, mando ao Edson prints de celular (360px, fonte grande) para ele aprovar o visual.
- Atualizar `compartilhar.jpg`, `icones/`, `manifest.webmanifest`, favicon e `theme-color` para o visual novo. Ajustar `conferir.html`/`verificar.html` para o mesmo visual.

### 3. Testes
- Reescrever seletores e fluxos de `tests/e2e.py`, `layout.py`, `saboteur.py`, `corridas.py` para a tela nova, mantendo o que cada um cobra (botões ≥44/48px de 320 a 1920px e zoom 1.3, sem requisição externa, corridas, histórico).
- Rodar: `node --test unit.test.js saboteur.test.js`, `e2e.py`, `layout.py`, `saboteur.py`, `corridas.py`, `npx -y impeccable detect index.html conferir.html verificar.html`, mais `/impeccable critique`, `audit` e `polish`.

### 4. Fechamento
- Atualizar `CLAUDE.md` (Visual V4, fluxo novo, botões "Sem X", recado) e `LEIA-ME.md`, passando pelo humanizer.
- Revisão com superpowers:requesting-code-review e verification-before-completion.
- Commit e push direto na `main` (regra já combinada).
- Fora do escopo: PDF impresso continua com o visual antigo até o Edson pedir.

## Ordem e controle de gasto
1. `core.js` com teste primeiro, e commit.
2. Tela nova, depois prints para o Edson aprovar o visual.
3. Testes de tela, e commit.
4. Documentos, revisão e push.

Durante o trabalho rodo só `node --test`, que leva segundos. `e2e.py`, `layout.py` (~100 s), `saboteur.py` e `corridas.py` rodam em segundo plano e só nos pontos de checagem. Leio arquivos só no trecho que preciso. Chamo o advisor de novo antes de dar por pronto.

## Lei
Decreto 7.962/2013 art. 2º: o site precisa mostrar identificação/contato (II) e características essenciais do produto (III). O rodapé com Matão-SP + WhatsApp e os ingredientes continuam. Impeccable (Apache-2.0) é só ferramenta local. Nome do cliente continua só no aparelho e na mensagem, como hoje.

## Verificação
Bateria inteira acima com o site em `http://127.0.0.1:8765/`, prints em 320/360/412px com zoom 1.3, pedido de ponta a ponta (X-Salada sem tomate + recado) conferindo a mensagem e colando no `conferir.html` para bater o total.
