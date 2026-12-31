# Despertador do iPhone na tela: motor de verdade, pulseira e alarme do iPhone imitados, relógio andando de mentira, no iPhone comum e em todas as posições do Duo.
# Uso: python3 roda_aqui.py testes_despertador.py [pasta das fotos]. PARTE=comum|duo roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
import testes_cochilo as K
from testes_cochilo import nova, ARGS, LUZ
from testes_tela import POS, CONFERE, poe
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/despertador'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 350); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
W="Pulse.nextWake(kv('cfg'),Date.now()/1000).ts"
async def agenda(g): await g.evaluate("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(200)
async def marcado(g,k=7): await g.wait_for_function(f'()=>A.marc().length==={k}'); await g.wait_for_timeout(150)
async def ve(g,sel):
    await g.wait_for_selector(sel); await g.wait_for_timeout(120); await g.evaluate(f"document.querySelector('{sel}').scrollIntoView({{block:'center'}})")
async def comum(b,modo):
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); await agenda(g)
    ok('Tocar no iPhone' in await T('#ag-desp') and 'silencioso' in await T('#ag-desp') and not await g.is_checked('#a-toca') and await g.locator('#a-mais,#a-som').count()==0,'começa desligado, dizendo o que faz'); await ve(g,'#a-toca'); await foto(g,f'{modo}-1-desligado')
    await E("A.responde='nao'"); await g.click('#a-toca'); await g.wait_for_selector('#a-ajustes'); ok(not await g.is_checked('#a-toca') and 'Falta permitir' in await T('#ag-desp') and 'não deixou' in await T('#ag-txt'),'negou a permissão: não finge que ligou, e mostra onde permitir'); await foto(g,f'{modo}-2-negado'); await g.click('#a-ajustes'); await g.wait_for_timeout(200); ok(await E('A.abriu')==1,'abre os Ajustes')
    await E("A.permissao('sim')"); await g.wait_for_function("()=>!document.getElementById('a-ajustes')"); await g.click('#a-toca'); await marcado(g); w=await E(W); ok(await g.is_checked('#a-toca') and 'Marcado: amanhã, 06:30' in await T('#ag-desp') and (await E('A.marc()'))[0]==w,'permitiu: marcado para amanhã, 06:30'); ok('Junto' in await T('#a-mais') and 'A pulseira vibra e o iPhone toca.' in await T('#ag-plano'),'o plano da noite diz como ele vai acordar'); await foto(g,f'{modo}-3-ligado')
    await g.select_option('#a-mais','5'); await g.wait_for_function(f'()=>A.marc()[0]==={w}+300'); await g.wait_for_timeout(200); ok('06:35' in await T('#ag-desp') and 'cancelam' in await T('#ag-txt') and 'toca às 06:35' in await T('#ag-plano'),'5 minutos depois da pulseira'); await foto(g,f'{modo}-4-depois')
    await g.click('#a-som'); await g.wait_for_timeout(200); ok('Trave a tela' in await T('#ag-txt') and await E('A.L.size')==8,'testar o som'); await foto(g,f'{modo}-5-teste'); await E('ANDA(Date.now()/1000+12)'); await g.wait_for_selector('#dp-para'); ok('está tocando' in await T('#folha'),'tocando com o app aberto: a tela tem Parar'); await foto(g,f'{modo}-6-tocando'); await g.click('#dp-para'); await g.wait_for_timeout(500); ok(await E('A.L.size')==7 and not await E("document.body.classList.contains('aberta')"),'parou')
    await g.click('#ag-so'); await g.click('#fu-sem'); await g.wait_for_function(f'()=>A.marc()[0]>{w}+80000'); ok(True,'dormir sem despertador tira também o do iPhone'); await g.click('#ag-so'); await g.click('#fu-no'); await g.wait_for_function(f'()=>A.marc()[0]==={w}+300')
    await g.click('nav [data-v=hoje]'); ok('toca às 06:35' in await T('#h-noite'),'Hoje à noite também diz'); await ve(g,'#h-noite'); await foto(g,f'{modo}-7-hoje')
    await E(f'VAI({w}+20)'); await E(f'S.anda()'); await E("gdmNative({k:'abre',v:'hoje'})"); await g.evaluate('scrollTo(0,0)'); await E('gdmVolta()'); await g.wait_for_selector('#dp-para'); ok('Já levantei' in await T('#folha') and '06:35' in await T('#folha'),'abriu o app entre a vibração e o som: oferece cancelar'); await foto(g,f'{modo}-8-ja-levantei'); await g.keyboard.press('Escape'); await g.wait_for_timeout(400); await E('gdmVolta()'); await g.wait_for_timeout(300); ok(not await E("document.body.classList.contains('aberta')") and 'O iPhone toca às 06:35' in await T('#recado'),'fechou sem escolher: não insiste, e o recado fica em Hoje'); await foto(g,f'{modo}-8b-recado',True); await g.click('[data-jaac]'); await g.wait_for_timeout(300); ok(await g.locator('[data-jaac]').count()==0 and not await E(f'A.marc().includes({w}+300)'),'cancelou só o de hoje'); await E(f'ANDA({w}+330)'); ok(await E('A.tocou.length')==1,'e o iPhone não tocou')
    await agenda(g); await E("A.erro='maximumLimitReached'"); await g.select_option('#a-mais','0'); await g.wait_for_function("()=>/não marcou/.test(document.getElementById('ag-desp').textContent)"); await ve(g,'#a-toca'); await foto(g,f'{modo}-9-recusou'); await E("A.erro=null"); await g.click('#a-toca'); await g.wait_for_timeout(300); await g.click('#a-toca'); await marcado(g); ok('Marcado' in await T('#ag-desp'),'recusou, depois aceitou')
    await g.click('#a-desp'); await g.wait_for_timeout(300); ok(await g.locator('#a-mais').count()==0 and 'O iPhone toca.' in await T('#ag-plano') and 'pulseira' not in await T('#ag-txt'),'só o iPhone, sem a vibração'); await g.click('#a-toca'); await g.wait_for_function('()=>A.L.size===0'); ok(await g.locator('#a-som').count()==0,'desligou: nada fica marcado')
    await g.reload(); await g.wait_for_function('()=>window.S&&window.A'); await g.wait_for_timeout(500); ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: nenhum erro de tela '+str(g.er)); await c.close()
    # cochilo com a pulseira que não devolveu o alarme: a tela diz que o iPhone toca
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); await g.evaluate("A.permissao('sim')"); await agenda(g); await g.click('#a-toca'); await marcado(g); await g.evaluate("gdmNative({k:'abre',v:'cochilo'})"); await g.click('#cc-ini'); await g.wait_for_selector('#cc-fim'); await g.evaluate('S.cai()'); await g.wait_for_timeout(200); await g.click('#cc-fim'); await g.wait_for_timeout(300); ok('O iPhone toca de qualquer jeito' in await T('#v-cochilo') and await g.evaluate('A.marc().length')==7,'cochilo não encosta no despertador do iPhone'); ok(not g.er,'sem erro '+str(g.er)); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w,h,m); await g.evaluate("A.permissao('sim')")
        async def olha(t,sel):
            await ve(g,sel); await g.wait_for_timeout(1500 if LUZ else 350); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await agenda(g); await olha('desligado','#a-toca'); await g.click('#a-toca'); await marcado(g); await olha('ligado','#a-mais'); await g.select_option('#a-mais','5'); await g.wait_for_timeout(300); await olha('depois','#a-som'); wk=await g.evaluate(W)
        await g.click('#a-som'); await g.wait_for_function('()=>A.L.size===8'); await g.evaluate('ANDA(Date.now()/1000+12)'); await g.wait_for_selector('#dp-para'); await g.wait_for_timeout(500); await g.screenshot(path=f'{F}/{nome}-{modo}-tocando.png'); await g.click('#dp-para'); await g.wait_for_timeout(400)
        await g.evaluate(f'VAI({wk}+20)'); await g.evaluate("gdmNative({k:'abre',v:'hoje'})"); await g.wait_for_selector('[data-jaac]'); await olha('ja-levantei','[data-jaac]'); ok(not g.er,f'{nome} {modo}: sem erro {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'despertador cabe em todas as posições ({len(P)} problemas)')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE')
        if q!='duo': await asyncio.gather(comum(b,'dark'),comum(b,'light'))
        if q!='comum': await duo(b)
        print(n,'verificações'); await b.close()
if __name__=='__main__': asyncio.run(main())
