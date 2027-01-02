# Histórico parado na tela: a linha em Hoje, a folha com o que fazer, a aba Pulseira e a reserva do batimento ao vivo. Motor de verdade, pulseira simulada, dados INVENTADOS.
# Uso: python3 roda_aqui.py testes_parado.py [pasta das fotos]. PARTE=comum|duo roda só um pedaço. LUZ=1 desenha a cena de verdade (mais lento, para as fotos).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from testes_cochilo import ARGS, LUZ
from testes_tela import POS, CONFERE
import testes_acordou as A
F=(sys.argv[1] if len(sys.argv)>1 else '/tmp/telas')+'/parado'; os.makedirs(F,exist_ok=True); n=0
def ok(c,m):
    global n
    if not c: raise AssertionError('FALHOU: '+m)
    n+=1; print('ok',m,flush=True)
um=lambda t: ' | '.join(x for x in t.split('\n') if x.strip())
limpa=lambda t: all(x not in t for x in ('undefined','NaN','null','Infinity'))
PARA="""async(x)=>{GDMSimulaParado(SIMH,Pulse,M,S.o,x.h??3);if(x.pa)M.poePa({...kv('parado'),...x.pa},x.semR?[]:await M.ops.paCurva());await M.ops.sync()}"""
async def nova(b,modo='dark',para=True,**k):
    k.setdefault('passado',14); c,g=await A.nova(b,modo,pergunta=False,**k)
    if para: await g.evaluate(PARA,para if isinstance(para,dict) else {}); await g.wait_for_timeout(500)
    return c,g
