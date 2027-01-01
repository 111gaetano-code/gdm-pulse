# Último café pela hora de deitar, e a hora do batimento mais baixo da noite. Motor de verdade, pulseira simulada, noites INVENTADAS.
# Uso: python3 roda_aqui.py testes_cafe.py [pasta das fotos]. PARTE=comum|duo roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_cochilo import ARGS, LUZ
from testes_tela import POS, CONFERE
import testes_acordou as A
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/cafe'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise AssertionError('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
# a noite de hoje com o ponto mais baixo em k (0 a 1 do sono), e q noites antes com ele em 0,42. cai: quanto o batimento desce
NOITES="""({k,q=14,cai=12,x={}})=>{const h=Pulse.isoDe(new Date()),faz=(d,k,c)=>{const n=Math.round((d.end-d.start)/60);return{...d,rhr:49,curve:[...Array(n)].map((_,i)=>[d.start+i*60,Math.round(50+c*Math.min(1,Math.abs(i/n-k)*2.2)+Math.sin(i/9)*1.2*(Math.abs(i/n-k)>.04)),i%131>126?0:1,i%131>126?0:[1,1,2,1,3][Math.floor(i/22)%5]])}};for(const k of[...D.keys()])if(k.startsWith('days/')&&k!=='days/'+h)D.delete(k);const d=JSON.parse(D.get('days/'+h));D.set('days/'+h,JSON.stringify({...faz(d,k,cai),...x}));
 for(let i=1;i<=q;i++){const a=Pulse.daysAgo(h,i);D.set('days/'+a,JSON.stringify({...faz({...d,date:a,start:d.start-i*86400+i%4*600,end:d.end-i*86400,load:30},.42+(i%5-2)*.03,12),vista:1}))}gdmNative({k:'restaurou'})}"""
