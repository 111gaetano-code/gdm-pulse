# Ficar parado e acordado não vira noite: o que Hoje e Sono dizem de madrugada, a noite falsa da versão anterior saindo sozinha e o "não dormi". Motor de verdade, registros INVENTADOS.
# Uso: python3 roda_aqui.py testes_acordado.py [pasta das fotos]
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
from testes_cochilo import RELOGIO as R14, COMUM, ARGS, LUZ
from testes_tela import MOTOR, POS, CONFERE, U
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/acordado'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
# ontem ele dormiu e a pulseira marcou; hoje ficou deitado e acordado das 23h30 às 4h. A 0.18.0 guardou isso como noite.
POE="""([ate,sono,erro])=>{const d=new Date();d.setHours(0,0,0,0);const B=d.getTime()/1000,H=h=>B+Math.round(h*3600),R=GDMGera([['dorme',H(-24.5),H(-17)],['casa',H(-6),H(-.5)],['deitado',H(-.5),H(4)],['casa',H(4),H(sono?sono[0]:ate)],...(sono?[['casa',H(sono[1]),H(ate)]]:[]),...(sono?[['dorme',H(sono[0]),H(sono[1])]]:[])],H(-30),H(ate)),by=new Map();for(const r of R){if(erro&&r.ts>=H(0)&&r.ts<H(3.5))r.state=2;const h=Math.floor(r.ts/3600);(by.get(h)||by.set(h,[]).get(h)).push(r)}for(const[h,l]of by){const b=Pulse.pack(l);let q='';for(let i=0;i<b.length;i+=8000)q+=String.fromCharCode(...b.subarray(i,i+8000));D.set('hours/'+h,btoa(q))}
 const hj=Pulse.isoDe(new Date(H(12)*1000)),on=Pulse.daysAgo(hj,1);D.set('days/'+on,JSON.stringify({date:on,src:'pulseira',start:H(-24.5),end:H(-17),bed:450,asleep:440,awake:10,rhr:47,f:H(-16.6),vista:1,load:20}));D.set('days/'+hj,JSON.stringify({date:hj,src:'pulseira',start:H(-.5),end:H(4),lat:0,bed:270,asleep:266,awake:4,rhr:62,f:H(4.34),vista:1,load:3,naps:[],acts:[]}));D.set('kv/acordou',JSON.stringify({[hj]:{v:2,t:H(4.5)}}));D.set('kv/calc','5')}"""
async def nova(b,hora,sono=None,erro=False,modo='dark',w=393,h=852,med=COMUM):
    c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':h},device_scale_factor=2 if w==393 else 1,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e))); g.on('console',lambda m:m.type=='error' and g.er.append(m.text)); g.set_default_timeout(20000)
    R=R14.replace('setHours(14,0,0,0)',f'setHours({int(hora)},{round(hora%1*60)},0,0)').replace('GDM_HORA=14',f'GDM_HORA={hora}'); await g.add_init_script('window.ACORDOU=true;'+R+'window.MEDIDAS='+json.dumps(med)+';'+MOTOR+';{const p=webkit.messageHandlers.gdm,f=p.postMessage;let s=0;p.postMessage=t=>{if(!s){s=1;('+POE+')('+json.dumps([hora,sono,erro])+')}return f(t)}}'); await g.goto(U) # semeia antes de o motor ligar
    await g.wait_for_function("()=>window.S&&kv('calc')===6&&!(kv('tocados')||[]).length",timeout=40000); await g.wait_for_timeout(700); return c,g
