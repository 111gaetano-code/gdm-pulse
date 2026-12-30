# Usa o app como no iPhone: tela de verdade, motor de verdade, pulseira simulada. Uso: python3 testes_tela.py [pasta das fotos]
import asyncio, http.server, threading, functools, sys, os
from playwright.async_api import async_playwright
R=os.path.dirname(os.path.abspath(__file__)); F=sys.argv[1] if len(sys.argv)>1 else '/tmp/telas'; os.makedirs(F,exist_ok=True); W=R+'/ios/web/'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=R)); threading.Thread(target=srv.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{srv.server_port}/index.html'
PONTE='''
(() => { const D = new Map(JSON.parse(sessionStorage.getItem('D') || '[]')), resp = {}; let M = null, S = null, ci = 0; window.partes = []; window.feitos = []; window.avisos = {}; window.D = D;
 const H = { load: (s, k) => D.get(s + '/' + k), save: (s, k, v) => { D.set(s + '/' + k, v); return true; }, keys: s => JSON.stringify([...D.keys()].filter(x => x.startsWith(s + '/') && D.get(x) !== '').map(x => x.slice(s.length + 1))), loadB64: (s, k) => D.get(s + '/' + k) || null, saveB64: (s, k, v) => { D.set(s + '/' + k, v); return true; }, append: (s, k, v) => { D.set(s + '/' + k, btoa(atob(D.get(s + '/' + k) || '') + atob(v))); return true; }, emit: x => setTimeout(() => window.gdmNative && gdmNative(JSON.parse(x)), 0), log() { }, notify: (i, ...a) => { avisos[i] = a; }, unnotify: i => { delete avisos[i]; }, busy() { }, reply: (id, r, e) => { const p = resp[id]; if (!p) return; delete resp[id]; e ? p[1](new Error(e)) : p[0](r); } };
 const liga = () => { if (!M) { M = GDMMotor(H, Pulse); S = GDMSimula(H, Pulse, M, { passo: 150 }); window.M = M; window.S = S; } };
 window.webkit = { messageHandlers: { gdm: { postMessage: async t => { liga(); const [op, ...a] = JSON.parse(t); if (['toque', 'certo', 'fundo', 'awake', 'desenhou', 'erro'].includes(op)) { feitos.push([op, ...a]); return null; } if (op === 'get') return D.get(a[0] + '/' + a[1]) || null; if (op === 'put') { D.set(a[0] + '/' + a[1], a[2]); return null; } if (op === 'getB64') return D.get('hours/' + a[0]) || null; if (op === 'putB64') { D.set('hours/' + a[0], a[1]); return null; } if (op === 'del') { D.delete(a[0] + '/' + a[1]); return null; } if (op === 'keys') return H.keys(a[0]); if (op === 'all') return '[' + JSON.parse(H.keys(a[0])).map(k => D.get(a[0] + '/' + k)).join(',') + ']'; if (op === 'medidas') return window.MEDIDAS ? JSON.stringify(window.MEDIDAS) : null; if (op === 'pronta') { M.call(0, 'visivel', '[true]'); return window.ABRIR ? JSON.stringify(window.ABRIR) : null; } if (op === 'share') { partes.push([a[0], a[1]]); return null; } if (op === 'cmd') { const id = ++ci; return new Promise((o, n) => { resp[id] = [o, n]; M.call(id, a[0], JSON.stringify(a.slice(1))); }); } throw new Error('op ' + op); } } } }; window.salva = () => sessionStorage.setItem('D', JSON.stringify([...D])); window.kv = k => JSON.parse(D.get('kv/' + k) || 'null'); })();'''
n=0
def ok(c,m):
    global n
    if not c: raise SystemExit('FALHOU: '+m)
    n+=1; print('ok',m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); c=await b.new_context(color_scheme='dark',viewport={'width':393,'height':852},device_scale_factor=2,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda m:m.type=='error' and er.append(m.text))
    async def foto(nome,tudo=True):
        await g.wait_for_timeout(700); ov=await g.evaluate('document.documentElement.scrollWidth'); ok(ov<=393,f'{nome} cabe na largura ({ov})') if ov>393 else None
        if tudo: await g.evaluate("document.querySelector('nav').style.display='none'")
        await g.screenshot(path=f'{F}/{nome}.png',full_page=tudo)
        if tudo: await g.evaluate("document.querySelector('nav').style.display=''")
    nav=lambda v: g.click(f'nav [data-v={v}]'); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s)
    await g.add_init_script('window.GDM_TETO=200;window.GDM_SNAP=4;window.GDM_RESP=.02;window.GDM_TEMP=400;'+open(W+'motor.js').read()+open(W+'simula.js').read()+PONTE)
    await g.goto(U); await g.wait_for_timeout(600); ok(await g.is_visible('#demo'),'abre com exemplo antes de conectar'); ok(await g.evaluate("feitos.some(x=>x[0]==='desenhou')"),'avisa o iPhone que a tela foi desenhada')
    await nav('puls'); await foto('puls0'); await g.click('#con'); await g.wait_for_function("()=>/de dados, de/.test(document.getElementById('passos').textContent)",timeout=60000); await g.wait_for_timeout(1500)
    ok('Conectada' in await T('#p-nome') and not await g.is_visible('#con'),'conecta e sincroniza'); await E('S.encaixa(57)'); await g.wait_for_timeout(500); ok(await T('#n-pack')=='57%' and await T('#n-bat')=='73%','bateria da pulseira e do carregador'); await foto('puls')
    await nav('hoje'); await g.wait_for_timeout(500); ok(not await g.is_visible('#demo'),'sai do exemplo'); ok(' ' not in (await T('#ag-hr')).replace('bpm','') and '°C' in await T('#ag-t'),'batimento e pele ao vivo em Hoje: '+(await T('#agora')).replace('\n',' ')); await foto('hoje')
    # pergunta da noite
    await g.click('#v-hoje [data-check]'); await foto('check1',False); dn=await E('Pulse.diaDaNoite(Date.now()/1000)')
    for q in ('[data-cko="2"]','[data-cko="21"]','[data-cko="3"]','[data-cko="kart"]','[data-cko="1"]','[data-cko="0"]','[data-cko="1"]','[data-cko="2"]'): await g.click('#v-check '+q); await g.wait_for_timeout(260)
    await g.click('[data-ckm=viagem]'); await foto('check2',False); await g.click('[data-ck=fim]'); await g.wait_for_timeout(300); D=(await E("kv('diary')"))[dn]; ok(D['alcool']==2 and D['alcoolH']==21 and D['treino']==3 and D['pesado']==1 and D['pista']==1 and D['cafe']==1 and D['tarde']==0 and D['tela']==1 and D['tenso']==1 and D['viagem']==1 and D['feito']>0,'pergunta da noite arquiva tudo: '+str(D)); await foto('check3'); await g.click('#v-check [data-v=hoje]'); ok('2 doses' in await T('#h-noite'),'Hoje mostra o dia arquivado')
    # agenda
    await nav('sono'); await foto('sono'); await g.click('[data-s=agenda]'); await foto('agenda0'); await g.click('[data-rot=novo]'); await g.fill('#fr-h','06:30'); await g.wait_for_timeout(400); await foto('rotina',False); await g.click('#fr-ok'); await g.wait_for_timeout(900); C=await E("kv('cfg')"); ok(C['agenda'][0]['h']==390 and C['agenda'][0]['dias']==[1,2,3,4,5] and C['despertar'] is True,'cria a rotina'); w=await E("Pulse.nextWake(kv('cfg'),Date.now()/1000).ts"); await g.wait_for_function('()=>S.alarme()'); ok(await E('S.alarme()')==w,'pulseira armada sozinha no horário certo'); await g.wait_for_timeout(200)
    await g.click('#ag-novo'); await g.fill('#fr-h','09:00'); await g.click('#fr-ok'); await g.wait_for_timeout(500); ok(len((await E("kv('cfg')"))['agenda'])==2,'segundo horário para o fim de semana'); ok(any(k.startswith('deitar') for k in await E('Object.keys(avisos)')) and any(k.startswith('acordar') for k in await E('Object.keys(avisos)')),'avisos da noite marcados'); await foto('agenda')
    await g.click('#ag-so'); await g.fill('#fu-h','05:15'); await foto('uma',False); await g.click('#fu-ok'); await g.wait_for_timeout(700); u=await E("kv('cfg').umavez"); ok(u['h']==315,'ajuste só desta noite'); ok('05:15' in await T('#ag-plano') ,'plano usa o ajuste'); await g.click('#ag-so'); await g.click('#fu-no'); await g.wait_for_timeout(400); ok(await E("kv('cfg').umavez")is None,'volta à rotina'); await g.click('[data-meta=minimo]'); await g.wait_for_timeout(300); ok(await E("kv('cfg').meta")=='minimo','meta da noite'); await g.click('[data-meta=completo]'); await g.uncheck('#a-desp'); await g.wait_for_timeout(500); ok(await E('S.alarme()')is None,'desligar desarma a pulseira'); await g.click('[data-s=historico]'); await foto('hist')
    # treino
    await nav('vivo'); await g.wait_for_timeout(500); await foto('vivo'); await g.fill('#c-teto','70'); await g.dispatch_event('#c-teto','change'); await g.click('[data-tipo=Kart]'); await g.click('#ini'); await g.wait_for_timeout(1200); await g.click('#marca'); await E('S.toque()'); await g.wait_for_timeout(500); await foto('sessao'); ok(await E('S.buz.length')>0,'vibra acima do limite'); await E('S.cai()'); await g.wait_for_function("()=>document.getElementById('m-vivo').textContent.includes('Sem batimento')",timeout=5000); ok('Sem batimento' in await T('#m-vivo'),'queda de sinal aparece'); await g.wait_for_timeout(1500); await E('S.volta()'); await g.wait_for_function('()=>M.pronta'); await g.wait_for_timeout(600); await g.click('#ini'); await g.wait_for_timeout(500); await g.click('[data-s=sessoes]'); ok('Kart' in await T('#sessoes'),'sessão guardada'); await foto('sessoes'); await g.click('[data-seg=vivo] [data-s=carga]'); await foto('carga')
    # saúde
    await nav('corpo'); await g.wait_for_timeout(300); await foto('medir'); await g.click('#medir [data-v=temp]'); await g.wait_for_function("()=>document.querySelectorAll('#tp-g path').length>3",timeout=20000); t0=await T('#tp-s'); ok('agora' in t0,'temperatura ao vivo: '+(await T('#tp-n')).replace('\n','')+' '+t0); await foto('temp'); await g.click('[data-tph="3"]'); await g.click('#v-temp .volta')
    await g.click('#medir [data-v=press]'); await foto('press0'); await g.click('#pr-ok'); ok('Preencha' in await T('#pr-t'),'pressão não guarda vazia'); await g.fill('#pr-s','118'); await g.fill('#pr-d','76'); await g.click('[data-pr="s,1"]'); await g.click('#pr-ok'); await g.wait_for_timeout(300); P1=await E("kv('press')"); ok(P1[0]['s']==119 and P1[0]['d']==76 and 'p' not in P1[0],'guarda pressão'); await g.fill('#pr-s','76'); await g.fill('#pr-d','118'); await g.click('#pr-ok'); ok('menor' in await T('#pr-t'),'recusa invertida'); await g.fill('#pr-s','184'); await g.fill('#pr-d','112'); await g.click('#pr-ok'); await g.wait_for_timeout(300); ok('192' in await T('#v-press .painel'),'pressão muito alta orienta'); await foto('press'); await g.click('[data-prx] >> nth=0'); await g.click('[data-prx] >> nth=0'); await g.wait_for_timeout(200); ok(len(await E("kv('press')"))==1,'apaga com confirmação'); await g.click('#v-press .volta')
    await g.click('[data-s=habitos]'); await foto('habitos'); await g.click('[data-s=tendencia]'); await foto('tendencia'); await g.click('[data-s=medir]'); await g.click('#medir [data-v=snap]'); await g.click('#n1-ini'); await g.wait_for_timeout(4800); ok((await T('#n1-num')).isdigit(),'HRV de 1 minuto'); await foto('snap'); await g.click('#v-snap .volta'); await g.click('#medir [data-v=ecg]'); await g.click('#e-ini'); await g.wait_for_timeout(3800); ok('bpm' in await T('#e-res'),'ECG'); await foto('ecg'); await g.click('#v-ecg .volta'); await g.click('#medir [data-v=resp]'); await foto('resp'); await g.click('#v-resp .volta')
    # temas
    await nav('puls'); await g.click('[data-cor=azul]'); await g.click('[data-modo=claro]'); await g.wait_for_timeout(200); C=await E("kv('cfg')"); ok(C['cor']=='azul' and C['modo']=='claro' and await E("feitos.some(x=>x[0]==='fundo'&&x[3]==='claro')"),'tema guardado e avisado ao iPhone'); await foto('tema'); await nav('hoje'); await foto('hoje_azul_claro'); await nav('puls'); await g.click('[data-modo=auto]')
    await g.click('#bkp'); await g.click('#csv'); await g.wait_for_timeout(500); import json; J=json.loads((await E('partes'))[0][1]); ok(J['press'] and J['diary'] and J['cfg']['agenda'],'cópia leva pressão, respostas e rotina')
    await E("gdmNative({k:'abre',v:'check'})"); await g.wait_for_timeout(300); ok(await g.is_visible('#v-check'),'aviso abre a pergunta'); await E('salva()'); await g.reload(); await g.wait_for_timeout(800); ok(await E("document.documentElement.dataset.cor")=='azul' and not await g.is_visible('#demo'),'reabre com tema e dados')
    ok(not er and not await E("feitos.some(x=>x[0]==='erro')"),'nenhum erro de tela no iPhone comum '+str(er)); await c.close()
    await posicoes(b)
    print(n,'verificações'); await b.close()

