# Alinhar os botões do cardápio e refazer as imagens com canvas

## Contexto
O Edson pediu os botões do menu alinhados por conta de pixels, sem nada torto que incomode, e as imagens criadas com `@napi-rs/canvas`. Medi o site no ar em 320, 360, 412, 768 e 1280px. O que está torto hoje:

| Onde | Medida de hoje | Como fica |
|---|---|---|
| Partes do cardápio (topo) | 7 larguras diferentes, de 104 a 192px | todas iguais, 8px entre elas |
| "Pedir este" (Especial da casa) | em 320 e 360px cai para a **esquerda** (x=39) | sempre na direita |
| "Pedir" | 113,55px | 120px |
| × da janela | passa 6px da borda do "Colocar no pedido" | mesma borda direita |
| "Sem X" e adicionais | cada um de uma largura (152 a 242px) | colunas iguais, preço na direita |
| Complementos | 8 larguras, fileiras desencontradas | colunas iguais, preço na direita |
| Botões do rodapé | 288 e 244px | mesma largura |
| "Tirar outra coisa" | texto 4px para dentro | alinhado com o resto |

**Escolhas do Edson:** a linha das partes continua deslizando, com botões iguais. Nas imagens, refazer só as que já existem: 4 ícones e a prévia do WhatsApp.

**Fora:** cartaz com QR code, post de Instagram, arte na placa, desenho de comida, mudança de cor, letra ou texto. O recuo de 18px dos cartões de Porções fica, porque é o espaço interno do cartão.

## Abordagens
- **CSS com grade e medidas fixas em `rem` (escolhida).** O navegador faz a conta e ela vale com fonte grande.
- JavaScript medindo e corrigindo pixel. Descartada: atrasa celular simples e pode piscar.
- Botões do site como imagem de canvas. Descartada: perde leitor de tela, fonte grande e nitidez. O canvas só gera os arquivos de imagem.

## Passos

### 1. Registro do design
Salvar este design em `docs/superpowers/specs/2026-12-23-alinhamento-e-imagens-design.md` e usar `superpowers:writing-plans`; depois executar aqui mesmo, com `test-driven-development`.

### 2. Teste primeiro: `tests/layout.py`
Nova checagem "7. alinhamento" no bloco `JS` (função `alinhamento()`), chamada por `medir()` nas 16 telas, com tolerância de 0,5px:
- `.cats a`, `.sem`/`.opt`, `.chip` e `.f-acoes .btn`: mesma largura dentro do grupo.
- `.item .add` entre si e `.pcard .add` entre si: mesma largura e mesma borda direita.
- `.casa .add`: borda direita na borda interna do cartão.
- `#ovItem .x`: mesma borda direita do `.colocar`; `#ovBag .x`, do `#enviar`.
- Segundo botão das partes: pelo menos 24px à vista e, nos celulares em pé, pelo menos 16px cortados, para ficar claro que a linha desliza.

Rodar e **ver falhar** antes de mexer no CSS.

### 3. CSS em `index.html`
- `.cats a`: `flex:0 0 min(13.5rem,90%)`, `min-width:max-content`, `justify-content:center`. Com 216px, o segundo aparece 80px em 320, 120px em 360 e 172px em 412. O `max-content` impede cortar um nome novo comprido.
- `.casa .add`: `margin-left:auto`, `min-width:160px`.
- `.add`: `min-width:120px`; `.esq-btn` (esqueleto): 120×52, igual ao botão real.
- `.x`: tirar o `-6px` da direita.
- `.opts` e `.chips`: `display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))`. Dá 1 coluna no celular e 2 em tela larga. Preço com `margin-left:auto`.
- `.chip`: `justify-content:space-between`.
- `.f-acoes .btn`: `width:min(100%,20rem)`.
- `.tirar-outro`: `margin-left:-4px`.
- Conferir que nome e preço continuam na mesma linha (regra 7).

### 4. `app.js`, linha das partes
O cálculo que centraliza a parte ativa usa `a.offsetLeft` sem descontar a posição da barra, e erra no computador. Descontar `bar.offsetLeft`. Escrever antes o teste em `tests/e2e.py`: em 1280px, a parte ativa do meio fica centralizada na barra (±2px).

### 5. Imagens: `ferramentas/imagens/gerar.mjs`
O script fica no repositório, com `package.json` próprio (`@napi-rs/canvas` 1.2.1, licença MIT). Acrescentar `ferramentas/**/node_modules/` ao `.gitignore`. O site não carrega nada disso.

- **Letras:** registrar os `.woff2` de `fonts/`, conferir o retorno e `GlobalFonts.families`, e parar com erro se faltar alguma. Se o canvas não ler `.woff2`, converter para TTF fora do projeto.
- **Centro real:** medir a tinta com `actualBoundingBox*`, desenhar e depois varrer os pixels. O script falha se a sobra esquerda/direita diferir mais de 1px, ou se o conjunto "BP" + faixa sair mais de 1px do centro na vertical.
- **Ícones:** 180, 192, 512 e maskable 512, cada um desenhado no próprio tamanho, faixa em pixel inteiro, fundo opaco.
- **Maskable:** o Android recorta em círculo. Todo canto da arte cumpre `√(dx²+dy²) ≤ 0,4 × 512 = 204,8px`.
- **Onde entra o π:** arcos das pontas arredondadas (`raio = altura ÷ 2`, meia-volta = π).
- **`compartilhar.jpg`:** 1200×630, mesmos textos. Hoje sobram 76px em cima e 60px embaixo; o bloco passa a ter sobras iguais até a faixa vermelha. Até 100 KB.

Mesmos nomes e tamanhos, então HTML e manifest não mudam. **A diferença nas imagens será sutil:** os ícones já estavam a 1 ou 2px do centro.

### 6. Documentação
- `LEIA-ME.md`: como gerar as imagens de novo.
- `CLAUDE.md`: medidas novas (botões são 52/48px, o texto diz 48/44), script de imagens e a checagem 7. Está fora do git e continua fora.
- Passar os textos pelo `humanizer`. Sem ponto de lei: não há dado pessoal.

### 7. Publicar
Depois de tudo passar: revisão do diff, commit e **push direto na `main`, o que coloca no ar**. Adicionar arquivo por arquivo, nunca `git add -A`. Depois conferir o site publicado (até ~10 min). Quem já recebeu o link pode ver a prévia antiga no WhatsApp por um tempo; `?v=2` no fim do link mostra a nova.

## Verificação
Servir com `python -m http.server 8765` na raiz e usar `PYTHONIOENCODING=utf-8`.
1. Em paralelo: testes de lógica (`node --test unit.test.js saboteur.test.js`), `e2e.py`, `layout.py` e os cenários do `saboteur.py`.
2. Sozinhos, porque dependem de tempo: `corridas.py` e `saboteur.py desempenho`.
3. `npx -y impeccable detect index.html conferir.html verificar.html` sem achados.
4. Olhar capturas em 320, 360, 412 e 1280px, tela clara e escura: topo, Especial da casa, lista, Porções, Complementos, rodapé, janela do lanche e pedido.
5. Abrir as 5 imagens no tamanho real, e o maskable também recortado em círculo.
6. Repetir a tabela de medidas do começo e mostrar antes e depois ao Edson.
