// Foto da pulseira, calculada: traça o caminho da luz (path tracing) sobre um modelo feito só de fórmulas. Sem foto e sem logotipo de ninguém.
// gcc -O3 -march=native -ffast-math -fopenmp pulseira.c -o /tmp/pulseira -lm && /tmp/pulseira largura altura amostras saida.pam [verde]
// Sai em RGBA de 16 bits, com a sombra na transparência. "verde" calcula só a luz dos sensores, para somar quando a pulseira está conectada.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef struct{float x,y,z;}v3; static inline v3 V(float a,float b,float c){v3 r={a,b,c};return r;}
static inline v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);} static inline v3 sub(v3 a,v3 b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline v3 mul(v3 a,float k){return V(a.x*k,a.y*k,a.z*k);} static inline v3 had(v3 a,v3 b){return V(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline v3 cross(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline v3 norm(v3 a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));} static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
typedef struct{uint64_t s;}rng; static inline float U(rng*r){r->s^=r->s<<13;r->s^=r->s>>7;r->s^=r->s<<17;return (r->s>>40)*(1.f/16777216.f);}
static float h2(int x,int y){uint32_t n=x*374761393u+y*668265263u;n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffffff)/16777216.f;}
static float ns(float x,float y){int i=floorf(x),j=floorf(y);float f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);float a=h2(i,j),b=h2(i+1,j),c=h2(i,j+1),d=h2(i+1,j+1);return a+(b-a)*f+(c-a)*g+(a-b-c+d)*f*g;}
/* x: comprimento da pulseira na frente; y: para o fundo (a frente é y negativo); z: largura, de pé na mesa. 1 = 13 mm */
#define LZ .93f
static float rb3(float x,float y,float z,float a,float b,float c,float r){float p=fabsf(x)-a+r,q=fabsf(y)-b+r,s=fabsf(z)-c+r;float m=fmaxf(p,fmaxf(q,s));p=fmaxf(p,0);q=fmaxf(q,0);s=fmaxf(s,0);return sqrtf(p*p+q*q+s*s)+fminf(m,0)-r;}
static float rb2(float x,float y,float a,float b,float r){float p=fabsf(x)-a+r,q=fabsf(y)-b+r;float m=fmaxf(p,q);p=fmaxf(p,0);q=fmaxf(q,0);return sqrtf(p*p+q*q)+fminf(m,0)-r;}
#define CU .056f
#define CV .0515f
/* tricô em xadrez: um ponto alto, um baixo; cada ponto tem três fios */
static float trico(float u,float v,float*cor){float a=u/CU,b=v/CV;int i=floorf(a),j=floorf(b);float f=a-i-.5f,g=b-j-.5f;int alto=(i+j)&1;float t=1-powf(fabsf(2*f),3.2f)*.9f,s=1-powf(fabsf(2*g),3.2f)*.9f;float puf=fmaxf(t,0)*fmaxf(s,0);float fio=.5f+.5f*cosf((g*3+.06f*sinf(a*6.3f))*6.2832f);float fio2=.5f+.5f*cosf(f*4*6.2832f);
 float h=alto?.6f+.4f*puf:.22f*puf; h+=alto?.10f*fio*puf:.07f*fio2;h+=.07f*(h2(i*7+3,j*5+1)-.5f); if(cor)*cor=(alto?1.f:.5f)*(.8f+.2f*(alto?fio:fio2))*(.9f+.2f*h2(i,j)); return h;}
