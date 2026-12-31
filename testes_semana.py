# Resumo da semana na tela: a página com a lição, o gráfico, a comparação, a entrada em Saúde, o recado de Hoje e o ajuste. Motor de verdade, pulseira simulada, noites INVENTADAS.
# Uso: python3 roda_aqui.py testes_semana.py [pasta das fotos]. PARTE=comum|duo roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_cochilo import COMUM, ARGS, LUZ
from testes_tela import MOTOR, POS, CONFERE, U, poe
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/semana'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
# o relógio da página vai para o dia da semana pedido (0 é domingo), na hora pedida
REL="window.GDM_LUZ=%d;window.GDM_HORA=%s;(()=>{const D0=Date,h=new D0();h.setDate(h.getDate()+(%d-h.getDay()+7)%%7);h.setHours(%s,5,0,0);let off=h.getTime()-D0.now();window.Date=class extends D0{constructor(...a){if(a.length)super(...a);else super(D0.now()+off)}static now(){return D0.now()+off}};window.VAI=t=>{off+=t*1000-Date.now()}})();"
async def nova(b,modo='dark',tipo='pior',dia=1,h=10,w=393,al=852,med=COMUM,antes=''):
    c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':al},device_scale_factor=2 if w==393 else 1,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e))); g.on('console',lambda m:m.type=='error' and g.er.append(m.text)); g.set_default_timeout(30000)
    await g.add_init_script(antes+';'+REL%(1 if LUZ else 0,h,dia,h)+'window.MEDIDAS='+json.dumps(med)+';'+MOTOR); await g.goto(U); await g.wait_for_function('()=>window.S'); await g.evaluate('S.volta()')
    if tipo: await g.evaluate('t=>GDMSimulaSemana(SIMH,Pulse,M,t)',tipo)
    else: await g.wait_for_function("()=>[...D.keys()].includes('days/'+Pulse.isoDe(new Date()))&&!(kv('tocados')||[]).length")
    await g.wait_for_timeout(400); return c,g
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 250); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura')
    if tudo: await g.evaluate("document.querySelector('nav').style.display='none'")
    await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
    if tudo: await g.evaluate("document.querySelector('nav').style.display=''")
abre=lambda g,v='semana': g.evaluate("v=>gdmNative({k:'abre',v})",v)
um=lambda s: s.replace('\n',' ')
async def comum(b,modo): # segunda de manhã: a semana que acabou ontem
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); await g.click('nav [data-v=corpo]'); await g.click('[data-seg=corpo] [data-s=tendencia]'); await g.wait_for_timeout(250); X=um(await T('#v-corpo')); ok('Últimos 7 dias' in X and 'Resumo da semana' in X,f'{modo}: Saúde tem os últimos 7 dias e a entrada do resumo: '+X[-420:]); await g.evaluate("document.getElementById('g-sem').scrollIntoView()"); await foto(g,f'{modo}-0-entrada')
    guardado=await E("JSON.stringify([...D].filter(x=>/^(days|hours|sessions)/.test(x[0])).sort())"); await g.click('#sm-ent [data-v=semana]'); await g.wait_for_timeout(300); X=um(await T('#v-semana')); ok('Sua HRV caiu e o repouso subiu' in X and '48 ms' in X and 'contra 61' in X and 'não o motivo' in X,f'{modo}: a lição e os números dela: '+X[:300]); ok(X.count('piorou')==4+1 and 'melhorou' in X and 'até agora' not in X,f'{modo}: a comparação diz o que piorou') 
    ok(await E("document.querySelector('[data-sem=\"7\"]').disabled")is False and await g.locator('#v-semana .fala').count()==1,f'{modo}: uma lição só'); ok(await E("kv('semana')")==await E("Pulse.daysAgo(Pulse.segunda(Pulse.isoDe(new Date())),7)"),f'{modo}: guarda que ele já viu'); await foto(g,f'{modo}-1-topo'); await foto(g,f'{modo}-2-inteira',True)
    # gráfico: troca de medida e toque num dia
    ok(await E("document.querySelectorAll('#sm-svg circle').length")==14 and await g.get_attribute('[data-smk=hrv]','aria-pressed')=='true',f'{modo}: o gráfico abre na medida da lição, com as duas semanas'); q0=await T('#sm-q'); ok('Média de 48 ms' in q0 and 'Na anterior, 61 ms' in q0,f'{modo}: '+q0)
    for k in ('asleep','nota','rhr','hor','load'):
        await g.click(f'[data-smk={k}]'); await g.wait_for_timeout(80); ok(await E("document.querySelectorAll('#sm-svg circle').length")==14 and await E("[...document.querySelectorAll('#sm-m [aria-pressed=true]')].map(b=>b.dataset.smk).join()")==k and 'NaN' not in await T('#sm-q') and 'undefined' not in await T('#sm-q'),f'{modo}: {k}: '+await T('#sm-q')); lb=await E("[...document.querySelectorAll('#sm-svg text')].map(t=>t.textContent)"); ok(len(lb)==len(set(lb)) and 9<=len(lb)<=12,f'{modo}: {k}: eixo sem repetir {lb[:-7]}')
    await E("document.getElementById('sm-svg').scrollIntoView({block:'center'})"); r=await E("(()=>{const r=document.getElementById('sm-svg').getBoundingClientRect();return[r.left+r.width*.5,r.top+60]})()"); await g.mouse.click(*r); q1=await T('#sm-q'); ok(q1.startswith('Quinta: ') and 'Na anterior' in q1,f'{modo}: tocar num dia mostra o dia: '+q1); await foto(g,f'{modo}-3-dia')
    # semanas para trás e para a frente
    await E('scrollTo(0,0)'); await g.click('[data-sem="-7"]'); await g.wait_for_timeout(150); X2=um(await T('#v-semana')); ok('caiu e o repouso' not in X2 and await g.locator('#v-semana .fala').count()==1,f'{modo}: a semana de antes tem a lição dela: '+await T('#v-semana .fala')); await g.click('[data-sem="7"]'); await g.click('[data-sem="7"]'); await g.wait_for_timeout(150); X3=um(await T('#v-semana')); ok('até agora' in X3 and 'Ainda faltam noites' in X3 and '1 noite inteira' in X3 and await E("document.querySelector('[data-sem=\"7\"]').disabled"),f'{modo}: a que começou hoje: '+X3[:170]); await foto(g,f'{modo}-4-comecando')
    for i in range(9):
        if await E("document.querySelector('[data-sem=\"-7\"]').disabled"): break
        await g.click('[data-sem="-7"]')
    ok(await E("document.querySelector('[data-sem=\"-7\"]').disabled") and 'NaN' not in await T('#v-semana') and 'undefined' not in await T('#v-semana'),f'{modo}: para na primeira semana com noite: '+um(await T('#v-semana .painel'))[:150]); await g.click('#v-semana .volta'); ok(await g.is_visible('#v-corpo'),f'{modo}: volta para Saúde')
    ok(guardado==await E("JSON.stringify([...D].filter(x=>/^(days|hours|sessions)/.test(x[0])).sort())"),f'{modo}: nada do que estava guardado mudou'); ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: sem erro {g.er}'); await c.close()
