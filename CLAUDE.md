# Cardápio Lanchonete Bate Papo — guia para o Claude Code

Site de cardápio da **Lanchonete Bate Papo** (Matão-SP), dos pais do Edson. O cliente monta o pedido no site e ele chega pronto no WhatsApp da lanchonete. **Não há pagamento, entrega nem horário fixo** (atendem no balcão e pelo WhatsApp).

- No ar: https://edxsnz.github.io/Batepapo/ (GitHub Pages; o "B" maiúsculo importa, `/batepapo/` dá 404)
- WhatsApp que recebe os pedidos: `551633823518` → (16) 3382-3518
- Público principal: **pessoas mais velhas, com celular Android simples e fonte grande**. Toda decisão de layout pensa nelas primeiro.
- Fale com o Edson em **português do Brasil**, direto e sem jargão.

## Arquivos

| Arquivo                                                       | O que é                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                                                | Página do cardápio. **Todo o CSS fica inline aqui** (tokens no `:root`). CSP em `<meta>`.                                                                                                                                                                                                                                                                                                                                                                               |
| `cardapio.js`                                               | **Única fonte de preços e itens** (`window.CARDAPIO`). O Edson edita isso quando muda preço. Preço em reais (número), ex. `16.80`.                                                                                                                                                                                                                                                                                                                                   |
| `core.js`                                                   | Lógica pura e testável (`window.BP`): centavos, catálogo, validação do pedido, mensagem do WhatsApp, leitura da mensagem (`lerMensagem`), limites. Roda no navegador e no Node.                                                                                                                                                                                                                                                                                            |
| `app.js`                                                    | Interface: cardápio, busca, janela do lanche (uma tela só: quantidade, botões "Sem X", adicionais, recado), pedido com nome e envio na mesma tela, "Quase lá!".                                                                                                                                                                                                                                                                                                                 |
| `carregar.js`                                               | Carregador: confere se o site mudou (hash), recarrega sozinho com segurança e baixa os scripts **juntos** (`async=false`, rodam na ordem). `?v=<hash>` só quando um script mudou; sem mudança usa o endereço simples (a conferência já revalidou). Na primeira visita não confere: abre direto e anota a versão lendo o cache (`force-cache`), para nada baixar duas vezes. Usado via `<script src="carregar.js" data-scripts="cardapio.js,core.js,app.js">`. |
| `conferir.html` + `conferir.js`                           | Página do **atendente**: cola a mensagem do cliente e ela calcula o total pelos preços oficiais.                                                                                                                                                                                                                                                                                                                                                                            |
| `verificar.html` + `verificar.js` + `verificar-tela.js` | Página para conferir o `cardapio.js` depois de editar (mostra preços lidos e erros de digitação com a linha).                                                                                                                                                                                                                                                                                                                                                                 |
| `sitemap.xml`                                               | Lista de páginas para o Google (só o cardápio). `robots.txt`/`llms.txt` não funcionam em subpasta (`/Batepapo/`), por isso não existem.                                                                                                                                                                                                                                                                                                                                  |
| `compartilhar.jpg`                                          | Imagem de prévia ao compartilhar o link (Open Graph, 1200×630).                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `manifest.webmanifest` + `icones/`                        | "Adicionar à tela inicial" (ícone "BP" amarelo com faixa vermelha).                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ferramentas/imagens/gerar.mjs`                             | Desenha os 4 ícones e o `compartilhar.jpg` com `@napi-rs/canvas` (`npm install` e `node gerar.mjs` na pasta). Só grava se tudo estiver centralizado. O site não carrega nada daqui.                                                                                                                                                                                                                                                                                      |
| `fonts/`                                                    | Fontes próprias (Alfa Slab One 400 no letreiro, Atkinson Hyperlegible 400/700 no resto), só o recorte latin. **Nada é carregado de fora.**                                                                                                                                                                                                                                                                                                                                 |
| `_headers`                                                  | Ignorado pelo GitHub Pages (só vale em Netlify/Cloudflare).                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `LEIA-ME.md`                                                | Guia para o Edson (como editar preços, imprimir, testar).                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `tests/`                                                    | Testes (ver abaixo).                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Regras que não podem quebrar

1. **Dinheiro em centavos inteiros** (`BP.centavos`). Preço vazio/nulo nunca vira item grátis.
2. **A mensagem do WhatsApp não leva preço**, de propósito: o cliente poderia editar o valor. O atendente cola a mensagem no `conferir.html`, que recalcula pelos preços oficiais. A mensagem termina com `Obrigado!` (sem "aguardo a confirmação do valor"). Há teste unitário garantindo isso.
3. **Sem requisições externas** (privacidade e CSP `script-src 'self'`). O sabotador testa isso.
4. Tudo que o usuário digita passa por `esc()` antes de ir para o HTML; `limpar()` tira caracteres de controle/invisíveis e `* _ ~ \``.
5. O pedido salvo no `localStorage` (`bp-sacola-v3`; a v2 antiga é migrada uma vez e apagada) é sempre revalidado contra o cardápio (`validarSacola`). Cada linha é `{id, qtd, adds, sem, obs}`.
6. **Nenhum botão pode sair da tela, cortar texto ou ter menos de 44×44px** (48px nos principais), de 320px até 1920px e com fonte grande (zoom 1.3). O `tests/layout.py` cobra isso.
7. **Nome do lanche e preço sempre na mesma linha**, sem quebrar, sem pontinhos entre eles (no celular a letra dos nomes diminui um pouco, igual para todos, até caber).

