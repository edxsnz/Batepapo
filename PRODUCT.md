# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Clientes da Lanchonete Bate Papo, em Matão-SP. O público principal são pessoas mais velhas, com celular Android simples e fonte grande ligada. Elas abrem o link (pelo WhatsApp, pela tela inicial ou pelo QR do impresso), escolhem o lanche e mandam o pedido. Quem fica do outro lado é o atendente da lanchonete, que recebe a mensagem no WhatsApp e cola no `conferir.html` para ver o total.

## Product Purpose
Cardápio digital em que o cliente monta o pedido e ele chega pronto, sem erro, no WhatsApp da lanchonete: (16) 3382-3518, número `551633823518`. Funciona quando a mensagem chega clara para a cozinha (o que tirar, o que pôr a mais, o recado) e o cliente consegue pedir sozinho, sem ligar para perguntar.

## Positioning
É a lanchonete do bairro, de família (os pais do Edson). Não tem app de delivery no meio, não tem taxa e não tem cadastro. O pedido vai direto para o WhatsApp de quem faz o lanche.

## Operating Context
- Não há pagamento online, entrega pelo site nem horário fixo. Atendem no balcão e pelo WhatsApp.
- A mensagem do WhatsApp não leva preço, de propósito. O atendente confere o valor no `conferir.html` com os preços oficiais.
- Existe um cardápio impresso A4, frente e verso, gerado do mesmo `cardapio.js`.
- O Edson edita os preços sozinho no `cardapio.js` e confere no `verificar.html`.

## Capabilities and Constraints
- Site estático no GitHub Pages (https://edxsnz.github.io/Batepapo/). HTML, CSS e JS sem framework.
- Nada carregado de fora, nem fonte nem script. CSP `script-src 'self'`.
- Dinheiro em centavos inteiros. Preço vazio nunca vira item grátis.
- Botões com pelo menos 44×44px (48px nos principais), de 320px a 1920px, inclusive com fonte grande (zoom 1.3).
- Nome do lanche e preço sempre na mesma linha, sem pontinhos entre eles.
- Itens: hambúrgueres, filé de frango, contra filé, lanches especiais, tradicionais, porções e complementos (adicionais). Bebidas ainda não estão no cardápio.

## Brand Commitments
- Nome: Lanchonete Bate Papo. Voz direta, de balcão, em português do Brasil, sem jargão.
- Recusados pelo Edson, não repetir: ícones ou ilustrações de ingredientes; desenho de coisa que não vendem; pontinhos entre nome e preço; avisos "a lanchonete confirma o valor" e "preços sujeitos a alteração"; anúncios.
- Rodapé com "Matão-SP · WhatsApp (16) 3382-3518" (Decreto 7.962/2013, art. 2º).
- Convite para avaliar no Google Maps (`https://maps.app.goo.gl/JagcmfFRWSRpLccH7`), feito a todos, sem brinde.

## Evidence on Hand
- Preços e ingredientes reais em `cardapio.js`.
- Não há fotos dos lanches, depoimentos nem números de venda. Não inventar.

## Product Principles
1. Quem enxerga pouco e tem pouca prática com celular vem primeiro.
2. A cozinha precisa entender o pedido sem dúvida ("sem tomate", nunca só "tomate").
3. O menor número de toques entre o lanche e o WhatsApp.
4. Privacidade: o nome do cliente fica no aparelho dele e na mensagem, e em nenhum outro lugar.

## Accessibility & Inclusion
Público mais velho, com baixa visão e fonte do sistema aumentada. Contraste alto, alvos de toque grandes, nada de texto cortado e botão voltar do celular funcionando passo a passo.
