# Roda os testes de tela no computador, sem o GitHub (que manda e-mail a cada falha). O navegador vem do pacote npm @sparticuz/chromium.
# Preparar uma vez: mkdir -p /tmp/nav && cd /tmp/nav && npm i --ignore-scripts @sparticuz/chromium && python3 -m pip install playwright pillow
#                   node --input-type=module -e "import c from '@sparticuz/chromium'; console.log(await c.executablePath())"   (deixa em /tmp/chromium)
# Usar: python3 roda_aqui.py testes_tela.py /tmp/fotos   |   python3 roda_aqui.py testes_ativ.py /tmp/fotos
#       git archive d7e25d9 index.html fontes | tar x -C /tmp/velho; python3 roda_aqui.py testes_igual.py /tmp/velho . /tmp/igual
import sys,os,runpy
from playwright.async_api import BrowserType
abre=BrowserType.launch
async def aqui(self,**k): return await abre(self,executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--headless=new','--hide-scrollbars'],**k)
BrowserType.launch=aqui; sys.dont_write_bytecode=True
sys.argv=sys.argv[1:]; sys.path.insert(0,os.path.dirname(os.path.abspath(sys.argv[0])))
runpy.run_path(sys.argv[0],run_name='__main__')