## Visual (Versão 4, "placa pintada", desde 18/12/2026)

Conceito: **letreiro pintado de lanchonete de bairro**: amarelo forte, vermelho e tinta preta, fundo branco, contraste alto. A placa do topo, o "Especial da casa" e o rodapé são os elementos chamativos; a lista é limpa. O visual antigo (quadro de feltro, V3) saiu inteiro do site; só o PDF impresso ainda usa ele.

- Cores (tokens no `:root`): `--amarelo #ffcc00`, `--amarelo-claro #fff4c2`, `--vermelho #c8102e`, `--vermelho-escuro #9e0c24`, `--tinta #161616`, `--tinta-2 #3d3a33`, `--esmalte #ffffff`, `--linha #e6e0cf`, WhatsApp `--wa #15803f` só no botão de enviar. Vermelho sobre amarelo só no tom escuro (contraste).
- Letras: Alfa Slab One só no letreiro e títulos; Atkinson Hyperlegible em todo o texto e botões (feita para baixa visão).
- Botões: tokens `--btn-h` 52px, `--btn-h-sm` 48px, `--toque` 44px, `--r-pill`, `--r-btn` 12px, `--r-ctl` 10px; sombra "de apertar" `0 3px 0` e `:active` afundando.
- **Alinhamento** (desde 23/12/2026): botões do mesmo grupo têm a mesma largura e a mesma borda. Partes do cardápio com 13.5rem, "Pedir" com 120px, "Pedir este" com 160px, botões do rodapé com 20rem. "Sem X", adicionais e Complementos usam a grade `--colunas` (1 coluna no celular, 2 em tela larga), com o preço na direita. O × da janela termina na mesma borda do botão de baixo. O teste 7 do `layout.py` cobra isso com folga de 0,5px.
- Janelas: `max-height` em % (não `vh`, por causa do zoom). Em tela baixa (`max-height:560px`) a janela rola inteira e a barra de botões fica presa embaixo.
- Títulos quebram a palavra (`overflow-wrap:anywhere`) em vez de empurrar a página para o lado com fonte gigante.
- `conferir.html` e `verificar.html` usam as mesmas cores e letras.
- **Tela escura** (desde 18/12/2026): `tema.js` no `<head>` (antes de desenhar, sem piscar) grava `<html data-tema="claro|escuro">` pela escolha em `bp-tema` ou pelo modo do celular; botão "Deixar a tela escura/clara" no rodapé e botão redondo `#temaTopo` (lua/sol) no canto da placa, os dois escondidos sem `tema.js`. Cores por papel no `:root` (`--cor-fundo`, `--cor-sup`, `--cor-texto`, `--cor-texto-2`, `--cor-borda`, `--cor-linha`, `--inv-*`, `--off-*`...); o escuro troca só elas em `@media screen` (impressão clara). `--tinta` é o preto da marca: texto sobre amarelo e sombras. Nunca use `#fff`/`--tinta` direto para fundo ou texto comum: use os tokens por papel.
- **Movimento** (desde 18/12/2026): ao colocar no pedido, uma "comanda" amarela (`.comanda`, `aria-hidden`, WAAPI 650 ms) voa do botão até a barra do pedido e some; a troca de tema "acende a luz" em círculo a partir do botão tocado (View Transition, onde o navegador tem); janelas sobem de leve; o ✓ dos botões "Sem X"/adicionais se desenha; o número da quantidade dá um tique. Com "reduzir movimento" nada voa nem desliza, só a cor muda de leve. A animação nunca carrega informação sozinha: o aviso escrito continua.
- Títulos das janelas são `h2` (`.sh-head h2`), para não pular de h1 para h3.
- Ingredientes aparecem como frase ("Pão, filé, queijo, alface, tomate e batata palha."); termos como "batata palha" nunca se separam na quebra de linha. Se todos os lanches de uma seção têm maionese/ketchup/mostarda, isso aparece uma vez embaixo do título.

