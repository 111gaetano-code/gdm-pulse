# Apple Watch: trajeto inventado com a pulseira simulada. Liga, junta, mostra o mapa, os trechos e a comparação, no iPhone comum e em todas as posições do Duo. Uso: python3 testes_relogio.py [pasta das fotos]
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_tela import MOTOR, POS, CONFERE, U, poe
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/relogio'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
async def nova(b,modo='dark',w=393,h=852,med=None,rel="'pedir'",antes=''):
    c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':h},device_scale_factor=2,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e))); g.on('console',lambda m:m.type=='error' and g.er.append(m.text)); g.set_default_timeout(20000)
    await g.add_init_script(f'window.RELOGIO={rel};{antes};window.MEDIDAS='+json.dumps(med)+';'+MOTOR); await g.goto(U); await g.wait_for_function('()=>window.S'); await g.wait_for_timeout(400); await g.evaluate('GDMSimulaAtiv(SIMH,Pulse,M,S.o)'); await g.evaluate('S.volta()'); await g.wait_for_function("()=>kv('ativ')&&kv('ativ').l.some(x=>Date.now()/1000-x.t1<7200)&&M.step.hist&&M.step.hist.s==='ok'",timeout=60000); await g.evaluate("gdmNative({k:'relogio'})"); await g.wait_for_timeout(900); return c,g
async def foto(g,nome,tudo=True):
    await g.wait_for_timeout(500); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura')
    if tudo: await g.evaluate("document.querySelector('nav').style.display='none'")
    await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
    if tudo: await g.evaluate("document.querySelector('nav').style.display=''")
