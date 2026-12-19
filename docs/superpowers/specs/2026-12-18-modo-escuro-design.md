# Modo escuro e claro — design curto

## Por quê
Quem usa o celular no modo escuro (à noite, no balcão) leva um clarão do fundo branco. Alguns navegadores Android escurecem o site sozinhos e estragam as cores. Pedido do Edson em 18/12/2026; ele escolheu "automático + botão".

## O que a pessoa vê
- O site segue o celular: celular escuro → site escuro; celular claro → site claro. Sem fazer nada.
- No rodapé há um botão "Deixar a tela escura" (ou "Deixar a tela clara", quando já está escura). A escolha fica guardada no aparelho (`bp-tema` no localStorage) e vale também para `conferir.html` e `verificar.html`.
- No escuro: fundo grafite `#1a1917` (não preto puro), letras claras, contornos claros. A placa do topo continua amarela com letra preta; vermelho e verde do WhatsApp iguais. Botões amarelos, "Sem X" marcados (vermelho) e adicionais marcados (amarelo) continuam iguais.
- Impressão (Ctrl+P) e imagem de compartilhar: sempre claras.

## Regras
- Sem piscar branco ao abrir no escuro: um script pequeno e próprio (`tema.js`, no `<head>`, permitido pela CSP `script-src 'self'`) marca `<html data-tema="...">` antes de desenhar a página.
- Sem `tema.js` (arquivo que não carrega, JavaScript desligado): site claro, e o botão não aparece.
- Cores por papel no `:root` (`--cor-fundo`, `--cor-sup`, `--cor-texto`, `--cor-texto-2`, `--cor-borda`, `--cor-linha` etc.); o escuro troca só elas dentro de `@media screen`. `--tinta` passa a ser só "preto da marca" (texto sobre amarelo, sombras de apertar).
- Contraste AA nos dois modos (axe); botões ≥44/48px continuam (o tamanho não muda).

## Abordagens consideradas
1. Só automático: mais simples, mas quem quer outro jeito não tem como trocar.
2. **Automático + botão (escolhida pelo Edson)**: funciona sozinho e tem reserva.
3. Só botão: quem nunca achar o botão nunca vê o escuro.

Técnica: cores por papel + atributo no `<html>` (escolhida) em vez de duplicar o CSS inteiro ou usar `filter: invert` (estraga a placa e as fotos de cor).

## Fora do escopo
PDF impresso, imagem de compartilhar, ícones.
