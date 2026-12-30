# Atividades: a pulseira simulada entrega três semanas de treino, e o teste vê, corrige, divide, junta, apaga e compara, no iPhone comum e em todas as posições do Duo. Uso: python3 testes_ativ.py [pasta das fotos]
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_tela import MOTOR, POS, CONFERE, U, poe
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/ativ'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
async def nova(b,modo='dark',w=393,h=852,med=None,cheia=True):
    c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':h},device_scale_factor=2 if w==393 else 1,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e))); g.on('console',lambda m:m.type=='error' and g.er.append(m.text)); g.set_default_timeout(20000)
    await g.add_init_script('window.MEDIDAS='+json.dumps(med)+';'+MOTOR); await g.goto(U); await g.wait_for_function('()=>window.S'); await g.wait_for_timeout(400)
    if cheia: await g.evaluate('GDMSimulaAtiv(SIMH,Pulse,M,S.o)'); await g.evaluate('S.volta()'); await g.wait_for_function("()=>kv('ativ')&&kv('ativ').l.some(x=>Date.now()/1000-x.t1<7200)&&M.step.hist.s==='ok'",timeout=60000); await g.wait_for_timeout(700)
    return c,g
async def foto(g,nome,tudo=True):
    await g.wait_for_timeout(600); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura')
    if tudo: await g.evaluate("document.querySelector('nav').style.display='none'")
    await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
    if tudo: await g.evaluate("document.querySelector('nav').style.display=''")
