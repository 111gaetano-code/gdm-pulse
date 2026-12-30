/* A cena: céu, mar, noite, eclipse, água e pulseira, desenhados pela placa de vídeo do iPhone, sem nenhuma foto.
   Cada cena é desenhada uma vez, quando a tela muda, e depois fica parada: não gasta bateria. Sem WebGL, fica o degradê do CSS.
   Modos: 0 céu e mar (Hoje), 1 noite com montanhas (Sono), 2 eclipse (Treino), 3 água (Saúde), 4 pulseira. As medidas são em pontos, a partir do canto de cima. */
const Cena = (() => { const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#endif
uniform vec2 R;uniform float K,modo,tod,clar,hz,rs,sd,fase;uniform vec2 sun;uniform float N[80];uniform vec2 nx;uniform vec3 zc;uniform vec4 calm;uniform vec3 ton;uniform float satu,led;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 hx(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
float sat3(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void pal(out vec3 z,out vec3 m,out vec3 o,out vec3 s){
 if(tod>1.5){z=hx(5.,7.,15.);m=hx(15.,20.,38.);o=hx(46.,48.,72.);s=hx(222.,226.,240.);return;}
 float q=clamp(tod,0.,1.);z=mix(hx(38.,48.,84.),hx(40.,82.,124.),q);m=mix(hx(150.,104.,122.),hx(108.,148.,176.),q);o=mix(hx(240.,178.,132.),hx(222.,206.,182.),q);s=mix(hx(255.,226.,184.),hx(255.,244.,220.),q);}
float nuv(vec2 p,float cob){return smoothstep(cob,cob+.38,fb(p));}
vec3 ceu(vec2 q,bool disco){ // q em px, y para cima a partir do horizonte
 float h=max(q.y,0.)/hz;vec3 z,m,o,s;pal(z,m,o,s);vec2 S=vec2(sun.x,hz-sun.y);float d=length(q-S);
 vec3 c=mix(o,m,smoothstep(0.,.36,h));c=mix(c,z,smoothstep(.22,1.02,h));
 float lado=exp(-abs(q.x-S.x)/(R.x*.62));c*=mix(.62,1.06,lado);
 float noite=step(1.5,tod),f=mix(1.,.34,noite)*mix(.3,1.,clar);
 vec3 gl=s*(.62*exp(-d/(rs*.9))+.34*exp(-d/(rs*2.6)))+o*.42*exp(-d/(rs*5.));c+=gl*f*(noite>.5?.3:1.);
 if(noite>.5){vec2 g=floor(q/3.4);float e=h1(g+7.);vec2 o2=fract(q/3.4)-.5;c+=vec3(.8,.86,1.)*step(.9925,e)*exp(-dot(o2,o2)*18.)*smoothstep(.06,.5,h)*(e-.99)*110.*clar;}
 float pv=1./(h+.16);vec2 cp=vec2((q.x-R.x*.5)/R.x*pv*2.1,pv*1.5)+sd;float cob=mix(.36,.6,clar);
 vec2 w=vec2(fb(cp*.7+2.),fb(cp*.7+9.));float n=nuv(vec2(cp.x*1.1,cp.y*1.9)+w*1.3,cob);
 vec2 ld=normalize(S-q+vec2(.01))*.16;float n2=nuv(vec2(cp.x*1.1,cp.y*1.9)+w*1.3+vec2(ld.x*1.1,-ld.y*1.9),cob);
 float luz=clamp(.42+(n-n2)*1.7,0.,1.);float perto=exp(-d/(R.x*.34));
 vec3 somb=mix(z*1.35+m*.18,m*.6,.5),clara=mix(m*1.15,mix(o,s,.45)*1.25,perto);
 if(tod<1.5){float q=clamp(tod,0.,1.);somb=mix(somb,mix(m*.62,z,.25),q);clara=mix(clara,mix(vec3(.72),s,.5),q);} if(noite>.5){somb=z*1.2;clara=mix(m*2.,s*.32,perto);}
 float cz=1.-clar;somb=mix(somb,vec3(sat3(somb))*vec3(.96,.99,1.08),cz*.6);clara=mix(clara,vec3(sat3(clara))*vec3(1.,.98,1.),cz*.55);
 vec3 nc=mix(somb,clara,luz);float dens=n*mix(.95,.74,clar)*smoothstep(0.,.07,h);
 float ci=smoothstep(.5,.95,fb(vec2(cp.x*.5+w.x*.8,cp.y*3.6)+20.))*.42*smoothstep(.1,.5,h);c=mix(c,mix(clara,s,.2),ci*clar);
 if(disco){float D=smoothstep(rs+1.2,rs-1.2,d);vec3 dc=mix(s*1.7,mix(s,o,.55)*1.35,smoothstep(rs*.2,rs,S.y-q.y+rs*.3));
  if(noite>.5){vec2 u=(q-S)/rs;float mr=fb(u*2.3+4.);dc=vec3(.82,.84,.9)*(.55+.5*mr)*.8;} c=mix(c,dc,D*mix(.55,1.,clar));}
 c=mix(c,nc,dens*(disco?mix(1.,.86,exp(-d/(rs*1.4))*clar):1.));
 float nev=exp(-h*mix(5.5,15.,clar));vec3 nv=mix(o,vec3(sat3(o))*vec3(1.,.98,1.03),cz*.55);c=mix(c,nv*mix(.78,1.02,lado),nev*mix(.86,.5,clar));
 return c;}
vec3 mar(vec2 p){float y=p.y-hz,t=y/(R.y-hz);float pr=1./(t+.03);vec2 wp=vec2((p.x-R.x*.5)*.011*pr*.42,pr*5.2);
 float a=fb(wp*vec2(1.,1.4)+sd),b=ns(wp*vec2(2.6,5.)+3.);float o=(a-.5)*1.2+(b-.5)*.5;
 vec3 r=ceu(vec2(p.x+o*26.*(1.+t*2.),y*1.55+3.+abs(o)*70.*t),false);vec3 z,m,oo,s;pal(z,m,oo,s);
 vec3 fundo=mix(z*.34,m*.1,.4);vec3 c=mix(r*.74,fundo,smoothstep(0.,.75,t)*.86+.06+.12*o);
 float lx=abs(p.x-sun.x),lg=rs*(.42+t*1.6);float fa=exp(-pow(lx/lg,2.));float br=smoothstep(.54,.82,ns(vec2(p.x*.016*pr*.36+a*2.,pr*13.))*.6+b*.5);
 c+=mix(s,oo,.35)*fa*br*mix(.12,1.,clar)*(tod>1.5?.3:.95)*exp(-t*2.2);return c;}
float crista(float x){float u=clamp((x-nx.x)/(nx.y-nx.x),0.,1.)*79.;float r=0.,ws=0.;for(int i=0;i<80;i++){float w=exp(-pow(u-float(i),2.)*.8);r+=w*N[i];ws+=w;}return r/ws;}
vec3 noite(vec2 p){float h=1.-p.y/hz;vec3 z=hx(4.,6.,14.),m=hx(18.,26.,50.),o=hx(62.,74.,104.);
 vec3 c=mix(o,m,smoothstep(-.3,.42,h));c=mix(c,z,smoothstep(.2,1.,h));
 vec2 q=mat2(.82,.57,-.57,.82)*(p-R*.5)/R.x;float vl=exp(-pow((q.y+.16)*4.2,2.));float g=fb(q*6.+sd),g2=fb(q*13.+4.);c+=vec3(.12,.14,.2)*vl*pow(g,2.)*g2*2.3*smoothstep(.05,.5,h);
 for(int k=0;k<2;k++){float cel=k==0?4.2:8.5;vec2 G=floor(p/cel);float e=h1(G+float(k)*31.);vec2 of=vec2(h1(G+2.),h1(G+5.))*.5-.25,o2=fract(p/cel)-.5-of;float lim=k==0?.962-vl*.05:.982;c+=mix(vec3(1.,.9,.8),vec3(.75,.85,1.),h1(G+9.))*step(lim,e)*exp(-dot(o2,o2)*(k==0?34.:70.))*(k==0?.32*h1(G+1.)+.05:1.1*h1(G+1.)+.2)*smoothstep(.0,.45,h)*(1.-.94*smoothstep(26.,0.,max(max(calm.x-p.x,p.x-calm.z),max(calm.y-p.y,p.y-calm.w))));}
 vec2 u=(p-sun)/rs;float d=length(u);c+=vec3(.2,.24,.34)*(.8*exp(-(d-1.)*1.5)+.35*exp(-(d-1.)*.42))*step(1.,d)*.62;
 if(d<1.02){float zz=sqrt(max(0.,1.-d*d));vec3 n=vec3(u.x,-u.y,zz);vec3 L=normalize(vec3(sin(fase),.12,cos(fase)));vec2 sp=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)));
  float mr=smoothstep(.4,.66,fb(sp*1.5+vec2(5.2,1.7)));float bump=0.;vec2 gr=vec2(0.);for(int k=0;k<4;k++){float s=k==0?2.6:k==1?4.6:k==2?8.5:15.;vec2 a=sp*s+float(k)*7.3,G=floor(a);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 C=G+vec2(float(i),float(j));vec2 pc=C+.2+.6*vec2(h1(C+3.),h1(C+8.));float rr=.12+.3*pow(h1(C+1.),2.);vec2 dv=a-pc;float q2=length(dv)/rr;if(q2<1.5){float k2=q2<1.?-q2*1.3:(1.5-q2)*1.8;gr+=normalize(dv+1e-4)*k2*(k==0?.34:k==1?.3:.22)*-1.;bump+=q2<1.?-.02:.04;}}}
  gr+=(vec2(fb(sp*9.),fb(sp*9.+5.))-.47)*.35;vec3 nn=normalize(n+vec3(gr.x,gr.y,0.)*.55);float li=smoothstep(-.03,.62,dot(nn,L))*smoothstep(-.06,.18,dot(n,L));
  vec3 al=mix(vec3(.8,.79,.77),vec3(.42,.42,.45),mr*.8)*(.86+.3*fb(sp*20.));vec3 mo=al*li*1.25+vec3(.012,.015,.026);c=mix(c,mo,smoothstep(1.012,.985,d));}
 // cadeias de montanhas: a da frente é o batimento da noite
 float f1=hz-70.-42.*fb(vec2(p.x*.0055+3.,1.))-14.*fb(vec2(p.x*.03,8.)),y1=smoothstep(-.8,.8,p.y-f1);vec3 k1=mix(m*1.5,o*.7,smoothstep(0.,95.,p.y-f1));c=mix(c,k1,y1);
 float fo=max(smoothstep(nx.x,nx.x-46.,p.x),smoothstep(nx.y,nx.y+60.,p.x));float cr=crista(p.x)+(fb(vec2(p.x*.05,2.))-.5)*2.+fo*(fb(vec2(p.x*.02,6.))*52.-10.);float y2=smoothstep(-.8,.8,p.y-cr);float dp=p.y-cr;float tx=fb(vec2(p.x*.02+dp*.012,dp*.03+p.x*.008));vec3 k2=mix(mix(o*.95,m*1.1,.3)+vec3(.05)*smoothstep(7.,0.,dp),z*1.7+m*.1,smoothstep(0.,120.,dp+tx*46.-20.));k2*=.72+.6*tx;c=mix(c,k2,y2);
 float nev=smoothstep(30.,150.,dp)*smoothstep(250.,110.,dp)*(.3+.9*fb(vec2(p.x*.006+1.,p.y*.02)));c=mix(c,o*.5,nev*.6*y2);
 float f3=hz+78.-30.*fb(vec2(p.x*.008+9.,4.))-10.*fb(vec2(p.x*.045,3.));c=mix(c,z*1.05,smoothstep(-1.,1.,p.y-f3)*.96);return c;}