HOJE="JSON.parse(D.get('days/'+Pulse.isoDe(new Date())))"
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 300); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
async def madrugada(b,modo):
    c,g=await nova(b,4.8,modo=modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); d=await E(HOJE)
    ok('asleep' not in d and 'f' not in d and not (await E("kv('acordou')")) and 'manha' not in await E('avisos'),f'{modo}: a noite falsa da 0.18.0 saiu sozinha, com a resposta dela'); ok('Ainda não vi você dormir' in await T('#fala') and re.search(r'parado das 23:3\d às 0?(3:5\d|4:0\d)',await T('#porque')),f'{modo}: Hoje explica: '+await T('#porque')); ok('sem registro' in await T('#lados') and not await g.is_visible('#ac-hoje'),f'{modo}: sem horas de sono e sem "Como você acordou?"'); await foto(g,f'{modo}-1-hoje')
    await g.click('nav [data-v=sono]'); await g.wait_for_timeout(200); ok('Ainda não vi você dormir' in await T('#v-sono') and not await g.is_visible('#p-nota') and not await g.is_visible('#p-bat') and not await g.is_visible('#s-num'),f'{modo}: Sono diz o mesmo, sem número nem gráfico'); await foto(g,f'{modo}-2-sono')
    await g.click('#s-extra summary'); ok(await T('#fx-tit')=='Dormiu nesse tempo?' and await T('#fx-ok')=='Contar como sono' and not await g.is_visible('#fx-nao') and (await g.input_value('#fx-a')).startswith('23:3'),f'{modo}: se for engano, o horário já vem preenchido'); await E("document.getElementById('s-extra').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-3-contar')
    await g.click('#fx-ok'); await g.wait_for_function("()=>document.getElementById('fx-txt').textContent==='Corrigido.'"); d=await E(HOJE); ok(d['asleep']>200 and d['fix']==1,f'{modo}: contar como sono funciona'); await g.click('#fx-no'); await g.wait_for_function("()=>document.getElementById('fx-txt').textContent==='Voltou ao horário automático.'"); ok('asleep' not in await E(HOJE),f'{modo}: e voltar ao automático tira de novo')
    await g.click('[data-s=historico]'); await g.wait_for_timeout(200); ok('Hoje' not in await T('#arq'),f'{modo}: a noite falsa não fica no arquivo'); ok(not g.er,f'{modo}: sem erro {g.er}'); await c.close()
async def depois(b):
    c,g=await nova(b,13.7,[5.5,13.1]); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); d=await E(HOJE); ok(d['asleep']>420 and await g.is_visible('#ac-hoje') and not d.get('vista'),'dormiu das 5h30 às 13h: entra a noite de verdade, e a pergunta volta'); await g.click('#ac-hoje [data-aco="4"]'); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(600); ok('Nota do sono' in await T('#m-main') and 'refiz' not in (await T('#porque')).lower(),'a nota é a dessa noite: '+await T('#porque')); await g.click('nav [data-v=sono]'); await foto(g,'4-sono-de-verdade',True)
    # a própria pulseira errou
    await c.close(); c,g=await nova(b,9,None,True); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); d=await E(HOJE); ok(d.get('asleep',0)>150,'pulseira marcou sono por engano: o app não tem como saber'); await g.click('nav [data-v=sono]'); await g.click('#s-extra summary'); ok(await T('#fx-nao')=='Não dormi nesse horário','há como dizer que não dormiu'); await E("document.getElementById('s-extra').scrollIntoView({block:'center'})"); await foto(g,'5-nao-dormi'); await g.click('#fx-nao'); await g.wait_for_function("()=>/Tirei essa noite/.test(document.getElementById('fx-txt').textContent)"); d=await E(HOJE); ok('asleep' not in d and not d.get('naps') and not await E("kv('acordou')[Pulse.isoDe(new Date())]") and await g.is_visible('#fx-no') and 'não dormiu até' in await T('#s-txt'),'saiu, e a tela diz: '+await T('#s-txt')); await g.click('#fx-no'); await g.wait_for_timeout(700); ok((await E(HOJE)).get('asleep',0)>150 and not await E("Object.keys(kv('fixes')||{}).length"),'dá para voltar atrás'); ok(not g.er,f'sem erro {g.er}'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,4.8,modo=modo,w=w,h=h,med=m)
        async def ve(t): await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await ve('1-hoje'); await g.click('nav [data-v=sono]'); await ve('2-sono'); await g.click('#s-extra summary'); await g.evaluate("document.getElementById('s-extra').scrollIntoView({block:'center'})"); await ve('3-contar'); ok(not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'cabe em todas as posições ({len(P)} problemas)')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); r=await asyncio.gather(*([madrugada(b,'dark'),madrugada(b,'light'),depois(b)] if q!='duo' else []),*([duo(b)] if q!='comum' else []),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