async def tipos(b):
    async def um_tipo(t,frase):
        c,g=await nova(b,tipo=t); await abre(g); await g.wait_for_timeout(300); X=um(await g.inner_text('#v-semana')); ok(frase in X and 'NaN' not in X and 'undefined' not in X,f'{t}: '+um(await g.inner_text('#v-semana .painel'))[:330]); await foto(g,f'tipo-{t}'); ok(not g.er,f'{t}: sem erro {g.er}'); await c.close()
    await asyncio.gather(*[um_tipo(*x) for x in (('sono','de sono por noite'),('melhor','Sua HRV subiu e o repouso caiu'),('carga','Sua carga subiu'),('horario','Seu horário de dormir variou'),('poucas','Faltaram noites nesta semana'),('igual','de sono por noite'))])
    c,g=await nova(b,tipo=None); await abre(g); await g.wait_for_timeout(300); X=um(await g.inner_text('#v-semana')); ok('noites inteiras eu comparo' in X and 'NaN' not in X,'só com a noite de hoje: '+X[:220]); await foto(g,'tipo-vazio'); ok(not g.er,f'sem erro {g.er}'); await c.close()
    c=await b.new_context(viewport={'width':393,'height':852},locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); await g.goto(U); await g.wait_for_timeout(500); await g.evaluate("window.gdmNative({k:'abre',v:'semana'})"); await g.wait_for_timeout(300); X=um(await g.inner_text('#v-semana')); ok('Dados de exemplo' in X and 'NaN' not in X and not er,'no exemplo, sem pulseira: '+X[:200]); await c.close()