vec3 calor(vec2 p){vec2 u=p-sun;float d=length(u)/rs;vec2 di=normalize(u+1e-4);float l=log(max(d,1.));
 float n=fb(di*2.3+vec2(l*1.1,-l*.7)+sd),n2=fb(di*7.+vec2(-l*2.2,l*1.6)+n*1.4),st=pow(clamp(n*1.25,0.,1.),1.6)*(.55+n2);
 float al=3.4;float co=pow(1./max(d,1.),al)*(.35+1.9*st);vec3 a=zc,b=a*vec3(1.,.42,.2);
 vec3 c=mix(vec3(.007,.006,.008),b*.05,.7)*(1.2-.5*p.y/R.y);c+=mix(b*.9,a*1.25,smoothstep(.12,.85,co))*co*.95;c+=b*.15*exp(-(d-1.)*1.7);
 float an=abs(d-1.);c+=mix(a,vec3(1.,.95,.86),.65)*exp(-an*rs*.62)*(.7+.8*n2)*1.35;float pr=smoothstep(.62,.8,fb(di*3.6+11.))*smoothstep(1.17,1.0,d);c+=a*pr*.9;

 float D=smoothstep(1.004,.994,d);c=mix(c,vec3(.008,.006,.008)+b*.05*smoothstep(.55,1.,d),D);return c;}