typedef struct{float d;int m;float u,v;}hit;
static float arco(float x,float y){ /* comprimento ao longo da volta, para o desenho do tecido */ float a=2.25f,b=1.7f,r=1.45f;float ax=fabsf(x),ay=fabsf(y);float L1=a-r,L2=b-r,q=r*1.5708f;float s; if(ax<=L1)s=ax;else if(ay<=L2)s=L1+q+(L2-ay);else s=L1+r*atan2f(ax-L1,ay-L2);s=fminf(s,L1+q+2*L2+q+L1);if(y>0)s=2*(L1+q+L2)-s;return x<0?-s:s;}
static hit cena(v3 p,int fino){hit H={1e9f,0,0,0};float z=p.z-LZ-.07f;
 /* volta de tecido */
 float e=rb2(p.x,p.y,2.25f,1.7f,1.45f);float du=fabsf(e)-.055f,dz=fabsf(z)-LZ*.965f;float m=fmaxf(du,dz);float q=fmaxf(du+.03f,0),w=fmaxf(dz+.03f,0);float d=sqrtf(q*q+w*w)-.03f+fminf(fmaxf(du,dz)+.03f,0);
 if(d<.05f&&fino){float u=arco(p.x,p.y),c;float b=ss(LZ*.965f,LZ*.93f,fabsf(z));d-=(trico(u,z,0)-.4f)*.017f*b;H.u=u;H.v=z;}
 H.d=d*.8f;H.m=1;
 float yc=-1.7f-.40f+.055f*p.x*p.x; /* o módulo acompanha o pulso */
 float y=p.y-yc;
 if(p.y<-.6f){
 /* tecido por cima do módulo */
 {float x=p.x-.02f;float a=rb3(x,y+.10f,z,1.36f,.20f,LZ-.012f,.10f);if(a<.05f&&fino&&y<-.05f){float b=ss(LZ-.012f,LZ-.06f,fabsf(z));a-=(trico(p.x+.4f,z,0)-.4f)*.017f*b;} a*=.8f;if(a<H.d){H.d=a;H.m=2;H.u=p.x+.4f;H.v=z;}}
 /* corpo de plástico por baixo */
 {float a=rb3(p.x,y-.2f,z,1.28f,.2f,LZ-.05f,.09f)*.9f;if(a<H.d){H.d=a;H.m=4;}}
 /* trilhos de aço dos dois lados, mais finos para a direita */
 {float t=ss(1.42f,.2f,p.x);float a=rb3(p.x+.08f,y+.02f+.03f*(1-t),fabsf(z)-LZ-.032f,1.5f,.13f+.1f*t,.036f,.03f)*.85f;if(a<H.d){H.d=a;H.m=3;}}
 /* placa de aço na ponta esquerda */
 {float x=p.x+1.56f;float yy=y+.06f-.16f*(x+.16f)*(x+.16f)*0;float a=rb3(x,yy+.02f,z,.185f,.235f,LZ+.066f,.075f);a=fmaxf(a,-rb3(x-.02f,yy-.2f,z,.22f,.16f,LZ-.03f,.04f))*.85f;if(a<H.d){H.d=a;H.m=3;}}
 /* barra de aço na ponta direita, onde o tecido dobra */
 {float x=p.x-1.43f;float a=rb3(x+.02f,y-.05f,z,.036f,.085f,LZ+.05f,.035f)*.9f;if(a<H.d){H.d=a;H.m=3;}}
 }
 return H;}