# ---- iPhone Duo: cada posição, com as medidas que o iPhone manda (Tela.swift) ----
def med(w,h,menu='',dobra=None,on=False,t=0,b=34):
    m={'k':'espaco','w':w,'h':h,'t':t,'r':84 if menu=='dir' else 0,'b':b,'l':0}
    if menu: m.update(menu=menu,mx=48,mnt=(174 if w<500 else 124) if menu=='dir' else 16,mnb=h-43)
    if dobra=='v': m['d']={'x':w/2-20,'y':0,'w':40,'h':h,'on':on}
    if dobra=='h': m['d']={'x':0,'y':h/2-20,'w':w,'h':40,'on':on}
    return m
POS={ 'fechado':(466,678,med(466,678,'dir'),'1','dir'), 'fechado-deitado':(678,466,med(678,466,'dir',b=21),'1','dir'),
 'aberto':(951,669,med(951,669,'dir','v'),'col','dir'), 'livro':(951,669,med(951,669,'dir','v',True),'col','dir'),
 'em-pe':(669,951,med(669,951,'','h',t=82),'lin','baixo'), 'mesa':(669,951,med(669,951,'','h',True,t=82),'lin','baixo'),
 'lado-direito':(469,669,med(469,669,'dir'),'1','dir'), 'lado-esquerdo':(469,669,med(469,669,'esq'),'1','esq'),
 'aberto-sem-medidas':(951,669,None,'col','dir'), 'em-pe-sem-medidas':(669,951,None,'lin','baixo') }
