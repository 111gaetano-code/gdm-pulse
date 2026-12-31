# Três sinais juntos na tela: o recado em Hoje, a folha com o que mudou e o ajuste em Sono > Agenda. Motor de verdade, pulseira simulada, noites INVENTADAS.
# Uso: python3 roda_aqui.py testes_sinais.py [pasta das fotos]. PARTE=comum|duo roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_cochilo import COMUM, ARGS, LUZ
from testes_tela import POS, CONFERE, poe
import testes_acordou as A
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/sinais'; os.makedirs(F,exist_ok=True); A.F=F; n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
HJ='Pulse.isoDe(new Date())'; VE=f"(()=>{{const L=[...D].filter(x=>x[0].startsWith('days/')&&x[1]).map(x=>JSON.parse(x[1]));return Pulse.juntos(L.find(d=>d.date==={HJ}),L,kv('cfg'))}})()"
async def nova(b,modo='dark',w=393,h=852,med=COMUM,quais=('hrv','rhr','temp'),noites=20,pergunta=False,antes=''):
    c,g=await A.nova(b,modo,w,h,med,passado=0,pergunta=pergunta,antes=antes); await g.evaluate("([q,k])=>GDMSimulaSinais(SIMH,Pulse,M,true,q,k)",[list(quais),noites]); await g.wait_for_timeout(500); return c,g
fecha=lambda g: g.evaluate("document.querySelector('.pega').click()")
async def comum(b,modo):
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); j=await E(VE); ok(j['tres'] and j['seq']==1 and j['n']==20,f'{modo}: a noite simulada sai do costume nos três: {j}')
    r=await T('#recado'); ok('Três sinais fora do seu normal' in r and 'HRV baixa, batimento de repouso alto e pele mais quente' in r and 'Alivie o treino' in r and 'doen' not in r,f'{modo}: recado em Hoje: '+r.replace('\n',' ')); ok('HRV, repouso e pele saíram juntos' in await T('#porque') and 'Pegue leve' in await T('#fala'),f'{modo}: a frase da nota combina'); ok(await g.locator('.rec').count()==1,f'{modo}: um aviso só')
    await A.foto(g,f'{modo}-1-hoje'); await E("document.getElementById('recado').scrollIntoView({block:'center'})"); await A.foto(g,f'{modo}-2-recado'); await g.click('#recado [data-sinais]'); await g.wait_for_timeout(450); X=await T('#fo')
    ok(X.count('do seu costume')==3 and 'abaixo do seu costume' in X and X.count('acima do seu costume')==2 and 'últimas 20 noites' in X,f'{modo}: a folha mostra os três contra o costume: '+X.replace('\n',' | ')[:330]); ok('não o motivo' in X and 'fale com um médico' in X and 'você está' not in X.lower() and 'Como foi o dia antes' in X,f'{modo}: não diz o motivo e pergunta da véspera'); await A.foto(g,f'{modo}-3-folha')
    ok(await E("(()=>{const f=document.getElementById('folha');return f.scrollHeight<=f.clientHeight+1})()"),f'{modo}: a folha cabe inteira'); await g.click('#sn-ck'); await g.wait_for_timeout(300); ok('Bebeu hoje?' in await T('#v-check') and not await E("document.body.classList.contains('aberta')"),f'{modo}: responder abre a pergunta da véspera')
    # com a véspera respondida e uma sequência de noites assim
    await E(f"(()=>{{const o=Pulse.daysAgo({HJ},1),d=JSON.parse(D.get('days/'+{HJ})),v=JSON.parse(D.get('days/'+o));D.set('days/'+o,JSON.stringify({{...v,hrv:d.hrv+1,rhr:d.rhr+1,temp:d.temp+.1,load:81}}));D.set('kv/diary',JSON.stringify({{[o]:{{alcool:3,alcoolH:23,treino:3,calor:1,viagem:1,feito:1}}}}));gdmNative({{k:'restaurou'}})}})()"); await g.click('nav [data-v=hoje]'); await g.wait_for_timeout(500); r=await T('#recado'); ok('2ª noite seguida' in r,f'{modo}: diz que é a segunda: '+r.replace('\n',' ')); await g.click('#recado [data-sinais]'); await g.wait_for_timeout(450); X=await T('#fo'); ok('3 doses' in X and 'quarto quente' in X and 'carga 81' in X and 'O que pode ter pesado' in X and 'Como foi o dia antes' not in X,f'{modo}: mostra o que ele marcou na véspera'); await A.foto(g,f'{modo}-4-vespera'); await fecha(g); await g.wait_for_timeout(400)
    # noite de ontem: fala dela, sem mandar aliviar hoje
    await g.click('#sem7 button >> nth=5'); await g.wait_for_timeout(200); r=await T('#recado'); ok('Três sinais' in r and 'hoje' not in r.lower(),f'{modo}: em outro dia não fala de hoje'); await g.click('#recado [data-sinais]'); await g.wait_for_timeout(400); X=await T('#fo'); ok('Noite de ontem' in X and 'Alivie' not in X,f'{modo}: nem na folha'); await fecha(g)
    ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: sem erro {g.er}'); await c.close()
