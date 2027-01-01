# "Como você acordou?": a pergunta vem antes da nota, e nada na tela entrega a noite enquanto ele não responde. Motor de verdade, pulseira simulada, noites INVENTADAS.
# Uso: python3 roda_aqui.py testes_acordou.py [pasta das fotos]. PARTE=comum|duo|copia roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_cochilo import RELOGIO as R14, COMUM, ARGS, LUZ
from testes_tela import MOTOR, POS, CONFERE, U, poe
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/acordou'; os.makedirs(F,exist_ok=True); n=0
RELOGIO=R14.replace('setHours(14,0,0,0)','setHours(10,30,0,0)').replace('GDM_HORA=14','GDM_HORA=8.2') # manhã: a noite simulada acabou às 8h30
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
# 20 noites inventadas antes de hoje e respostas para algumas: manhã ruim quando a noite foi curta
PASSADO="""(q)=>{const h=Pulse.isoDe(new Date()),R={};for(const d of example())if(d.date<h){const{nota,nk,...o}=d;D.set('days/'+d.date,JSON.stringify({...o,src:'pulseira',f:o.end+1200,vista:1}));const i=Math.round((new Date(h)-new Date(d.date))/864e5);if(i<=q)R[d.date]={v:o.asleep<400?i%2?1:2:i%4?i%2?4:5:3,t:o.end+1500}}D.set('kv/acordou',JSON.stringify(R));gdmNative({k:'restaurou'})}"""
async def nova(b,modo='dark',w=393,h=852,med=COMUM,passado=14,pergunta=True,antes='',fuso='America/Sao_Paulo'):
    c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':h},device_scale_factor=2 if w==393 else 1,locale='pt-BR',timezone_id=fuso); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e))); g.on('console',lambda m:m.type=='error' and g.er.append(m.text)); g.set_default_timeout(20000)
    await g.add_init_script(f'window.ACORDOU={json.dumps(pergunta)};{antes};'+RELOGIO+'window.MEDIDAS='+json.dumps(med)+';'+MOTOR); await g.goto(U); await g.wait_for_function('()=>window.S'); await g.wait_for_timeout(250)
    if passado: await g.evaluate(PASSADO,passado); await g.wait_for_timeout(200)
    await g.evaluate('S.volta()'); await g.wait_for_function("()=>M.step.hist&&M.step.hist.s==='ok'&&[...D.keys()].includes('days/'+Pulse.isoDe(new Date()))&&!(kv('tocados')||[]).length",timeout=60000)
    if pergunta: await g.wait_for_selector('#ac-hoje [data-aco="4"]')
    await g.wait_for_timeout(300); return c,g
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 300); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
HOJE="JSON.parse(D.get('days/'+Pulse.isoDe(new Date())))"
async def segredos(g): # o que não pode aparecer antes da resposta
    return await g.evaluate("""()=>{const L=[...D].filter(x=>x[0].startsWith('days/')&&x[1]).map(x=>JSON.parse(x[1])),h=Pulse.isoDe(new Date()),d=L.find(x=>x.date===h),c=kv('cfg'),t=Math.floor(d.asleep/60)+'h'+String(Math.round(d.asleep%60)).padStart(2,'0');return{nota:Pulse.sleepScore(d,L,c).score,pront:Pulse.readiness(d,L,c).score,hrv:d.hrv,resp:d.resp.toLocaleString('pt-BR'),dorm:t}}""")