CONFERE="""(M)=>{ const e=[], W=innerWidth, H=innerHeight, R=document.documentElement, v=x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden', nome=x=>x.tagName+(x.id?'#'+x.id:'')+(x.className&&x.className.baseVal==null?'.'+x.className:'')+' "'+(x.textContent||'').trim().slice(0,30)+'"';
 if (R.scrollWidth>W) e.push('rola para o lado: '+R.scrollWidth); const F=document.getElementById('folha'), aberta=document.body.classList.contains('aberta');
 const dir=M&&M.menu==='dir'?W-84:W, esq=M&&M.menu==='esq'?84:0, N=document.querySelector('nav>div').getBoundingClientRect();
 for (const p of document.querySelectorAll('.c1,.c2,.tela.fer')) if (v(p)&&getComputedStyle(p).display!=='contents'&&p.scrollWidth>p.clientWidth+1) e.push('página larga: '+nome(p)+p.scrollWidth+'>'+p.clientWidth);
 const vis=x=>{ let r=x.getBoundingClientRect(), a={l:r.left,t:r.top,r:r.right,b:r.bottom}; for (let q=x.parentElement;q;q=q.parentElement) { const s=getComputedStyle(q); if (s.overflowX!=='visible'||s.overflowY!=='visible') { const c=q.getBoundingClientRect(); a={l:Math.max(a.l,c.left),t:Math.max(a.t,c.top),r:Math.min(a.r,c.right),b:Math.min(a.b,c.bottom)}; } } return a.r-a.l>1&&a.b-a.t>1?a:null; };
 for (const x of document.querySelectorAll('main *,#folha *')) { if (!v(x)||x.closest('svg')&&x.tagName!=='svg'||x.closest('.rola')) continue; if (x.closest('#folha')&&!aberta) continue; const r=x.getBoundingClientRect(); if (!r.width||x.id==='imp') continue; if (!x.matches('.c1,.c2,.fer,.tela')&&(r.right>dir+.6||r.left<esq-.6)) { e.push('fora da área: '+nome(x)+' '+Math.round(r.left)+'-'+Math.round(r.right)); if (e.length>8) break; } }
 const w=document.createTreeWalker(document.querySelector('main'),4); while (w.nextNode()) { const t=w.currentNode, p=t.parentElement; if (!t.data.trim()||!v(p)||p.closest('svg,.rola,select,pre,details:not([open])>:not(summary)')) continue; const k=p.closest('.vt,.lado,.nums>div,.pn,button,.rec'); if (!k) continue; const g=document.createRange(); g.selectNodeContents(t); const a=g.getBoundingClientRect(), b=k.getBoundingClientRect(); if (a.width&&(a.right>b.right+1||a.left<b.left-1)) e.push('texto cortado: "'+t.data.trim().slice(0,30)+'" em '+nome(k)); }
 const d=M&&M.d; if (d) for (const x of document.querySelectorAll('button,input,select,label,summary,[data-d],[data-v]')) { if (!v(x)||x.closest('#folha')&&!aberta) continue; const r=vis(x); if (r&&r.l<d.x+d.w-.6&&r.r>d.x+.6&&r.t<d.y+d.h-.6&&r.b>d.y+.6) e.push('em cima da dobra: '+nome(x)); }
 if (d&&aberta) { const r=F.getBoundingClientRect(); if (r.left<d.x+d.w-.6&&r.right>d.x+.6&&r.top<d.y+d.h-.6&&r.bottom>d.y+.6) e.push('folha em cima da dobra'); }
 if (R.dataset.pag==='lin') for (const p of document.querySelectorAll('#v-hoje .c1,#v-sono .c1,#v-vivo .c1,#v-corpo .c1,#v-puls .c1')) if (v(p)&&p.scrollHeight>p.clientHeight+1) e.push('metade de cima não cabe: '+nome(p)+p.scrollHeight+'>'+p.clientHeight);
 if (aberta) { const r=F.getBoundingClientRect(); if (r.top<-1||r.bottom>H+1) e.push('folha cortada'); }
 if (M&&M.menu) { if (N.top<M.mnt-.6||N.bottom>M.mnb+.6) e.push('menu fora da faixa livre: '+N.top+'-'+N.bottom); if (M.menu==='dir'?N.left<W-84:N.right>84) e.push('menu largo demais'); }
 for (const q of document.querySelectorAll('nav button')) { const r=q.getBoundingClientRect(); if (r.width<44||r.height<44) e.push('botão do menu pequeno: '+r.width+'x'+r.height); }
 return [...new Set(e)]; }"""