async def hoje(b): # o recado: domingo às 19h até o fim da segunda, enquanto ele não abre
    c,g=await nova(b,tipo='horario',dia=0,h=18); T=lambda: g.evaluate("(document.getElementById('recado')||{}).innerText||''"); ok('resumo' not in await T(),'domingo às 18h: ainda não'); a=await g.evaluate('avisos.semana'); ok(a and a[0]=='Seu resumo da semana' and 'Seu horário de dormir variou' in a[1] and 2400<a[2]<3400,f'o aviso do iPhone está marcado para as 19h: {a}')
    await g.evaluate("(()=>{const d=new Date();d.setHours(19,1,0,0);VAI(d.getTime()/1000);gdmNative({k:'dias'})})()"); await g.wait_for_timeout(300); ok('Seu resumo da semana' in await T() and 'Seu horário de dormir variou' in await T(),'domingo às 19h: aparece em Hoje, na frente da pergunta da noite: '+um(await T())); await g.evaluate("document.getElementById('recado').scrollIntoView({block:'center'})"); await foto(g,'hoje-recado'); await g.click('#recado [data-v=semana]'); await g.wait_for_timeout(300); X=um(await g.inner_text('#v-semana')); ok('Sua semana até agora' not in X and 'Seu horário de dormir variou' in X,'um toque abre a semana que acabou'); await g.click('nav [data-v=hoje]'); await g.wait_for_timeout(200); ok('resumo da semana' not in await T() and len(await T())>10,'aberto, o recado some e volta o de antes: '+um(await T())); await g.evaluate('salva()'); await g.reload(); await g.wait_for_timeout(900); ok('resumo da semana' not in await T(),'e não volta ao reabrir'); ok(not g.er,f'sem erro {g.er}'); await c.close()
    c,g=await nova(b,tipo='horario',dia=1); print('   segunda:',um(await g.inner_text('#recado'))); await g.evaluate("(()=>{const h=Pulse.isoDe(new Date()),d=JSON.parse(D.get('days/'+h)),o=JSON.parse(D.get('days/'+Pulse.daysAgo(h,1)));D.set('days/'+h,JSON.stringify({...d,hrv:o.hrv,rhr:o.rhr,temp:o.temp}));gdmNative({k:'dias'})})()"); await g.wait_for_timeout(300); ok('Seu resumo da semana' in await g.inner_text('#recado'),'segunda: ainda aparece, depois dos sinais da noite'); await abre(g,'agenda'); await g.wait_for_timeout(250); await g.evaluate("document.getElementById('a-semana').scrollIntoView({block:'center'})"); ok('Domingo às 19h' in await g.inner_text('label[for=a-semana]'),'o ajuste fica em Sono, Agenda'); await foto(g,'ajuste'); await g.uncheck('#a-semana'); await g.wait_for_timeout(300); ok(await g.evaluate("kv('cfg').semana") is False and not await g.evaluate("'semana' in avisos"),'desliga o aviso'); await c.close()
    c,g=await nova(b,tipo='melhor',dia=3); ok('resumo da semana' not in await g.evaluate("document.getElementById('recado').innerText"),'quarta: já não aparece'); await c.close()
    # a noite de hoje não pode aparecer aqui antes de "Como você acordou?"
    c,g=await nova(b,tipo='melhor',dia=0,h=10,antes='window.ACORDOU=true'); await g.wait_for_selector('#ac-hoje button'); await abre(g); await g.wait_for_timeout(300); ok(await g.evaluate("document.querySelectorAll('#sm-svg circle').length")==13 and 'Sua semana até agora' in um(await g.inner_text('#v-semana')),'domingo antes de responder: a noite de hoje não entra'); await g.click('#sm-m [data-smk=asleep]'); await g.click('nav [data-v=hoje]'); await g.click('#ac-hoje [data-aco="4"]'); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(500); await abre(g); await g.wait_for_timeout(300); ok(await g.evaluate("document.querySelectorAll('#sm-svg circle').length")==14,'depois de responder, entra'); ok(not g.er,f'sem erro {g.er}'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome,tipo):
      async with fila:
        w,h,m,_,_=POS[nome]; c,g=await nova(b,modo,tipo,w=w,al=h,med=m); await abre(g)
        async def ve(t): await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await ve('1-topo'); await g.evaluate("document.getElementById('sm-g').scrollIntoView()"); await ve('2-dia'); await g.evaluate("document.querySelector('#v-semana>.bl:last-child').scrollIntoView()"); await ve('3-comparacao'); ok(not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y,'pior' if x=='dark' else 'horario') for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'o resumo cabe em todas as posições ({len(P)} problemas)')
    c,g=await nova(b,'dark',w=466,al=678,med=POS['fechado'][2]); await abre(g); await g.wait_for_timeout(200); await g.click('[data-smk=rhr]')
    for p in ('aberto','em-pe','mesa','fechado','livro'): await poe(g,p); await g.wait_for_timeout(200); ok(await g.is_visible('#v-semana') and await g.get_attribute('[data-smk=rhr]','aria-pressed')=='true' and abs(await g.evaluate("document.getElementById('sm-svg').viewBox.baseVal.width-document.getElementById('sm-svg').clientWidth"))<=1,f'virar mantém a página e a medida, com o gráfico do tamanho certo: {p}')
    ok(not g.er,f'sem erro ao virar {g.er}'); await c.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); r=await asyncio.gather(*([comum(b,'dark'),comum(b,'light'),hoje(b),tipos(b)] if q in (None,'','comum','semana') else []),*([duo(b)] if q in (None,'','duo','semana') else []),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