static v3 normal(v3 p,float e){v3 k1=V(1,-1,-1),k2=V(-1,-1,1),k3=V(-1,1,-1),k4=V(1,1,1);return norm(add(add(mul(k1,cena(add(p,mul(k1,e)),1).d),mul(k2,cena(add(p,mul(k2,e)),1).d)),add(mul(k3,cena(add(p,mul(k3,e)),1).d),mul(k4,cena(add(p,mul(k4,e)),1).d))));}
static int caixa(v3 o,v3 d,float*t0,float*t1){v3 a=V(-2.45f,-2.6f,-.02f),b=V(2.45f,1.9f,2.1f);float l=0,h=1e9f;float O[3]={o.x,o.y,o.z},D[3]={d.x,d.y,d.z},A[3]={a.x,a.y,a.z},B[3]={b.x,b.y,b.z};for(int i=0;i<3;i++){float k=1/(fabsf(D[i])<1e-9f?1e-9f:D[i]);float x=(A[i]-O[i])*k,y=(B[i]-O[i])*k;if(x>y){float t=x;x=y;y=t;}if(x>l)l=x;if(y<h)h=y;}*t0=l;*t1=h;return h>l;}
static int anda(v3 o,v3 d,float*T,hit*H){float t0,t1;if(!caixa(o,d,&t0,&t1))return 0;float t=t0+1e-4f;for(int i=0;i<260&&t<t1;i++){hit h=cena(add(o,mul(d,t)),1);if(h.d<.00035f+t*.00002f){*T=t;*H=h;return 1;}t+=fmaxf(h.d,.0006f);}return 0;}
/* estúdio: luzes grandes e macias num quarto escuro */
static int VERDE=0; typedef struct{v3 c,u,v,n;float a,b,m;v3 L;}luz; static luz LZS[4];int NL=0;
static void poeLuz(v3 c,v3 alvo,float a,float b,float m,v3 L){luz l;l.c=c;l.n=norm(sub(alvo,c));v3 up=fabsf(l.n.z)>.95f?V(0,1,0):V(0,0,1);l.u=norm(cross(up,l.n));l.v=cross(l.n,l.u);l.a=a;l.b=b;l.m=m;l.L=L;LZS[NL++]=l;}
static v3 fundo(v3 o,v3 d,int diretas){v3 r=V(0,0,0);if(VERDE)return r;float t=.5f+.5f*d.z;r=add(mul(V(.020f,.022f,.030f),t),mul(V(.05f,.034f,.026f),powf(1-fabsf(d.z),6)*(d.y>0?1.f:.35f)));

 if(diretas){for(int i=0;i<NL;i++){luz*l=&LZS[i];float dn=dot(d,mul(l->n,-1));if(dn<=1e-3f)continue;float tt=dot(sub(l->c,o),mul(l->n,-1))/dn;if(tt<=0)continue;v3 q=sub(add(o,mul(d,tt)),l->c);float a=fabsf(dot(q,l->u))/l->a,b=fabsf(dot(q,l->v))/l->b;if(a<1&&b<1){float s=ss(1,l->m,a)*ss(1,l->m,b);r=add(r,mul(l->L,s));}}}return r;}