async def foto(g,nome,tudo=False):
    await g.wait_for_timeout(1500 if LUZ else 300); ok(await g.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{nome}: cabe na largura'); await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
async def comum(b,modo):
    c,g=await nova(b,modo,False); T=lambda s: g.inner_text(s); E=lambda s,*a: g.evaluate(s,*a)
    ok('Histórico' not in await T('#recado') and not await g.is_visible('#pa-b'),f'{modo}: em dia, nada aparece'); g0=await E("JSON.stringify([...D].filter(x=>/^days/.test(x[0])).sort())")
    await g.click('nav [data-v=puls]'); ok('dados de' in await T('#p-est') and not await g.is_visible('#pa-b'),f'{modo}: Pulseira em dia: '+await T('#p-est')); await g.click('nav [data-v=hoje]')
    await E(PARA,{}); await g.wait_for_timeout(600); t=um(await T('#recado')); ok('Histórico parado desde as 0' in t and 'não entrega nada novo' in t and limpa(t),f'{modo}: Hoje: {t}'); await foto(g,f'{modo}-1-hoje'); await E("document.getElementById('recado').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-1-linha')
    await g.click('#recado button'); await g.wait_for_selector('.aberta #pa-ja'); await g.wait_for_timeout(350); t=um(await T('#fo')); ok(all(x in t for x in ('O último registro é de hoje às 0','nas últimas','não mandou nada novo','Bluetooth','carregador','14 dias','Não vira sono, nota nem carga','Use Começar')) and limpa(t),f'{modo}: a folha explica: {t}'); ok(not any(x in t.lower() for x in ('versão','firmware','whoop')),f'{modo}: não fala da versão da pulseira'); await foto(g,f'{modo}-2-folha'); await E("document.getElementById('folha').scrollTop=1e5"); await foto(g,f'{modo}-3-folha-fim')
    await g.click('#pa-csv'); await g.wait_for_timeout(200); q=await E("partes.at(-1)"); ok(q[0]=='gdm-pulse-reserva.csv' and q[1].startswith('horario;bpm\n') and len(q[1].split('\n'))>500,f'{modo}: planilha: '+repr(q[1][:60]))
    await E("document.getElementById('folha').scrollTop=0"); await g.click('#pa-ja'); await g.wait_for_function("()=>/Ainda nada novo/.test(document.getElementById('pa-t').textContent)"); ok(True,f'{modo}: buscar sem nada novo: '+await T('#pa-t')); await foto(g,f'{modo}-4-nada')
    await g.keyboard.press('Escape'); await g.wait_for_timeout(300); await g.click('nav [data-v=puls]'); await g.wait_for_timeout(300); t=await T('#p-est'); ok('sem histórico desde as 0' in t,f'{modo}: Pulseira: {t}'); ok('Parado desde as' in await E("document.getElementById('passos').textContent"),f'{modo}: e em Conexão também'); await foto(g,f'{modo}-5-pulseira'); await g.click('#pa-b'); await g.wait_for_selector('.aberta #pa-ja')
    ok(await E("JSON.stringify([...D].filter(x=>/^days/.test(x[0])).sort())")!='' ,f'{modo}: dias lidos'); await E("S.o.corrida={t0:0,t1:0,sem:[S.o.trancou,S.o.trancou+2*3600]};S.o.trancou=0"); await g.click('#pa-ja'); await g.wait_for_function("()=>/Voltou a chegar/.test((document.getElementById('pa-t')||{}).textContent)",timeout=60000); ok(True,f'{modo}: '+await T('#pa-t')); await foto(g,f'{modo}-6-voltou'); await g.keyboard.press('Escape'); await g.wait_for_timeout(400)
    ok(not await g.is_visible('#pa-b') and 'dados de' in await T('#p-est'),f'{modo}: o aviso some sozinho na Pulseira'); t=um(await T('#cop-s')); ok('Batimento de reserva' in t and 'que a pulseira não entregou' in t,f'{modo}: a reserva que sobrou fica em Seus dados: {t}'); await E("document.getElementById('cop-s').scrollIntoView({block:'center'})"); await foto(g,f'{modo}-7-reserva-linha'); await g.click('#cop-s [data-parado]'); await g.wait_for_selector('.aberta #pa-del'); await g.wait_for_timeout(300); t=um(await T('#fo')); ok('O histórico voltou a chegar' in t and limpa(t),f'{modo}: {t}'); await foto(g,f'{modo}-8-reserva'); await g.click('#pa-del'); ok('Apagar mesmo?' in await T('#pa-del'),f'{modo}: pede para confirmar'); await g.click('#pa-del'); await g.wait_for_timeout(500); ok('Batimento de reserva' not in await T('#cop-s') and not await E("kv('reserva')"),f'{modo}: apagou')
    await g.click('nav [data-v=hoje]'); await g.wait_for_timeout(300); ok('Histórico' not in await T('#recado'),f'{modo}: e em Hoje também sumiu'); ok(not g.er and not await E("feitos.some(x=>x[0]==='erro')"),f'{modo}: sem erro {g.er}'); await c.close(); del g0
async def casos(b):
    for nome,para,hoje,folha in (('disco',{'pa':{'como':'disco'}},['O iPhone não está gravando'],['falta de espaço','Armazenamento do iPhone']),('mudo',{'pa':{'como':'mudo'}},['Histórico parado'],['não respondeu']),('formato',{'pa':{'como':'outro'},'semR':1},['Histórico parado'],['formato que o app não lê']),('ontem',{'h':15},['Histórico parado desde ontem às'],['O último registro é de ontem às']),('dias',{'h':70},['Histórico parado desde '],['O último registro é de '])):
        # a conta de verdade trocaria o jeito no próximo pedido, então a pulseira sai de perto antes
        c,g=await nova(b,para=False); T=lambda s: g.inner_text(s); await g.evaluate("async(x)=>{GDMSimulaParado(SIMH,Pulse,M,S.o,x.h??3);S.cai();await new Promise(r=>setTimeout(r,50));if(x.pa)M.poePa({...kv('parado'),...x.pa},x.semR?[]:await M.ops.paCurva())}",para); await g.wait_for_timeout(500)
        t=um(await T('#recado')); ok(all(x in t for x in hoje) and limpa(t),f'{nome}: {t}'); await g.click('#recado button'); await g.wait_for_selector('.aberta #pa-ja'); await g.wait_for_timeout(300); t=um(await T('#fo')); ok(all(x in t for x in folha) and limpa(t) and await g.is_disabled('#pa-ja') and 'Chegue com a pulseira perto' in t,f'{nome}: folha: {t[:330]}'); ok(('Guardado ao vivo' in t)==(not para.get('semR')),f'{nome}: reserva só quando existe'); await foto(g,f'caso-{nome}'); await g.evaluate("document.getElementById('folha').scrollTop=1e5"); await foto(g,f'caso-{nome}-fim'); ok(not g.er,f'{nome}: sem erro {g.er}'); await c.close()
    # nunca chegou registro, e aviso do iPhone tocado depois de já ter voltado
    c,g=await nova(b,para=False); T=lambda s: g.inner_text(s); await g.evaluate("gdmNative({k:'abre',v:'parado'})"); await g.wait_for_timeout(900); t=um(await T('#fo')); ok('Histórico em dia' in t and 'voltou a entregar' in t and limpa(t),f'aviso tocado tarde: {t}'); await foto(g,'caso-em-dia'); await g.keyboard.press('Escape'); await g.evaluate("(S.cai(),M.poePa({n:9,t1:1,on:5,p:[[Date.now()/1000-8000,Date.now()/1000-100]],como:'vazio'}))"); await g.wait_for_timeout(400); t=um(await T('#recado')); ok('O histórico não chega' in t and limpa(t),f'sem nenhum registro: {t}'); await g.click('#recado button'); await g.wait_for_timeout(600); t=um(await T('#fo')); ok('Nenhum registro chegou até agora' in t and limpa(t),t[:200]); ok(not g.er,f'{g.er}'); await c.close()
    c,g=await nova(b,para=False,antes='window.GDM_ABA="parado"'); await g.evaluate(PARA,{}); await g.wait_for_selector('.aberta #pa-svg',timeout=20000); ok(True,'aberta pela lista de telas, como no simulador'); await c.close()
async def duo(b):
    P=[]; fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      async with fila:
        w,h,m,pag,_=POS[nome]; c,g=await nova(b,modo,passado=0,w=w,h=h,med=m)
        async def ve(t):
            await g.wait_for_timeout(1500 if LUZ else 300); await g.screenshot(path=f'{F}/{nome}-{modo}-{t}.png'); P.extend(f'{nome} {modo} {t}: {y}' for y in await g.evaluate(CONFERE,m))
        ok('Histórico parado' in await g.inner_text('#recado'),f'{nome} {modo}: linha em Hoje'); await ve('1-hoje'); await g.evaluate("document.getElementById('recado').scrollIntoView({block:'center'})"); await ve('2-linha'); await g.click('#recado button'); await g.wait_for_selector('.aberta #pa-svg'); await g.wait_for_timeout(300); await ve('3-folha'); await g.evaluate("document.getElementById('folha').scrollTop=1e5"); await ve('4-folha-fim'); await g.keyboard.press('Escape'); await g.wait_for_timeout(250); await g.evaluate("gdmNative({k:'abre',v:'puls'})"); await ve('5-pulseira'); ok(await g.is_visible('#pa-b') and not g.er,f'{nome} {modo} {g.er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS if 'sem-medidas' not in y]); print('\n'.join(P)); ok(not P,f'cabe em todas as posições ({len(P)} problemas)')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS); q=os.environ.get('PARTE'); T=q in (None,'','parado'); L=[*([comum(b,'dark'),comum(b,'light'),casos(b)] if T or q=='comum' else []),*([duo(b)] if T or q=='duo' else [])]; r=await asyncio.gather(*L,return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x,BaseException): print('PAROU:',repr(x)[:1500],*__import__('traceback').format_tb(x.__traceback__)[-2:],flush=True)
        if any(isinstance(x,BaseException) for x in r): sys.exit(1)
        print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