## Jeito de pedir (4 toques)

Lanche → **uma tela só** (quantidade, "Sem X", adicionais, recado, "Colocar no pedido · R$") → barra fixa "Ver pedido e enviar" → **uma tela** com a lista, o nome e "Enviar pelo WhatsApp" → "Quase lá!". Não existe mais "vão todos iguais?": lanche diferente é pedido de novo e vira outra linha.

- **Botões "Sem X"** saem dos ingredientes (`BP.tiraveisDe`): aparecem direto os que o povo costuma tirar (salada, batata palha, molhos); o resto fica atrás de "Tirar outra coisa". Nunca aparecem "Pão" nem a carne que dá nome ao lanche.
- O campo livre agora é o **recado para a cozinha**. Na mensagem: `   sem alface, sem tomate` e `   Recado: bem passado` (saiu o "Obs:", que fazia "tomate" sozinho chegar sem sentido). Se a pessoa escreve só nome de ingrediente no recado, aparece a dica para tocar no botão "Sem X".
- `conferir.html` lê o formato novo e o antigo ("Obs:").

## Comportamentos importantes (com teste)

- **Botão voltar do celular** fecha a janela aberta (e na tela "Quase lá!" também). "Avançar" não reabre janela fechada. `voltarHistoria()` serializa as voltas: toques em rajada nunca tiram a pessoa do site.
- **Desfazer** ao remover lanche / zerar quantidade / "Limpar meu pedido". Com janela aberta, o aviso (toast) vai para o alto da tela.
- Pedido igual ao último enviado e enviado há mais de 3 h → começa vazio ("Pedir de novo" continua).
- Lanche que saiu do cardápio → some do pedido com aviso.
- **Esqueleto** (`#carregando`, `role=status`): enquanto os scripts chegam, aparece o formato do cardápio em cinza, respirando devagar (parado com "reduzir movimento"; o detector de design recusa brilho que corre de lado, por isso não é onda); depois de 6 s aparece "Está demorando? Confira a internet e atualize a página." Internet ruim (600 ms, ~400 kbit/s): cardápio em 4,6 s na 1ª visita (era 7,9 s) e 1,5 s na 2ª (era 2,2 s).
- `carregar.js` não recarrega com janela aberta ou campo preenchido; espera ficar livre.
- **Avaliação no Google Maps**: botão mostarda "Avalie a gente no Google" no rodapé e link "Depois de comer, conte o que achou no Google" na tela "Quase lá!". O link (`https://maps.app.goo.gl/JagcmfFRWSRpLccH7`) aparece 2 vezes no `index.html`. Sem logo do Google, nada carregado de fora. O convite é para todos (o Google proíbe pedir só a quem gostou ou dar brinde).
- Rodapé mostra "Av. Campos Salles, esquina com a Rua Pedro Bigal / Matão-SP · WhatsApp (16) 3382-3518" (endereço e contato pedidos pelo Decreto 7.962/2013, art. 2º, II). Não tem número da casa nem CNPJ: o Edson não tem (decidido em 14/12/2026 e 18/12/2026, não perguntar de novo).
- Ficha da lanchonete para o Google (`<script type="application/ld+json">`, tipo Restaurant) no `<head>` do `index.html`: nome, endereço da esquina, Matão-SP, telefone. Se o endereço ou telefone mudar, trocar ali também.
- "Pedir de novo" zera `bp-enviado-em`, para o pedido recolocado não sumir ao recarregar.
- Seções do cardápio montam o id com `limpar()` igual ao `catalogo()` e não repetem lanche com nome duplicado.
- `carregar.js` só grava a versão nova como vista quando consegue recarregar (no limite de 2 recargas/min, a próxima visita tenta de novo).
- `conferir.html` calcula sozinho ao colar/digitar e entende mensagem copiada do WhatsApp Web (`[18:07, 13/11/2026] Rita:`) e de conversa exportada.

