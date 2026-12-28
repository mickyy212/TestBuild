'use strict';
/* The GPU paints each world pixel from its physical state: slope light, long shadows, water depth, glow, cloud and rain. */
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 res, cam, sunv; uniform float zoom, time, sea, day, dusk, cloudA, flash, borders, windx, calm, rho, dayT; uniform vec3 eye, cm; uniform vec2 yw; uniform int mode; uniform vec3 civ[17]; uniform vec4 brush;
uniform sampler2D tH, tWt, tL, tA, tB, tS, tD, tAir, tLit, tTer, tSur;
out vec4 o;
const ivec2 WS=ivec2(${W},${H});
float hs(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*43.7); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
ivec2 cl(ivec2 c){ return clamp(c,ivec2(0),WS-1); }
float Hh(ivec2 c){ return texelFetch(tH,cl(c),0).r; }
float Wt(ivec2 c){ return texelFetch(tWt,cl(c),0).r; }
float bay(ivec2 c){ int x=c.x&3,y=c.y&3; int v=((x^y)&1)*8+(y&1)*4+(((x^y)>>1)&1)*2+((y>>1)&1); return (float(v)+.5)/16.; }
vec3 ramp(float t){ return t<.25?mix(vec3(.20,.25,.62),vec3(.25,.65,.85),t*4.):t<.5?mix(vec3(.25,.65,.85),vec3(.95,.92,.62),t*4.-1.):t<.75?mix(vec3(.95,.92,.62),vec3(.95,.55,.2),t*4.-2.):mix(vec3(.95,.55,.2),vec3(.65,.08,.12),t*4.-3.); }
vec3 matc(int m,float n,float k){
  vec3 a,b;
  if(m==0){a=vec3(.44,.31,.20);b=vec3(.55,.40,.26);} else if(m==1){a=vec3(.84,.70,.44);b=vec3(.94,.83,.58);}
  else if(m==2){a=vec3(.43,.42,.44);b=vec3(.53,.51,.51);} else if(m==3){a=vec3(.20,.19,.22);b=vec3(.30,.28,.31);}
  else if(m==4){a=vec3(.30,.28,.28);b=vec3(.42,.39,.38);} else if(m==5){a=vec3(.10,.09,.15);b=vec3(.24,.20,.34);}
  else if(m==6){a=vec3(.52,.74,.70);b=vec3(.78,.94,.90);} else if(m==7){a=vec3(.42,.40,.42);b=n>mix(.72,.93,calm)?(k>.5?vec3(.95,.72,.25):vec3(.35,.80,.74)):vec3(.55,.52,.50);}
  else if(m==8){a=vec3(.60,.46,.30);b=vec3(.70,.56,.38);} else if(m==9){a=vec3(.55,.53,.52);b=vec3(.68,.66,.63);}
  else if(m==10){a=vec3(.38,.33,.30);b=vec3(.60,.50,.42);} else if(m==11){a=vec3(.40,.27,.16);b=vec3(.46,.32,.19);}
  else {a=vec3(.60,.57,.52);b=vec3(.72,.69,.63);}
  return mix(a,b,mix(floor(n*4.)/3.,.5+(floor(n*4.)/3.-.5)*.45,calm)); // quieter ground up close
}
float box(vec2 p,vec2 c,vec2 b,float r){ vec2 q=abs(p-c)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float soft(vec2 p){ return texture(tSur,p/vec2(WS)).r*123.2-3.; }
float surf(vec2 p){ return soft(p)*.42*rho; }
vec3 rayOf(vec2 sc){ vec2 s=sc-res*.5; float b=-cm.z*cm.x+s.y*cm.y; return vec3(s.x*yw.y+b*yw.x,-s.x*yw.x+b*yw.y,-cm.z*cm.y-s.y*cm.x); }
// walk the ray into the raised model: 0 miss, 1 land, 2 the cut front, 3 a cut side
int model(vec3 r,out vec3 p){
  p=vec3(0.); if(r.z>-1e-3) return 0; float tl=-4.*rho,hm=51.*rho,ta=max(0.,(hm-eye.z)/r.z),tb=(tl-eye.z)/r.z; int f=1;
  float y0=(float(WS.y)-.01-eye.y)/r.y,y1=-eye.y/r.y; if(r.y>0.){ float q=y0;y0=y1;y1=q; } else if(y0>ta){ ta=y0;f=2; } if(y1<tb) tb=y1; if(r.y>0.&&y0>ta) ta=y0;
  float rx=abs(r.x)<1e-4?1e-4:r.x,xa=-eye.x/rx,xb=(float(WS.x)-.01-eye.x)/rx,xl=min(xa,xb),xh=max(xa,xb); if(xl>ta){ ta=xl;f=3; } tb=min(tb,xh); if(ta>=tb) return 0;
  p=eye+r*ta; if(p.z<surf(p.xy)) return f==1?1:f;
  float dt=(tb-ta)/110.,t=ta; for(int i=0;i<110;i++){ t+=dt; p=eye+r*t; if(p.z<surf(p.xy)){ float a=t-dt,b=t; for(int j=0;j<5;j++){ float m=(a+b)*.5; p=eye+r*m; if(p.z<surf(p.xy)) b=m; else a=m; } p=eye+r*b; return 1; } }
  return 0;
}
vec3 cutaway(float x,float dy,ivec2 e){ // sea, soil, rock and magma, seen from the side
  float w=Wt(e),wd=w>.1?clamp(w*.8,2.,22.):0.,dd=dy-wd,nn=hs(floor(vec2(x*.5,dy*.5))); vec3 col; float deep=40.+max(0.,Hh(e)+w-sea)*.55;
  if(dy<wd){ col=mix(vec3(.30,.72,.80),vec3(.05,.22,.42),dy/22.); if(dy<1.6) col=vec3(.80,.96,.98); }
  else { float b=dd+vn(vec2(x*.045,2.))*7.; col=wd<=0.&&dd<2.4?vec3(.36,.60,.24):b<10.?mix(vec3(.44,.29,.17),vec3(.52,.36,.22),step(.5,nn)):b<17.?mix(vec3(.62,.47,.31),vec3(.55,.41,.28),step(.6,nn)):mix(vec3(.33,.31,.34),vec3(.41,.39,.41),step(.55,nn)); if(b>14.&&hs(floor(vec2(x,dy)/3.)+9.)>.97) col=nn>.5?vec3(.95,.74,.28):vec3(.38,.80,.76);
    float mg=vn(vec2(x*.05,(deep-dy)*.2+time*.05))+smoothstep(17.,2.,deep-dy)*.75; if(mg>1.1) col=mg>1.40?vec3(1.,.80,.32):mg>1.24?vec3(1.,.50,.14):vec3(.72,.18,.08); }
  return col*mix(.75,1.02,day);
}
float bx(vec3 r,vec3 a,vec3 b,out vec3 n){ vec3 i=1./(r+vec3(1e-5)),p=(a-eye)*i,q=(b-eye)*i,lo=min(p,q),hi=max(p,q); float tn=max(max(lo.x,lo.y),lo.z),tf=min(min(hi.x,hi.y),hi.z); n=vec3(0.); if(tn>tf||tn<0.) return 1e9; n=tn==lo.x?vec3(-sign(r.x),0.,0.):tn==lo.y?vec3(0.,-sign(r.y),0.):vec3(0.,0.,-sign(r.z)); return tn; }
const float FLR=-400.,WALL=-470.,RW=1720.;
vec3 panel(vec2 q,float w){ // plain raised mahogany panels
  float k=mod(q.x,w),v=q.y; vec3 c=vec3(.215,.120,.090)*(.92+.16*vn(vec2(q.x*.05,q.y*.008))); float lo=step(v,-150.); float a=v<-150.?-370.:-120.,b=v<-150.?-180.:420.; vec2 e=min(vec2(k-16.,v-a),vec2(w-16.-k,b-v)); float m=min(e.x,e.y); if(m>0.&&m<5.) c*=1.22; else if(m>=5.&&m<9.) c*=.82; if(abs(v+150.)<11.) c=vec3(.38,.16,.10); if(v<-384.||v>452.) c=vec3(.33,.13,.085); return c; }
vec3 fireCol(vec2 q){ float f=vn(vec2(q.x*6.,q.y*4.-time*2.2))*.7+vn(vec2(q.x*13.,q.y*8.-time*3.6))*.3,v=f+.45-q.y*1.5-abs(q.x-.5)*1.3; if(q.y<.12&&abs(q.x-.5)<.33) return mix(vec3(.16,.08,.06),vec3(.85,.28,.08),step(.5,vn(vec2(q.x*20.,time)))); return v>.62?vec3(1.,.90,.55):v>.42?vec3(1.,.62,.18):v>.24?vec3(.85,.28,.07):vec3(.05,.03,.03); }
vec3 roomLight(vec3 p,vec3 n){
  float fl=.92+.08*sin(time*7.)*sin(time*4.3+1.); vec3 L=vec3(.27,.20,.19),d; float l;
  d=vec3(905.,-330.,215.)-p; l=length(d); L+=vec3(1.75,1.10,.55)*(.25+.75*max(0.,dot(n,d/l)))/(1.+l*l/60000.);
  d=vec3(-190.,-170.,250.)-p; l=length(d); L+=vec3(1.45,.90,.48)*(.25+.75*max(0.,dot(n,d/l)))/(1.+l*l/50000.);
  d=vec3(330.,-250.,-270.)-p; l=length(d); L+=vec3(1.5,.62,.22)*fl*(.25+.75*max(0.,dot(n,d/l)))/(1.+l*l/42000.);
  for(int i=0;i<3;i++){ d=vec3(i==0?20.:i==1?640.:1250.,WALL+40.,170.)-p; l=length(d); L+=vec3(1.1,.62,.28)*(.3+.7*max(0.,dot(n,d/l)))/(1.+l*l/16000.); }
  // light thrown back up from the bright landscape
  l=length(max(abs(p.xy-vec2(512.,320.))-vec2(546.,354.),0.)); L+=vec3(.50,.47,.33)*exp(-l/170.)*exp(-max(0.,-p.z)/260.); return L;
}
vec3 frameArt(vec2 v,vec2 h,float k){ vec2 a=abs(v); if(a.x>h.x+15.||a.y>h.y+15.) return vec3(-1.); if(a.x>h.x||a.y>h.y) return (a.x>h.x+10.||a.y>h.y+10.)?vec3(.55,.36,.14):vec3(.86,.62,.26); vec2 q=floor(v/5.)*5.; float hl=-h.y*.25+(vn(vec2(q.x*.03,k))-.5)*h.y; vec3 c=mix(vec3(.55,.42,.32),vec3(.20,.28,.38),(q.y+h.y)/(2.*h.y)); if(length(q-vec2(h.x*.35,h.y*.35))<h.y*.2) c=vec3(.93,.80,.55); if(q.y<hl) c=vec3(.17,.23,.17); if(q.y<hl-h.y*.35) c=vec3(.13,.24,.30); return c; }
vec3 room(vec3 r,vec2 sc){
  float best=1e9,t; vec3 n=vec3(0.,0.,1.),m; int id=0;
  if(r.z<0.){ best=(FLR-eye.z)/r.z; id=1; } t=((r.y<0.?WALL:2100.)-eye.y)/r.y; if(t>0.&&t<best){ best=t;id=2;n=vec3(0.,-sign(r.y),0.); }
  t=((r.x<0.?-900.:RW)-eye.x)/r.x; if(t>0.&&t<best){ best=t;id=3;n=vec3(-sign(r.x),0.,0.); }
  float T=-4.*rho;
#define B(a,b,k) t=bx(r,a,b,m); if(t<best){best=t;n=m;id=k;}
  B(vec3(-34.,-34.,FLR),vec3(1058.,674.,T),4) B(vec3(-46.,-46.,FLR),vec3(1070.,686.,FLR+34.),5) B(vec3(-44.,-44.,T-20.),vec3(1068.,684.,T-7.),5)
  B(vec3(90.,WALL,FLR),vec3(570.,WALL+72.,40.),7) B(vec3(60.,WALL,40.),vec3(600.,WALL+98.,62.),8)
  B(vec3(1010.,WALL+20.,-300.),vec3(1520.,-250.,-200.),10) B(vec3(1000.,WALL+14.,-300.),vec3(1530.,WALL+66.,10.),11) B(vec3(985.,WALL+20.,-300.),vec3(1035.,-250.,-130.),10) B(vec3(1500.,WALL+20.,-300.),vec3(1550.,-250.,-130.),10)
  B(vec3(1690.,-300.,FLR),vec3(RW,640.,520.),9)
  B(vec3(1150.,250.,T-14.),vec3(1390.,560.,T),6) B(vec3(1255.,385.,FLR),vec3(1285.,415.,T-14.),6) B(vec3(1195.,325.,FLR),vec3(1345.,475.,FLR+16.),6)
  B(vec3(-110.,-330.,T-14.),vec3(75.,-165.,T),6) B(vec3(-30.,-260.,FLR),vec3(-5.,-235.,T-14.),6)
  B(vec3(898.,-337.,FLR),vec3(912.,-323.,170.),8) B(vec3(865.,-370.,FLR),vec3(945.,-290.,FLR+12.),8)
  B(vec3(-197.,-177.,FLR),vec3(-183.,-163.,215.),8)
  vec3 p=eye+r*best,q=floor(p/4.)*4.+2.; vec3 col=vec3(.2);
  // lamp shades: glowing cones, met before whatever is behind them
  for(int i=0;i<2;i++){ vec3 c=i==0?vec3(905.,-330.,215.):vec3(-190.,-170.,250.); vec2 dv=r.xy; float tt=dot(c.xy-eye.xy,dv)/dot(dv,dv); vec3 s=eye+r*tt-c; float hh=i==0?52.:34.; if(tt>0.&&tt<best&&abs(s.z)<hh){ float w=(i==0?46.:34.)+(-s.z/hh+1.)*(i==0?20.:26.); float a=length(s.xy); if(a<w){ float f=floor((a/w)*5.)/5.; col=mix(vec3(1.,.90,.62),vec3(.90,.60,.28),f); if(abs(s.z)>hh-6.) col=vec3(.62,.36,.16); return col; } } }
  if(id==4){ if(n.z>.5){ col=vec3(.33,.13,.085); vec2 a=abs(p.xy-vec2(512.,320.))-vec2(512.,320.); float e=max(a.x,a.y); if(e<4.) col=vec3(.12,.05,.04); else if(e<9.||e>30.) col=vec3(.56,.39,.18); }
    else { float x=n.y!=0.?p.x+34.:p.y+34.; float w=n.y!=0.?182.:177.; float k=mod(x,w),v=p.z; vec2 e=min(vec2(k-18.,v-FLR-56.),vec2(w-18.-k,-44.-v)); float mm=min(e.x,e.y); col=vec3(.21,.080,.060)*(.92+.16*vn(vec2(q.z*.05,x*.012))); if(mm>0.&&mm<4.) col*=1.7; else if(mm>=4.&&mm<8.) col*=.6; } }
  else if(id==5) col=p.z>-60.?vec3(.42,.27,.13):vec3(.24,.095,.065);
  else if(id==6) col=vec3(.36,.16,.095)*(.9+.2*vn(q.xy*.03)); else if(id==8) col=vec3(.40,.19,.10);
  else if(id==1){ vec2 u=vec2(q.y,q.x); float pl=floor(u.y/46.); col=mix(vec3(.25,.135,.085),vec3(.36,.205,.125),hs(vec2(pl,floor((u.x+hs(vec2(pl,1.))*400.)/330.)))); if(mod(u.y,46.)<4.||mod(u.x+hs(vec2(pl,1.))*400.,330.)<4.) col*=.62; float sh=length(max(abs(p.xy-vec2(512.,320.))-vec2(546.,354.),0.)); col*=.35+.65*smoothstep(0.,150.,sh); }
  else if(id==2){ col=panel(vec2(p.x+30.,p.z),170.); vec3 a=frameArt(p.xz-vec2(330.,215.),vec2(125.,78.),3.); if(a.x>=0.) col=a; a=frameArt(p.xz-vec2(1120.,220.),vec2(80.,95.),9.); if(a.x>=0.) col=a;
    for(int i=0;i<3;i++){ vec2 s=p.xz-vec2(i==0?20.:i==1?640.:1250.,150.); if(abs(s.x)<4.&&s.y>-46.&&s.y<4.) col=vec3(.86,.62,.26); if(length((s-vec2(0.,-46.))*vec2(1.,.7))<13.) col=vec3(.70,.47,.18); for(int j=0;j<2;j++){ vec2 g=s-vec2(j==0?-19.:19.,22.); if(abs(g.x)<13.-abs(g.y)*.12&&abs(g.y)<21.) return mix(vec3(1.,.90,.62),vec3(.98,.66,.28),abs(g.x)/13.); if(abs(g.y+24.)<3.&&abs(g.x)<19.) col=vec3(.86,.62,.26); } } }
  else if(id==3) col=panel(vec2(p.y,p.z),170.);
  else if(id==7){ col=vec3(.31,.125,.08); vec2 v=vec2(abs(p.x-330.),p.z-FLR); if(n.y>.5){ if(v.x<112.&&v.y<262.) return fireCol(vec2((q.x-218.)/224.,(q.z-FLR)/250.)); if(v.x<168.&&v.y<318.){ float mv=vn(q.xz*.022+vn(q.xz*.05)*2.); col=abs(mv-.5)<.045?vec3(.56,.60,.58):vec3(.82,.84,.80); if(v.x>162.||v.y>312.||(v.x<118.&&v.y<268.)) col=vec3(.62,.44,.20); } else if(v.x>190.&&v.x<196.) col*=1.6; } }
  else if(id==9){ col=vec3(.25,.10,.07); if(n.x<-.5){ float sf=mod(p.z-FLR,112.),row=floor((p.z-FLR)/112.),b=mod(p.y+300.,235.); if(sf>10.&&b>12.){ float bw=floor(p.y/17.),hh=hs(vec2(bw,row)); col=vec3(.07,.035,.03); if(sf<58.+hh*40.&&hh>.10){ float kk=hs(vec2(bw,row+7.)); col=kk<.3?vec3(.45,.14,.12):kk<.55?vec3(.17,.24,.32):kk<.8?vec3(.38,.27,.13):vec3(.20,.27,.17); if(mod(p.y,17.)<3.) col*=.5; } } } }
  else { col=vec3(.42,.40,.23); vec2 g=mod(n.z>.5?p.xy:n.y!=0.?p.xz:p.yz,44.)-22.; if(length(g)<5.) col*=.55; else if(abs(abs(g.x)-abs(g.y))<2.) col*=.80; if(id==11){ float up=p.z-10.+pow(abs(p.x-1265.)/265.,2.)*0.; if(p.z>-6.) col=vec3(.34,.15,.09); } if(n.z>.5) col*=1.15; }
  col*=roomLight(p,n); col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,.72)*.80; // the room stays quiet behind the world
  float a=length((sc/res-.5)*vec2(1.,.9)); col*=1.-smoothstep(.30,.75,a)*.55; return floor(col*30.+hs(floor(p.xy/4.)+floor(p.z/4.))*.5)/30.;
}
void main(){
  vec2 sc=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y), wp=cam+sc/zoom;
  if(rho>0.||wp.x<0.||wp.y<0.||wp.x>=float(WS.x)||wp.y>=float(WS.y)){
    vec3 r=rayOf(sc),p; int k=rho>0.?model(r,p):0; if(k==0){ o=vec4(room(r,sc)+flash*.18,1.); return; }
    if(k>1){ ivec2 e=ivec2(p.xy); float up=surf(p.xy); o=vec4(cutaway(k==2?p.x:p.y,(up-p.z)/max(rho,.01),e)*(k==2?1.:.72),1.); return; } wp=p.xy; }
  ivec2 c=ivec2(floor(wp)); vec2 cf=vec2(c);
  float h=Hh(c), w=Wt(c), lv=texelFetch(tL,c,0).r; vec4 A=texelFetch(tA,c,0), B=texelFetch(tB,c,0); vec2 guv=(cf+.5)/vec2(WS); vec4 air=texture(tAir,guv); vec4 lit=texture(tLit,guv);
  float n=hs(cf), n2=hs(cf+91.7), T=air.b*110.-50., mo=A.a*255., d4=bay(c);
  int m=int(A.r*255.+.5); vec3 col; float em=0., spec=0.;
  float hl=Hh(c-ivec2(1,0)),hr=Hh(c+ivec2(1,0)),hu=Hh(c-ivec2(0,1)),hd=Hh(c+ivec2(0,1));
  // ground
  col=matc(m,mix(n*.7+vn(cf*.35)*.3,n*.12+vn(cf*.10)*.88,calm),n2);
  float cn=mix(n,vn(cf*mix(.42,.16,calm)+17.),mix(.62,1.,calm)), shd=0.; cn=clamp((cn-.5)*1.35+.5,0.,1.); // clustered grain reads as brushwork, not static
  float g=A.g;
  float dens=(m==1||m==2||m==7||m==3)?g*mix(1.25,.95,calm):g;
  if(dens>.06+cn*.72*(1.05-dens*.45)){
    float dry=clamp((78.-mo)/50.,0.,1.), hot=clamp((T-20.)/9.,0.,1.), cold=clamp((9.-T)/11.,0.,1.);
    vec3 q=mix(vec3(.36,.60,.24),vec3(.72,.67,.32),dry); q=mix(q,mix(vec3(.20,.52,.22),vec3(.82,.70,.36),dry),hot); q=mix(q,mix(vec3(.38,.50,.36),vec3(.55,.52,.40),dry),cold);
    float t=floor((n2*mix(.5,.08,calm)+mix(vn(cf*.12),fb(cf*.045),calm)*mix(.7,1.05,calm))*4.)/4.; col=q*mix(.80+t*.30,.86+t*.20,calm); if(m==2||m==7||m==3) col*=.80;
    if(n>mix(.987,.9985,calm)&&g>.7&&T>8.&&dry<.5) col=n2>.66?vec3(.98,.86,.42):n2>.33?vec3(.95,.62,.70):vec3(.97,.96,.92);
  }
  // slope light, stepped like hand-shaded pixels
  float sl=(h-hl)*sunv.x+(hr-h)*sunv.x*.6+(h-hu)*sunv.y+(hd-h)*sunv.y*.6; if(rho>.5) sl=((soft(cf+3.*vec2(1.,0.))-soft(cf-3.*vec2(1.,0.)))*sunv.x+(soft(cf+3.*vec2(0.,1.))-soft(cf-3.*vec2(0.,1.)))*sunv.y)*.42; float shade=1.+clamp(sl*.12,-.40,.27);
  shade=floor(shade*11.+mix(n*.5,.5,calm))/11.; shade*=1.+clamp((h-sea-6.)/220.,0.,.14);
  if(w<.06){ float s=0.; for(int k=1;k<9;k++){ float r=float(k)*(1.+float(k)*.22); vec2 q=cf-sunv*r; if(rho>.5?soft(q)>soft(cf)+2.5+r*mix(.95,.42,dusk):Hh(ivec2(q))>h+1.2+r*mix(.95,.42,dusk)) {s=1.;break;} } shd=s*day*.8;
    if(texelFetch(tS,c,0).a<.5||rho>.5) for(int k=1;k<8;k++){ float r=float(k); if(texelFetch(tS,cl(ivec2(cf-sunv*r*mix(.75,1.35,dusk)-vec2(0.,r*.75))),0).a>.98) {shd=max(shd,day*.85);break;} } }
  float hollow=(Hh(c+ivec2(4,0))+Hh(c-ivec2(4,0))+Hh(c+ivec2(0,4))+Hh(c-ivec2(0,4)))*.25-h; if(w<.06&&rho<.5) shade*=clamp(1.-hollow*.032,.84,1.09);
  if(m==1&&w<.05){ float nw=max(max(Wt(c+ivec2(2,0)),Wt(c-ivec2(2,0))),max(Wt(c+ivec2(0,2)),Wt(c-ivec2(0,2)))); if(nw>.1) col*=vec3(.80,.78,.80); }
  float rad=B.a*255.;
  if(rad>14.&&n>.55){ col=mix(col,vec3(.45,.85,.25),.35*min(1.,rad/120.)); }
  // snow
  float sn=A.b; if(w<.3&&sn>.05+cn*.55){ col=mix(vec3(.76,.83,.92),vec3(.88,.92,.97),step(.4,n2)); }
  vec3 cool=mix(vec3(1.),vec3(.71,.76,.89),shd); col*=shade*cool;
  // water
  if(w>.045){
    float dl=w; vec3 deep=vec3(.05,.20,.38),mid=vec3(.09,.40,.58),sh=vec3(.27,.68,.72); float warm=clamp((T-4.)/20.,0.,1.); sh=mix(vec3(.36,.58,.64),sh,warm); mid=mix(vec3(.14,.35,.50),mid,warm);
    float s0=h+w, sL=hl+Wt(c-ivec2(1,0)), sU=hu+Wt(c-ivec2(0,1)), sR=hr+Wt(c+ivec2(1,0));
    float k=log2(1.+dl)/4.6; k=floor(k*15.+n*.35+vn(cf*.07)*.8)/15.; vec3 wc=k<.35?mix(sh,mid,k/.35):mix(mid,deep,min(1.,(k-.35)/.65));
    float rip=vn(vec2(cf.x*.16+time*.35,cf.y*.42-time*.12))+vn(vec2(cf.x*.10-time*.25,cf.y*.5+time*.2));
    if(k<.36&&w>.3){ float ca=abs(vn(cf*.24+vec2(time*.22,time*.13))-vn(cf*.24+vec2(-time*.18,31.))); if(ca<.055&&rho<.5) wc=mix(wc,vec3(.72,.95,.90),.42*day+.06); }
    float gli=vn(vec2(cf.x*.42+time*.8,cf.y*1.25-time*.3)); if(gli>.86&&rho<.5) wc+=mix(vec3(.16,.18,.17)*day,vec3(.42,.24,.10),dusk);
    if(rip>1.42) wc*=mix(1.12,1.04,rho); else if(rip<.52) wc*=mix(.92,.97,rho); if(rip>1.60&&n>.4&&rho<.5) wc=mix(wc,vec3(.86,.96,.98),.5*day+.08);
    float wl=clamp((s0-sL)*sunv.x+(s0-sU)*sunv.y+(sR-s0)*sunv.x*.5,-1.6,1.6); wc*=1.+wl*.32;
    float up=s0-sea; if(dl>1.&&abs(up)<40.&&up>2.2&&h<sea){ wc=mix(wc,vec3(.55,.80,.84),clamp((up-2.)*.09,0.,.6)); if(up>4.&&n>.5) wc=vec3(.93,.98,1.); }
    float edge=min(min(Wt(c+ivec2(2,0)),Wt(c-ivec2(2,0))),min(Wt(c+ivec2(0,2)),Wt(c-ivec2(0,2))));
    if(edge<.05&&dl>mix(.12,1.1,rho)&&h<sea){ float f=sin(time*1.1+vn(cf*.08)*14.+dl*2.5); if(f>.25+n*.5) wc=mix(wc,vec3(.93,.98,.98),.75); }
    if(m==11||mo<1.) wc=wc;
    col=mix(col*vec3(.66,.86,.92),wc,clamp(.35+dl*.55,0.,1.));
    if(B.g>.1+n*.8){ float cr=vn(cf*.18+vec2(vn(cf*.07)*6.)); col=mix(vec3(.70,.85,.93),vec3(.90,.96,1.),floor(vn(cf*.3)*3.)/2.); if(abs(cr-.5)<.035) col=vec3(.42,.66,.80); }
  }
  // oil and acid
  float go=B.b*255.; if(go>1.&&go<128.&&go/90.>n*.6){ col=mix(col,vec3(.06,.05,.09),.88)+.07*vec3(.5+.5*sin(cf.x*.3+time),.5+.5*sin(cf.y*.3+2.),.5+.5*sin(cf.x*.2-cf.y*.2)); }
  if(go>128.&&(go-128.)/70.>n*.5){ col=vec3(.55,.95,.20)*(.75+.35*vn(cf*.4+time*.8)); em=.35; }
  // lava
  if(lv>.02){ float t=vn(cf*.22+vec2(time*.16,-time*.10))*.6+vn(cf*.6-time*.2)*.3+min(lv,3.)*.10; t=floor(t*7.+d4)/7.; col=t<.42?vec3(.34,.07,.06):t<.62?vec3(.86,.22,.05):t<.80?vec3(1.,.52,.10):vec3(1.,.88,.42); em=t<.42?.45:1.; }
  // sprites
  vec4 S=texelFetch(tS,c,0); if(rho>.5&&m!=11) S=vec4(0.); // in the leaning view these stand up as models instead
  if(S.a>.99){ if(S.a>.998){ col=S.rgb*(.84+.16*shade)*mix(vec3(1.),cool,.35); em=0.; if(A.b>.55&&n>.45&&S.g>.2) col=mix(col,vec3(.93,.96,1.),.6); } else if(S.a>.994){ float on=step(hs(cf*.37+3.),.72); col=mix(S.rgb,vec3(1.,.80,.42),on*(1.-day)); em=on*(1.-day); } else { col=S.rgb; em=1.; } }
  else if(S.a>0.) col=mix(col,S.rgb,S.a*(.45+.55*day));
  // fire
  if(B.r>.02){ float f=hs(cf+floor(time*11.)); if(f<.35+B.r*.6){ col=f<.22?vec3(1.,.93,.55):f<.5?vec3(1.,.62,.14):vec3(.92,.26,.06); em=1.; } else col*=.45; }
  else if(B.r<=.02){ float bf=texelFetch(tB,cl(c+ivec2(0,1+int(n*2.))),0).r; if(bf>.1&&hs(cf+floor(time*13.))<.42){ col=vec3(1.,.55,.12); em=1.; } }
  vec4 D=texelFetch(tD,c,0); if(D.a>.994) { col=D.rgb; em=0.; } else if(D.a>.985){ col=D.rgb; em=1.; } else if(D.a>0.) col=mix(col,D.rgb,D.a);
  // borders
  int tr=int(texelFetch(tTer,cl(c+ivec2(int(vn(cf*.2)*4.)-2,int(vn(cf*.2+40.)*4.)-2))/4,0).r*255.+.5);
  if(borders>0.&&tr>0&&w<1.){ int e=0; for(int k=0;k<4;k++){ ivec2 q=c+ivec2(k==0?2:k==1?-2:0,k==2?2:k==3?-2:0); vec2 qf=vec2(q); int t2=int(texelFetch(tTer,cl(q+ivec2(int(vn(qf*.2)*4.)-2,int(vn(qf*.2+40.)*4.)-2))/4,0).r*255.+.5); if(t2!=tr) e=1; } if(em<.5&&D.a<.9) col=mix(col,civ[tr],e==1?mix(.5,.30,calm)*borders:(mode==4?.5:.05*borders)); }
  // light of day and night
  vec3 amb=mix(vec3(.24,.30,.52),vec3(1.02,1.,.97),day); amb=mix(amb,vec3(1.12,.80,.62),dusk*.62);
  float csh=texture(tAir,guv+vec2(-9.,-14.)/vec2(WS)).r; amb*=1.-smoothstep(.12,.42,csh)*.20*day;
  vec3 glow=lit.r*vec3(1.15,.62,.26)+lit.g*vec3(.98,.82,.50)+lit.b*vec3(.35,.95,.55);
  vec3 L=amb+glow*(1.25-day*.85); vec3 cc=col*L; col=mix(cc,col*1.05,em); col+=lit.r*vec3(.16,.05,.01)*(1.1-day*.6)+lit.g*vec3(.15,.085,.02)*(1.-day);
  // aurora over cold nights
  float lat=abs(cf.y/float(WS.y)-.5)*2.; if(lat>.70&&day<.5){ float au=vn(vec2(cf.x*.018+time*.05,cf.y*.004)); float bnd=smoothstep(.45,.6,au)*smoothstep(.70,.84,lat)*(.5-day); float st=vn(vec2(cf.x*.25+time*.4,3.)); col+=bnd*st*mix(vec3(.10,.85,.50),vec3(.55,.25,.85),fract(lat*3.+au)); }
  // sky: smoke, cloud, rain
  if(mode==0){
    float sm=air.g; if(sm>.02){ float f=fb(cf*.055+vec2(-time*.25,time*.05)); float a=smoothstep(.30,.75,sm*1.3+f*.55-.12)*smoothstep(.01,.12,sm); a=floor(a*9.+d4*.8)/9.; col=mix(col,vec3(.20,.18,.19)*(.45+.55*day)+lit.r*vec3(.30,.10,.02),min(a,.9)*mix(mix(.62,1.,cloudA),.45,calm)); }
    float cd=air.r; float f=fb(cf*.032+vec2(-time*.05*windx,0.)); float q=cd*1.15+f*.62-.60; if(q>0.&&cloudA>0.){ float a=min(1.,q*5.5); a=floor(a*9.+d4*.8)/9.; float f2=fb((cf+vec2(5.,7.))*.032+vec2(-time*.05*windx,0.)); float li=clamp(.90+(f-f2)*2.2-smoothstep(.25,.9,cd)*.34,.42,1.12); li=floor(li*8.+d4*.6)/8.; vec3 ccol=vec3(.97,.98,1.)*li*mix(amb,vec3(1.),.15); col=mix(col,ccol+flash*.4,clamp(a,0.,1.)*.80*cloudA); }
    float rn=air.a; if(rn>.03){ float r2=hs(vec2(cf.x,floor((cf.y-time*(T>0.?95.:16.))/ (T>0.?13.:9.)+hs(vec2(cf.x,1.))*7.))); float fr=fract((cf.y-time*(T>0.?95.:16.))/(T>0.?13.:9.)+hs(vec2(cf.x,1.))*7.); if(r2<min(.30,rn*.45)&&fr<(T>0.?.36:.12)) col=mix(col,T>0.?vec3(.74,.86,.95):vec3(1.),(T>0.?.42:.85)*mix(.65,1.,day)); }
  }
  if(mode==1) col=mix(col,ramp(clamp((T+20.)/65.,0.,1.)),.72);
  if(mode==2) col=mix(col,mix(vec3(.86,.72,.42),vec3(.10,.36,.66),floor(A.a*8.)/8.),w>.3?.15:.74);
  if(mode==3){ float e=(h-sea); vec3 q=e<0.?mix(vec3(.35,.68,.82),vec3(.05,.15,.35),clamp(-e/28.,0.,1.)):e<12.?mix(vec3(.30,.55,.32),vec3(.78,.78,.42),e/12.):e<40.?mix(vec3(.78,.78,.42),vec3(.56,.34,.22),(e-12.)/28.):mix(vec3(.56,.34,.22),vec3(1.),clamp((e-40.)/40.,0.,1.)); float ct=fract(h/4.); col=q*(ct<.12?.72:1.)*shade; }
  col+=flash*vec3(.55,.60,.70);
  if(brush.z>0.){ float bd=length(wp-brush.xy); if(abs(bd-brush.z)<max(.5,.8/zoom*1.2)) col=mix(col,vec3(1.,.98,.88),.75); }
  // grade: a little contrast and colour, darker toward the frame
  if(rho>0.){ float lp=length((cf-vec2(512.,320.))/vec2(780.,560.)); col*=mix(vec3(1.),vec3(1.10,1.02,.86)*(1.06-.42*lp*lp),rho*.9); col=mix(col,(1.-exp(-col*1.75))*1.06,rho); } // the lamp over the landscape
  if(mode==0){ col=clamp(col,0.,1.); col=mix(col,col*col*(3.-2.*col),.09); float lu=dot(col,vec3(.3,.59,.11)); col=mix(vec3(lu),col,1.09); vec2 vq=sc/res-.5; col*=1.-dot(vq,vq)*.26*(1.-rho); }
  o=vec4(col,1.);
}`;

let gl, prog, U = {}, TX = {}, cv; const view = { x: 0, y: 0, z: 3, tz: 3, x0: 0, y0: 0, x1: W, y1: H, mode: 0, borders: 0, clouds: true, day: 1, far: false, rs: 2, slow: 0, dayT: .32, dayAuto: true, angle: 'table', yaw: 0, camU: 0, tilt: 0 };
const airTex = new Uint8Array(GN * 4), litTex = new Uint8Array(GN * 4), la = new Float32Array(GN * 3), lb = new Float32Array(GN * 3);
function initGL(canvas) {
  cv = canvas; gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const mk = (n, w, h, i, f, t, lin) => { const x = gl.createTexture(), u = Object.keys(TX).length; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, x); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, lin ? gl.LINEAR : gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.texStorage2D(gl.TEXTURE_2D, 1, i, w, h); gl.uniform1i(gl.getUniformLocation(prog, n), u); TX[n] = { u, w, h, f, t }; };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const n of ['tH', 'tWt', 'tL']) mk(n, W, H, gl.R32F, gl.RED, gl.FLOAT); for (const n of ['tA', 'tB', 'tS', 'tD']) mk(n, W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
  mk('tAir', GW, GH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 1); mk('tLit', GW, GH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 1); mk('tTer', GW, GH, gl.R8, gl.RED, gl.UNSIGNED_BYTE); mk('tSur', GW, GH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 1);
  for (const n of ['res', 'cam', 'sunv', 'zoom', 'time', 'sea', 'day', 'dusk', 'cloudA', 'flash', 'borders', 'windx', 'calm', 'rho', 'dayT', 'eye', 'cm', 'yw', 'mode', 'civ', 'brush']) U[n] = gl.getUniformLocation(prog, n);
  const c = new Float32Array(51); CIVCOL.forEach((k, i) => { c[i * 3 + 3] = k[0] / 255; c[i * 3 + 4] = k[1] / 255; c[i * 3 + 5] = k[2] / 255; }); gl.uniform3fv(U.civ, c); return true;
}
function up(n, data, x = 0, y = 0, w = 0, h = 0) { const t = TX[n]; w = w || t.w; h = h || t.h; gl.activeTexture(gl.TEXTURE0 + t.u); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, t.w); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, t.f, t.t, data); }
const u8 = a => new Uint8Array(a.buffer), stat8 = u8(stat), dyn8 = u8(dyn);
function lights() {
  for (let k = 0; k < la.length; k++) la[k] = 0; for (let g = 0; g < GN; g++) if (lavaGlow[g] > .02) la[g * 3] = Math.min(2.2, lavaGlow[g] * 1.5);
  for (let k = 0; k < G.nf; k += 2) { const i = FL[k], g = gidx(i % W, (i / W) | 0); if (la[g * 3] < 2.4) la[g * 3] += .28; }
  for (const b of blds.values()) { if (b.prog < 1 || b.town.dead || b.k === 'farm') continue; const g = gidx(clamp(b.x + (b.w >> 1), 0, W - 1), clamp(b.y - 4, 0, H - 1)), t = b.town.civ.t; la[g * 3 + 1] += (b.k === 'camp' ? 1.7 : 0) + (t.electric ? 1.7 : t.steam ? 1.1 : .75); }
  for (const a of G.actors) if (a.k === 'dragon' && a.breath) { const X = clamp(a.x + a.f * 14 | 0, 0, W - 1), Y = clamp(a.y - 8 | 0, 0, H - 1); la[gidx(X, Y) * 3] += 5; }
  for (const p of G.parts) if (p.kind > 1) { const x = p.x | 0, y = (p.y - p.z) | 0; if (inW(x, y)) la[gidx(x, y) * 3] += .25; }
  for (const a of G.actors) if (a.k === 'meteor') { const x = a.x + a.z * .55 | 0, y = a.y - a.z | 0; for (const [X, Y, v] of [[x, y, 6], [a.x | 0, a.y | 0, 6 - a.z * .02]]) if (inW(X, Y)) la[gidx(X, Y) * 3] += v; } else if (a.k === 'bolt') la[gidx(clamp(a.x, 0, W - 1), clamp(a.y, 0, H - 1)) * 3 + 1] += 14;
  for (let pass = 0; pass < 3; pass++) { const s = pass & 1 ? lb : la, d = pass & 1 ? la : lb; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const g = (y * GW + x) * 3, l = x ? g - 3 : g, r = x < GW - 1 ? g + 3 : g, u = y ? g - GW * 3 : g, e = y < GH - 1 ? g + GW * 3 : g; d[g] = (s[g] * 2 + s[l] + s[r] + s[u] + s[e]) * .1667; d[g + 1] = (s[g + 1] * 2 + s[l + 1] + s[r + 1] + s[u + 1] + s[e + 1]) * .1667; } }
  for (let g = 0; g < GN; g++) { litTex[g * 4] = Math.min(255, lb[g * 3] * 235); litTex[g * 4 + 1] = Math.min(255, lb[g * 3 + 1] * 300); }
}
let fr = 0, all = true;
function draw(time, dt, sel, brush) {
  fr++; const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw) return; 
  // sharp on dense screens, stepping down if the machine cannot keep up
  view.slow = view.slow * .97 + dt * .03; if (fr > 120 && view.slow > .034 && speed <= 3 && view.rs > 1) { view.rs = 1; }
  camSet(); cv.style.imageRendering = view.tilt ? 'auto' : 'pixelated'; const rs = view.tilt > .3 && view.z < 1.7 && view.rs > 1 ? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)) : Math.min(view.rs, window.devicePixelRatio || 1), // finer sampling while the model is small
    pw = Math.round(cw * rs), ph_ = Math.round(ch * rs); if (cv.width !== pw || cv.height !== ph_) { cv.width = pw; cv.height = ph_; } gl.viewport(0, 0, pw, ph_); view.far = view.z < 2;
  if (view.dayAuto) view.dayT = (view.dayT + dt / 150) % 1; const sa = view.dayT * 6.283, el = Math.sin(sa - 1.571); const day = clamp(el * 1.9 + .62, 0, 1), dusk = clamp(1 - Math.abs(el + .10) * 3.4, 0, 1);
  view.day = day; let sx = Math.cos(sa - 1.571) > 0 ? 1 : -1; const k = Math.cos(sa - 1.571); const svx = clamp(k * 1.6, -1, 1) || sx * .1, sv = day > .06 ? [svx * .9, .55] : [.5, .5];
  camFrame(dt); camSet(); if (view.tilt) { const far = CAM.D * 5 + 260, q = [[0, 0], [cw, 0], [0, ch], [cw, ch], [cw / 2, 0]].map(p => unproj(p[0], p[1], 0, far)); q.push([CAM.ex, CAM.ey]); view.x0 = Math.max(-400, Math.min(...q.map(p => p[0])) - 60); view.x1 = Math.min(W + 420, Math.max(...q.map(p => p[0])) + 60); view.y0 = Math.max(-400, Math.min(...q.map(p => p[1])) - 60); view.y1 = Math.min(H + 420, Math.max(...q.map(p => p[1])) + 60); } else { view.x0 = view.x; view.y0 = view.y; view.x1 = view.x + cw / view.z; view.y1 = view.y + ch / view.z; }
  redrawStatic(all ? 9999 : 24); drawDyn(view, sel, time);
  const x0 = clamp(Math.floor(view.x0) - 12, 0, W - 1), y0 = clamp(Math.floor(view.y0) - 12, 0, H - 1), x1 = clamp(Math.ceil(view.x1) + 12, x0 + 1, W), y1 = clamp(Math.ceil(view.y1) + 12, y0 + 1, H), w = x1 - x0, h = y1 - y0;
  if (all) { up('tH', hgt); up('tWt', wat); up('tL', lava); up('tA', S1); up('tB', S2); up('tS', stat8); statDirty.clear(); }
  else {
    const big = w * h > 260000, ph = fr & 3; // spread uploads when the whole world is in view
    if (!big || ph === 0 || ph === 2) up('tWt', wat, x0, y0, w, h); if (!big && (fr & 1) || ph === 1) up('tA', S1, x0, y0, w, h); if (!big && !(fr & 1) || ph === 3) up('tB', S2, x0, y0, w, h); if (G.anyLava || ph === 1) if (!big || ph & 1) up('tL', lava, x0, y0, w, h); if (G.hDirty && (!big || ph === 2) || (fr % 40) === 0) { up('tH', hgt, x0, y0, w, h); G.hDirty = false; }
    if (statDirty.size > 60) { up('tS', stat8); statDirty.clear(); } else for (const c of statDirty) { up('tS', stat8, (c % SDW) * 32, ((c / SDW) | 0) * 32, 32, 32); statDirty.delete(c); }
  }
  up('tD', dyn8, x0, y0, w, h);
  if ((fr & 3) === 1 || all) { for (let g = 0; g < GN; g++) { const q = g * 4; airTex[q] = Math.min(255, cloud[g] * 150); airTex[q + 1] = Math.min(255, smoke[g] * 160); airTex[q + 2] = clamp((Tc[g] + 50) * 2.318, 0, 255); airTex[q + 3] = Math.min(255, rainN[g] * 5200); } up('tAir', airTex); up('tTer', terr); }
  if (fr % 8 === 2 || all) { softLand(); up('tSur', surT); }
  if ((fr & 3) === 3 || all) { lights(); up('tLit', litTex); } all = false;
  G.shake *= .93; G.flash *= .88; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, q = G.shake > .3 && !calm ? G.shake / view.z : 0;
  gl.uniform2f(U.res, pw, ph_); const zs = view.z * rs; gl.uniform2f(U.cam, Math.round((view.x + (rnd() - .5) * q) * zs) / zs, Math.round((view.y + (rnd() - .5) * q) * zs) / zs); gl.uniform2f(U.sunv, sv[0], sv[1]); gl.uniform1f(U.zoom, view.z * rs); gl.uniform1f(U.time, time % 3600); gl.uniform1f(U.sea, G.sea); gl.uniform1f(U.day, day); gl.uniform1f(U.dusk, dusk); gl.uniform1f(U.cloudA, view.clouds ? clamp(.30 + view.z * .16, .30, .66) * clamp(1.6 - view.z * .30, .14, 1) * (1 - .5 * view.tilt) : 0); gl.uniform1f(U.flash, G.flash > .02 && !calm ? G.flash : 0); gl.uniform1f(U.borders, view.borders); gl.uniform1f(U.windx, 1); gl.uniform1f(U.calm, Math.max(clamp((view.z - 1.8) / 1.7, 0, 1), view.tilt)); const K = CAM; gl.uniform1f(U.rho, K.k); gl.uniform1f(U.dayT, view.dayT); gl.uniform3f(U.eye, K.ex, K.ey, K.ez); gl.uniform3f(U.cm, K.s, K.c, K.F * rs); gl.uniform2f(U.yw, K.ys, K.yc); gl.uniform1i(U.mode, view.mode); gl.uniform4f(U.brush, brush ? brush[0] : 0, brush ? brush[1] : 0, brush ? brush[2] : 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