async def comum(b,modo):
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); X=await segredos(g); antes=await E("D.get('days/'+Pulse.isoDe(new Date()))")
    ok(X['nota'] is not None and X['pront'] is not None and not json.loads(antes).get('vista'),f'{modo}: a noite de hoje já tem nota, guardada: {X}')
    ok('Como você\nacordou?' in (await T('#ac-hoje h2')) or 'Como você acordou?' in (await T('#ac-hoje h2')),f'{modo}: a pergunta está em Hoje'); ok(not await g.is_visible('#a-main') and not await g.is_visible('#fala') and not await g.is_visible('#g-vit'),f'{modo}: sem número, sem frase e sem sinais vitais'); ok('depois de responder' in await T('#lados') and X['dorm'] not in await T('#v-hoje') and 'nota ' not in await T('#lados'),f'{modo}: a linha de números também espera')
    ok(await E("document.querySelector('#d-svg').textContent.includes('Sono')") is False,f'{modo}: o gráfico do dia não marca o sono'); a=await E("avisos.manha"); ok(a and a[0]=='Como você acordou?' and not any(ch.isdigit() for ch in a[0]+a[1]),f'{modo}: o aviso do iPhone também não entrega: {a[:2]}'); await foto(g,f'{modo}-1-hoje'); await foto(g,f'{modo}-1-hoje-inteira',True)
    await g.click('nav [data-v=sono]'); await g.wait_for_timeout(200); X2=await T('#v-sono'); ok('acordou?' in X2 and not await g.is_visible('#a-sono') and not await g.is_visible('#p-nota') and not await g.is_visible('#s-num') and not await g.is_visible('#s-rid') and not await g.is_visible('#p-bat') and not await g.is_visible('#p-fases') and X['dorm'] not in X2,f'{modo}: Sono também pergunta, e não mostra a noite'); await foto(g,f'{modo}-2-sono')
    await g.click('[data-s=historico]'); await g.wait_for_timeout(200); X3=await T('#arq'); ok('Hoje' not in X3 and 'Acordou bem' in X3,f'{modo}: o arquivo das noites ainda não tem a de hoje, e mostra as respostas'); await g.click('[data-s=noite]')
    await g.click('nav [data-v=corpo]'); await g.click('[data-s=tendencia]'); await g.wait_for_timeout(200); ok(await E("[...document.querySelectorAll('#sem .v')].length")>0,f'{modo}: Saúde continua funcionando'); await g.click('[data-seg=corpo] [data-s=medir]')
    # outro dia abre normal, e voltar para hoje pergunta de novo
    await g.click('nav [data-v=hoje]'); await g.click('#sem7 button >> nth=4'); await g.wait_for_timeout(150); ok(await g.is_visible('#a-main') and not await g.is_visible('#ac-hoje') and await g.is_visible('#g-vit'),f'{modo}: outro dia abre com a nota'); await g.click('#sem7 button >> nth=6'); await g.wait_for_timeout(150); ok(await g.is_visible('#ac-hoje') and not await g.is_visible('#a-main'),f'{modo}: hoje continua perguntando')
    # fechou sem responder: pergunta de novo
    await E('salva()'); await g.reload(); await g.wait_for_selector('#ac-hoje [data-aco="4"]'); ok(not await g.is_visible('#a-main'),f'{modo}: reabriu sem responder, pergunta de novo')
    await g.click('#ac-hoje [data-aco="4"]'); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(700); R=await E("kv('acordou')"); d=json.loads(await E("D.get('days/'+Pulse.isoDe(new Date()))")); hj=await E('Pulse.isoDe(new Date())')
    ok(R[hj]['v']==4 and 'dv' not in R[hj] and len(R)>10,f'{modo}: resposta guardada junto das outras'); ok(str(X['pront']) in await T('#m-main') and 'Você acordou bem' in await T('#porque') and await g.is_visible('#g-vit'),f'{modo}: a nota aparece com o que ele disse: '+await T('#porque')); v=json.loads(antes); d.pop('vista'); ok(d==v,f'{modo}: a noite guardada não mudou, só ficou marcada como vista'); await foto(g,f'{modo}-3-nota')
    await E("M.ops.visivel(false)"); await E("M.ops.visivel(true)"); await g.wait_for_timeout(300); ok(await g.is_visible('#a-main'),f'{modo}: não pergunta duas vezes')
    await g.click('nav [data-v=sono]'); await g.wait_for_timeout(300); ok(await g.is_visible('#a-sono') and 'Bem' in await T('#ac-lin') and 'Antes de ver' in await T('#ac-lin'),f'{modo}: Sono mostra a resposta'); await E("document.getElementById('ac-lin').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-4-linha')
    await g.click('[data-s=historico]'); await g.wait_for_timeout(200); H=await T('#ac-hist'); ok('Manhãs boas' in H and 'Manhãs ruins' in H and 'Faltam' in H,f'{modo}: Histórico compara e diz o que falta: '+H.replace('\n',' | ')); await E("document.getElementById('ac-hist').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-5-historico')
    # mudar a resposta depois de ver a nota tira o dia da conta
    await g.click('[data-s=noite]'); await g.click('#ac-lin button'); await g.wait_for_timeout(350); await foto(g,f'{modo}-6-mudar'); q=await E("Pulse.acordar([...D].filter(x=>x[0].startsWith('days/')).map(x=>JSON.parse(x[1])),kv('acordou')).n"); await g.click('#fo [data-aco="2"]'); await g.wait_for_timeout(300); R=await E("kv('acordou')"); ok(R[hj]['v']==2 and R[hj]['dv']==1 and 'Depois de ver' in await T('#ac-lin') and await E("Pulse.acordar([...D].filter(x=>x[0].startsWith('days/')).map(x=>JSON.parse(x[1])),kv('acordou')).n")==q-1,f'{modo}: mudou, e o dia saiu da comparação')
    await g.click('#ac-lin button'); await g.click('#ac-del'); await g.wait_for_timeout(300); ok(hj not in await E("kv('acordou')") and not await g.is_visible('#ac-lin') and await g.is_visible('#a-sono'),f'{modo}: apagou a resposta e a nota continua na tela'); ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: sem erro {g.er}'); await c.close()
async def caminhos(b):
    # ver sem responder, primeira noite de todas
    c,g=await nova(b,passado=0); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); await g.click('nav [data-v=sono]'); await g.click('#ac-sono [data-aco="-1"]'); await g.wait_for_selector('#a-sono',state='visible'); ok('Nota do sono' in await T('#m-sono') and not await E("kv('acordou')") and (await E(HOJE))['vista']==1,'pular mostra a nota e não guarda resposta'); await E('salva()'); await g.reload(); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(500); ok(not await g.is_visible('#ac-hoje') and 'Você acordou' not in await T('#porque'),'quem pulou não é perguntado de novo'); await g.click('nav [data-v=sono]'); await g.click('[data-s=historico]'); ok('Faltam 5 manhãs boas e 5 ruins' in await T('#ac-hist'),'Histórico vazio explica'); await foto(g,'0-historico-vazio',True); ok(not g.er,f'sem erro {g.er}'); await c.close()
    # passou a manhã: nota direto. O relógio anda com o app aberto e com ele fechado
    c,g=await nova(b); E=lambda s: g.evaluate(s); await E("VAI("+HOJE+".end+28800+60)"); await E("gdmNative({k:'dias'})"); await g.wait_for_selector('#a-main',state='visible'); ok(not await g.is_visible('#ac-hoje') and not await E("kv('acordou')[Pulse.isoDe(new Date())]"),'8 horas depois de acordar não pergunta mais'); await c.close()
    # desligar no ajuste
    c,g=await nova(b); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); await E("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(200); await E("document.getElementById('a-acordou').scrollIntoView({block:'center'})"); await foto(g,'0-ajuste'); await g.uncheck('#a-acordou'); await g.wait_for_timeout(500); await g.click('nav [data-v=hoje]'); ok(await E("kv('cfg').acordou") is False and await g.is_visible('#a-main'),'desligar mostra a nota na hora'); await c.close()
    # quem já viu a nota nesta manhã (atualizou o app no meio do dia) não é perguntado
    c,g=await nova(b,pergunta=False); E=lambda s: g.evaluate(s); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(300); await E("(D.set('kv/cfg',JSON.stringify({...kv('cfg'),acordou:undefined})),M.ops.cfg(),gdmNative({k:'restaurou'}))"); await g.wait_for_timeout(500); ok(await g.is_visible('#a-main') and not await g.is_visible('#ac-hoje'),'nota já vista: não pergunta depois'); await c.close()
    # contas: com bastante manhã dos dois lados
    c,g=await nova(b,passado=20); r=await g.evaluate("""()=>{const D=[],R={};for(let i=0;i<16;i++){const d='2026-03-'+String(i+1).padStart(2,'0'),b=i%2;D.push({date:d,asleep:b?460+i:360+i,nota:b?88:70+i%3,hrv:60,rhr:50});R[d]={v:b?4:2}}const a=Pulse.acordar(D,R);R['2026-03-01'].dv=1;return[a,Pulse.acordar(D,R).mal.n,Pulse.acordar(D,{}).n]}"""); ok(r[0]['bem']['n']==8 and r[0]['mal']['n']==8 and r[0]['rows'][0]['sure'] and {x['k'] for x in r[0]['rows'] if x['sure']}=={'nota','asleep'} and r[1]==7 and r[2]==0,'a conta separa as manhãs, e só chama de certo o que é'); await c.close()
async def copia(b):
    c,g=await nova(b); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); await g.click('#ac-hoje [data-aco="5"]'); await g.wait_for_selector('#a-main',state='visible'); R=await E("kv('acordou')"); await E("gdmNative({k:'abre',v:'copia'})"); await g.click('#co-pasta'); await g.wait_for_function("()=>document.querySelector('#v-copia .fala').textContent==='Tudo guardado'"); fora=await E('[...DISCO.fora]'); await g.click('#co-arq'); await g.wait_for_timeout(300); J=json.loads((await E('partes'))[-1][1]); hj=await E('Pulse.isoDe(new Date())'); ok(J['acordou']==R and next(d for d in J['days'] if d['date']==hj)['asleep']>0,'o arquivo leva as respostas e a noite inteira'); await c.close()
    # app novo: volta tudo da pasta, com a resposta de hoje, então não pergunta
    c,g=await nova(b,passado=0,antes='window.FORA='+json.dumps(fora)); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); dele=await E("(D.set('kv/acordou',JSON.stringify({[Pulse.daysAgo(Pulse.isoDe(new Date()),3)]:{v:1,t:1}})),gdmNative({k:'restaurou'}),Pulse.daysAgo(Pulse.isoDe(new Date()),3))"); await E("gdmNative({k:'abre',v:'copia'})"); await g.click('#co-pasta'); await g.wait_for_function("()=>document.querySelector('[data-cop]')"); await g.wait_for_timeout(400)
    await g.click('[data-cop]:has-text("antes de reinstalar")'); await g.wait_for_timeout(300); await g.click('#fc-ok'); await g.wait_for_function("()=>document.getElementById('fc-ok').textContent==='Ver meus dados'",timeout=60000); await g.click('#fc-ok'); await g.wait_for_timeout(600); N=await E("kv('acordou')"); ok(N=={**R,dele:{'v':1,'t':1}},'restaurar traz as respostas, e onde os dois têm fica a do iPhone'); ok(await g.is_visible('#a-main') and not await g.is_visible('#ac-hoje') and 'muito bem' in await T('#porque'),'a resposta de hoje voltou: não pergunta'); ok(not g.er,f'sem erro {g.er}'); await c.close()
    # arquivo de antes desta versão, sem respostas: abre igual
    c,g=await nova(b,passado=6); E=lambda s: g.evaluate(s); J.pop('acordou'); q=await E("kv('acordou')"); await g.set_input_files('#imp',{'name':'velha.json','mimeType':'application/json','buffer':json.dumps(J).encode()}); await g.wait_for_timeout(1200); ok(await E("kv('acordou')")==q and not g.er,f'cópia antiga, sem respostas, abre e não apaga as de agora {g.er}'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w,h,m)
        async def ve(t):
            await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m)); f=await g.evaluate("[...document.querySelectorAll('.aco:not([hidden]) button')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect()).filter(r=>r.width<44||r.height<44||r.bottom>innerHeight+.6).length"); f and P.append(f'{nome} {modo} {t}: {f} botões pequenos ou fora da tela')
        await ve('1-hoje'); await g.click('nav [data-v=sono]'); await ve('2-sono'); await g.click('nav [data-v=hoje]'); await g.click('#ac-hoje [data-aco="2"]'); await g.wait_for_selector('#a-main',state='visible'); await g.wait_for_timeout(600); await ve('3-nota'); await g.click('nav [data-v=sono]'); await ve('4-sono-nota'); await g.click('#ac-lin button'); await g.wait_for_timeout(300); await ve('5-mudar'); ok(not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'a pergunta cabe em todas as posições ({len(P)} problemas)')
    # abrir, fechar e virar com a pergunta na tela; e os gráficos acompanham a largura
    c,g=await nova(b,'dark',466,678,POS['fechado'][2])
    for p in ('aberto','em-pe','mesa','fechado','livro'): await poe(g,p); ok(await g.is_visible('#ac-hoje') and not await g.is_visible('#a-main'),f'a pergunta continua: {p}')
    await g.click('#ac-hoje [data-aco="3"]'); await g.wait_for_selector('#a-main',state='visible'); larg="()=>[...document.querySelectorAll('svg')].filter(e=>e.desenho&&e.clientWidth&&e.childElementCount&&Math.abs(e.viewBox.baseVal.width-e.clientWidth)>1).map(e=>e.id)"
    for v in ('hoje','sono','corpo'):
        await g.click(f'nav [data-v={v}]')
        for p in ('aberto','em-pe','fechado','em-pe'):
            await poe(g,p); await g.wait_for_timeout(150); r=await g.evaluate(larg); ok(not r,f'gráficos de {v} na largura certa: {p} {r}')
        await g.evaluate("document.querySelector('main').style.padding='0 90px'"); await g.wait_for_timeout(200); r=await g.evaluate(larg); ok(not r,f'gráficos de {v} se refazem quando só a página muda de largura {r}'); await g.evaluate("document.querySelector('main').style.padding=''"); await g.wait_for_timeout(150)
    ok(not g.er,f'sem erro ao virar {g.er}'); await c.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); r=await asyncio.gather(*([comum(b,'dark'),comum(b,'light'),caminhos(b)] if q in (None,'','comum','acordou') else []),*([duo(b)] if q in (None,'','duo','acordou') else []),*([copia(b)] if q in (None,'','copia','acordou') else []),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