## Testes

Detector de design (só lê, não muda nada): `npx -y impeccable detect index.html conferir.html verificar.html` precisa sair sem achados.

Os testes de navegador usam Playwright (Python) e esperam o site servido em **http://127.0.0.1:8765/** a partir da raiz do projeto:

```bash
python3 -m http.server 8765          # na raiz do projeto, em outro terminal
cd tests
node --test unit.test.js saboteur.test.js   # 34 testes de lógica (core.js)
python3 e2e.py                       # 196 checagens de tela/fluxo
python3 layout.py                    # 1.854 checagens de botões em 16 telas (~100 s; dá para dividir: --parte=1/4 ... 4/4)
python3 saboteur.py                  # 1.111 ataques; um cenário só: python3 saboteur.py macaco
python3 corridas.py                  # 32 checagens de race conditions (usa a porta 8791 para simular internet lenta)
```

Na primeira vez: `pip install playwright && playwright install chromium` e `npm install` dentro de `tests/` (se o `package.json` pedir).
**Rode a bateria inteira antes de entregar qualquer mudança.** Ao corrigir um defeito, escreva primeiro o teste que o reproduz.
Cenários do sabotador: macaco, storage, dom, abas, historico, busca, texto, cliques, ambiente, conferir, teclado, desempenho, privacidade, verificar, atualizacao.

## Cardápio impresso (PDF A4 frente e verso)

Uma folha A4 frente e verso, mesmo visual da V3, **gerada a partir do `cardapio.js`** (preços sempre iguais aos do site).

- Frente: quadro de feltro no topo com "Lanchonete Bate Papo" e o WhatsApp; colunas: Hambúrguer | Filé de Frango + Contra Filé. Desenho de hambúrguer em traço fino bem claro ao fundo.
- Verso: Lanches Especiais + Tradicionais | Porções + Complementos + quadro "Do seu jeito"; faixa "Peça pelo celular" com QR code para o site e o WhatsApp. Desenho de copo de refrigerante + latinha ao fundo.
- WhatsApp **uma vez em cada lado**. Sem "preços sujeitos a alteração" e sem "confirma o valor".
- Gerado com HTML + Playwright `page.pdf(format="A4", print_background=True)`; **sem transparência** (rgba/opacity) no PDF, porque alguns leitores mostram tom rosado.
- O script gerador (`gerar.py`) **não está no zip**; se precisar regerar o PDF, recrie seguindo estas regras e confira os 43 preços item a item contra o `cardapio.js`.
- Imprimir: A4, frente e verso virando pela borda longa, escala 100%, "imprimir gráficos de fundo" ligado.

## O que o Edson já recusou (não repetir)

- Ilustrações ou ícones de ingredientes nos lanches (ficou "feio e estranho").
- Pontinhos entre nome e preço; preço descendo para a linha de baixo.
- Versão "econômica" do impresso (ficou horrível).
- Desenhos de coisas que a lanchonete não vende (ex.: batata frita) — confunde o cliente.
- Avisos "a lanchonete confirma o valor" e "preços sujeitos a alteração".
- Anúncios no site (rendem quase nada e atrapalham).

## Ideias em aberto

- Seção **Bebidas** (site e impresso), se a lanchonete vender refrigerante — falta o Edson passar itens e preços.
- QR code grande para o balcão, apontando para o site.
- Com fonte grande em celular de 320px, "Pedir pelo WhatsApp" quebra em 2 linhas (não corta nada).

## Publicar

Copiar os arquivos para o repositório do GitHub Pages (raiz: `index.html`, `compartilhar.jpg`, `manifest.webmanifest`, `icones/`, etc.). Celulares que já abriram o site pegam a versão nova sozinhos (via `carregar.js`); o GitHub pode levar ~10 min. Para testar a prévia do WhatsApp na hora, mandar o link com `?v=2` no final.