async def poe(g,nome):
    w,h,m,_,_=POS[nome]; await g.set_viewport_size({'width':w,'height':h}); await g.evaluate('m=>{ window.MEDIDAS=m; if (m) gdmNative(m); }',m); await g.wait_for_timeout(120)
async def posicoes(b):
    problemas=[]; motor='window.GDM_TETO=200;window.GDM_SNAP=6;window.GDM_RESP=.12;window.GDM_TEMP=400;'+open(W+'motor.js').read()+open(W+'simula.js').read()+PONTE
    telas=[('hoje','hoje'),('sono','sono'),('sono-agenda','agenda'),('sono-historico',"sono:historico"),('treino','vivo'),('treino-carga','vivo:carga'),('treino-sessoes','vivo:sessoes'),('saude','corpo'),('saude-tendencia','corpo:tendencia'),('saude-habitos','corpo:habitos'),('temp','temp'),('press','press'),('check','check'),('resp','resp'),('snap','snap'),('ecg','ecg'),('puls','puls')]
    fila=asyncio.Semaphore(4)
    async def uma(modo,nome):
      nonlocal problemas
      async with fila:
        w,h,m,pag,menu=POS[nome]
        c=await b.new_context(color_scheme=modo,viewport={'width':w,'height':h},device_scale_factor=1,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda x:x.type=='error' and er.append(x.text))
        await g.add_init_script('window.MEDIDAS='+__import__('json').dumps(m)+';'+motor); await g.goto(U); await g.wait_for_timeout(500)
        at=await g.evaluate("[document.documentElement.dataset.pag,document.documentElement.dataset.menu]"); ok(at==[pag,menu],f'{nome} {modo}: {at}')
        pasta=f'{F}/{nome}-{modo}'; os.makedirs(pasta,exist_ok=True)
        for t,v in telas:
            tela,_,sub=v.partition(':'); await g.evaluate("v=>gdmNative({k:'abre',v})",tela)
            if sub: await g.click(f'[data-seg={tela}] [data-s={sub}]')
            await g.wait_for_timeout(420); await g.screenshot(path=f'{pasta}/{t}.png'); r=await g.evaluate(CONFERE,m); problemas+= [f'{nome} {modo} {t}: {x}' for x in r]
            if sub: await g.click(f'[data-seg={tela}] [data-s] >> nth=0')
        await g.evaluate("gdmNative({k:'abre',v:'hoje'})"); await g.click('#vitais [data-fo=hrv]'); await g.wait_for_timeout(500); await g.screenshot(path=f'{pasta}/folha.png'); r=await g.evaluate(CONFERE,m); problemas+=[f'{nome} {modo} folha: {x}' for x in r]; await g.evaluate("document.querySelector('.pega').click()"); await g.wait_for_timeout(400)
        await g.evaluate("gdmNative({k:'abre',v:'agenda'})"); await g.click('[data-rot=novo] >> nth=0'); await g.wait_for_timeout(500); await g.screenshot(path=f'{pasta}/folha-rotina.png'); r=await g.evaluate(CONFERE,m); problemas+=[f'{nome} {modo} rotina: {x}' for x in r]
        ok(not er,f'{nome} {modo}: sem erro {er}'); await c.close()
    await asyncio.gather(*[uma(x,y) for x in ('dark','light') for y in POS])
    print('\n'.join(problemas)); ok(not problemas,f'todas as telas cabem em todas as posições ({len(problemas)} problemas)')
    # abrir e fechar no meio de tudo
    c=await b.new_context(color_scheme='dark',viewport={'width':466,'height':678},device_scale_factor=1,locale='pt-BR',timezone_id='America/Sao_Paulo'); g=await c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda x:x.type=='error' and er.append(x.text)); T=lambda s: g.inner_text(s); E=lambda s: g.evaluate(s)
    await g.add_init_script(motor); await g.goto(U); await poe(g,'fechado'); await g.click('nav [data-v=puls]'); await g.click('#con'); await g.wait_for_function("()=>/de dados, de/.test(document.getElementById('passos').textContent)",timeout=60000); await g.wait_for_timeout(1200)
    volta=('aberto','livro','em-pe','mesa','lado-esquerdo','lado-direito','fechado-deitado','fechado'); topo="(s)=>{const e=document.querySelector(s),p=e.closest('.c1,.c2,.fer'),y=getComputedStyle(p).position==='absolute'?p.getBoundingClientRect().top:0;return Math.round(e.getBoundingClientRect().top-y)}"
    await g.click('nav [data-v=vivo]'); await g.wait_for_timeout(1500); r=await E("document.getElementById('ini').getBoundingClientRect().bottom"); ok(r<=678,f'Começar aparece inteiro com o Duo fechado ({r:.0f} de 678)'); await g.screenshot(path=f'{F}/vivo-fechado.png'); await g.click('nav [data-v=puls]'); await poe(g,'em-pe'); await g.wait_for_timeout(200); r=await g.evaluate(CONFERE,POS['em-pe'][2]); ok(not r and await g.is_visible('#v-puls .c2>#nat'),f'pulseira conectada em pé {r}'); await g.screenshot(path=f'{F}/puls-em-pe.png'); await poe(g,'fechado'); ok(await g.is_visible('#v-puls .c1>#nat'),'Funcionamento volta para o lugar'); await g.click('nav [data-v=vivo]'); await g.click('[data-tipo=Kart]'); await g.click('#ini'); await g.wait_for_timeout(900); await g.click('#marca')
    for p in volta: await poe(g,p); ok(await T('#ses-tit')=='Kart' and '1' in await T('#ses-num') and await g.is_visible('#marca') and await E("document.querySelector('nav [aria-current]').dataset.v")=='vivo',f'sessão continua: {p}'); await g.screenshot(path=f'{F}/sessao-{p}.png')
    await poe(g,'aberto'); await g.click('[data-seg=vivo] [data-s=carga]'); await g.wait_for_timeout(300); ok((await T('#m-vivo')).split()[0].isdigit() and await g.is_visible('#c-svg') and await g.is_visible('#a-vivo'),'batimento ao vivo fica à esquerda com a Carga à direita'); await poe(g,'fechado'); ok(await g.is_visible('#c-svg') and not await g.is_visible('#a-vivo'),'fechado mantém a aba Carga'); await poe(g,'aberto'); await g.click('[data-seg=vivo] [data-s=agora]'); await g.click('#ini'); await g.wait_for_timeout(400); await poe(g,'fechado')
    await g.click('nav [data-v=corpo]'); await g.click('#medir [data-v=press]'); await g.fill('#pr-s','123'); 
    for p in volta: await poe(g,p); ok(await g.input_value('#pr-s')=='123' and await g.is_visible('#pr-s') and await E("document.activeElement.id")=='pr-s',f'texto digitado e cursor continuam: {p}')
    await E('document.activeElement.blur()'); await poe(g,'aberto'); ok(await g.input_value('#pr-s')=='123' and await g.is_visible('#medir'),'aberto mostra a lista e a pressão lado a lado'); await g.fill('#pr-d','77'); await g.click('#pr-ok'); await g.wait_for_timeout(300); ok('123/77' in await T('#medir'),'lista da esquerda acompanha a medida nova')
    await g.click('#medir [data-v=resp]'); await g.click('#r-ini'); await g.wait_for_timeout(300)
    for p in volta[:4]: await poe(g,p); ok(await T('#r-ini')=='Parar',f'respiração continua: {p}')
    await poe(g,'aberto'); await g.click('#r-ini'); await g.click('#medir [data-v=snap]'); await g.click('#n1-ini')
    for p in ('fechado','aberto','mesa'): await poe(g,p); ok(await T('#n1-ini')=='Cancelar',f'HRV continua: {p}')
    await g.wait_for_function("()=>document.getElementById('n1-ini').textContent==='Medir'",timeout=15000); ok((await T('#n1-num')).isdigit(),'HRV termina depois de abrir e fechar'); await poe(g,'aberto'); await g.click('#medir [data-v=ecg]'); await g.click('#e-ini'); await g.wait_for_timeout(700)
    for p in ('fechado','aberto'): await poe(g,p); ok(await T('#e-ini')=='Parar',f'ECG continua: {p}')
    await g.wait_for_timeout(3500); ok('bpm' in await T('#e-res'),'ECG termina depois de abrir e fechar'); await g.screenshot(path=f'{F}/ecg-aberto.png')
    # o aviso do iPhone pode chegar antes de a página mudar de tamanho, ou depois
    await g.click('nav [data-v=corpo]')
    for ordem in ('antes','depois'):
        await poe(g,'aberto'); w,h,m,pag,menu=POS['em-pe']
        if ordem=='antes': await g.evaluate('m=>gdmNative(m)',m); await g.wait_for_timeout(80); await g.set_viewport_size({'width':w,'height':h})
        else: await g.set_viewport_size({'width':w,'height':h}); await g.wait_for_timeout(80); await g.evaluate('m=>gdmNative(m)',m)
        await g.wait_for_timeout(200); ok(await E('document.documentElement.dataset.pag')==pag and not await g.evaluate(CONFERE,m),f'medidas chegam {ordem} da troca de tamanho')
    # rolagem: o mesmo trecho continua no topo
    await poe(g,'fechado'); await g.click('nav [data-v=hoje]'); await E("scrollTo(0,document.getElementById('vitais').getBoundingClientRect().top+scrollY-40)"); await g.wait_for_timeout(200); y0=await g.evaluate(topo,'#vitais'); await poe(g,'aberto'); y1=await g.evaluate(topo,'#vitais'); await g.screenshot(path=f'{F}/rolagem-aberto.png'); await poe(g,'fechado'); y2=await g.evaluate(topo,'#vitais'); ok(abs(y1-y0)<=30 and abs(y2-y0)<=6,f'rolagem volta para o mesmo lugar ({y0}, {y1}, {y2})')
    await poe(g,'aberto'); await E("document.querySelector('#v-hoje .c2').scrollTop=0"); await g.wait_for_timeout(100); await g.click('#vitais [data-fo=rhr]'); await g.wait_for_timeout(400); await poe(g,'fechado'); ok(await E("document.body.classList.contains('aberta')") and 'repouso' in await T('#fo-tit'),'folha aberta continua aberta'); await g.keyboard.press('Escape'); await poe(g,'aberto'); await g.click('#h-noite [data-check], #recado [data-check] >> nth=0'); await g.wait_for_timeout(200); ok(await g.is_visible('#v-check') and await g.is_visible('#a-main'),'pergunta da noite abre à direita, com Hoje à esquerda'); await g.click('[data-cko="1"]'); await g.wait_for_timeout(300); q=await T('#v-check h1'); await poe(g,'fechado'); ok(await T('#v-check h1')==q and not await g.is_visible('#a-main'),'pergunta continua no mesmo passo')
    ok(not er and not await E("feitos.some(x=>x[0]==='erro')"),'nenhum erro de tela no Duo '+str(er)); await c.close()
asyncio.run(main())
