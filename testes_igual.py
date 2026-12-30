# O iPhone comum tem que continuar igual: compara a página nova com a 0.9.0, ponto por ponto, com a mesma hora. Uso: testes_igual.py velho/index.html pasta
import asyncio,http.server,threading,functools,sys,os,io
from PIL import Image,ImageChops
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
def serve(d):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=d)); threading.Thread(target=s.serve_forever,daemon=True).start(); return f'http://127.0.0.1:{s.server_port}/index.html'
V,N,F=sys.argv[1:4]; os.makedirs(F,exist_ok=True)
async def main():
  dif=0
  async with async_playwright() as p:
    b=await p.chromium.launch(); fila=asyncio.Semaphore(4)
    async def uma(w,h,modo):
      nonlocal dif
      async with fila:
        fotos=[]
        for base in (V,N):
          c=await b.new_context(viewport={'width':w,'height':h},color_scheme=modo,device_scale_factor=2,locale='pt-BR',timezone_id='America/Sao_Paulo',reduced_motion='reduce'); g=await c.new_page(); await g.clock.set_fixed_time(1798570800000); await g.goto(serve(base)); await g.wait_for_timeout(600); await g.evaluate("document.querySelectorAll('#v-puls p').forEach(p=>{if(/versão 0/.test(p.textContent))p.textContent='versão'})"); await g.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}'); r={}
          async def f(n):
            await g.wait_for_function("()=>![...document.querySelectorAll('.leds,.arco')].some(e=>e.childElementCount&&!e.classList.contains('on'))"); await g.wait_for_timeout(250); u=None
            for _ in range(12): # espera a tela parar de mudar
              r[n]=await g.screenshot(full_page=True)
              if r[n]==u: break
              u=r[n]; await g.wait_for_timeout(120)
            r[n+'-topo']=await g.screenshot()
          for t in ('hoje','sono','vivo','corpo','puls'):
            await g.click(f'nav [data-v={t}]'); await f(t)
            if t in ('sono','vivo','corpo'):
              k=await g.locator(f'[data-seg={t}] button').count()
              for i in range(1,k): await g.click(f'[data-seg={t}] button >> nth={i}'); await f(f'{t}-{i}')
              await g.click(f'[data-seg={t}] button >> nth=0')
            if t=='corpo':
              for x in ('temp','press','ecg','snap','resp'): await g.click(f'#medir [data-v={x}]'); await f(x); await g.click(f'#v-{x} .volta')
            if t=='hoje': await g.click('#vitais [data-fo=hrv]'); await g.wait_for_timeout(300); r['folha']=await g.screenshot(); await g.keyboard.press('Escape'); await g.click('#v-hoje [data-check] >> nth=0'); await f('check'); await g.click('nav [data-v=hoje]')
          fotos.append(r); await c.close()
        for k in fotos[0]:
          a,z=(Image.open(io.BytesIO(x[k])).convert('RGB') for x in fotos); d=None if a.size!=z.size else ImageChops.difference(a,z).point(lambda v:255 if v>6 else 0).getbbox()
          if a.size!=z.size or d: dif+=1; print('DIFERENTE',w,h,modo,k,a.size,z.size,d); a.save(f'{F}/{w}-{modo}-{k}-antes.png'); z.save(f'{F}/{w}-{modo}-{k}-depois.png')
        print(w,h,modo,len(fotos[0]),'fotos comparadas')
    await asyncio.gather(*[uma(w,h,m) for w,h in ((393,852),(440,956),(375,667),(852,393)) for m in ('dark','light')])
  print('diferenças:',dif); sys.exit(1 if dif else 0)
asyncio.run(main())
