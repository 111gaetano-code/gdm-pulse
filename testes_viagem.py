# Viagem com troca de fuso na tela: a linha em Hoje e na Agenda, a folha, os horários de cada noite e a mudança de fuso com o app aberto. Motor de verdade, pulseira simulada, noites INVENTADAS.
# Uso: python3 roda_aqui.py testes_viagem.py [pasta das fotos]. PARTE=comum|duo roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_cochilo import ARGS, LUZ
from testes_tela import POS, CONFERE
import testes_acordou as A
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/viagem'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise AssertionError('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
um=lambda t: ' | '.join(x for x in t.split('\n') if x.strip())
LX='Europe/Lisbon'
CFG="(c)=>{D.set('kv/cfg',JSON.stringify({...kv('cfg'),...c}));gdmNative({k:'restaurou'})}"
AG={'need':480,'agenda':[{'id':1,'dias':[0,1,2,3,4,5,6],'h':420,'on':True}]}
async def nova(b,modo='dark',tipo='ajuste',fuso=LX,**k):
    c,g=await A.nova(b,modo,pergunta=False,passado=0,fuso=fuso,**k); await g.evaluate(CFG,AG)
    if tipo: await g.evaluate("t=>GDMSimulaViagem(SIMH,Pulse,M,t)",tipo)
    await g.wait_for_timeout(700); return c,g
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 300); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
limpa=lambda t: all(x not in t for x in ('undefined','NaN','null','Infinity'))
async def comum(b,modo):
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a)
    guardado="JSON.stringify([...D].filter(x=>/^(days|hours)/.test(x[0])).sort())"; g0=await E(guardado)
    t=um(await T('#viag-l')); ok('Fuso de Lisboa' in t and ' de 3 h' in t and 'já se ajustou' in t and limpa(t),f'{modo}: Hoje mostra o ajuste: {t}'); await foto(g,f'{modo}-1-hoje'); await E("document.getElementById('viag-l').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-1-linha')
    await g.click('#viag-l button'); await g.wait_for_timeout(400); t=um(await T('#fo')); ok(all(x in t for x in ('3 h à frente do fuso de São Paulo','costuma ser às 0','O despertador das 07:00 já toca no horário daqui','para o leste','Trocar de fuso não tira ponto','a pulseira não mede','64.847 viagens')) and limpa(t),f'{modo}: a folha explica: {t[:420]}'); ok(await g.locator('#vg-svg circle').count()>=3,f'{modo}: um ponto por noite'); await foto(g,f'{modo}-2-folha'); await E("document.getElementById('folha').scrollTop=1e5"); await foto(g,f'{modo}-2-folha-fim'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    await g.click('#sem7 button >> nth=4'); await g.wait_for_timeout(200); ok(not await g.is_visible('#viag-l'),f'{modo}: em outro dia a linha não aparece'); await g.click('#sem7 button >> nth=6')
    await g.click('nav [data-v=sono]'); await g.wait_for_timeout(300); ok('Horários no fuso' not in await T('#s-txt'),f'{modo}: noite daqui não precisa dizer o fuso'); await g.click('[data-s=historico]'); await g.wait_for_timeout(300); await foto(g,f'{modo}-3-historico',True); L=um(await T('#arq')); ok(limpa(L),f'{modo}: arquivo das noites: {L[:200]}')
    d=await E("Pulse.daysAgo(Pulse.isoDe(new Date()),8)"); await E("d=>document.querySelector(`#arq [data-d='${d}']`).click()",d); await g.wait_for_timeout(300); t=await T('#s-txt'); m=await g.text_content('#s-rid') if await g.is_visible('#s-rid') else ''; ok('Horários no fuso de São Paulo.' in t,f'{modo}: noite de antes da viagem diz o fuso dela: {t}'); await foto(g,f'{modo}-4-noite-de-casa')
    h=await E("d=>{const x=JSON.parse(D.get('days/'+d));return[Pulse.horaN(x,'start'),x.fz]}",d); ok(h[0]>1320 or h[0]<40,f'{modo}: e continua perto das 23h {h}')
    await E("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(300); t=um(await T('#ag-plano')); ok('Fuso de Lisboa' in t and 'Último café' in t,f'{modo}: Agenda também mostra'); await foto(g,f'{modo}-5-agenda'); await g.click('#ag-plano [data-viagem]'); await g.wait_for_timeout(300); ok('à frente' in await T('#fo'),f'{modo}: e abre a mesma folha'); await g.keyboard.press('Escape')
    ok(await E(guardado)==g0,f'{modo}: olhar não muda nada do que está guardado'); ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: sem erro {g.er}'); ok(not [k for k in await E('Object.keys(avisos)') if 'viag' in k or 'fuso' in k],f'{modo}: nenhum aviso novo no iPhone'); await c.close()
async def caso(b,t,linha,folha,fuso=LX,some=False):
    c,g=await nova(b,tipo=t,fuso=fuso); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a)
    if some: ok(not await g.is_visible('#viag-l'),f'{t}: fora de Hoje'); await E("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(300); L='#ag-plano [data-viagem]'
    else: L='#viag-l button'; await E("document.getElementById('viag-l').scrollIntoView({block:'center'})")
    x=um(await T(L)); ok(all(y in x for y in linha) and limpa(x),f'{t}: {x}'); await foto(g,f'caso-{t}-linha'); await g.click(L); await g.wait_for_timeout(350); x=um(await T('#fo')); ok(all(y in x for y in folha) and limpa(x),f'{t}: folha: {x[:300]}'); await foto(g,f'caso-{t}-folha'); ok(not g.er,f'{t}: sem erro {g.er}'); await c.close()
async def aovivo(p): # o iPhone muda de fuso com o app aberto
    b=await p.chromium.launch(args=ARGS,env={**os.environ,'TZ':'America/Sao_Paulo'}); c,g=await A.nova(b,pergunta=False,passado=14,fuso=None); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a); await E(CFG,AG); await g.wait_for_timeout(300); ok(not await g.is_visible('#viag-l') and len(await E("kv('fusos')"))==1,'em casa: sem linha, e o fuso de casa anotado'); dia=await E("Pulse.isoDe(new Date())"); await g.click('nav [data-v=sono]'); await g.wait_for_timeout(300); a=await g.text_content('#s-rid'); w=await E("JSON.stringify(avisos.deitar1)"); al=await E("kv('pul').alarme")
    s=await c.new_cdp_session(g); await s.send('Emulation.setTimezoneOverride',{'timezoneId':'Europe/Rome'}); await E("(VAI(Date.now()/1000+60),M.wake())"); await g.wait_for_timeout(900); z=await g.text_content('#s-rid'); ok(a==z and a,f'a noite de hoje continua com os horários de onde ele dormiu: {z}'); ok('Horários no fuso de São Paulo.' in await T('#s-txt'),'e a tela diz de que fuso são'); ok([x[1] for x in await E("kv('fusos')")]==['America/Sao_Paulo','Europe/Rome'],'a mudança foi anotada'); w2=await E("JSON.stringify(avisos.deitar1)"); al2=await E("kv('pul').alarme"); ok(json.loads(w)[:2]==json.loads(w2)[:2] and '06:30' in w and al-al2 in (4*3600,5*3600,-20*3600,-19*3600),f'avisos e alarme da pulseira continuam na mesma hora, agora de Roma ({(al2-al)/3600} h) {w} {w2}')
    await g.click('nav [data-v=hoje]'); await g.wait_for_timeout(300); t=um(await T('#viag-l')); ok('Fuso de Roma' in t and '4 h à frente' in t and 'Se ficar até 2 dias, siga a hora de casa' in t,f'chegou: {t}'); await g.click('#viag-l button'); await g.wait_for_timeout(300); t=um(await T('#fo')); ok('4 h à frente do fuso de São Paulo' in t and 'O iPhone mudou hoje' in t and 'não vale a pena mudar' in t and limpa(t),t[:300]); await g.keyboard.press('Escape'); ok(await E("Pulse.isoDe(new Date())")==dia and not g.er,f'sem erro {g.er}')
    await g.wait_for_timeout(300); await foto(g,'aovivo-hoje',True); await E('salva()'); await g.reload(); await g.wait_for_selector('#viag-l button'); ok('Fuso de Roma' in await T('#viag-l'),'fechou e abriu: continua'); await b.close()
async def lista(b): # o simulador da Apple abre a folha direto, com -aba viagem
    c,g=await A.nova(b,pergunta=False,passado=0,fuso='Etc/GMT',antes='window.GDM_ABA="viagem"'); await g.evaluate("GDMSimulaViagem(SIMH,Pulse,M)"); await g.wait_for_selector('body.aberta #vg-svg',timeout=15000); t=um(await g.inner_text('#fo')); ok('Fuso novo' in t and limpa(t) and not g.er,f'aberta pela lista de telas, num iPhone em GMT: {t[:200]}'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w=w,h=h,med=m)
        async def ve(t):
            await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        ok(await g.is_visible('#viag-l'),f'{nome} {modo}: linha da viagem'); await ve('1-hoje'); await g.evaluate("document.getElementById('viag-l').scrollIntoView({block:'center'})"); await ve('2-linha'); await g.click('#viag-l button'); await g.wait_for_timeout(300); await ve('3-folha'); await g.evaluate("document.getElementById('folha').scrollTop=1e5"); await ve('4-folha-fim'); await g.keyboard.press('Escape'); await g.wait_for_timeout(250); await g.evaluate("gdmNative({k:'abre',v:'agenda'})"); await ve('5-agenda'); await g.evaluate("gdmNative({k:'abre',v:'sono'})"); await g.click('[data-s=historico]'); await ve('6-historico'); ok(not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'cabe em todas as posições ({len(P)} problemas)')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); T=q in (None,'','viagem')
        fila=asyncio.Semaphore(1 if LUZ else 8)
        async def na(c): # com a cena de verdade, uma tela por vez: juntas elas disputam o processador e a foto não sai
            async with fila: return await c
        r=await asyncio.gather(*map(na,[*([comum(b,'dark'),comum(b,'light'),aovivo(p),lista(b),caso(b,'chegou',['Fuso de Lisboa','3 h à frente','até 2 dias'],['não vale a pena mudar']),caso(b,'pronto',['em dia','Seu sono já está no horário daqui'],['perto da hora de sempre'],some=True),caso(b,'sem',['Faltam noites de casa'],['Preciso de 5 noites'],some=True),caso(b,'volta',['De volta ao horário de casa',' de 3 h'],['3 h à frente do fuso de São Paulo','costuma ser'])] if T or q=='comum' else []),*([duo(b)] if T or q=='duo' else [])]),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
