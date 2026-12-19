"""Bateria de testes no navegador (Chromium) contra o site servido por HTTP."""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8765/"
# axe-core vem do "npm install" feito dentro de tests/ (funciona em qualquer pasta e sistema)
AXE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "node_modules", "axe-core", "axe.min.js"), encoding="utf-8").read()
falhas, ok = [], 0

def check(cond, nome):
    global ok
    if cond: ok += 1; print("  ok  ", nome)
    else: falhas.append(nome); print("  FALHOU", nome)

def nova(ctx, vw=390, h=844):
    pg = ctx.new_page(); pg.set_viewport_size({"width": vw, "height": h})
    pg._erros = []
    pg.on("pageerror", lambda e: pg._erros.append(str(e)))
    _goto = pg.goto
    def _goto_espera(u, **k):
        r = _goto(u, **k)
        if u.endswith("/"): pg.wait_for_selector("#carregando", state="detached", timeout=8000)     # o carregador confere atualizações antes de montar o cardápio
        return r
    pg.goto = _goto_espera
    pg.on("console", lambda m: pg._erros.append(m.text) if m.type == "error" and "fonts.g" not in m.text and "ERR_TUNNEL" not in m.text and "Failed to load resource" not in m.text else None)
    pg.route(re.compile(r"https://(fonts\.googleapis|fonts\.gstatic|wa\.me).*"), lambda r: r.fulfill(status=200, body=""))
    return pg

def abrir_item(pg, nome):
    pg.locator(f'.item:has(.name:text-is("{nome}")) .add').first.click()
    pg.wait_for_selector("#ovItem:not([hidden])")

def ate_conferir(pg, qtd=1, adds=(), obs="", sem=()):
    """Monta o lanche na tela única: quantidade, Sem X, adicionais e recado."""
    for _ in range(qtd - 1): pg.click('#itBody [data-qd="1"]')
    for t in sem: pg.click(f'#itBody .sem[data-sem="{t}"]')
    for a in adds: pg.click(f'#itBody .opt:has-text("{a}")')
    if obs: pg.fill('#recado', obs)

def adicionar(pg, nome, qtd=1, adds=(), obs="", sem=()):
    abrir_item(pg, nome); ate_conferir(pg, qtd, adds, obs, sem)
    pg.click('#itFoot [data-acao="confirmar"]'); pg.wait_for_selector("#ovItem", state="hidden"); pg.wait_for_timeout(450)