async def comum(b,modo):
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); vivas="kv('ativ').l.filter(x=>!x.del)"
    antes=await E(vivas+'.length'); await g.click('nav [data-v=vivo]'); await g.click('[data-s=sessoes]'); ok('Treinos do Apple Watch' in await T('#sessoes'),f'{modo}: a lista oferece o relógio'); await E("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#at-g path',state='attached'); ok('Ligar o Apple Watch' in await T('#v-ativ') and not await E("kv('relogio')"),'a página oferece, e nada foi lido antes de ligar'); await foto(g,f'{modo}-1-oferece')
    await g.click('#at-rel2'); await g.wait_for_timeout(400); await foto(g,f'{modo}-2-ligar',False); await g.click('#re-l'); await g.wait_for_selector('#re-b'); ok(await E("kv('cfg').relogio")is True and 'com trajeto' in await T('#fo'),'liga e conta: '+(await T('#fo .nums')).replace('\n',' ')); await foto(g,f'{modo}-3-ligado',False); await g.keyboard.press('Escape'); await g.wait_for_timeout(400)
    ok(await E(vivas+'.length')==antes,f'nenhuma atividade repetida ({antes})'); await g.wait_for_selector('#mp-p',state='attached'); await g.wait_for_function("()=>!document.querySelector('#at-mp img').hidden"); X=await T('#v-ativ'); ok('Apple Watch e pulseira' in X and 'quilômetros' in X and 'min por km' in X and 'Cada quilômetro' in X and 'Pulseira e relógio' in X and 'de subida' in X,'página completa'); await foto(g,f'{modo}-4-pagina'); await g.screenshot(path=f'{F}/{modo}-4-topo.png')
    cores=await E("new Set([...document.querySelectorAll('#at-mp g g path')].map(x=>x.getAttribute('stroke'))).size"); ok(await E("document.querySelector('.fimc')!=null/*a cena acaba antes dos números*/"),'os números ficam fora da cena') if modo=='light' else None; ok(cores>12,f'linha colorida pelo batimento ({cores} cores)')
    r=await E("(()=>{const e=document.getElementById('at-mp');e.scrollIntoView({block:'center'});const c=document.querySelector('#at-mp .fim').getBoundingClientRect();return [c.x,c.y,scrollY]})()"); await g.mouse.click(r[0]-20,r[1]+4); ok(' km às ' in await T('#at-md') and ' bpm às ' in await T('#at-d'),'tocar no mapa diz onde e quanto, e marca no gráfico: '+await T('#at-md')); await foto(g,f'{modo}-5-toque',False)
    r=await E("(()=>{const e=document.getElementById('at-g');e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect();return [q.left+q.width/2,q.top+60]})()"); await E("document.getElementById('mp-p').setAttribute('cx',-40)"); await g.mouse.click(*r); ok(await E("+document.getElementById('mp-p').getAttribute('cx')>0"),'tocar no gráfico marca no mapa')
    await g.click('[data-tre="3"]'); ok('Quilômetro 4' in await T('#at-md') and await E("document.getElementById('mp-t').getAttribute('d').length>20"),'tocar no trecho mostra onde foi: '+await T('#at-md')); await g.wait_for_timeout(500); await foto(g,f'{modo}-6-trecho',False); await g.click('[data-tre="3"]'); ok(await E("document.getElementById('mp-t').getAttribute('d')")=='','tocar de novo tira')
    for m in ('km','rit'): await g.click(f'[data-mtr={m}]'); ok('outras' in await T('#at-ct'),f'compara {m}: '+await T('#at-ct'))
    await g.click('#at-cor'); z=await g.input_value('#ac-z'); h,m=map(int,z.split(':')); m0=(h*60+m-20)%1440; k=await T('#v-ativ .nums'); await g.fill('#ac-z',f'{m0//60:02d}:{m0%60:02d}'); await g.click('#ac-ok'); await g.wait_for_timeout(900); ok(await T('#v-ativ .nums')!=k and await E("document.querySelectorAll('#at-tr button').length")<7,'cortar o horário corta o trajeto'); await g.click('#at-desf'); await g.wait_for_timeout(900); ok(await T('#v-ativ .nums')==k,'e desfazer volta')
    await g.click('#v-ativ .volta'); await g.click('[data-s=sessoes]'); await g.wait_for_timeout(300); ok(' km, média' in await T('#sessoes') and 'Último: hoje' in await T('#sessoes'),'a lista mostra a distância'); await foto(g,f'{modo}-7-lista')
    i=await E("kv('ativ').l.find(x=>x.tipo==='Academia'&&x.rel).id"); await g.click(f'[data-at="{i}"]'); await g.wait_for_selector('#at-2 path',state='attached'); X=await T('#v-ativ'); ok('Trajeto' not in X and 'Pulseira e relógio' in X and 'km/h' not in X,'treino em ambiente fechado: sem mapa, com a comparação'); await foto(g,f'{modo}-8-academia'); await g.click('#v-ativ .volta')
    i=await E("kv('ativ').l.find(x=>x.tipo==='Bicicleta'&&x.rel).id"); await g.click(f'[data-at="{i}"]'); await g.wait_for_selector('#at-tr button'); X=await T('#v-ativ'); ok('km/h' in X and 'A cada 5 km' in X,'bicicleta em km/h, a cada 5 km'); await foto(g,f'{modo}-9-bike'); await g.click('#v-ativ .volta')
    await E("(()=>{const a=kv('relogio');for(const w of a.l)if(w.tipo==='Caminhada'){w.n=0}D.set('kv/relogio',JSON.stringify(a))})()"); await E("gdmNative({k:'ativ'})"); await g.wait_for_timeout(300); i=await E("kv('ativ').l.find(x=>x.tipo==='Caminhada'&&x.rel).id"); await g.click(f'[data-at="{i}"]'); await g.wait_for_timeout(500); ok('não guardou o trajeto' in await T('#v-ativ'),'sem trajeto, diz'); await g.click('#v-ativ .volta')
    await g.click('nav [data-v=puls]'); ok('Último: hoje' in await T('#rel-b'),'Pulseira mostra o relógio'); await foto(g,f'{modo}-10-pulseira'); await g.click('#rel-b'); await g.wait_for_timeout(300); await g.uncheck('#re-m'); await g.wait_for_timeout(200); ok(await E("kv('cfg').mapa")is False,'dá para tirar o fundo do mapa'); await g.keyboard.press('Escape'); await g.wait_for_timeout(400); await E("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#mp-p',state='attached'); await g.wait_for_timeout(500); ok(await E("document.querySelector('#at-mp img').hidden"),'sem o fundo, o trajeto continua'); await foto(g,f'{modo}-11-sem-fundo',False)
    await g.click('nav [data-v=puls]'); await g.click('#rel-b'); await g.click('#re-x'); ok('ficam' in await T('#re-x2'),'pergunta antes de apagar'); await g.click('#re-x'); await g.wait_for_selector('#re-l'); ok(not await E("[...D.keys()].some(k=>k.startsWith('gps/'))") and await E(vivas+'.length')==antes and await E("kv('cfg').relogio")is False,'apaga os trajetos, desliga e deixa as atividades'); await g.keyboard.press('Escape')
    ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: nenhum erro de tela {g.er}'); await c.close()
async def falhas(b):
    c,g=await nova(b,rel='true',antes='window.SEMMAPA=1'); T=lambda s: g.inner_text(s); await g.evaluate("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#at-mapa'); ok('O trajeto está inteiro' in await T('#at-md'),'sem internet mostra só a linha'); await foto(g,'falha-sem-internet',False); await g.evaluate('window.SEMMAPA=0'); await g.click('#at-mapa'); await g.wait_for_function("()=>!document.querySelector('#at-mp img').hidden"); ok(True,'tentar de novo traz o fundo'); ok(not g.er,f'sem erro {g.er}'); await c.close()
    c,g=await nova(b); T=lambda s: g.inner_text(s); await g.evaluate("S.o.R.erro='sem'"); await g.evaluate("gdmNative({k:'relogio'})"); await g.wait_for_timeout(300); await g.click('nav [data-v=puls]'); ok('ainda não pode ler' in await T('#rel-b'),'sem a permissão da Apple, a tela diz'); await g.click('#rel-b'); await g.wait_for_timeout(400); ok('não tem a permissão' in await T('#fo') and not await g.is_visible('#re-l'),'e não oferece ligar'); await foto(g,'falha-sem-permissao',False); await g.keyboard.press('Escape'); await g.evaluate("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_timeout(500); ok('Trajeto' not in await T('#v-ativ') and not g.er,'a página fica como antes'); await c.close()
async def duo(b,modo):
    P=[]
    for nome in [y for y in POS if 'sem-medidas' not in y]:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w,h,m,rel='true')
        async def ve(t):
            await g.wait_for_timeout(400); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await g.evaluate("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#mp-p',state='attached'); await g.wait_for_function("()=>!document.querySelector('#at-mp img').hidden"); await ve('topo')
        for i,t in (('at-mp','mapa'),('at-tr','trechos'),('at-2','dois')): await g.evaluate("i=>document.getElementById(i).scrollIntoView({block:'center'})",i); await ve(t)
        await g.evaluate("document.getElementById('rel-b').click()"); await ve('folha'); ok(not g.er,f'{nome} {modo}: sem erro {g.er}'); await c.close()
    print('\n'.join(P)); ok(not P,f'{modo}: cabe em todas as posições ({len(P)} problemas)')
    c,g=await nova(b,modo,466,678,POS['fechado'][2],rel='true'); await g.evaluate("gdmNative({k:'abre',v:'ativ'})"); await g.wait_for_selector('#mp-p',state='attached')
    for p in ('aberto','em-pe','mesa','fechado'): await poe(g,p); await g.wait_for_timeout(500); r=await g.evaluate("(()=>{const e=document.getElementById('at-mp'),s=e.querySelector('svg').viewBox.baseVal;return [Math.round(e.clientWidth),Math.round(s.width),e.querySelector('img').hidden]})()"); ok(r[0]==r[1] and not r[2],f'{modo}: o mapa se refaz ao abrir e fechar: {p} {r}')
    await g.evaluate("gdmNative({k:'abre',v:'trajeto'})"); await g.wait_for_timeout(900); r=await g.evaluate("document.getElementById('at-mp').getBoundingClientRect().toJSON()"); ok(r['top']>=0 and r['bottom']<=678,f'{modo}: abre direto no mapa'); ok(not g.er,f'{modo}: nenhum erro ao abrir e fechar {g.er}'); await c.close()
# PARTE=comum, falhas, duo-dark ou duo-light roda só aquele pedaço.
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); L={'comum':lambda:[comum(b,'dark'),comum(b,'light')],'falhas':lambda:[falhas(b)],'duo-dark':lambda:[duo(b,'dark')],'duo-light':lambda:[duo(b,'light')]}; q=os.environ.get('PARTE'); q=q if q in L else None; r=await asyncio.gather(*[x for k,f in L.items() if q in (None,k) for x in f()],return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
    print(n,'verificações do Apple Watch')
if __name__=='__main__': asyncio.run(main())