vec3 agua(vec2 p){vec2 u=p-sun;float d=length(u)/rs;vec2 di=normalize(u+1e-4);vec3 A=hx(12.,30.,36.)*zc,B=hx(128.,170.,172.)*zc;
 float s=0.;for(int i=0;i<4;i++){float r0=.62+float(i)*.62;s+=-sin((d-r0)*24.)*exp(-pow((d-r0)*5.2,2.))/(1.+float(i)*.75);}
 vec2 w=(vec2(fb(p*.011+sd),fb(p*.011+7.))-.48)*.9+(vec2(ns(p*.05),ns(p*.05+4.))-.5)*.12;vec2 g=di*s*.85+w;vec3 n=normalize(vec3(g,1.));
 vec3 L=normalize(vec3(-.35,-.75,.62));float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),9.),df=.5+.5*dot(n,normalize(vec3(-.3,-.8,.35)));
 vec3 c=mix(A*.32,A*1.5,df*(1.15-.75*p.y/R.y));c+=B*sp*.34*(1.1-.8*p.y/R.y);c+=B*pow(df,5.)*.22*exp(-d*.45);return c*(1.-.35*smoothstep(1.5,4.,d));}
// pulseira em 3D
float rb(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec2 mapa(vec3 p){vec3 q=p;float e=length(vec2(q.y*1.0,(q.z+1.02)*1.14))-1.08;float fx=max(abs(e)-.048,abs(q.x)-.47)-.02;fx-=.007*sin(q.x*80.)*sin(atan(q.y,q.z+1.02)*78.);
 float mo=rb(p-vec3(0.,0.,.1),vec3(.56,.74,.15),.13);float ve=rb(p-vec3(0.,0.,.225),vec3(.45,.62,.06),.05);vec2 r=vec2(fx*.7,1.);if(mo<r.x)r=vec2(mo,2.);if(ve<r.x)r=vec2(ve,3.);return r;}
vec3 obj(vec2 p,vec3 fundo){vec2 u=(p-sun)/rs;u.y=-u.y;float ax=.5,ay=-.62;mat2 X=mat2(cos(ax),sin(ax),-sin(ax),cos(ax)),Y=mat2(cos(ay),sin(ay),-sin(ay),cos(ay)),Z=mat2(.94,.34,-.34,.94);
 vec3 ro=vec3(u*1.28*Z,4.),rd=vec3(0.,0.,-1.);ro.yz=X*ro.yz;rd.yz=X*rd.yz;ro.xz=Y*ro.xz;rd.xz=Y*rd.xz;ro.z-=.45;float t=0.;vec2 m=vec2(0.);bool ok=false;for(int i=0;i<110;i++){m=mapa(ro+rd*t);if(m.x<.0012){ok=true;break;}t+=m.x*.85;if(t>8.)break;}
 if(!ok)return fundo;vec3 q=ro+rd*t;vec2 e=vec2(.0015,0.);vec3 n=normalize(vec3(mapa(q+e.xyy).x-mapa(q-e.xyy).x,mapa(q+e.yxy).x-mapa(q-e.yxy).x,mapa(q+e.yyx).x-mapa(q-e.yyx).x));
 vec3 L1=normalize(vec3(-.7,.75,.6)),L2=normalize(vec3(.9,-.1,.15));vec3 r=reflect(rd,n);vec3 a=m.y<1.5?vec3(.03,.031,.036):m.y<2.5?vec3(.035,.036,.042):vec3(.008);
 float ao=clamp(mapa(q+n*.09).x/.09,.25,1.);vec3 c=a*(max(dot(n,L1),0.)*2.6+max(dot(n,L2),0.)*1.4+.5)*ao;float br=m.y<1.5?0.:m.y<2.5?1.:.8;
 vec3 q1=vec3(1.,.86,.74),q2=vec3(.6,.72,1.);
 c+=br*(q1*(smoothstep(.72,.98,dot(r,L1))*.85+pow(max(dot(r,L1),0.),40.)*.9)+q2*(smoothstep(.55,.97,dot(r,L2))*.75))*(m.y>2.5?.62:.72);c+=(m.y<1.5?.05:.14)*pow(1.-max(dot(n,-rd),0.),3.)*q2;
 if(m.y>2.5){vec2 lp=q.xy-vec2(0.,-.4);c+=(vec3(.25,1.,.62)*exp(-dot(lp,lp)*1500.)*1.6+vec3(.1,.6,.36)*exp(-dot(lp,lp)*90.)*.28)*led;}
 return c;}
vec3 mesa(vec2 p){float t=(p.y-hz)/(R.y-hz);vec3 a=hx(26.,28.,38.),b=hx(150.,112.,96.),z=hx(9.,9.,14.);float h=1.-p.y/hz;float l=exp(-pow((p.x-sun.x)/(R.x*.55),2.));
 vec3 c=mix(b*.62*l+a*.5,a*.6,smoothstep(0.,.4,h));c=mix(c,z,smoothstep(.2,1.,h));c+=b*.05*fb(p*.006+3.)*exp(-h*3.);if(t>0.){c=mix((b*.42*l+a*.3)*exp(-t*5.),z*.75,smoothstep(0.,.55,t));vec2 s=(p-vec2(sun.x,hz+(R.y-hz)*.16))/vec2(rs*1.15,rs*.17);c*=1.-.75*exp(-dot(s,s));}return c;}
void main(){vec2 p=vec2(gl_FragCoord.x,K*R.y-gl_FragCoord.y)/K;vec3 c;
 if(modo<.5)c=p.y<hz?ceu(vec2(p.x,hz-p.y),true):mar(p);else if(modo<1.5)c=noite(p);else if(modo<2.5)c=calor(p);else if(modo<3.5)c=agua(p);else c=obj(p,mesa(p));
 if(modo<1.5||modo>2.5)c*=ton;c=c*(1.+c*.12)/(1.+c*.42);c=pow(max(c,0.),vec3(1./2.2));c=mix(vec3(sat3(c)),c,satu);float g=h1(gl_FragCoord.xy+sd)-.5+.5*(h1(gl_FragCoord.yx*.7+sd)-.5);c+=g*.034*(1.-.4*sat3(c));gl_FragColor=vec4(c,1.);}`;
  let g = null, prog = null, tela = null, vez = 0, chave = '', falhou = false, U = {};
  const monta = () => { tela = document.createElement('canvas'); g = tela.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!g) throw new Error('sem WebGL'); U = {}; const s = (t, x) => { const a = g.createShader(t); g.shaderSource(a, x); g.compileShader(a); if (!g.getShaderParameter(a, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(a) || 'desenho recusado'); return a; };
    prog = g.createProgram(); g.attachShader(prog, s(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); g.attachShader(prog, s(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error('desenho não ligou'); g.useProgram(prog);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); };
  const u = (n, ...v) => { const l = U[n] === undefined ? U[n] = g.getUniformLocation(prog, n) : U[n]; if (v[0] instanceof Array) g.uniform1fv(l, v[0]); else g['uniform' + v.length + 'f'](l, ...v); };
  const pinta = (cv, w, h, o) => { if (!g || g.isContextLost()) monta(); const K = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * K), H = Math.round(h * K); tela.width = W; tela.height = H; g.viewport(0, 0, W, H); u('R', w, h); u('K', K); u('modo', o.modo); u('tod', o.tod || 0); u('clar', o.clar ?? 1); u('hz', o.hz || h * .6); u('rs', o.rs || 60); u('sd', o.sd || 3.7); u('fase', o.fase || 0); u('sun', ...(o.sol || [w / 2, h / 2])); u('nx', ...(o.nx || [0, w])); u('zc', ...(o.cor || [1, .55, .12])); u('calm', ...(o.calma || [-900, -900, -800, -800])); u('ton', ...(o.ton || [1, 1, 1])); u('satu', o.satu ?? 1); u('led', o.led ?? 1);
    u('N[0]', o.N || Array(80).fill((o.hz || h * .6) - 6)); g.drawArrays(g.TRIANGLES, 0, 3); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(tela, 0, 0); };
  // Põe a cena na tela. Se nada mudou, não desenha de novo. A troca é um esmaecer curto.
  return (w, h, o) => { const el = document.getElementById('cena'); el.style.height = Math.round(h) + 'px'; const k = JSON.stringify([w, h, o], (_, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v); if (k === chave) return; chave = k; el.dataset.c = o.modo; el.dataset.h = !o.modo ? o.tod > 1.5 ? 'noite' : o.tod > .5 ? 'dia' : 'cedo' : ''; const n = ++vez; if (falhou || window.GDM_LUZ === 0) { for (const c of el.querySelectorAll('canvas')) c.className = ''; return; }
    requestAnimationFrame(() => setTimeout(() => { if (n !== vez) return; const [a, b] = el.querySelectorAll('canvas'), novo = a.className === 'on' ? b : a, velho = novo === a ? b : a; try { pinta(novo, w, h, o); } catch (e) { falhou = true; for (const c of [a, b]) c.className = ''; if (window.gdmSemLuz) gdmSemLuz(e); return; } novo.style.cssText = `width:${w}px;height:${h}px`; novo.className = 'on'; velho.className = ''; }, 0)); }; })();
/* a hora do dia muda só a luz: 0 amanhecer e fim de tarde, 1 meio do dia, 2 noite; o sol e a lua andam da esquerda para a direita */
const luzDaHora = (d = new Date()) => { const h = window.GDM_HORA ?? d.getHours() + d.getMinutes() / 60, l = (a, b) => Math.max(0, Math.min(1, (h - a) / (b - a))), noite = h < 5.5 || h >= 18.75; return { tod: noite ? 2 : h < 12 ? l(8, 10) : 1 - l(15.5, 17.25), x: noite ? (h + 5.25) % 24 / 10.75 : (h - 5.5) / 13.25 }; };
