# O texto se lê sobre a cena? Desenha as telas com luz de verdade (WebGL), tira a foto com e sem o texto e mede o contraste de cada texto no pior ponto do fundo.
# A foto só sai depois que uma cena termina de dar lugar à outra: com a máquina cheia ela pegava as duas misturadas.
# Também confere que a hora muda só a luz, nunca a nota. Uso: python3 testes_luz.py pasta. METADE=0 ou METADE=1 roda só metade, para dividir o tempo; METADE=2/8 roda um oitavo. LADO=1 abre uma tela por vez, para máquina lenta.
import asyncio,sys,os,json,io
from testes_tela import MOTOR,POS,U
from playwright.async_api import async_playwright
from PIL import Image
P=dict(POS); P['comum']=(393,852,{'k':'espaco','w':393,'h':852,'t':59,'r':0,'b':34,'l':0},'1','baixo')
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars']
L=lambda c: sum(k*((v/255/12.92) if v/255<=.03928 else ((v/255+.055)/1.055)**2.4) for k,v in zip((.2126,.7152,.0722),c))
C=lambda p,q: (max(L(p),L(q))+.05)/(min(L(p),L(q))+.05)
JS="""()=>{const o=[],w=document.createTreeWalker(document.querySelector('main'),4);while(w.nextNode()){const t=w.currentNode,p=t.parentElement;if(!t.data.trim()||!p.getClientRects().length||!p.closest('.c1,.ceu,[data-pag="1"] .seg[data-seg],[data-pag="1"] #demo,[data-pag="1"] .fer>:is(.volta,.topo,.painel,.cheia,.per,h1,#e-txt,.nums)')||p.closest('.forte,select,[aria-pressed=true].bt,.cons'))continue;const g=document.createRange();g.selectNodeContents(t);const r=g.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight||r.width<2)continue;const s=getComputedStyle(p);o.push([t.data.trim().slice(0,30),r.left,r.top,r.right,r.bottom,s.color||'',p.closest('svg')?s.fill:'',parseFloat(s.fontSize)])}return o}"""
LIMPA='main *{color:transparent!important;fill:transparent!important;stroke:transparent!important;text-shadow:none!important}main .bt,nav,main i,main em{visibility:hidden!important}'
F=sys.argv[1] if len(sys.argv)>1 else '/tmp/luz'; n=0
def ok(c,t):
    global n
    if not c: print('FALHOU:',t,flush=True); sys.exit(1)
    n+=1; print('ok',t,flush=True)
async def main():
    os.makedirs(F,exist_ok=True); itens=[]; erros=[]; notas=set(); semluz=0
    async with async_playwright() as p:
        b=await p.chromium.launch(args=A); fila=asyncio.Semaphore(int(os.environ.get('LADO') or 4))
        async def uma(pos,h,modo,nota,cor):
          nonlocal semluz
          async with fila:
            w,hh,md,_,_=P[pos]; c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':hh},locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); g.on('pageerror',lambda e:erros.append(str(e)))
            ac=nota=='?'; await g.add_init_script(('window.ACORDOU=true;window.GDM_ABA="hoje";' if ac else '')+f'window.GDM_LUZ=1;localStorage.setItem("gdm-tema",JSON.stringify(["{cor}","auto"]));window.GDM_HORA={h};window.MEDIDAS={json.dumps(md)};'+MOTOR); await g.goto(U); await g.wait_for_timeout(500); semluz+=await g.evaluate("+('semluz' in document.documentElement.dataset)")
            if ac: nota=None; await g.evaluate('S.volta()'); await g.wait_for_selector('#ac-hoje button',timeout=60000) # a pergunta da manhã, em Hoje e em Sono
            if nota is not None and pos=='comum': notas.add(await g.inner_text('#m-main'))
            for t in ['hoje','sono'] if ac else ['hoje'] if nota is not None else ['sono','vivo','corpo','puls','temp','press','check','resp','snap','ecg','copia','corrida','agenda','cochilo','semana','ativ']:
                if t=='ativ': await g.evaluate('GDMSimulaAtiv(SIMH,Pulse,M,S.o)'); await g.evaluate('S.volta()'); await g.wait_for_function("()=>kv('ativ')&&kv('ativ').l.some(x=>Date.now()/1000-x.t1<7200)&&M.step.hist.s==='ok'",timeout=90000); await g.wait_for_timeout(700); await g.evaluate("gdmNative({k:'abre',v:'hoje'})"); await g.click('#recado [data-at]'); await g.wait_for_selector('#at-g path',state='attached',timeout=60000)
                else: await g.evaluate("v=>gdmNative({k:'abre',v})",t)
                if nota is not None: await g.evaluate("n=>GDM_NOTA(n)",nota)
                await g.wait_for_timeout(1300); await g.wait_for_function("()=>{const c=[...document.querySelectorAll('#cena canvas')];return c.some(e=>e.className==='on')&&c.every(e=>getComputedStyle(e).opacity===(e.className==='on'?'1':'0'))}",timeout=30000); T=await g.evaluate(JS); await g.add_style_tag(content=LIMPA); await g.wait_for_timeout(120)
                I=Image.open(io.BytesIO(await g.screenshot())).convert('RGB'); await g.evaluate("document.head.lastElementChild.remove()")
                for s,x0,y0,x1,y1,cr,fl,fs in T:
                    q=(y1-y0)*(.24 if fs>60 else .16); y0+=q; y1-=q; v=[float(z) for z in (fl or cr).split('(')[1][:-1].split(',')]; a=v[3] if len(v)>3 else 1.
                    r=I.crop((max(0,int(x0)),int(y0),min(w,int(x1)+1),int(y1)+1)).resize((max(1,int((x1-x0)/4)),max(1,int((y1-y0)/4))),Image.BOX).tobytes(); px=set(zip(r[::3],r[1::3],r[2::3]))
                    itens.append((round(min(C([z*a+q*(1-a) for z,q in zip(v,x)],x) for x in px),2),fs,pos,h,modo,t,nota,cor,s))
            await c.close()
        J=[(q,h,'dark',v,'ameixa') for q in('comum','aberto','em-pe') for h in(7,13,17) for v in(20,60,95)]+[('fechado',13,'light',v,cor) for v in(20,95) for cor in('papaia','gelo','carbono')]+[(q,13,'light',None,'ameixa') for q in('comum','fechado','aberto')]+[(q,h,m,'?','ameixa') for q in('comum','fechado','aberto','em-pe') for h,m in((7,'dark'),(12,'light'))]
        pouco='/' in os.environ.get('METADE','')
        if os.environ.get('METADE'): k,_,z=os.environ['METADE'].partition('/'); J=J[int(k)::int(z or 2)]
        await asyncio.gather(*[uma(*j) for j in J]); await b.close()
    ok(not erros,f'nenhum erro {erros[:3]}'); ok(not semluz,'a cena é desenhada com luz de verdade'); ok(len(notas)==1 or (pouco and not notas),'a mesma nota de manhã, à tarde e à noite')
    ruins=sorted(x for x in itens if x[0]<(3 if x[1]>=24 else 4.5))
    for x in ruins[:40]: print(x)
    ok(len(itens)>(0 if pouco else 200) and not ruins,f'{len(itens)} textos se leem sobre a cena ({len(ruins)} abaixo do limite)'); print(n,'verificações')
if __name__=='__main__': asyncio.run(main())
