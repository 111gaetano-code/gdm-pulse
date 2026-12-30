# Revela o cálculo de pulseira.c: python3 pulseira.py cru.raw largura altura saida.webp [verde]
import sys,numpy as np
from PIL import Image
f,W,H,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; a=np.fromfile(f,np.float32).reshape(H,W,4); c,al=a[...,:3]*1.25,a[...,3:]
c=c*(1+c*.12)/(1+c*.42); 
k=W/1120
# a sombra some antes da borda, para a imagem não mostrar o retângulo
r=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); X=np.arange(W)/k; Y=np.arange(H)/k
borda=(r(64,86,X)*r(1062,1012,X))[None,:,None]*(r(62,90,Y)*r(738,702,Y))[:,None,None]
corte=[round(v*k) for v in (62,60,1066,740)]
def guarda(im,al): Image.fromarray((np.concatenate([np.clip(im,0,1)**(1/2.2),np.clip(al*borda,0,1)],-1)*255+.5).astype('uint8'),'RGBA').crop(corte).save(o,quality=80,alpha_quality=75,method=6)
if len(sys.argv)>5: # só o brilho verde: a força vai na transparência
    m=np.clip(c*3,0,1).max(-1,keepdims=True); guarda(np.full_like(c,1)*np.array([.045,1,.38]),m**(1/2.2)*.66)
else: guarda(c/np.clip(al,1e-4,1),al)