static v3 hemi(v3 n,rng*r){float a=6.2831853f*U(r),b=U(r),s=sqrtf(b);v3 t=norm(cross(fabsf(n.x)>.7f?V(0,1,0):V(1,0,0),n)),k=cross(n,t);return norm(add(add(mul(t,s*cosf(a)),mul(k,s*sinf(a))),mul(n,sqrtf(1-b))));}
static v3 ggx(v3 n,float al,rng*r){float a=6.2831853f*U(r),b=U(r);float c=sqrtf((1-b)/(1+(al*al-1)*b)),s=sqrtf(fmaxf(0,1-c*c));v3 t=norm(cross(fabsf(n.x)>.7f?V(0,1,0):V(1,0,0),n)),k=cross(n,t);return norm(add(add(mul(t,s*cosf(a)),mul(k,s*sinf(a))),mul(n,c)));}
static float G1(float c,float al){float a2=al*al;return 2*c/(c+sqrtf(a2+(1-a2)*c*c));}
/* luz verde dos sensores, embaixo do módulo, virada para dentro da volta */
static v3 sensor(v3 p,v3 n){if(!VERDE)return V(0,0,0);v3 r=V(0,0,0);for(int i=-1;i<=1;i+=2){v3 c=V(i*.35f,-1.52f,LZ+.07f);v3 d=sub(c,p);float d2=dot(d,d);v3 l=mul(d,1/sqrtf(d2));float fe=fmaxf(dot(l,V(0,-.985f,.17f)),0);fe=powf(fe,30);float cs=fmaxf(dot(n,l),0)*fe*5;if(cs<=1e-4f)continue;float T;hit H;if(anda(add(p,mul(n,.004f)),l,&T,&H)&&T*T<d2-.03f)continue;r=add(r,mul(V(.05f,1.f,.42f),cs/d2));}return r;}
static v3 traca(v3 o,v3 d,rng*r,int*acertou,float*sombra){v3 T=V(1,1,1),L=V(0,0,0);int espec=1;*acertou=0;*sombra=1;
 for(int k=0;k<6;k++){float t;hit H;if(!anda(o,d,&t,&H)){
   if(d.z<-1e-4f&&o.z>0){ /* mesa: na primeira batida vira só sombra; depois, um cinza escuro que rebate */
     float tm=-o.z/d.z;v3 p=add(o,mul(d,tm));if(k==0){v3 w=hemi(V(0,0,1),r);float tt;hit HH;v3 com=V(0,0,0),sem=fundo(p,w,1);if(!anda(add(p,V(0,0,.002f)),w,&tt,&HH))com=sem;sombra[1]=dot(com,V(.3f,.5f,.2f));sombra[2]=dot(sem,V(.3f,.5f,.2f));if(VERDE){v3 s=sensor(add(p,V(0,0,.002f)),V(0,0,1));L=add(L,mul(s,.10f));}return L;}
     v3 n=V(0,0,1);if(espec)L=add(L,mul(had(T,fundo(p,V(d.x,d.y,-d.z),1)),.42f));T=had(T,V(.12f,.10f,.095f)); o=add(p,V(0,0,.002f));L=add(L,had(T,sensor(o,n)));d=hemi(n,r);espec=0;continue;}
   v3 f=fundo(o,d,1);float m=espec?1:1;L=add(L,had(T,mul(f,m)));break;}
  if(k==0)*acertou=1;v3 p=add(o,mul(d,t));v3 n=normal(p,H.m==3?.0012f:.0011f);if(dot(n,d)>0)n=sub(n,mul(d,1.02f*dot(n,d)));n=norm(n);v3 v=mul(d,-1);float nv=fmaxf(dot(n,v),1e-3f);v3 no;
  if(H.m==3){ /* aço polido, com risquinhos finos */
    float g=ns(p.x*9+3,p.z*7)+.5f*ns(p.x*31,p.z*23+9);float f1=ns(p.x*4+p.y*4,p.z*260)-.5f;n=norm(add(n,V(.004f*f1,.004f*f1,.012f*f1)));float al=.055f+.05f*g*g;v3 h=ggx(n,al,r);no=sub(mul(h,2*dot(v,h)),v);float nl=dot(n,no);if(nl<=0)break;float vh=fmaxf(dot(v,h),0),nh=fmaxf(dot(n,h),1e-3f);v3 F0=V(.52f,.505f,.49f);float c=powf(1-vh,5);v3 F=add(F0,mul(sub(V(1,1,1),F0),c));T=had(T,mul(F,fminf(G1(nl,al)*G1(nv,al)*vh/(nv*nh),4)));espec=1;}
  else{float cor=1,al,F0;v3 a;if(H.m==4){a=V(.012f,.012f,.013f);al=.28f;F0=.04f;}else{trico(H.u,H.v,&cor);float des=.85f+.3f*ns(H.u*2.1f,H.v*1.7f+4);a=mul(V(.052f,.050f,.052f),cor*des);al=.5f;F0=.04f;float bo=ss(.9f,.925f,fabsf(H.v));a=mul(a,1-.45f*bo);}
    float F=F0+(1-F0)*powf(1-nv,5);float ps=cl(F*1.6f+.12f,.12f,.6f);L=add(L,had(T,had(a,sensor(add(p,mul(n,.003f)),n))));
    if(U(r)<ps){v3 h=ggx(n,al,r);no=sub(mul(h,2*dot(v,h)),v);float nl=dot(n,no);if(nl<=0)break;float vh=fmaxf(dot(v,h),0),nh=fmaxf(dot(n,h),1e-3f);float fr=F0+(1-F0)*powf(1-vh,5);T=mul(T,fminf(fr*G1(nl,al)*G1(nv,al)*vh/(nv*nh),4)/ps);espec=1;}
    else{no=hemi(n,r);float pelo=H.m==4?0:.05f*powf(1-nv,3)*3.1416f;T=had(T,mul(add(mul(a,1-F),V(pelo,pelo,pelo)),1/(1-ps)));espec=0;}}
  o=add(p,mul(n,.0016f));d=norm(no);if(k>2){float q=fmaxf(T.x,fmaxf(T.y,T.z));if(q<.4f){if(U(r)>q/.4f)break;T=mul(T,.4f/q);}}}
 return L;}
