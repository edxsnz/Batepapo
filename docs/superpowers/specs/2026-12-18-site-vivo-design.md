# Site "mais vivo" — design curto (movimento com propósito)

## Por quê
O Edson quer o site "mais vivo, feito com carinho", com técnicas atuais (2026). O público continua o mesmo: pessoas mais velhas, celular simples. Movimento só onde explica ou confirma alguma coisa; nada que atrase o pedido.

## O que muda
1. **Comanda voando (momento principal):** ao tocar em "Colocar no pedido", uma etiqueta amarela "+N Nome" sai do botão e voa até a barra "Ver pedido e enviar", que dá uma batidinha. Web Animations API, ~650 ms, `pointer-events:none`, `aria-hidden` (o aviso escrito continua sendo a confirmação para leitor de tela). Removida ao terminar (com plano B por tempo).
2. **Acender a luz:** trocar claro/escuro espalha a cor nova em círculo a partir do botão tocado (View Transitions, `clip-path`). Sem suporte ou com "reduzir movimento": troca na hora.
3. **Botão do tema no canto da placa:** redondo, 48 px, lua/sol, `aria-label` com a ação ("Deixar a tela escura/clara"). O botão com texto do rodapé continua. Em tela estreita (≤340 px CSS, inclui 320 px com zoom) a placa ganha espaço em cima para o botão não encostar no "Lanchonete".
4. **Janelas sobem** de baixo (~300 ms, desacelerando) e o fundo escurece com fade.
5. **Toques respondem:** o ✓ do "Sem X"/adicional se desenha (stroke-dashoffset, ~180 ms); o número do "Quantos?" desliza ao mudar.

## Regras
- "Reduzir movimento" do celular: nada voa nem desliza; ficam só mudanças de cor/opacidade.
- Conteúdo visível por padrão: se o JS falhar, nada fica escondido esperando animação.
- Sem biblioteca nova, sem nada carregado de fora; só `transform`, `opacity`, `clip-path` e traço de SVG.
- Fora: animação ao rolar, paralaxe, animação de abertura do site.

## Abordagens consideradas
- Biblioteca de animação (GSAP/Motion): mais recursos, mas peso e dependência; o navegador já faz o necessário. Descartada.
- Animações ao rolar (scroll-driven): na moda em 2026, mas não explicam nada num cardápio e distraem. Descartadas.
- **Movimento só em ações (escolhida):** confirma o que a pessoa fez e mostra para onde o lanche foi.