CFG="""(c)=>{D.set('kv/cfg',JSON.stringify({...kv('cfg'),...c}));gdmNative({k:'restaurou'})}"""
AG=lambda h: {'need':480,'agenda':[{'id':1,'dias':[0,1,2,3,4,5,6],'h':h*60,'on':True}]}
async def nova(b,modo='dark',**k):
    k.setdefault('passado',0); c,g=await A.nova(b,modo,pergunta=False,**k); await g.evaluate(CFG,AG(7)); await g.evaluate(NOITES,{'k':.85}); await g.wait_for_timeout(500); return c,g
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 300); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
VAI="(h)=>{const d=new Date();d.setHours(Math.floor(h),Math.round(h%1*60),0,0);VAI(d.getTime()/1000);gdmNative({k:'dias'})}"
async def comum(b,modo):
    c,g=await nova(b,modo); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a); HM=await E("(()=>{const k=Pulse.cafe(kv('cfg'),[...D].filter(x=>x[0].startsWith('days/')).map(x=>JSON.parse(x[1])),Pulse.diaDaNoite(Date.now()/1000)),f=t=>new Date(t*1000).toTimeString().slice(0,5);return{ate:f(k.ate),bed:f(k.bed),forte:f(k.forte),prova:f(k.prova)}})()")
    t=await T('#cafe-l'); ok('Último café' in t and 'até '+HM['ate'] in t and HM['bed'] in t,f'{modo}: Hoje mostra a linha: '+t.replace('\n',' | ')); ok(HM['ate']=='13:30' or HM['ate'][:2] in ('12','13','14'),f'{modo}: {HM}'); await foto(g,f'{modo}-1-hoje'); await E("document.getElementById('cafe-l').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-1-linha')
    await g.click('#cafe-l button'); await g.wait_for_timeout(350); t=await T('#fo'); ok(all(x in t for x in (HM['ate'],HM['bed'],HM['forte'],HM['prova'],'24 estudos','limite folgado')) and 'undefined' not in t and 'NaN' not in t,f'{modo}: a folha explica'); await foto(g,f'{modo}-2-folha-cafe'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    await g.click('#sem7 button >> nth=4'); await g.wait_for_timeout(150); ok(not await g.is_visible('#cafe-l'),f'{modo}: em outro dia a linha não aparece'); await g.click('#sem7 button >> nth=6'); await g.wait_for_timeout(150); ok(await g.is_visible('#cafe-l'),f'{modo}: voltando para hoje ela volta')
    # Noite
    await g.click('nav [data-v=sono]'); await g.wait_for_timeout(400); t=await T('#fu'); m=await g.text_content('#s-rid'); hora=t.split('às ')[1][:5]; ok('mais tarde que o seu costume' in t and '49 bpm' in t and hora in m and '49 bpm' in m,f'{modo}: Noite: {t!r} e na montanha {m!r}'.replace('\\n',' | ')); ok(await E("document.querySelectorAll('#s-svg circle.fu').length")==1,f'{modo}: o ponto está no gráfico'); await foto(g,f'{modo}-3-noite'); await E("document.getElementById('p-bat').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-4-grafico')
    await g.click('#fu button'); await g.wait_for_timeout(350); t=await T('#fo'); ok(hora in t and 'Não é diagnóstico' in t and '599 universitários' in t and 'Bebida e treino forte' in t and 'undefined' not in t,f'{modo}: a folha da hora mais baixa'); await foto(g,f'{modo}-5-folha-baixo'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    await E("(D.set('kv/diary',JSON.stringify({[Pulse.daysAgo(Pulse.isoDe(new Date()),1)]:{alcool:2,treino:3,tarde:1,cafe:1,feito:1}})),gdmNative({k:'restaurou'}))"); await g.wait_for_timeout(400); await g.click('#fu button'); await g.wait_for_timeout(300); t=await T('#fo'); ok('Na véspera você marcou: 2 doses, treino pesado, jantar tarde.' in t,f'{modo}: cita só o que ele marcou na véspera'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    # Agenda
    await E("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(300); t=await T('#ag-plano'); ok('Último café' in t and 'até '+HM['ate'] in t,f'{modo}: Agenda mostra o limite'); await foto(g,f'{modo}-6-agenda'); await g.click('#ag-plano [data-cafe]'); await g.wait_for_timeout(300); ok('Último café até' in await T('#fo'),f'{modo}: e abre a mesma folha'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300)
    # a pergunta da noite usa o limite do dia, e guarda a hora junto
    await g.click('nav [data-v=hoje]'); await E(VAI,21.2); await g.wait_for_timeout(500); ok(not await g.is_visible('#cafe-l'),f'{modo}: passou do limite, a linha sai de Hoje'); await E("gdmNative({k:'abre',v:'agenda'})"); await g.wait_for_timeout(300); ok('foi até '+HM['ate'] in await T('#ag-plano'),f'{modo}: na Agenda continua, no passado')
    await E("gdmNative({k:'abre',v:'check'})"); await g.wait_for_timeout(300)
    for _ in range(12):
        if 'Café' in await T('#v-check h1'): break
        await g.click('#v-check [data-cko] >> nth=0'); await g.wait_for_timeout(260)
    t=await T('#v-check .per'); ok(f"depois das {HM['ate']}?" in t and HM['bed'] in t,f'{modo}: pergunta da noite: '+t.replace('\n',' | ')); await foto(g,f'{modo}-7-pergunta'); await g.click('#v-check [data-cko="1"]'); await g.wait_for_timeout(260)
    for _ in range(8):
        if await g.locator('#v-check [data-ck=fim]').count(): await g.click('#v-check [data-ck=fim]'); break
        await g.click('#v-check [data-cko] >> nth=0'); await g.wait_for_timeout(260)
    await g.wait_for_timeout(300); r=await E("kv('diary')[Pulse.isoDe(new Date())]"); h,mi=map(int,HM['ate'].split(':')); ok(r['cafe']==1 and r['cafeA']==h*60+mi,f'{modo}: guardou a resposta com o limite do dia {r}')
    # respostas antigas continuam falando das 14h, e as novas não mudam se a agenda mudar
    await E(CFG,AG(10)); await g.wait_for_timeout(300); await E("gdmNative({k:'abre',v:'hoje'})"); await g.wait_for_timeout(250); await E("document.querySelector('#v-hoje [data-check]').click()"); await g.wait_for_timeout(250)
    async def pergunta():
        for _ in range(12):
            if 'Café' in await T('#v-check h1'): return await T('#v-check .per')
            await g.click('#v-check [data-cko] >> nth=0'); await g.wait_for_timeout(260)
    t=await pergunta(); ok('depois das '+HM['ate'] in t,f'{modo}: mudou o despertador, a pergunta já respondida continua com a hora dela'); await E("(()=>{const q=kv('diary'),h=Pulse.isoDe(new Date());delete q[h].cafeA;D.set('kv/diary',JSON.stringify(q));gdmNative({k:'restaurou'})})()"); await g.wait_for_timeout(300); await E("gdmNative({k:'abre',v:'hoje'})"); await g.wait_for_timeout(250); await E("document.querySelector('#v-hoje [data-check]').click()"); await g.wait_for_timeout(250); ok('depois das 14h' in await pergunta(),f'{modo}: resposta antiga continua sendo sobre as 14h')
    ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: sem erro {g.er}'); ok(not [k for k in await E('Object.keys(avisos)') if 'cafe' in k],f'{modo}: nenhum aviso novo no iPhone'); await c.close()
async def casos(b):
    c,g=await nova(b); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a); await g.click('nav [data-v=sono]')
    for nome,o,t in (('cedo',{'k':.05},'mais cedo que o seu costume'),('igual',{'k':.43},'perto do seu costume'),('largo',{'k':.43,'cai':0},'em vários momentos da noite'),('aprendendo',{'k':.6,'q':3},'Com 7 noites eu comparo'),('pedaco',{'k':.6,'x':{'parc':1}},'A noite não veio inteira')):
        await E(NOITES,o); await g.wait_for_timeout(450); x=await T('#fu'); ok(t in x and 'undefined' not in x,f'{nome}: '+x.replace('\n',' | ')); await E("document.getElementById('p-bat').scrollIntoView({block:'center'})"); await foto(g,f'caso-{nome}'); await g.click('#fu button'); await g.wait_for_timeout(300); y=await T('#fo'); ok('NaN' not in y and 'undefined' not in y and 'Não é diagnóstico' in y and 'Bebida' not in y,f'{nome}: folha'); await g.keyboard.press('Escape'); await g.wait_for_timeout(250)
    # noite trazida sem curva, noite que não fechou
    await E("(()=>{const h=Pulse.isoDe(new Date()),d=JSON.parse(D.get('days/'+h));delete d.curve;D.set('days/'+h,JSON.stringify(d));gdmNative({k:'restaurou'})})()"); await g.wait_for_timeout(400); ok(not await g.is_visible('#fu') and not g.er,f'noite sem os batimentos guardados: sem linha e sem erro {g.er}'); await c.close()
    # sem despertador e sem noites: nada de inventar; com noites, o costume
    c,g=await nova(b); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a); await E(CFG,{'agenda':[]}); await g.wait_for_timeout(400); await g.click('#cafe-l button'); await g.wait_for_timeout(300); ok('pelo horário em que costuma acordar' in await T('#fo'),'sem despertador: vale o costume, e a folha diz'); await g.keyboard.press('Escape'); await E("(()=>{for(const k of[...D.keys()])if(k.startsWith('days/'))D.delete(k);gdmNative({k:'restaurou'})})()"); await g.wait_for_timeout(400); ok(not await g.is_visible('#cafe-l') and not g.er,f'sem nada: a linha não aparece {g.er}')
    await E("gdmNative({k:'abre',v:'check'})"); await g.wait_for_timeout(250)
    for _ in range(12):
        if 'Café' in await T('#v-check h1'): break
        await g.click('#v-check [data-cko] >> nth=0'); await g.wait_for_timeout(260)
    ok('depois das 14h' in await T('#v-check .per'),'sem plano nenhum: a pergunta continua das 14h'); await c.close()
    # deitar depois da meia-noite, e madrugada
    c,g=await nova(b); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a); await E(CFG,AG(11)); await g.wait_for_timeout(300); t=await T('#cafe-l'); ok('17:' in t or '18:' in t or '16:' in t,'deitar de madrugada: '+t.replace('\n',' | ')); await foto(g,'caso-madrugada'); await E("(()=>{const d=new Date();d.setDate(d.getDate()+1);d.setHours(0,40,0,0);VAI(d.getTime()/1000);gdmNative({k:'dias'})})()"); await g.wait_for_timeout(500); ok(not await g.is_visible('#cafe-l') and not g.er,f'00:40, antes de deitar: o limite de ontem já passou, sem linha {g.er}'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,w=w,h=h,med=m)
        async def ve(t):
            await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        ok(await g.is_visible('#cafe-l'),f'{nome} {modo}: linha do café'); await ve('1-hoje'); await g.click('#cafe-l button'); await g.wait_for_timeout(300); await ve('2-folha'); await g.keyboard.press('Escape'); await g.wait_for_timeout(250); await g.click('nav [data-v=sono]'); await ve('3-noite'); await g.evaluate("document.getElementById('fu').scrollIntoView({block:'center'})"); await ve('4-linha'); await g.click('#fu button'); await g.wait_for_timeout(300); await ve('5-folha'); await g.keyboard.press('Escape'); await g.wait_for_timeout(250); await g.evaluate("gdmNative({k:'abre',v:'agenda'})"); await ve('6-agenda'); ok(not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'cabe em todas as posições ({len(P)} problemas)')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); r=await asyncio.gather(*([comum(b,'dark'),comum(b,'light'),casos(b)] if q in (None,'','comum','cafe') else []),*([duo(b)] if q in (None,'','duo','cafe') else []),return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
