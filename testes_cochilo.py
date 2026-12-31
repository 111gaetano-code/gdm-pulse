# Tela do cochilo com o motor de verdade, a pulseira simulada e o relógio andando de mentira, no iPhone comum e em todas as posições do Duo. Uso: python3 roda_aqui.py testes_cochilo.py [pasta das fotos]
# PARTE=comum|duo|copia roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_tela import MOTOR, POS, CONFERE, U, poe
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/cochilo'; os.makedirs(F,exist_ok=True); n=0; LUZ=os.environ.get('LUZ')=='1'
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] if LUZ else []
RELOGIO='''window.GDM_LUZ=%d;window.GDM_HORA=14;(()=>{const D0=Date,h=new D0();h.setHours(14,0,0,0);let off=h.getTime()-D0.now();window.Date=class extends D0{constructor(...a){if(a.length)super(...a);else super(D0.now()+off)}static now(){return D0.now()+off}};window.VAI=t=>{off+=t*1000-Date.now()};window.ANDA=async(ate,f)=>{while(Date.now()/1000<ate){off+=Math.min(15000,ate*1000-Date.now()+5);S.anda();A.anda();await new Promise(r=>setTimeout(r,28));if(f&&f())return true}return false};
if(!sessionStorage.getItem('D'))sessionStorage.setItem('D',JSON.stringify([['kv/cfg',JSON.stringify({max:190,need:480,rhr:50,despertar:true,agenda:[{id:1,dias:[0,1,2,3,4,5,6],h:390,on:true}]})]]))})();'''%(1 if LUZ else 0)
COMUM={'k':'espaco','w':393,'h':852,'t':59,'r':0,'b':34,'l':0}
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
async def nova(b,modo='dark',w=393,h=852,med=COMUM,liga=True):
    c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':h},device_scale_factor=2 if w==393 else 1,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); g.er=[]; g.on('pageerror',lambda e:g.er.append(str(e))); g.on('console',lambda m:m.type=='error' and g.er.append(m.text)); g.set_default_timeout(20000)
    await g.add_init_script(RELOGIO+'window.MEDIDAS='+json.dumps(med)+';'+MOTOR); await g.goto(U); await g.wait_for_function('()=>window.S'); await g.wait_for_timeout(300)
    if liga: await g.evaluate('S.volta()'); await g.wait_for_function("()=>M.step.hist&&M.step.hist.s==='ok'&&kv('pul').alarme&&!kv('pul').alInc&&!document.querySelector('#v-hoje .cc-ent').hidden",timeout=60000); await g.wait_for_timeout(300)
    return c,g
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 350); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
abre=lambda g: g.evaluate("gdmNative({k:'abre',v:'cochilo'})")
deita="(async(min)=>{const a=Math.floor(Date.now()/1000);S.o.partes=[['deitado',a-60,a+min*60],['dorme',a+min*60,a+min*60+690]];return a})"
async def comum(b,modo):
    c,g=await nova(b,modo,liga=False); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s)
    await abre(g); ok(await g.is_disabled('#cc-ini') and 'Conecte' in await T('#cc-x'),f'{modo}: sem pulseira o botão não engana'); await c.close()
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s); w=await E('S.alarme()')
    ok('Tirar um cochilo' in await T('#v-hoje .cc-ent'),'entrada em Hoje durante o dia'); await g.click('nav [data-v=sono]'); ok('Tirar um cochilo' in await T('#v-sono .cc-ent'),'e em Sono'); await g.click('#v-sono .cc-ent [data-v=cochilo]'); await foto(g,f'{modo}-1-escolha')
    r=await E("[document.getElementById('cc-ini').getBoundingClientRect().bottom,document.querySelector('nav>div').getBoundingClientRect().top]"); ok(r[0]<=r[1]-4,f'Começar aparece inteiro, sem rolar ({r[0]:.0f} de {r[1]:.0f})')
    ok('14:30' in await T('#cc-x'),'diz a hora máxima: '+await T('#cc-x')); await g.click('[data-coq="30"]'); ok('15:00' in await T('#cc-x') and await T('#cc-n')=='30','30 minutos muda o máximo'); await g.click('[data-com="90"]'); ok('15:30' in await T('#cc-x'),'escolhe o máximo'); await g.click('[data-coq="10"]'); ok((await E("kv('cfg').coch"))=={'q':10,'m':{'30':90}} and '14:30' in await T('#cc-x'),'cada tempo guarda o seu máximo')
    a=await E(deita+'(9)'); await g.click('#cc-ini'); await g.wait_for_selector('#cc-fim'); ok('Pode fechar os olhos' in await T('#cc-t') and await T('#cc-n')=='14:30' and await E('S.alarme()')==await E("kv('cochilo').ate"),'começou: a pulseira tem o tempo máximo'); ok('06:30' in await T('#cc-b') and 'Volta' in await T('#cc-b'),'mostra que o despertador da manhã volta')
    await E(f'ANDA({a}+240)'); await g.wait_for_timeout(200); await foto(g,f'{modo}-2-deitado'); await g.click('nav [data-v=hoje]'); ok('Cochilo em andamento' in await T('#recado') and 'no máximo às 14:30' in await T('#recado'),'Hoje mostra o cochilo'); await foto(g,f'{modo}-2b-hoje'); await g.click('nav [data-v=sono]'); await g.click('[data-s=agenda]'); ok('usando o alarme' in await T('#ag-desp') and '06:30' in await T('#ag-desp'),'a Agenda explica onde está o despertador'); await g.click('[data-seg=sono] [data-s=noite]'); await abre(g)
    await E(f"ANDA({a}+900,()=>kv('cochilo').st==='dorme')"); await g.wait_for_timeout(300); t=await T('#cc-t'); ok('Dormindo desde 14:09' in t,t); ok('14:19' in await T('#cc-s') and abs(await E('S.alarme()')-a-1140)<=60,'adiantou o alarme para 10 minutos depois do sono: '+await T('#cc-s')); await foto(g,f'{modo}-3-dormindo')
    await E('S.cai()'); await g.wait_for_timeout(300); ok('longe' in await T('#cc-s') and 'sozinha' in await T('#cc-s'),'pulseira longe: '+await T('#cc-s')); await E('S.volta()'); await g.wait_for_function('()=>M.pronta'); await g.wait_for_timeout(500)
    await E(f"ANDA({a}+1300,()=>kv('cochilo').st==='tocou')"); await g.wait_for_timeout(300); ok('Hora de levantar' in await T('#cc-t') and await E('S.tocou.length')==1,'vibrou'); await foto(g,f'{modo}-4-levantar'); await g.click('nav [data-v=hoje]'); ok('Hora de levantar' in await T('#recado'),'Hoje também diz'); await g.click('#recado [data-v=cochilo]')
    await g.click('#cc-fim'); await g.wait_for_function(f'()=>S.alarme()==={w}'); await g.wait_for_timeout(200); ok('Você dormiu' in await T('#cc-t') and not await E("Object.keys(avisos).some(k=>k.startsWith('cochilo'))"),'terminou: o despertador da manhã está de volta e os avisos saíram. '+await T('#cc-t'))
    await E("ANDA(Date.now()/1000+700)"); await E('M.ops.sync()'); await g.wait_for_function("()=>!kv('cochilos')[0].ab"); await g.wait_for_timeout(500); r=await E("kv('cochilos')[0]"); ok(9<=r['min']<=11 and str(r['min'])+' min' in await T('#cc-t') and 'desta noite' in await T('#cc-s'),'resumo: '+(await T('#cc-t'))+' '+(await T('#cc-s'))); ok((await T('#cc-b .nums')).split()[0]=='9' and 'marcou sono' in await T('#cc-b'),'demorou 9 minutos para dormir, e diz quem percebeu'); await foto(g,f'{modo}-5-resumo')
    await g.click('#cc-ok'); ok('Seus cochilos' in await T('#cc-l') and str(r['min']) in await T('#cc-l .v'),'entra na lista'); await foto(g,f'{modo}-6-lista',True); await g.click('nav [data-v=hoje]'); await g.wait_for_timeout(200); ok(f"Cochilo às 14:09\n{r['min']} min" in await T('#acts') or 'Cochilo às 14:09' in await T('#acts'),'aparece no dia: '+(await T('#acts')).replace('\n',' ')); await foto(g,f'{modo}-7-hoje',True)
    # fonte pelo corpo, cancelar e apagar
    await abre(g); a=await E(deita+'(9)'); await g.click('#cc-ini'); await g.wait_for_selector('#cc-fim'); await E('ANDA(Date.now()/1000+120)'); await g.click('#cc-fim'); await g.wait_for_function(f'()=>S.alarme()==={w}'); await g.wait_for_function("()=>document.getElementById('cc-t').textContent==='Cochilo'"); ok('Cochilo'==await T('#cc-t'),'cancelar volta para a escolha e devolve o despertador')
    await g.click('[data-cox]'); ok('Apagar?' in await T('[data-cox]'),'apagar pede confirmação'); await g.click('[data-cox]'); await g.wait_for_timeout(400); ok(await g.locator('[data-cox]').count()==0,'apagou'); await g.click('nav [data-v=hoje]'); ok('Cochilo às' not in await T('#acts'),'e saiu do dia')
    # despertador que não voltou
    await abre(g); await g.click('#cc-ini'); await g.wait_for_selector('#cc-fim'); await E('S.cai()'); await g.wait_for_timeout(200); await g.click('#cc-fim'); await g.wait_for_timeout(300); ok('ainda não voltou' in await T('#v-cochilo'),'avisa que o despertador ainda não voltou'); await foto(g,f'{modo}-8-nao-voltou'); await g.click('nav [data-v=hoje]'); ok('ainda não voltou' in await T('#recado'),'e avisa em Hoje'); await E('S.volta()'); await g.wait_for_function(f'()=>S.alarme()==={w}'); await g.wait_for_timeout(500); ok('ainda não voltou' not in await T('#recado'),'chegou perto: o despertador voltou e o aviso saiu')
    await abre(g); await E('S.o.surda=1'); await g.click('#cc-ini'); await g.wait_for_function("()=>/não confirmou/.test((document.getElementById('cc-x')||{}).textContent)",timeout=40000); ok(await E("!kv('cochilo')"),'pulseira não confirma: não começa e explica'); await foto(g,f'{modo}-9-nao-confirmou')
    ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: nenhum erro de tela '+str(g.er)); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w,h,m)
        async def ve(t):
            await g.wait_for_timeout(1500 if LUZ else 350); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        await abre(g); await ve('escolha'); ok(not g.er and (pag=='1')!=(await g.is_visible('#a-sono')),f'{nome} {modo}: a noite fica à esquerda quando cabem duas páginas {g.er}')
        a=await g.evaluate(deita+'(9)'); await g.click('#cc-ini'); await g.wait_for_selector('#cc-fim'); await ve('deitado'); await g.evaluate(f"ANDA({a}+900,()=>kv('cochilo').st==='dorme')"); await ve('dormindo'); await g.evaluate(f"ANDA({a}+1300,()=>kv('cochilo').st==='tocou')"); await ve('levantar'); await g.click('#cc-fim'); await ve('resumo'); await g.click('#cc-ok'); await ve('lista'); await g.evaluate("gdmNative({k:'abre',v:'sono'})"); await ve('sono'); await g.evaluate("gdmNative({k:'abre',v:'hoje'})"); await ve('hoje'); ok(not g.er,f'{nome} {modo}: sem erro {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'cochilo cabe em todas as posições ({len(P)} problemas)')
    c,g=await nova(b,'dark',466,678,POS['fechado'][2]); await abre(g); await g.evaluate(deita+'(9)'); await g.click('#cc-ini'); await g.wait_for_selector('#cc-fim')
    for p in ('aberto','em-pe','mesa','fechado'): await poe(g,p); ok('Pode fechar' in await g.inner_text('#cc-t') and await g.is_visible('#cc-fim'),f'cochilo continua ao abrir e fechar: {p}')
    ok(not g.er,'nenhum erro ao abrir e fechar '+str(g.er)); await c.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE')
        if q!='duo': await asyncio.gather(comum(b,'dark'),comum(b,'light'))
        if q!='comum': await duo(b)
        print(n,'verificações'); await b.close()
if __name__=='__main__': asyncio.run(main())