async def caminhos(b):
    async def recado(quais,noites=20): c,g=await nova(b,quais=quais,noites=noites); r=await g.inner_text('#recado') if await g.is_visible('#recado') else ''; return c,g,r
    for q in (['hrv'],['rhr'],['temp']): c,g,r=await recado(q); ok('sinais' not in r,f'só {q[0]}: sem aviso'); await c.close()
    c,g,r=await recado(['hrv','temp']); ok('Dois sinais fora do seu normal' in r and 'HRV baixa e pele mais quente' in r and 'Alivie' not in r and 'Toque para ver' in r and 'saíram juntos' not in await g.inner_text('#porque'),'dois sinais: recado mais leve, '+r.replace('\n',' ')); await g.click('#recado [data-sinais]'); await g.wait_for_timeout(400); ok((await g.inner_text('#fo')).count('do seu costume')==2,'e a folha com os dois'); await A.foto(g,'0-dois'); await c.close()
    c,g,r=await recado(['hrv','rhr','temp'],9); ok('sinais' not in r,'9 noites: ainda não fala')
    await g.evaluate("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(300); s=await g.inner_text("label[for=a-sinais]"); ok('Começa com 14 noites' in s and 'Você tem 10' in s,'o ajuste diz quantas faltam: '+s.replace('\n',' ')); await g.evaluate("document.getElementById('a-sinais').scrollIntoView({block:'center'})"); await A.foto(g,'0-ajuste'); await g.uncheck('#a-sinais'); await g.wait_for_timeout(400); ok(await g.evaluate("kv('cfg').sinais") is False,'desliga e guarda'); await c.close()
    # a pergunta da manhã vem antes, e nada entrega os sinais
    c,g=await nova(b,pergunta=True); T=lambda s: g.inner_text(s); await g.wait_for_selector('#ac-hoje [data-aco="2"]'); X=await T('#v-hoje'); ok('sinais' not in X and 'normal.' not in X and not await g.is_visible('#recado'),'pergunta esperando: Hoje não conta dos sinais'); a=await g.evaluate('avisos'); ok('sinal' not in json.dumps(a.get('manha')) and a['sinais'][0]=='Três sinais fora do seu normal' and a['sinais'][2]>3600,'o aviso fica marcado para mais tarde'); await A.foto(g,'0-pergunta')
    await g.click('nav [data-v=sono]'); ok('sinais' not in await T('#v-sono'),'nem Sono'); await g.click('nav [data-v=hoje]'); await g.click('#ac-hoje [data-aco="2"]'); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(700); ok('Três sinais' in await T('#recado') and not await g.evaluate("'sinais' in avisos"),'respondeu: aparece, e o aviso marcado some'); ok(not g.er,f'sem erro {g.er}'); await c.close()
async def simulador(b): # como no simulador da Apple, com -sinais -aba sinais: abre direto na folha. E sem -sinais as noites inventadas somem
    c,g=await nova(b,antes='window.GDM_ABA="sinais"'); await g.wait_for_selector('.vt.sn',timeout=15000); ok(await g.evaluate("document.body.classList.contains('aberta')"),'aberto pela lista de telas do simulador'); await g.evaluate("GDMSimulaSinais(SIMH,Pulse,M,false)"); ok(await g.evaluate("![...D.values()].some(x=>String(x).includes('\"inv\":1'))"),'as noites inventadas saem'); ok(not g.er,f'sem erro {g.er}'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w,h,m)
        async def ve(t): await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await ve('1-hoje'); await g.evaluate("document.getElementById('recado').scrollIntoView({block:'center'})"); await ve('2-recado'); await g.click('#recado [data-sinais]'); await g.wait_for_timeout(400); await ve('3-folha')
        f=await g.evaluate("(()=>{const r=document.getElementById('folha').getBoundingClientRect();return[r.left<-.5,r.right>innerWidth+.5,r.top<0,r.bottom>innerHeight+.6,document.getElementById('folha').scrollWidth>document.getElementById('folha').clientWidth]})()"); any(f) and P.append(f'{nome} {modo}: folha fora da tela {f}'); await g.evaluate("document.getElementById('folha').scrollTop=9999"); await ve('4-folha-fim'); ok(not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'o aviso cabe em todas as posições ({len(P)} problemas)')
    c,g=await nova(b,'dark',466,678,POS['fechado'][2]); await g.click('#recado [data-sinais]')
    for p in ('aberto','em-pe','mesa','fechado','livro'): await poe(g,p); ok(await g.evaluate("document.body.classList.contains('aberta')") and await g.locator('.vt.sn').count()==3,f'a folha continua aberta: {p}')
    ok(not g.er,f'sem erro ao virar {g.er}'); await c.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); r=await asyncio.gather(*([comum(b,'dark'),comum(b,'light'),caminhos(b),simulador(b)] if q in (None,'','comum','sinais') else []),*([duo(b)] if q in (None,'','duo','sinais') else []),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n+A.n,'verificações')
if __name__=='__main__': asyncio.run(main())