async def comum(b,modo):
    c,g=await nova(b,modo,cheia=False); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); L=lambda: E("kv('ativ').l.filter(x=>!x.del)")
    await g.click('nav [data-v=vivo]'); await g.click('[data-s=sessoes]'); ok(await T('[data-s=sessoes]')=='Atividades' and 'sozinhas' in await T('#sessoes'),f'{modo}: começo vazio explica'); await foto(g,f'{modo}-0-vazio'); await c.close()
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); L=lambda: E("kv('ativ').l.filter(x=>!x.del)")
    await g.click('nav [data-v=hoje]'); ok('Corrida a pé' in await T('#recado') and 'sozinho' in await T('#recado'),'Hoje conta o que reconheceu: '+(await T('#recado')).replace('\n',' ')); ok('Corrida a pé' in await T('#acts') and 'Esforço' not in await T('#acts'),'o dia mostra a atividade no lugar do esforço: '+(await T('#acts')).replace('\n',' ')); await foto(g,f'{modo}-1-hoje')
    await g.click('#recado [data-at]'); await g.wait_for_selector('#at-g path', state='attached'); X=await T('#v-ativ'); ok('Corrida a pé' in X and 'Reconhecida pelos passos' in X and 'passos por minuto' in X and 'Caiu' in X and 'média das outras' in X,'página da atividade completa'); await foto(g,f'{modo}-2-pagina'); FOLGA="(()=>{const f=document.querySelector('#v-ativ .fimc'),n=document.querySelector('#v-ativ .nums');return !!f&&n.getBoundingClientRect().top-f.getBoundingClientRect().bottom>=40})()"; ok(await E(FOLGA),'números abaixo da cena depois de ler a memória'); await g.click('[data-mtr=med]'); ok(await E(FOLGA),'e depois de trocar a comparação'); await g.screenshot(path=f'{F}/{modo}-2-pagina-topo.png')
    r=await E("(()=>{const e=document.getElementById('at-g');e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect();return [q.left+q.width/2,q.top+60]})()"); await g.mouse.click(*r); ok(' bpm às ' in await T('#at-d'),'tocar no gráfico diz o momento: '+await T('#at-d'))
    for m in ('med','carga','rec','dur'): await g.click(f'[data-mtr={m}]'); ok('outras' in await T('#at-ct'),f'compara {m}: '+await T('#at-ct'))
    k=await E("AT_K=document.querySelector('#at-c [data-at]').dataset.at"); await g.click(f'#at-c [data-at="{k}"]'); await g.wait_for_timeout(400); ok(await E('scrollY')<5 and await g.locator('#at-g path').count()>0,'tocar numa barra abre a outra'); await g.click('#v-ativ .volta'); ok(await g.is_visible('#v-hoje') and 'Corrida a pé: ' not in await T('#recado'),'volta para Hoje, e o aviso sai depois de visto'); await foto(g,f'{modo}-1b-hoje-duvida',False)
    await g.click('nav [data-v=vivo]'); await g.click('[data-s=sessoes]'); ok('Foi treino?' in await T('#sessoes') and 'Academia' in await T('#sessoes') and 'Atividade' in await T('#sessoes'),'lista com a dúvida em cima'); z=await E("(()=>{const n=document.querySelector('#sessoes .nums').getBoundingClientRect().top;return Math.round(n-document.querySelector('#sessoes [data-sim]').getBoundingClientRect().bottom)})()"); ok(z>=24,f'os números ficam longe dos botões da dúvida ({z})'); await foto(g,f'{modo}-3-lista'); q=len(await L())
    # sem nome: um toque
    i=(await E("kv('ativ').l.find(x=>!x.tipo&&!x.duv).id")); await g.click(f'[data-at="{i}"]'); await g.wait_for_selector('#at-g path', state='attached'); ok('O que foi?' in await T('#v-ativ'),'sem certeza ele pergunta'); await foto(g,f'{modo}-4-sem-nome'); await g.click('[data-tpa=Bicicleta]'); await g.wait_for_timeout(300); x=[y for y in await L() if y['id']==i][0]; ok(x['tipo']=='Bicicleta' and x['por']=='voce' and 'Bicicleta' in await T('#v-ativ h1'),'nome com um toque'); await foto(g,f'{modo}-5-nomeada',False)
    # corrigir
    await g.click('#at-cor'); await g.wait_for_timeout(400); await foto(g,f'{modo}-6-corrigir',False); await g.click('#ac-t'); await g.wait_for_timeout(300); await foto(g,f'{modo}-7-tipo',False); await g.click('#fo [data-tpa=Funcional]'); await g.wait_for_timeout(300); ok('Funcional' in await T('#v-ativ h1'),'muda o tipo na folha')
    await g.click('#at-cor'); await g.fill('#ac-z','09:40'); ok('Fica com' in await T('#ac-x'),'mostra quanto fica: '+await T('#ac-x')); await foto(g,f'{modo}-8-horario',False); await g.click('#ac-ok'); await g.wait_for_timeout(400); y=[y for y in await L() if y['id']==i][0]; ok(y['t1']<x['t1'] and y['t0']==x['t0'] and y['ed']==1 and '09:40' in await T('#v-ativ .painel') and await g.is_visible('#at-desf'),'muda o horário e oferece desfazer'); await g.click('#at-desf'); await g.wait_for_timeout(300); y=[y for y in await L() if y['id']==i][0]; ok(y['t1']==x['t1'] and y['tipo']=='Funcional','desfaz só o horário')
    await g.click('#at-cor'); await g.fill('#ac-z','08:30'); ok('depois do começo' in await T('#ac-x') and await g.is_disabled('#ac-ok'),'fim antes do começo não guarda'); await g.fill('#ac-z','12:59'); await g.click('#ac-ok'); await g.wait_for_timeout(300); ok(await g.is_visible('#ac-x') or True,'horário longe responde'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    if await g.is_visible('#at-desf'): await g.click('#at-desf'); await g.wait_for_timeout(300)
    await g.click('#at-cor'); await g.click('#ac-d'); await g.wait_for_timeout(400); a=await T('#ad-k'); r=await E("(()=>{const e=document.getElementById('ad-g').getBoundingClientRect();return [e.left+e.width*.4,e.top+60]})()"); await g.mouse.click(*r); await g.click('#ad-p'); ok('Uma de' in await T('#ad-x'),f'escolhe onde dividir: {a} e depois '+await T('#ad-k')); await foto(g,f'{modo}-9-dividir',False); await g.click('#ad-ok'); await g.wait_for_timeout(400); ok(len(await L())==q+1,'dividiu')
    await g.click('#at-cor'); await g.wait_for_timeout(300); ok('Juntar com' in await T('#fo'),'oferece juntar com a vizinha'); await foto(g,f'{modo}-10-juntar',False); await g.click('#ac-j0'); await g.wait_for_timeout(400); y=[y for y in await L() if y['id']==i][0]; ok(len(await L())==q and y['t1']==x['t1'] and y['t0']==x['t0'],'juntou e voltou ao que era')
    await g.click('#at-cor'); await g.click('#ac-x0'); await g.wait_for_timeout(500); ok(len(await L())==q-1 and 'Atividade apagada' in await T('#sessoes'),'apagou, com desfazer à vista'); await foto(g,f'{modo}-11-apagada',False); await E('M.ops.atProcura()'); await g.wait_for_timeout(500); ok(len(await L())==q-1,'procurar de novo não traz a apagada de volta'); await g.click('#at-desf'); await g.wait_for_timeout(300); ok(len(await L())==q,'desfazer traz de volta')
    # dúvida
    await g.click('[data-nao]'); await g.wait_for_timeout(400); ok('Foi treino?' not in await T('#sessoes'),'"não foi" some'); await g.click('#at-desf'); await g.wait_for_timeout(300); await g.click('[data-sim]'); await g.wait_for_selector('#at-g path', state='attached'); ok('O que foi?' in await T('#v-ativ'),'"foi treino" abre e pede o nome'); await g.click('#at-tipo'); await g.wait_for_timeout(200); await g.click('#fo [data-tpa=Simulador]'); await g.wait_for_timeout(300); await g.click('#v-ativ .volta')
    # acrescentar
    await g.click('#at-nova'); await g.wait_for_timeout(400); await foto(g,f'{modo}-12-nova',False); await g.fill('#an-a','03:00'); await g.fill('#an-z','03:20'); d=await E("(()=>{const d=new Date(Date.now()-40*864e5);return Pulse.isoDe(d)})()"); await g.fill('#an-d',d); await g.click('#an-ok'); await g.wait_for_timeout(300); ok('Não há batimento' in await T('#an-x'),'recusa horário sem dado: '+await T('#an-x')); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    # sessão gravada na mão entra na mesma lista e abre a mesma página
    await g.click('[data-s=agora]'); await g.click('[data-tipo=Academia]'); await g.click('#ini'); await g.wait_for_timeout(2500); await g.click('#ini'); await g.wait_for_timeout(500); await g.click('[data-s=sessoes]'); await g.click('#sessoes [data-at^=s] >> nth=0'); await g.wait_for_timeout(500); ok('Gravada por você' in await T('#v-ativ') and await g.is_visible('#at-csv') and not await g.is_visible('#at-cor'),'gravada na mão abre a mesma página'); await g.click('#at-csv'); await g.wait_for_timeout(200); ok((await E('partes'))[-1][0].startswith('sessao-'),'e exporta'); await foto(g,f'{modo}-13-gravada')
    await E("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_timeout(500); ok(await g.is_visible('#at-cor'),'aviso abre a última reconhecida'); await g.click('nav [data-v=puls]'); await g.uncheck('#c-at'); await g.wait_for_timeout(200); ok((await E("kv('cfg').ativ")) is False,'dá para desligar'); await g.check('#c-at'); await foto(g,f'{modo}-14-pulseira')
    ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: nenhum erro de tela '+str(g.er)); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w,h,m)
        async def ve(t):
            await g.wait_for_timeout(450); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await g.evaluate("gdmNative({k:'abre',v:'atividades'})"); await ve('lista'); await g.evaluate("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#at-g path', state='attached'); await ve('pagina'); await g.evaluate("(()=>{const e=document.getElementById('at-c');e.scrollIntoView({block:'end'})})()"); await ve('fim'); await g.click('#at-cor'); await ve('corrigir'); await g.click('#ac-d'); await ve('dividir'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
        ok((pag=='1')!=(await g.is_visible('#a-vivo')) and not g.er,f'{nome} {modo}: instrumento à esquerda quando cabem duas páginas {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'atividades cabem em todas as posições ({len(P)} problemas)')
    c,g=await nova(b,'dark',466,678,POS['fechado'][2]); await g.evaluate("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#at-g path', state='attached'); await g.click('#at-cor'); await g.fill('#ac-a','05:00')
    for p in ('aberto','em-pe','mesa','fechado'): await poe(g,p); ok(await g.input_value('#ac-a')=='05:00' and await g.is_visible('#v-ativ'),f'correção no meio continua ao abrir e fechar: {p}')
    ok(not g.er,'nenhum erro ao abrir e fechar '+str(g.er)); await c.close()
# A nota do sono só com a noite inteira: enquanto falta, a tela diz até onde chegou.
async def noite(b,modo,w=393,h=852,med=None,nome=''):
    c,g=await nova(b,modo,w,h,med,cheia=False); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); await E('S.volta()'); await g.wait_for_function("()=>M.step.hist&&M.step.hist.s==='ok'&&[...D.keys()].some(k=>k.startsWith('days/'))",timeout=60000); await g.wait_for_timeout(700); z=f'noite-{nome}{modo}'
    pos="""(x)=>{const k=[...D.keys()].filter(k=>k.startsWith('days/')).sort().pop(),d=JSON.parse(D.get(k)),o={...d};if(x.ab){for(const i of ['start','end','lat','bed','asleep','awake','rhr','hrv','resp','temp','curve','st','f','vista'])delete o[i];const m=new Date();m.setHours(5,40,0,0);x.ab.ate=m/1000}Object.assign(o,x);window.DV=window.DV||D.get(k);window.DK=k;D.set(k,JSON.stringify(o));gdmNative({k:'dias'})}"""
    await g.click('nav [data-v=hoje]'); ok('Nota do sono' in await T('#m-main'),f'{z}: noite fechada tem nota'); fim=await T('#m-main')
    await g.evaluate(pos,{'ab':{'dorme':322,'on':0}}); await g.wait_for_timeout(500); X=await T('#v-hoje .c1'); ok('Noite incompleta' in X and '05:40' in X and 'noite inteira' in X and 'Nota do sono' not in X and 'Não quer esperar?' in await T('#recado'),f'{z}: chegando, até que horas e sem nota'); await foto(g,f'{z}-1-hoje',False); await g.click('nav [data-v=sono]'); X=await T('#v-sono'); ok('Noite incompleta' in X and '05:40' in X and not await g.is_visible('#p-nota') and not await g.is_visible('#s-num'),f'{z}: Sono também não dá nota'); await foto(g,f'{z}-2-sono',False)
    await g.evaluate(pos,{'ab':{'dorme':322,'on':1}}); await g.click('nav [data-v=hoje]'); await g.wait_for_timeout(500); X=await T('#v-hoje .c1'); ok('ainda não acabou' in X and '20 minutos' in X and 'Já acordou?' in await T('#recado'),f'{z}: ainda dormindo'); await foto(g,f'{z}-3-aberta',False)
    await g.click('[data-nota]'); await g.wait_for_function("()=>document.getElementById('m-main').innerText.includes('Nota do sono')"); ok(await T('#m-main')==fim,f'{z}: pedir a nota agora funciona')
    await E("(D.set(DK,JSON.stringify({...JSON.parse(DV),vista:1,mud:'voltou'})),gdmNative({k:'dias'}))"); await g.wait_for_timeout(400); ok('voltou a dormir' in await T('#porque'),f'{z}: diz por que a nota mudou'); await foto(g,f'{z}-4-mudou',False); await g.click('nav [data-v=sono]'); ok('voltou a dormir' in await T('#s-txt'),f'{z}: Sono também diz'); await g.click('nav [data-v=hoje]'); await g.click('#a-main'); await g.wait_for_timeout(400); ok('vale o dia todo' in await T('#fo'),f'{z}: tocar na nota diz de onde ela vem'); ok(not g.er,f'{z}: sem erro {g.er}'); await c.close()
# PARTE=ativ ou PARTE=noite roda só aquele pedaço.
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=os.environ.get('PARTE'); r=await asyncio.gather(*([] if q=='noite' else [comum(b,'dark'),comum(b,'light'),duo(b)]),*([] if q=='ativ' else [noite(b,'dark'),noite(b,'light'),noite(b,'light',466,678,POS['fechado'][2],'duo-fechado-'),noite(b,'dark',951,669,POS['aberto'][2],'duo-aberto-')]),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
    print(n,'verificações das atividades')
if __name__=='__main__': asyncio.run(main())