with sync_playwright() as p:
    b = p.chromium.launch()

    print("\n[1] Carrega sem erros, sem violar CSP, sem rolagem lateral (3 telas)")
    for vw in (320, 390, 1280):
        ctx = b.new_context(); pg = nova(ctx, vw)
        csp = []; pg.on("console", lambda m: csp.append(m.text) if "Content Security Policy" in m.text else None)
        pg.goto(URL); pg.wait_for_timeout(400)
        check(not pg._erros, f"{vw}px sem erros de script {pg._erros[:2]}")
        check(not csp, f"{vw}px sem violação de CSP {csp[:1]}")
        check(pg.evaluate("document.documentElement.scrollWidth") <= vw, f"{vw}px sem rolagem lateral")
        check(pg.locator(".item").count() == 31 and pg.locator(".pcard").count() == 4 and pg.locator(".casa").count() == 1, f"{vw}px todos os itens na tela")
        ctx.close()

    print("\n[2] Busca tolerante a erros")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    casos = {"xtudo": "X-Tudo", "x tudo": "X-Tudo", "xis tudo": "X-Tudo", "X-TUDO": "X-Tudo", "calabreza": "X-Calabresa", "frnago salada": "Frango Salada",
             "bacom": "X-Bacon", "catupiri": "X-Calabresa", "bauro": "Bauru", "misto": "Misto Quente", "egg": "X-Egg", "hamburguer duplo": "X-Tudo Duplo",
             "americno": "Americano", "vienence": "Vienense", "porção mista": "Porção Mista", "bate papo": "Bate Papo Especial", "file tudo": "Filé Tudo",
             "contra file": "Porção de Contra Filé"}
    for q, esperado in casos.items():
        pg.fill("#busca", q); pg.wait_for_timeout(20)
        nomes = pg.eval_on_selector_all("#resultados .item .name", "e=>e.map(x=>x.textContent)")
        check(esperado in nomes[:5], f'"{q}" acha {esperado} (top: {nomes[:3]})')
    pg.fill("#busca", "pizza calzone"); check(pg.locator(".nores").count() == 1, "busca sem resultado mostra aviso")
    pg.fill("#busca", "<img src=x onerror=window.__xss=1>"); pg.wait_for_timeout(50)
    check(pg.evaluate("window.__xss") is None, "busca não executa código digitado")
    pg.fill("#busca", "a" * 5000); check(not pg._erros, "busca com texto enorme não trava")
    pg.fill("#busca", ""); check(pg.locator("#menu").is_visible(), "limpar busca volta o cardápio")
    ctx.close()
    # cliente digitou na busca antes do cardápio terminar de carregar (ou o navegador restaurou o campo ao voltar)
    ctx = b.new_context(); pg = nova(ctx)
    pg.add_init_script("document.addEventListener('DOMContentLoaded', () => { document.getElementById('busca').value = 'bacon'; })")
    pg.goto(URL); pg.wait_for_timeout(300)
    check(not pg._erros, f"busca já preenchida ao carregar não quebra o site {pg._erros[:1]}")
    check(pg.locator("#resultados .item").count() > 0, "busca já preenchida ao carregar mostra os resultados")
    pg.locator('#resultados .item:has(.name:text-is("X-Bacon")) .add').click(); pg.wait_for_selector("#ovItem:not([hidden])")
    ate_conferir(pg); pg.click('#itFoot [data-acao="confirmar"]'); pg.wait_for_selector("#ovItem", state="hidden")
    check(pg.text_content("#bagN") == "1", "com a busca já preenchida ao carregar, dá para fazer o pedido")
    ctx.close()

    print("\n[3] Sacola: adicionar, juntar iguais, adicionais, total em centavos")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    adicionar(pg, "X-Milho", 3)
    adicionar(pg, "X-Tudo", 2, adds=["Bacon"], obs="sem tomate")
    adicionar(pg, "X-Tudo", 1, adds=["Bacon"], obs="SEM TOMATE")   # igual: deve juntar
    check(pg.text_content("#bagN") == "6", "contador da sacola = 6")
    check(pg.text_content("#bagV") == "R$ 138,00", f"total 3x16 + 3x(24+6) = R$ 138,00 ({pg.text_content('#bagV')})")
    pg.click("#bagbtn"); pg.wait_for_selector("#ovBag:not([hidden])")
    check(pg.locator(".line").count() == 2, "linhas iguais foram juntadas")
    pg.click('.line:has-text("X-Milho") [data-q="-1"]'); pg.wait_for_timeout(50)
    check(pg.text_content("#tot") == "R$ 122,00", "diminuir quantidade atualiza total")
    pg.click('.line:has-text("X-Milho") [data-rm]'); pg.wait_for_timeout(50)
    check(pg.locator(".line").count() == 1, "remover tira só a linha certa")
    ctx.close()

    print("\n[4] Mensagem do WhatsApp: nome, formato, segurança")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    adicionar(pg, "X-Burguer", 2); adicionar(pg, "X-Tudo", 1, adds=["Ovo"], obs="<b>sem</b> cebola\n*99x X-ESPECIAL*")
    pg.click("#bagbtn")
    pg.fill("#nome", ""); pg.click("#enviar"); pg.wait_for_timeout(100)
    check(pg.is_visible("#nomeErr"), "sem nome não envia e mostra aviso")
    pg.fill("#nome", '<img src=x onerror=window.__xss=1> *Ana*‮')
    href = pg.get_attribute("#enviar", "href"); msg = __import__("urllib.parse").parse.unquote(href.split("text=")[1])
    check(href.startswith("https://wa.me/551633823518?text="), "abre o WhatsApp no número certo")
    check("R$" not in msg, "mensagem não leva preço")
    check(not re.search(r"^\s*\d+\s*[-.)]\s", msg, re.M), "mensagem sem numeração 1- 2-")
    check("*2x X-BURGUER*" in msg and "*1x X-TUDO*" in msg and "+ adicional de ovo" in msg, "itens no formato 2x NOME")
    check("Recado: <b>sem</b> cebola 99x X-ESPECIAL" in msg and "*99x" not in msg, "recado não cria item falso")
    check("Ana" in msg and "*Ana*" not in msg and "‮" not in msg, "nome sem formatação nem caracteres invisíveis")
    check(pg.evaluate("window.__xss") is None and pg.locator("#msg img").count() == 0, "nome não executa código na prévia")
    ctx.close()

    print("\n[5] Sacola adulterada no navegador")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    pg.evaluate("""localStorage.removeItem('bp-sacola-v3'); localStorage.setItem('bp-sacola-v2', JSON.stringify([
      {id:'hamburguer/x-tudo', qtd: 999999, adds:['complementos/bacon','x'], obs:'a'.repeat(500), preco:0.01},
      {id:'hamburguer/x-salada', qtd: -3}, {id:'nada/nada', qtd: 2}, {id:'complementos/bacon', qtd: 5},
      {id:'hamburguer/x-egg', qtd: '2'}, 'lixo', null]));
      localStorage.setItem('bp-nome', JSON.stringify('<script>alert(1)</script>'))""")
    pg.reload(); pg.wait_for_timeout(300)
    check(pg.text_content("#bagN") == "32", f"quantidade limitada a 30 + 2 válidos ({pg.text_content('#bagN')})")
    check(pg.text_content("#bagV") == "R$ 934,00", f"preço vem do cardápio, não do navegador ({pg.text_content('#bagV')})")
    check(pg.evaluate("localStorage.getItem('bp-sacola-v2')") is None and pg.evaluate("JSON.parse(localStorage.getItem('bp-sacola-v3')).length") == 2, "pedido da versão anterior passa para a nova (e a antiga é apagada)")
    pg.evaluate("localStorage.setItem('bp-sacola-v3', '{quebrado')"); pg.reload(); pg.wait_for_timeout(200)
    check(not pg._erros and pg.is_hidden("#bagbtn"), "dado corrompido não quebra o site")
    ctx.close()

    print("\n[6] Concorrência: duplo toque, duas abas, envio duplo")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    abrir_item(pg, "X-Bacon")
    ate_conferir(pg)
    pg.evaluate("() => { const b = document.querySelector('#itFoot [data-acao=confirmar]'); b.click(); b.click(); b.click(); }")
    pg.wait_for_timeout(500)
    check(pg.text_content("#bagN") == "1", "toque triplo em Adicionar soma só 1")
    pg.locator('.item:has(.name:text-is("X-Salada")) .add').dblclick(); pg.wait_for_timeout(300)
    check(pg.locator("#ovItem:not([hidden])").count() == 1, "toque duplo no + abre só uma janela")
    pg.click("#ovItem [data-close]"); pg.wait_for_timeout(450)
    abrir_item(pg, "X-Egg"); ate_conferir(pg); pg.click('#itFoot [data-acao="confirmar"]')
    pg.mouse.click(200, 600); pg.wait_for_timeout(450)
    check(pg.locator("#ovItem:not([hidden])").count() == 0, "toque logo após adicionar não abre outro lanche sem querer")

    pg2 = nova(ctx); pg2.goto(URL); pg2.wait_for_timeout(200)
    check(pg2.text_content("#bagN") == "2", "segunda aba já abre com a sacola")
    pg2.click("#bagbtn"); pg2.wait_for_selector("#ovBag:not([hidden])")
    adicionar(pg, "X-Tudo", 1); pg2.wait_for_timeout(200)
    check(pg2.locator(".line").count() == 3 and pg2.text_content("#bagN") == "3", "aba 2 atualiza sozinha quando aba 1 muda")
    pg2.click('.line:has-text("X-Bacon") [data-rm]'); pg.wait_for_timeout(200)
    check(pg.text_content("#bagN") == "2", "remover na aba 2 reflete na aba 1")
    pg.evaluate("localStorage.setItem('bp-sacola-v3', JSON.stringify([{id:'hamburguer/x-egg',qtd:1}]))")  # muda por fora
    pg2.click('.line:has-text("X-Egg") [data-q="1"]'); pg2.wait_for_timeout(100)
    check(pg2.text_content("#bagN") == "2", "mudança usa a sacola mais recente (sem perder atualização)")

    pg2.fill("#nome", "Carlos")
    popups = []; ctx.on("page", lambda pp: popups.append(pp.url))
    # toque triplo de verdade (cliques via script não contam como toque e o Chromium pode bloquear a janela como pop-up)
    pg2.bring_to_front(); pg2.click("#enviar", click_count=3)
    for _ in range(60):          # a janela do WhatsApp pode demorar com o computador ocupado: espera ela aparecer...
        if popups: break
        pg2.wait_for_timeout(100)
    pg2.wait_for_timeout(1500)   # ...e mais um pouco, para pegar uma segunda janela se ela abrir
    check(len(popups) == 1, f"toque triplo em enviar abre o WhatsApp uma vez só ({len(popups)})")
    check(pg2.is_visible("#stepOk"), "mostra tela de pedido pronto")
    ctx.close()

    print("\n[7] Limite de itens")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    adicionar(pg, "Misto Quente", 30); adicionar(pg, "X-Salada", 30)
    check(pg.text_content("#bagN") == "60", "chega no limite de 60")
    pg.locator('.item:has(.name:text-is("X-Bacon")) .add').click(); pg.wait_for_timeout(200)
    check(pg.locator("#ovItem:not([hidden])").count() == 0 and "máximo" in (pg.text_content("#toast") or ""), "acima do limite avisa e não abre")
    ctx.close()

    print("\n[8] Botão voltar do celular e teclado")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    abrir_item(pg, "X-Tudo"); pg.go_back(); pg.wait_for_timeout(500)
    check(pg.locator("#ovItem:not([hidden])").count() == 0 and pg.url.startswith(URL), "voltar fecha a janela e continua no site")
    abrir_item(pg, "X-Tudo"); pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    check(pg.locator("#ovItem:not([hidden])").count() == 0, "Esc fecha a janela")
    abrir_item(pg, "X-Tudo")
    for _ in range(25): pg.keyboard.press("Tab")
    check(pg.evaluate("document.getElementById('ovItem').contains(document.activeElement)"), "Tab não sai da janela aberta")
    pg.click('#ovItem [data-close]'); pg.wait_for_timeout(450); pg.go_back(); pg.wait_for_timeout(200)
    check(not pg._erros, "voltar depois de fechar não quebra")
    ctx.close()

    print("\n[11] Lanche numa tela só: Sem X, recado e dicas")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    check(pg.locator(".item .add").first.text_content().strip() == "Pedir" and pg.locator(".pcard .add").first.text_content().strip() == "Pedir", "os botões dos lanches e porções dizem 'Pedir'")
    check("pedido" in pg.locator(".placa-sub").text_content().lower() and "WhatsApp" in pg.locator(".placa-sub").text_content(), "a placa diz que dá para pedir aqui pelo WhatsApp")
    abrir_item(pg, "X-Salada")
    sems = pg.eval_on_selector_all("#itBody .sem", "e=>e.map(x=>x.textContent.trim())")
    check(sems == ["Sem alface", "Sem tomate", "Sem batata palha", "Sem maionese", "Sem ketchup", "Sem mostarda"], f"X-Salada mostra os Sem X comuns, sem pão nem hambúrguer ({sems})")
    pg.click("#itBody [data-outros]")
    check(pg.locator('#itBody .sem:has-text("Sem queijo")').count() == 1, "'Tirar outra coisa' mostra o resto (queijo)")
    pg.click('#itBody .sem[data-sem="tomate"]')
    check(pg.get_attribute('#itBody .sem[data-sem="tomate"]', "aria-pressed") == "true" and "sem tomate" in pg.text_content("#nota"), "tocar em Sem tomate marca e a frase confirma")
    pg.fill("#recado", "alface")
    check(pg.locator('[data-dica="sem"]').count() == 1, 'recado só "alface" sugere o botão Sem alface')
    pg.click('[data-dica="sem"]')
    check(pg.get_attribute('#itBody .sem[data-sem="alface"]', "aria-pressed") == "true" and pg.input_value("#recado") == "", "a dica marca Sem alface e limpa o recado")
    pg.fill("#recado", "bem passado"); pg.click('#itFoot [data-acao="confirmar"]'); pg.wait_for_timeout(450)
    check(pg.text_content("#bagV") == "R$ 13,00", "tirar ingrediente não muda o preço")
    adicionar(pg, "X-Salada", 1)                                   # o mesmo lanche do jeito do cardápio
    pg.click("#bagbtn"); pg.fill("#nome", "Maria")
    check(pg.locator('.line:has-text("X-Salada")').count() == 2, "X-Salada sem tomate e X-Salada normal ficam em linhas separadas")
    check(pg.locator(".line .ex.tira").first.text_content().strip() == "Sem alface e tomate", "o pedido mostra o que foi tirado")
    msg = __import__("urllib.parse").parse.unquote(pg.get_attribute("#enviar", "href").split("text=")[1])
    check("*1x X-SALADA*\n   sem alface, sem tomate\n   Recado: bem passado\n\n*1x X-SALADA*\n   do jeito do cardápio" in msg, "mensagem: sem alface, sem tomate, Recado e o outro do jeito do cardápio")
    check("Obs:" not in msg, "mensagem nunca leva Obs:")
    c = nova(ctx); c.goto(URL + "conferir.html"); c.fill("#txt", msg); c.click("#calc")
    check(c.text_content(".tot strong") == "R$ 26,00" and c.locator(".okmsg").count() == 1 and "sem alface, sem tomate" in c.text_content("#out"), "conferir lê o Sem X e bate o total")
    c.close(); pg.click("#ovBag [data-close]"); pg.wait_for_timeout(450)

    abrir_item(pg, "X-Tudo"); pg.click('#itBody [data-qd="1"]'); pg.click('#itBody [data-qd="1"]')
    pg.click('#itBody .opt:has-text("Ovo")')
    check("Cada um dos 3 vem com ovo a mais" in pg.text_content("#nota"), "deixa claro que o adicional vai em cada um")
    pg.click('#itBody .opt:has-text("Ovo")')
    pg.fill("#recado", "1 com ovo a mais")
    check(pg.locator('[data-dica="um"]').count() == 1, 'percebe "1 com ovo" e sugere pedir um de cada vez')
    check(pg.locator('[data-dica="add"]').count() == 1, "sugere marcar o adicional de ovo")
    pg.click('[data-dica="um"]')
    check(pg.text_content("#itBody .stepper output") == "1", "a dica deixa a quantidade em 1")
    pg.click('#ovItem [data-close]'); pg.wait_for_timeout(450)

    abrir_item(pg, "X-Tudo"); ate_conferir(pg, 1, adds=["Bacon"], obs="sem bacon, sem cebola")
    body = pg.text_content("#itBody")
    check(pg.locator('[data-dica="tirar"]').count() == 1, 'percebe conflito: marcou bacon e escreveu "sem bacon"')
    check("já vem sem cebola" in body, "avisa que o X-Tudo não leva cebola")
    pg.click('[data-dica="tirar"]')
    check(pg.text_content("#itTotal") == "R$ 24,00", "tirar o adicional pela dica atualiza o valor")
    pg.click('#ovItem [data-close]'); pg.wait_for_timeout(450)

    pg.locator('.pcard:has-text("Porção Mista") .add').click(); pg.wait_for_selector("#ovItem:not([hidden])")
    check(pg.locator("#itBody .opt").count() == 0 and pg.locator("#itBody .sem").count() == 0 and pg.locator("#recado").count() == 1, "porção mostra só quantidade e recado")
    pg.click('#ovItem [data-close]'); pg.wait_for_timeout(450)

    abrir_item(pg, "X-Salada")
    for _ in range(6): pg.click('#itBody [data-qd="1"]')
    check("Confira se é isso mesmo" in pg.text_content("#itBody"), "quantidade grande pede para conferir")
    pg.click('#ovItem [data-close]'); pg.wait_for_timeout(450)
    adicionar(pg, "X-Burguer", 1); adicionar(pg, "X-Burguer", 1)
    check("Agora são 2" in pg.text_content("#toast"), "avisa quando junta com o que já estava no pedido")
    check(not pg._erros, f"sem erros no lanche {pg._erros[:2]}")
    ctx.close()

    print("\n[9] Acessibilidade (axe-core)")
    for vw in (390, 1280):
        ctx = b.new_context(bypass_csp=True); pg = nova(ctx, vw); pg.goto(URL); pg.wait_for_timeout(300)
        pg.add_script_tag(content=AXE)
        r = pg.evaluate("async () => (await axe.run(document, {resultTypes:['violations']})).violations.map(v => ({id:v.id, impact:v.impact, n:v.nodes.length, ex:v.nodes[0].target}))")
        graves = [v for v in r if v["impact"] in ("serious", "critical")]
        check(not graves, f"{vw}px sem problemas graves de acessibilidade {graves}")
        if r: print("        avisos menores:", [(v['id'], v['impact'], v['n']) for v in r if v not in graves])
        ctx.close()

    print("\n[10] Página de conferência do atendente")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    adicionar(pg, "X-Milho", 3); adicionar(pg, "X-Tudo", 2, adds=["Bacon", "Catupiry"]); adicionar(pg, "X-Egg", 1)
    total_site = pg.text_content("#bagV")
    pg.click("#bagbtn"); pg.fill("#nome", "Bia")
    msg = __import__("urllib.parse").parse.unquote(pg.get_attribute("#enviar", "href").split("text=")[1])
    c = nova(ctx); c.goto(URL + "conferir.html"); c.fill("#txt", msg); c.click("#calc")
    check(c.text_content(".tot strong") == total_site, f"total recalculado = total do site ({total_site})")
    check(c.locator(".okmsg").count() == 1, "todos os itens reconhecidos")
    c.fill("#txt", msg.replace("*3x X-MILHO*", "*3x X-MILHO*\n*1x LANCHE GRÁTIS*") + "\nTotal: R$ 1,00"); c.click("#calc")
    check(c.text_content(".tot strong") == total_site and c.locator(".alerta li").count() == 2, "linhas inventadas são apontadas e não mudam o valor")
    c.fill("#txt", "<img src=x onerror=window.__xss=1>\n*1x <script>alert(1)</script>*"); c.click("#calc"); c.wait_for_timeout(100)
    check(c.evaluate("window.__xss") is None and not c._erros, "colar código não executa nada")
    ctx.close()

    print("\n[11] Copiar pedido (plano B quando o WhatsApp não abre)")
    ctx = b.new_context(permissions=["clipboard-read", "clipboard-write"]); pg = nova(ctx); pg.goto(URL)
    adicionar(pg, "X-Burguer", 2); pg.click("#bagbtn"); pg.fill("#nome", "Carla")
    pg.click("#footBag [data-copiar]"); pg.wait_for_timeout(200)
    copiado = pg.evaluate("navigator.clipboard.readText()")
    check("*2x X-BURGUER*" in copiado and "*Cliente:* Carla" in copiado and "R$" not in copiado, "botão Copiar pedido copia a mensagem inteira, sem preço")
    check("copiado" in pg.text_content("#toast").lower(), "avisa que copiou")
    check(pg.locator("#msgLongo").is_hidden(), "pedido pequeno não mostra aviso de pedido grande")
    ctx.close()

    print("\n[11b] 'Sem' e 'a mais' do mesmo ingrediente não ficam juntos; 'sem' perdido avisa")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL); pg.wait_for_selector("#carregando", state="detached")
    pg.locator('.item:has(.name:text-is("X-Bacon")) .add').first.click(); pg.wait_for_selector("#ovItem:not([hidden])")
    if pg.locator('#itBody .sem[data-sem="bacon"]').count() == 0: pg.click("#itBody [data-outros]")
    semB = '#itBody .sem[data-sem="bacon"]'; addB = '#itBody .opt:has-text("Bacon")'
    pg.click(semB); pg.click(addB)
    check(pg.get_attribute(semB, "aria-pressed") == "false" and pg.get_attribute(addB, "aria-pressed") == "true", "marcar '+ bacon' desmarca 'Sem bacon'")
    pg.click(semB)
    check(pg.get_attribute(semB, "aria-pressed") == "true" and pg.get_attribute(addB, "aria-pressed") == "false", "marcar 'Sem bacon' desmarca '+ bacon'")
    ctx.close()
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL); pg.wait_for_selector("#carregando", state="detached")
    xs_id = pg.evaluate("Object.values(BP.catalogo(window.CARDAPIO).itens).find(i => i.nome === 'X-Salada').id")
    pg.evaluate("v => localStorage.setItem('bp-sacola-v3', JSON.stringify([{id: v, qtd: 1, adds: [], sem: ['tomate', 'tomate-fresco'], obs: ''}]))", xs_id)
    pg.reload(); pg.wait_for_selector("#carregando", state="detached"); pg.wait_for_timeout(300)
    check(pg.is_visible("#toast") and "ingrediente" in pg.text_content("#toast"), f"'sem' que sumiu do cardápio avisa a pessoa: {pg.text_content('#toast')!r}")
    ctx.close()

    print("\n[12] Verificar cardápio")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL + "verificar.html"); pg.wait_for_timeout(300)
    check("Tudo certo" in pg.text_content("#out") and not pg._erros, "página de verificação mostra o cardápio sem erros")
    ctx.close()
    print("\n[13] Repetir o último pedido")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL); pg.wait_for_selector("#carregando", state="detached")
    check(not pg.is_visible("#repetir"), "cliente novo não vê 'Pedir de novo'")
    adicionar(pg, "X-Tudo", qtd=2); adicionar(pg, "X-Bacon")
    pg.click("#bagbtn"); pg.fill("#nome", "Rita")
    pg.evaluate("() => { document.getElementById('enviar').addEventListener('click', e => e.preventDefault(), true); }")
    pg.click("#enviar"); pg.wait_for_timeout(500)
    pg.click("#novo"); pg.wait_for_timeout(400)
    pg.reload(); pg.wait_for_selector("#carregando", state="detached")
    check(pg.is_visible("#repetir"), "depois de enviar, o site oferece repetir o pedido")
    txt = pg.text_content("#repetirTxt")
    check("2x X-Tudo" in txt and "1x X-Bacon" in txt, f"resumo do último pedido correto ({txt})")
    pg.click("#repetirBtn"); pg.wait_for_selector("#ovBag:not([hidden])")
    check(pg.evaluate("JSON.parse(localStorage.getItem('bp-sacola-v3')||'[]').length") == 2, "pedir de novo recoloca as 2 linhas no pedido")
    check(pg.text_content("#bagN") == "3", "contador mostra 3 itens")
    pg.evaluate("localStorage.setItem('bp-ultimo', JSON.stringify([{id:'nao/existe',qtd:3,adds:[],obs:''}]))"); pg.click("#esvaziar"); pg.evaluate("document.querySelector('#ovBag [data-close]').click()"); pg.reload(); pg.wait_for_selector("#carregando", state="detached")
    check(not pg.is_visible("#repetir"), "último pedido adulterado (lanche inexistente) não aparece")
    ctx.close()
    print("\n[14] Versão para imprimir")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL); pg.wait_for_selector("#carregando", state="detached")
    pg.emulate_media(media="print")
    check(not pg.is_visible(".add") and not pg.is_visible(".ferramentas"), "na impressão somem botões e barra de busca")
    check(pg.is_visible("#menu .item .name"), "na impressão o cardápio continua visível")
    ctx.close()
    print("\n[15] Nome e preço na mesma linha, sem quebrar, mesmo tamanho de letra")
    for w, z in ((320, "1"), (340, "1"), (360, "1"), (375, "1"), (390, "1"), (412, "1"), (430, "1"), (768, "1"), (1366, "1"), (320, "1.3"), (360, "1.3"), (390, "1.3")):
        ctx = b.new_context(viewport={"width": w, "height": 900}); pg = ctx.new_page(); pg.goto(URL); pg.wait_for_selector("#carregando", state="detached")
        pg.evaluate(f"document.documentElement.style.zoom = '{z}'"); pg.wait_for_timeout(400)
        r = pg.evaluate("""() => { const quebra = [], abaixo = [], cortado = [], tam = new Set();
          for (const it of document.querySelectorAll('#menu .item')) {
            const n = it.querySelector('.name'), p = it.querySelector('.price'), rg = document.createRange(); rg.selectNodeContents(n);
            if (new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size > 1) quebra.push(n.textContent);
            if (p.getBoundingClientRect().top > n.getBoundingClientRect().bottom - 4) abaixo.push(n.textContent);
            if (n.scrollWidth > n.clientWidth + 1) cortado.push(n.textContent);
            tam.add(getComputedStyle(n).fontSize); }
          return { quebra, abaixo, cortado, tam: [...tam], pontinhos: document.querySelectorAll('#menu .dots').length }; }""")
        check(not r["abaixo"] and not r["cortado"] and not r["pontinhos"], f"{w}px zoom {z}: preço sempre ao lado do nome e nome nunca cortado ({r['abaixo'][:2]} {r['cortado'][:2]})")
        if z == "1":
            check(not r["quebra"] and len(r["tam"]) == 1, f"{w}px: nenhum nome quebrado e todos com o mesmo tamanho ({r['quebra'][:2]} {r['tam']})")
        ctx.close()
    print("\n[16] Molhos ditos uma vez por seção; quem já pediu vê 'Pedir de novo'")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL); pg.wait_for_selector("#carregando", state="detached")
    check(pg.locator("#sec-hamburguer .sec-nota").count() == 1 and "maionese" in pg.text_content("#sec-hamburguer .sec-nota"), "seção Hambúrguer avisa uma vez que todos vêm com os molhos")
    check(pg.locator("#sec-hamburguer .item .molhos").count() == 0, "lanches da seção não repetem a linha dos molhos")
    pg.evaluate("localStorage.setItem('bp-ultimo', JSON.stringify([{id:'hamburguer/x-tudo',qtd:1,adds:[],obs:''}]))")
    pg.reload(); pg.wait_for_selector("#carregando", state="detached"); pg.wait_for_timeout(200)
    check(pg.is_visible("#repetir"), "quem já pediu vê 'Pedir de novo'")
    ctx.close()

    print("\n[17] Convite para avaliar no Google (rodapé e tela final), sem carregar nada de fora")
    MAPS = "https://maps.app.goo.gl/JagcmfFRWSRpLccH7"
    ctx = b.new_context(); pg = nova(ctx)
    fora = []; pg.on("request", lambda r: fora.append(r.url) if re.search(r"google\.|goo\.gl|gstatic", r.url) and "fonts.g" not in r.url else None)
    pg.goto(URL); pg.wait_for_timeout(300)
    def link_ok(sel):
        a = pg.locator(sel)
        return a.count() == 1 and a.get_attribute("href") == MAPS and a.get_attribute("target") == "_blank" and "noopener" in (a.get_attribute("rel") or "")
    check(link_ok("footer a.f-avaliar"), "rodapé tem o botão de avaliar com o link certo, abrindo em outra aba")
    check("Google" in " ".join(pg.locator("footer a.f-avaliar").all_text_contents()), "o botão do rodapé diz que é no Google")
    check(pg.locator("footer a.f-avaliar img").count() == 0, "sem logo/imagem de fora no botão (estrela é desenho do próprio site)")
    adicionar(pg, "X-Tudo", 1); pg.click("#bagbtn"); pg.fill("#nome", "Rita")
    pg.evaluate("document.addEventListener('click', e => { if (e.target.closest('#enviar')) e.preventDefault(); }, true)")
    pg.click("#enviar"); pg.wait_for_selector("#footOk:not([hidden])"); pg.wait_for_timeout(200)
    check(link_ok("#stepOk a.ok-avaliar, #footOk a.ok-avaliar") and pg.locator("a.ok-avaliar").first.is_visible(), "tela 'Quase lá!' mostra o convite para avaliar")
    check(not fora, f"nenhuma requisição ao Google ao abrir o site ({fora[:2]})")
    ctx.close()

    print("\n[18] Erros de digitação no cardapio.js não bagunçam as seções")
    ctx = b.new_context(); pg = nova(ctx)
    orig = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "cardapio.js"), encoding="utf-8").read()
    extra = orig + '\nwindow.CARDAPIO[0].itens.push({ nome: "X-Salada", preco: 99 }, { nome: "X_Teste", preco: 10 });\n'
    pg.route(re.compile(r".*/cardapio\.js(\?.*)?$"), lambda r: r.fulfill(status=200, content_type="text/javascript", body=extra))
    pg.goto(URL); pg.wait_for_timeout(300)
    check(pg.locator('#sec-hamburguer .item .name:text-is("X-Salada")').count() == 1, "lanche com nome repetido aparece uma vez só na seção")
    check(pg.locator('#sec-hamburguer .item[data-id="hamburguer/xteste"]').count() == 1, "lanche com _ no nome continua na seção dele")
    ctx.close()

    print("\n[19] 'Pedir de novo' depois de 3 h não some ao recarregar")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    pg.evaluate("localStorage.setItem('bp-ultimo', JSON.stringify([{id:'hamburguer/x-tudo',qtd:1,adds:[],obs:''}])); localStorage.setItem('bp-enviado-em', String(Date.now() - 4*3600*1000))")
    pg.reload(); pg.wait_for_selector("#carregando", state="detached"); pg.wait_for_timeout(200)
    pg.click("#repetirBtn"); pg.wait_for_timeout(300); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_selector("#carregando", state="detached"); pg.wait_for_timeout(300)
    check(pg.text_content("#bagN") == "1", f"pedido recolocado com 'Pedir de novo' continua lá depois de recarregar ({pg.text_content('#bagN')})")
    ctx.close()

    print("\n[20] Carregador: no limite de recargas, não marca a versão nova como vista")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    pg.evaluate("const t = Date.now(); sessionStorage.setItem('bp-recarregou', t + ',' + t); localStorage.setItem('bp-versao:/', 'velha|velha')")
    pg.reload(); pg.wait_for_selector("#carregando", state="detached"); pg.wait_for_timeout(500)
    check(pg.evaluate("localStorage.getItem('bp-versao:/')") == "velha|velha", "versão nova só é gravada quando a página consegue se atualizar")
    ctx.close()

    print("\n[21] Títulos em ordem e contato da lanchonete no rodapé")
    ctx = b.new_context(); pg = nova(ctx); pg.goto(URL)
    check(pg.locator("#itNome").evaluate("e => e.tagName") == "H2" and pg.locator("#bagTitle").evaluate("e => e.tagName") == "H2", "títulos das janelas são h2 (sem pular de h1 para h3)")
    rod = " ".join(pg.locator("footer").all_text_contents()).replace("\xa0", " ")
    check("Matão" in rod and "3382-3518" in rod, "rodapé mostra cidade e WhatsApp da lanchonete")
    check("Av. Campos Salles" in rod and "Rua Pedro Bigal" in rod, "rodapé mostra onde fica a lanchonete (esquina)")
    fichas = [json.loads(t) for t in pg.locator('script[type="application/ld+json"]').all_text_contents()]
    ficha = fichas[0] if fichas else {}
    check(ficha.get("@type") == "Restaurant" and ficha.get("telephone") == "+55-16-3382-3518" and "Campos Salles" in ficha.get("address", {}).get("streetAddress", "") and ficha.get("address", {}).get("addressLocality") == "Matão", f"ficha da lanchonete para o Google (nome, endereço, telefone): {ficha}")
    sm = pg.request.get(URL + "sitemap.xml")
    check(sm.ok and "<loc>https://edxsnz.github.io/Batepapo/</loc>" in sm.text() and "conferir" not in sm.text(), "sitemap.xml lista só a página do cardápio")
    ctx.close()
    b.close()

print(f"\nRESULTADO: {ok} ok, {len(falhas)} falhas")
for f in falhas: print("  -", f)
sys.exit(1 if falhas else 0)
