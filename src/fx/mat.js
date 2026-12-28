// Materials for rolling stock, props and debris. The id in color.w selects the finish; uv are metres on each face.
import { PIECE } from './geo.js';
// 0 weathered paint | 1 greasy undercarriage | 2 hazard stripes | 3 lamp (rgb = radiance) | 4 cut stone | 5 running LED chevrons (up) | 6 timber | 7.x corrugated wall, x = marking row
// 8 / 8.5 container end, arrow to +u / -u | 9 red-white board | 10 cone | 11 burnt steel with embers | 12 rubble core | 13 polished steel | 14 LED chevrons sideways
export const ID = { paint: 0, dark: 1, hazard: 2, lamp: 3, stone: 4, led: 5, void: 16, wood: 6, wall: 7, end: 8, board: 9, cone: 10, burnt: 11, rubble: 12, steel: 13, ledS: 14 };
const GEAR = /* glsl */`{
int id=int(vCol.w+.02);vec2 q=vUv;float fw=max(length(fwidth(q)),1e-4);
vec4 a=texture2D(uNz,q*.093+vCol.rg),b=texture2D(uNz,q*.83);float gloss=.35;
if(id==16){s.albedo=vec3(.006);gloss=0.;s.sky=.3;}
else if(id==3){s.emit=vCol.rgb*(.25+.75*uGlow);s.albedo=vec3(.02);}
else if(id==0){float g=smoothstep(.42,.70,a.r*.6+b.g*.4),r=smoothstep(.60,.74,a.g*.55+b.r*.45);s.albedo*=.72+.55*a.g;s.albedo=mix(s.albedo,vec3(.050,.040,.032),g*.55);s.albedo=mix(s.albedo,vec3(.115,.045,.018),r*.75);gloss=.5*(1.-r);}
else if(id==1){s.albedo=mix(vec3(.030,.026,.022),vec3(.085,.055,.035),a.g*.7+b.r*.3)*(.6+vCol.r);gloss=.18;}
else if(id==2){float f=(q.x+q.y)*1.55,w=fwidth(f),st=mix(smoothstep(.5-w,.5+w,fract(f))*smoothstep(1.+w*.2,1.-w,fract(f)),.5,smoothstep(.4,1.,w));float wr=smoothstep(.52,.70,b.g*.5+a.r*.5);s.albedo=mix(mix(vec3(.016),vec3(.66,.37,.018),st)*(.7+.5*a.g),vec3(.10,.065,.045),wr*.8);gloss=.5;}
else if(id==12){bool gv=vCol.r<.3;float sc=gv?9.:2.6;vec2 p=q*sc+a.rg*1.2,i=floor(p),f=p-i;float d1=9.,d2=9.;vec2 o=vec2(0.);float hh=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),k=i+g;float h=hash21(k);vec2 r=g+vec2(h,fract(h*37.7))*.85-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;o=r;hh=h;}else d2=min(d2,d);}
 float far=smoothstep(.25,.8,fw*sc),e=mix(smoothstep(.02,.16,d2-d1),.75,far);vec3 st=mix(vec3(.105,.088,.072),vec3(.235,.205,.170),fract(hh*7.3)*.7+b.r*.3);s.albedo=(gv?mix(vec3(.055,.050,.046),vec3(.125,.112,.10),hh):mix(vec3(.072,.062,.052),st,e))*(.5+.75*a.r);s.ao=mix(.45,1.,e);vec3 T1=normalize(dFdx(vW)),B1=normalize(cross(s.n,T1));s.n=normalize(s.n+(vec3(b.r,b.g,b.a)-.5)*.8+(T1*o.x+B1*o.y)*-.55*(1.-far));gloss=.08;}
else if(id==4){float ch=.52,rw=floor(q.y/ch),L=.95+.35*hash21(vec2(rw,3.)),u=q.x/L+hash21(vec2(rw,9.));vec2 g=vec2(fract(u)*L,fract(q.y/ch)*ch),e2=min(g,vec2(L,ch)-g);float e=min(e2.x,e2.y),jn=smoothstep(.035+fw,.008,e)*(1.-smoothstep(.06,.25,fw)),h=hash21(vec2(floor(u),rw));
 s.albedo=(mix(vec3(.105,.095,.082),vec3(.215,.190,.158),h*.55+b.r*.45))*(.55+.75*a.r);s.albedo*=1.-.6*jn;s.n=normalize(s.n+(vec3(b.r,b.g,b.a)-.5)*.4);gloss=.12;}
else if(id==5||id==14){vec2 c=id==5?vec2(q.x,q.y):vec2(q.y-.45,q.x);float f=c.y*1.15+abs(fract(c.x/1.3+.5)-.5)*1.3*.95-uTime*1.7,on=smoothstep(.44,.50,fract(f))*smoothstep(1.,.94,fract(f));vec2 dt=fract(q*16.)-.5;float led=mix(smoothstep(.45,.25,length(dt)),.45,smoothstep(.02,.07,fw));s.albedo=vec3(.012);s.emit=vCol.rgb*on*led*(.45+.55*uGlow);gloss=.4;}
else if(id==6){float g=texture2D(uNz,q*vec2(.35,2.3)+vCol.rg*3.).g,pl=fract(q.y/.2),jn=smoothstep(.10,.03,min(pl,1.-pl))*step(fw,.12);s.albedo=vCol.rgb*(.55+.75*g)*(1.-.75*jn)*(.8+.4*hash21(vec2(floor(q.y/.2),vCol.r*77.)));gloss=.12;}
else if(id==7){vec3 tu=dFdx(vW)*dFdy(q.y)-dFdy(vW)*dFdx(q.y);tu=normalize(tu*(dFdx(q.x)*dFdy(q.y)-dFdy(q.x)*dFdx(q.y)));float x=q.x/.28,t=fract(x),nr=1.-smoothstep(.06,.17,fw),k=(smoothstep(.0,.06,t)*smoothstep(.26,.20,t)-smoothstep(.5,.56,t)*smoothstep(.76,.70,t));s.n=normalize(s.n+tu*k*.85*nr);
 float gr=smoothstep(.2,.3,t)*smoothstep(.56,.46,t);s.ao=1.-.45*gr*nr;int m=int(fract(vCol.w)*10.+.5);vec2 u=vec2((q.x+5.4)/7.4,(q.y-1.02)/.925);float in_=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);if(in_>.5){float mk=texture2D(uMk,vec2(u.x,1.-(float(m)+1.-u.y)/8.)).r;s.albedo=mix(s.albedo,vec3(.70,.69,.66),mk*(.75+.25*b.g));}
 float g=smoothstep(.40,.72,a.r*.55+b.g*.25+.32*smoothstep(1.0,.0,q.y)),dr=texture2D(uNz,vec2(q.x*.7,q.y*.05)).g,r=smoothstep(.64,.80,a.g*.5+dr*.5);s.albedo*=.78+.40*a.g;s.albedo=mix(s.albedo,vec3(.055,.045,.036),g*.42);s.albedo=mix(s.albedo,vec3(.13,.050,.020),r*.8);gloss=.55*(1.-r);}
else if(id==8){float dir=fract(vCol.w)>.25?-1.:1.;vec2 p=vec2(q.x*dir,q.y);float f=(p.x+abs(p.y-1.28)*.62)/.78,w=fwidth(f),st=mix(smoothstep(.5-w,.5+w,fract(f))*smoothstep(1.,1.-w,fract(f)),.5,smoothstep(.4,1.,w)),bd=step(.52,q.y)*step(q.y,2.04)*step(abs(q.x),1.04);
 float ln=smoothstep(.03,.012,abs(abs(q.x)-.02))+smoothstep(.02,.008,abs(fract(q.y/.52)-.5)*.52)*.5;s.albedo*=(.75+.4*a.g)*(1.-.5*ln*step(fw,.06));vec3 cv=mix(vec3(.02),vec3(.80,.50,.02),st);s.albedo=mix(s.albedo,cv,bd);s.emit=cv*bd*max(uNight,.12)*.55;s.albedo=mix(s.albedo,vec3(.06,.045,.035),smoothstep(.5,.8,a.r*.6+b.g*.4)*.5);gloss=.5;}
else if(id==9){float f=(q.x+q.y*.9)*1.35+.25,w=fwidth(f),st=mix(smoothstep(.5-w,.5+w,fract(f))*smoothstep(1.,1.-w,fract(f)),.5,smoothstep(.4,1.,w));s.albedo=mix(vec3(.66,.64,.60),vec3(.56,.022,.014),st)*(.75+.35*a.g);s.albedo=mix(s.albedo,vec3(.16,.11,.07),smoothstep(.58,.74,b.g*.6+a.r*.4)*.8);s.emit=s.albedo*uNight*.35;gloss=.4;}
else if(id==10){float bd=smoothstep(.0,.02,q.y-.34)*smoothstep(.0,.02,.50-q.y)+smoothstep(.0,.02,q.y-.56)*smoothstep(.0,.02,.66-q.y);s.albedo=mix(vCol.rgb,vec3(.75),bd)*(.8+.3*b.g);s.emit=s.albedo*bd*uNight*.8;gloss=.3;}
else if(id==11){float h=a.r*.6+b.r*.4;s.albedo=mix(vec3(.012,.011,.010),vec3(.075,.038,.022),h);s.emit=vec3(3.2,.62,.07)*uHeat*smoothstep(.55,.85,h)*vCol.r;gloss=.1;}
else if(id==15){vec2 u=vec2((q.x+3.1)/6.2,(q.y+.42)/.84);float bd=smoothstep(.235,.225,abs(q.y+.95)),mk=0.;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)mk=texture2D(uMk,vec2(u.x*.66,(u.y)/8.)).r;s.albedo*=.75+.4*a.g;s.albedo=mix(s.albedo,vec3(.60,.17,.012),bd);s.albedo=mix(s.albedo,vec3(.09,.012,.010),mk);float dr=texture2D(uNz,vec2(q.x*.5,q.y*.05)).g;s.albedo=mix(s.albedo,vec3(.06,.05,.04),smoothstep(.45,.85,dr*.6+a.r*.35-.18*q.y)*.6);gloss=.6;}
else{s.albedo=mix(vec3(.34,.33,.32),vec3(.14,.10,.08),a.g);gloss=.8;}
{vec3 V=normalize(uCam-vW),R=reflect(-V,s.n);float F=.04+.96*pow(1.-max(dot(s.n,V),0.),5.);s.emit+=ambient(R)*F*gloss*uWet*s.ao*1.3;} // rain film: cheap sky mirror
}`;
const DECK = /* glsl */`{
vec2 q=vUv;float fw=length(fwidth(q)),ax=abs(q.x),fy=fwidth(q.y);
float wz=mod(q.y,17.),wi=floor(q.y/17.),lp=step(15.75,wz),cs=step(ax,.44),sd=q.x>0.?1.:0.;              // wagon, loading plate over the couplings, centre strip
float cell=lp>.5?6.:floor(wz/2.625),ly=lp>.5?wz-15.75:wz-cell*2.625,ey=min(ly,(lp>.5?1.25:2.625)-ly);     // cross seams
float ex=abs(ax-.44);ex=min(ex,abs(ax-3.27)+(lp+cs>.5?9.:0.));float e=min(ey+(cs>.5&&lp<.5?0.:0.),ex),tread=max(lp,cs);
float h=hash21(vec2(wi*7.+cell+(ax>3.27?40.:0.),sd*3.+cs*7.+1.)),h2=fract(h*57.3);
vec4 a=texture2D(uNz,(h2>.5?q:q.yx)*.21+vec2(h,h2)*3.),b=texture2D(uNz,q*1.35+h),w=texture2D(uNz,q*vec2(.087,.052)+.37);
float nr=1.-smoothstep(.006,.035,fw),trk=exp(-pow((abs(ax-3.05)-.82+.05*sin(q.y*.6+h*5.))/.22,2.))*(1.-tread);
vec3 c=mix(vec3(.056,.062,.068),vec3(.104,.106,.106),a.g*.65+h*.45);c=mix(c,vec3(.052,.066,.062),smoothstep(.5,.62,w.g)*(1.-trk)*.6);
float ru=smoothstep(.56,.76,a.r*.55+b.g*.25+.26*exp(-e*7.));c=mix(c,mix(vec3(.125,.050,.022),vec3(.050,.028,.018),b.r),ru*.52*(1.-.6*trk));c=mix(c,vec3(.15,.15,.146),trk*.16+b.b*.20*nr);
float ro=mix(.42,.72,ru)-.05*trk;vec2 tn=vec2(0.);
if(tread>.5&&fw<.03){vec2 r=mat2(.7071,.7071,-.7071,.7071)*q/.075;vec2 i=floor(r),f=fract(r)-.5;if(mod(i.x+i.y,2.)>.5)f=f.yx;float k=smoothstep(.40,.0,length(f*vec2(1.,2.6)));tn+=f*k*2.2*(1.-smoothstep(.010,.03,fw));c*=1.+.25*k;}
float bead=smoothstep(.030+fy*.5,.012,abs(e-.022))*(1.-smoothstep(.03,.30,fw));c=mix(c,vec3(.030,.026,.024),smoothstep(.022+fw*.4,.0,e)*(1.-smoothstep(.10,.5,fw))*.85);c=mix(c,vec3(.15,.14,.13),bead*.35);
{vec2 g=vec2(abs(ax-4.75),abs(mod(q.y,2.625)-1.3125));float pk=max(g.x-.11,g.y-.16),r=abs(length(g*vec2(1.,.8))-.075)-.014;if(fw<.05&&lp<.5){c=mix(c,vec3(.018),smoothstep(.01+fw,-.01,pk));c=mix(c,vec3(.24,.23,.22),smoothstep(.006+fw,-.004,r));}} // tie-down pockets with rings
// painted markings: hazard band at the kerb, chevrons that push drivers to the free lane, ramp chevrons
{float hx=ax-(uEdge.x-.42),t=smoothstep(.0,.0+fw+.004,hx),f=(q.y+hx)*1.3,wd=fwidth(f),st=mix(smoothstep(.5-wd,.5+wd,fract(f))*smoothstep(1.,1.-wd,fract(f)),.5,smoothstep(.35,.9,wd));vec3 pc=mix(vec3(.016),vec3(.64,.36,.018),st);float wr=smoothstep(.50,.68,b.g*.45+a.r*.55);
 if(vCol.w>.5&&vCol.w<1.5){float x=q.x*vCol.r,L=q.y-vCol.g;float g=(x-abs(L-vCol.b*.5)*.30)/2.1,wg=fwidth(g);t=max(t,smoothstep(.46-wg,.46+wg,fract(g))*smoothstep(1.,1.-wg,fract(g))*step(0.,L)*step(L,vCol.b)*step(x,1.2)*step(-5.0,x));pc=hx>0.?pc:vec3(.70,.60,.42);}
 if(vCol.w>1.5){float g=(q.y+ax*.75)/3.4,wg=fwidth(g);float k=smoothstep(.55-wg,.55+wg,fract(g))*smoothstep(1.,1.-wg,fract(g))*step(ax,4.6);t=max(t,k);pc=hx>0.?pc:vec3(.68,.40,.022);if(q.y>509.35){t=1.;float z=step(.5,fract(q.x*1.2));pc=mix(vec3(.62,.60,.56),vec3(.60,.02,.012),z);}}
 c=mix(c,pc*(.7+.45*a.g),t*(1.-wr*.75));ro=mix(ro,.5,t);}
// rain: thin film everywhere, standing water where the plates sag
float dish=.05*smoothstep(.0,.5,e),pf=w.r*.56+a.r*.24+dish-.07*trk,pud=smoothstep(.478,.515,pf)*uWet*(vCol.w>1.5?.45:1.),film=uWet*smoothstep(.30,.48,pf);
c*=1.-.45*max(film*.7,pud);s.albedo=c;s.rough=mix(mix(ro,.20,film*.85),.035,pud);
tn+=(vec2(b.g,b.r)-.5)*.10*(1.-pud)*nr+(vec2(h,h2)-.5)*.010+vec2(q.x-sign(q.x)*1.85,ly-1.31)*.0045*(1.-tread);   // plates are never flat
tn+=((texture2D(uNz,q*.55+vec2(uTime*.05,uTime*.03)).rg-.5)*.055+(b.rg-.5)*.02)*pud;
s.n=normalize(s.n+uAxX*tn.x+uAxZ*tn.y);s.metal=.25*(1.-ru)*(1.-pud);s.refl=max(pud*.88,film*.38);s.ao=mix(1.,.55,smoothstep(.35,.0,uEdge.x-ax));
}`;
export function materials({ lit, THREE }, tex) {
  const G = { uNz: { value: tex.noise }, uMk: { value: tex.marks }, uGlow: { value: 1 }, uHeat: { value: 0 } }, gd = 'uniform sampler2D uNz,uMk;uniform float uGlow,uHeat;';
  const ax = { uAxX: { value: new THREE.Vector3(1, 0, 0) }, uAxZ: { value: new THREE.Vector3(0, 0, 1) }, uEdge: { value: new THREE.Vector4(6.1, 0, 0, 0) } };
  return { U: G, ax,
    gear: lit({ name: 'gear', uniforms: G, fdecl: gd, surf: GEAR }),
    piece: P => lit({ name: 'piece', uniforms: { ...G, ...P.u }, fdecl: gd, surf: GEAR, vdecl: PIECE.vdecl, vert: PIECE.vert }),
    deck: lit({ name: 'deck', uniforms: { ...G, ...ax }, fdecl: gd + 'uniform vec3 uAxX,uAxZ;uniform vec4 uEdge;', surf: DECK, spec: true }) };
}