int main(int c,char**a){int W=atoi(a[1]),H=atoi(a[2]),N=atoi(a[3]);VERDE=c>5;float gi=getenv("GIRO")?atof(getenv("GIRO")):-32,el=getenv("ALTO")?atof(getenv("ALTO")):24;
 float G=gi*M_PI/180,E=el*M_PI/180;v3 alvo=V(0,-.25f,.86f);float D=17;v3 dir=V(sinf(G)*cosf(E),-cosf(G)*cosf(E),sinf(E));v3 cam=add(alvo,mul(dir,D));v3 f=norm(sub(alvo,cam)),dd=norm(cross(f,V(0,0,1))),up=cross(dd,f);
 #define R(x,y,z) add(alvo,add(add(mul(dd,x),mul(up,y)),mul(f,z)))
 poeLuz(R(-6.5f,4.6f,-4.5f),alvo,3.2f,2.6f,.6f,V(9.2f,7.9f,6.7f));   /* principal, quente, de cima à esquerda, na frente */
 poeLuz(R(6.4f,2.2f,2.2f),alvo,.8f,3.8f,.6f,V(6.5f,7.8f,10.f));        /* contorno frio, à direita */
 poeLuz(R(-.8f,7.6f,7.f),alvo,4.6f,2.4f,.05f,V(3.2f,2.75f,2.5f));        /* por trás, em cima: acende o fio de aço */
 poeLuz(R(-9.f,-.6f,-3.f),alvo,.9f,4.5f,.1f,V(6.2f,5.8f,5.5f));        /* tira estreita à esquerda, que corre na placa */
 float*im=calloc(W*H*4,sizeof(float));float larg=5.6f;
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){rng r={(uint64_t)(j*W+i+1)*0x9E3779B97F4A7C15ull^(VERDE?77:5)};for(int k=0;k<8;k++)U(&r);v3 s=V(0,0,0);float al=0,sc=0,ss_=0;int fora=0;
  for(int k=0;k<N;k++){float x=(i+U(&r)+U(&r)-.5f-W*.5f)/W*larg,y=-(j+U(&r)+U(&r)-.5f-H*.5f)/W*larg;v3 foco=add(alvo,add(mul(dd,x),mul(up,y)));foco=add(foco,mul(f,-1.7f));float an=6.2831853f*U(&r),ra=.075f*sqrtf(U(&r));v3 o=add(cam,add(mul(dd,ra*cosf(an)),mul(up,ra*sinf(an))));v3 d=norm(sub(foco,o));int ac;float so[3]={1,0,0};v3 l=traca(o,d,&r,&ac,so);float m=fmaxf(l.x,fmaxf(l.y,l.z));if(m>12)l=mul(l,12/m);if(ac||VERDE)s=add(s,l);if(ac)al++;else{fora++;sc+=so[1];ss_+=so[2];}}
  float*q=im+(j*W+i)*4;q[0]=s.x/N;q[1]=s.y/N;q[2]=s.z/N;q[3]=al/N;float raz=ss_>0?cl(sc/ss_,0,1):1;q[3]+=(1-al/N)*(1-raz)*.92f;}
 FILE*o=fopen(a[4],"wb");fwrite(im,4,W*H*4,o);fclose(o);return 0;}
