"""Second kind of source: a car that is ONE fused mesh with ONE picture on it (no separate wheels, glass or lamps).
Cuts the wheels out and puts real wheels, brakes, steering wheel and dashboard of an existing car there (they can then spin and steer), closes the wheel arches, makes the paint recolourable, wipes badges and lettering, adds tail lamps, bakes ambient occlusion.
usage: prep_tex.py OUTDIR id=file.glb ...   (OUTDIR must already hold the raw parts of the donor cars, see prep.py)"""
import sys,json,struct,io,numpy as np
from PIL import Image
from numba import njit
from scipy import ndimage
from scipy.spatial import cKDTree
from prep import bake
from refine import refine,sheet,plate
S=2048
# Everything in source units: nose +z, 1.905 long. L = real length in metres. r = tyre radius front, rear. paint = how paint is recognised. wipe: boxes [x0,x1,y0,y1,z0,z1] whose picture is replaced by what is around them. tail: boxes that shine red (n: only faces that look back). black: boxes turned into dark gloss.
CFG=dict(
 veyra=dict(src='gt3',L=4.57,r=(.1475,.1475),donor='valko',paint='red',c=[.62,.016,.014],m=0.,pipes=dict(x=[.105,-.105],y=-.113,r=.043),
  wipe=[[-.05,.05,-.05,.12,.55,.95],[.25,.6,-.215,-.10,-.45,.25],[-.6,-.25,-.215,-.10,-.45,.25],[-.12,.12,-.15,-.06,-1,-.86]],tail=[[-.385,.385,-.034,-.012,-1,-.80]],head=[[.2,.40,-.03,.10,.55,.95]],gl=(.075,.275,-.60,.42)),
 torrent=dict(src='sto',L=4.55,r=(.1455,.149),donor='aurel',paint='blue',c=[.02,.30,.86],m=0.,pipes=dict(x=[.592,-.592],y=-.094,r=.066),
  wipe=[[-.03,.03,-.12,.10,.60,.95],[-.07,.07,.02,.13,.3,.62],[.25,.6,-.17,.02,-.30,.36],[-.6,-.25,-.17,.02,-.30,.36],[.40,.44,-.06,.0,.2,.45]],tail=[[-.42,.42,.040,.118,-1,-.80]],tailhue=1,head=[[.2,.40,-.06,.09,.55,.92]],gl=(.085,.25,-.62,.50)),
 aether=dict(src='aethel',L=4.62,r=(.152,.152),donor='arktis',paint='lum',c=[.34,.36,.39],m=.75,pipes=dict(x=[.082,-.082],y=-.100,r=.038),
  wipe=[[-.12,.12,-.105,-.03,.80,.97],[-.05,.05,-.05,.05,.70,.93]],tail=[[-.36,.36,.036,.050,-1,-.80]],head=[[.20,.42,-.05,.10,.55,.93]],gl=(.085,.30,-.45,.42)),
 solenne=dict(src='v357',L=4.52,r=(.158,.160),donor='lumen',paint='lum',c=[.36,.225,.13],m=.8,pipes=dict(x=[.12,-.12],y=-.095,r=.046),
  wipe=[[-.06,.06,-.12,.06,.60,.97]],tail=[[-.40,.40,.056,.068,-1,-.80]],black=[[-.47,.47,.020,.105,-1,-.875]],head=[[.30,.47,-.19,.10,.55,.95]],gl=(.075,.30,-.62,.38)),
 corvane=dict(src='m720',L=4.54,r=None,donor='ridgeback',paint='orange',c=[.90,.24,.012],m=0.,pipes=dict(x=[.20,-.20],y=-.126,r=.045),
  wipe=[[-.06,.06,-.08,.02,.72,.95],[-.03,.03,-.14,-.08,.8,.97]],tail=[[.13,.40,-.094,-.080,-1,-.78],[-.40,-.13,-.094,-.080,-1,-.78]],head=[[.2,.42,-.08,.08,.55,.93]],gl=(.09,.30,-.55,.45)))
# what the pictures leave blank or smeared at the back
BACK=dict(
 veyra=[('seam',[(.0,.004),(.42,.004)],.005),('seam',[(.262,.115),(.285,.006)],.005),('box',0,.052,.372,.0165,.012,'black'),('box',0,.055,.360,.0052,.004,'lamp'),('box',.325,.047,.030,.0035,.003,'lamp'),('mesh',.335,-.060,.040,.040,.012),('box',0,-.026,.094,.024,.005,'dark'),('box',0,-.113,.150,.026,.012,'dark'),('poly',[(-.34,-.152),(.34,-.152),(.30,-.23),(-.30,-.23)],'dark'),('fin',.06,-.156,-.23,.004),('fin',.16,-.156,-.23,.004),('fin',.25,-.156,-.23,.004)],
 torrent=[('box',.302,.098,.058,.031,.012,'black'),('box',.302,.119,.050,.0042,.003,'lamp'),('box',.302,.077,.050,.0042,.003,'lamp'),('box',.350,.098,.0042,.024,.003,'lamp'),('mesh',0,.097,.200,.028,.010),('box',0,-.018,.094,.024,.005,'dark'),('seam',[(.0,.066),(.40,.066)],.005),('seam',[(.33,.062),(.345,-.05),(.30,-.062)],.005),('mesh',0,-.096,.190,.018,.008),('mesh',.365,-.075,.028,.030,.010)],
 aether=[('box',0,.046,.385,.0235,.016,'black'),('box',0,.053,.372,.0042,.003,'lamp'),('box',.285,.038,.087,.0042,.003,'lamp'),('seam',[(.0,.082),(.36,.082)],.005),('seam',[(.335,.020),(.350,-.07),(.30,-.085)],.005),('box',0,-.022,.094,.024,.005,'dark'),('poly',[(-.29,-.072),(.29,-.072),(.33,-.225),(-.33,-.225)],'dark'),('mesh',0,-.100,.235,.024,.010),('mesh',.352,-.055,.026,.038,.010)],
 solenne=[('box',0,.062,.44,.044,.018,'black'),('box',0,.066,.415,.0048,.004,'lamp'),('box',.375,.066,.040,.013,.005,'lamp'),('seam',[(.0,.112),(.42,.112)],.005),('seam',[(.35,.014),(.365,-.09)],.005),('box',0,-.032,.094,.024,.005,'dark'),('poly',[(-.37,-.092),(.37,-.092),(.34,-.23),(-.34,-.23)],'dark'),('mesh',0,-.100,.10,.0,.0)],
 corvane=[('box',.30,.050,.105,.011,.008,'black'),('box',.30,.051,.098,.0042,.003,'lamp'),('seam',[(.0,.086),(.30,.086)],.005),('seam',[(.33,.036),(.345,-.075)],.005),('box',0,-.034,.094,.024,.005,'dark'),('mesh',0,-.094,.290,.013,.006),('mesh',.355,-.045,.024,.034,.010)])
# pictures with a whole studio reflected in them: panels get plain paint, gaps are drawn. side: along z and up, both flanks alike; front: seen from ahead; top: x and z
SOLID=dict(
 aether=dict(keep=[[-.31,.31,.03,.13,.36,.56],[.2,.5,-.125,.065,-.335,-.165],[-.5,-.2,-.125,.065,-.335,-.165]],nose=[-.045,.06,.20],
  side=[('line',[(.36,.03),(.20,.022),(.19,.10)],.0055),('line',[(.20,.022),(.22,-.05),(.255,-.15)],.0055),('line',[(-.16,.055),(-.185,.105)],.0055),('face',[(.235,-.147),(.22,-.139),(-.165,-.088),(-.32,-.095),(-.32,-.112),(-.165,-.105)],'dark'),('line',[(.40,-.178),(-.43,-.178)],.0055)],
  front=[('plate',-.093,.090,.022,'AE 01'),('poly',[(.398,.038),(.352,.034),(.200,-.036),(.196,-.052),(.300,-.036),(.392,-.006)],'black'),('poly',[(.390,.032),(.355,.028),(.215,-.036),(.216,-.042),(.350,.012),(.386,.018)],'lamp')],top=[('seam',[(.205,.52),(.17,.72),(.06,.80),(.0,.805)],.0055)]),
 solenne=dict(keep=[],nose=[-.068,.12,.32],
  side=[('line',[(.215,.115),(.215,-.185)],.0055),('line',[(-.275,.115),(-.285,.03),(-.20,-.06),(-.10,-.125),(-.03,-.185)],.0055),('line',[(.40,-.185),(-.44,-.185)],.0055),('face',[(-.13,.066),(-.20,.066),(-.20,.056),(-.13,.056)],'dark')],
  front=[('box',.375,-.072,.040,.112,.012,'black'),('box',.375,.012,.028,.010,.004,'lamp'),('box',.375,-.052,.028,.010,.004,'lamp'),('box',.375,-.128,.028,.010,.004,'lamp'),('box',.344,-.072,.0035,.092,.003,'lamp')],top=[('seam',[(.118,.50),(.118,.80)],.0055),('seam',[(.0,.80),(.118,.80),(.27,.74),(.30,.55)],.0055)]))
# number plate: cell of the plate picture, height
PLATE=dict(veyra=((0,2),-.026),torrent=((1,2),-.018),aether=((1,5),-.022),solenne=((1,3),-.032),corvane=((1,6),-.034))
LIM=dict(veyra=.007,torrent=.007,aether=.009,solenne=.009)
@njit
def raster(UV,T,P,N,S,op,on,cov):
    for t in range(len(T)):
        a,b,c=UV[T[t,0]],UV[T[t,1]],UV[T[t,2]];D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(D)<1e-9: continue
        for y in range(max(0,int(min(a[1],b[1],c[1])-1)),min(S-1,int(max(a[1],b[1],c[1])+1))+1):
            for x in range(max(0,int(min(a[0],b[0],c[0])-1)),min(S-1,int(max(a[0],b[0],c[0])+1))+1):
                u=((b[0]-x)*(c[1]-y)-(c[0]-x)*(b[1]-y))/D;v=((c[0]-x)*(a[1]-y)-(a[0]-x)*(c[1]-y))/D;w=1-u-v
                if u<-.04 or v<-.04 or w<-.04: continue
                cov[y,x]=1
                for k in range(3): op[y,x,k]=u*P[T[t,0],k]+v*P[T[t,1],k]+w*P[T[t,2],k];on[y,x,k]=u*N[T[t,0],k]+v*N[T[t,1],k]+w*N[T[t,2],k]
lin=lambda t:np.where(t<.04045,t/12.92,((t+.055)/1.055)**2.4)
srgb=lambda t:np.where(t<.0031308,t*12.92,1.055*np.clip(t,0,None)**(1/2.4)-.055)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def inbox(p,b): return (p[...,0]>b[0])&(p[...,0]<b[1])&(p[...,1]>b[2])&(p[...,1]<b[3])&(p[...,2]>b[4])&(p[...,2]<b[5])
def glb(fn):
    b=open(fn,'rb').read();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);B=b[28+l:]
    def acc(k):
        a=j['accessors'][k];w=j['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];return np.frombuffer(B,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],a['count']*c,w.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    p=j['meshes'][0]['primitives'][0];A=p['attributes'];v=j['bufferViews'][j['images'][0]['bufferView']];o=v.get('byteOffset',0)
    return acc(A['POSITION']).astype(np.float64),acc(A['NORMAL']).astype(np.float64),acc(A['TEXCOORD_0']).astype(np.float64),acc(p['indices']).reshape(-1,3).astype(np.int64),Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB')
def hsv(c):
    mx=c.max(-1);mn=c.min(-1);d=mx-mn+1e-9;r,g,b=c[...,0],c[...,1],c[...,2];h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60;return h,d/(mx+1e-9),mx
def remake(V,N,U,I,im,cut,n):
    """a very dense mesh with thousands of texture islands: simplify the shape, unwrap it again and copy the picture over (nearest point on the old surface)"""
    import fast_simplification,xatlas
    UV=np.stack([U[:,0]*S-.5,U[:,1]*S-.5],1);P=np.zeros((S,S,3));Q=np.zeros((S,S,3));cov=np.zeros((S,S),np.uint8);raster(UV,I,V,N,S,P,Q,cov);cov=cov>0;a=np.asarray(im.resize((S,S),Image.LANCZOS))
    _,f,inv=np.unique(np.round(V,5),axis=0,return_index=True,return_inverse=True);J=inv.ravel()[I[~cut]];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    v,t=fast_simplification.simplify(V[f].astype(np.float32),J.astype(np.int32),target_count=n,agg=4);c=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);nn=np.zeros_like(v)
    for k in range(3): np.add.at(nn,t[:,k],c)
    d,i=cKDTree(V[f]).query(v);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12
    for _ in range(2):      # calm normals: panel gaps would sparkle
        o=nn.copy()
        for i0,i1 in((0,1),(1,2),(2,0)): np.add.at(o,t[:,i0],nn[t[:,i1]]*.35);np.add.at(o,t[:,i1],nn[t[:,i0]]*.35)
        nn=o/(np.linalg.norm(o,axis=1)[:,None]+1e-12)
    nn=nn*.85+.15*N[f][i];nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12
    m,t2,uv=xatlas.parametrize(v,t.astype(np.uint32),nn.astype(np.float32));V2=v[m].astype(float);N2=nn[m].astype(float);I2=t2.astype(np.int64);P2=np.zeros((S,S,3));Q2=np.zeros((S,S,3));c2=np.zeros((S,S),np.uint8);raster(uv*S-.5,I2,V2,N2,S,P2,Q2,c2);c2=c2>0
    d,i=cKDTree(np.c_[P[cov],Q[cov]*.004]).query(np.c_[P2[c2],Q2[c2]*.004],workers=3);o=np.zeros((S,S,3),np.uint8);o[c2]=a[cov][i];print('  new skin',len(I2),'tris',len(V2),'verts, covers %.2f'%c2.mean());return V2,N2,uv.astype(float),I2,Image.fromarray(o)
def picture(cid,C,V,N,U,I,im):
    UV=np.stack([U[:,0]*S-.5,U[:,1]*S-.5],1);P=np.zeros((S,S,3));Nm=np.zeros((S,S,3));cov=np.zeros((S,S),np.uint8);raster(UV,I,V,N,S,P,Nm,cov);cov=cov>0
    a=np.asarray(im.resize((S,S),Image.LANCZOS)).astype(np.float64)/255;Nm/=np.linalg.norm(Nm,axis=-1,keepdims=True)+1e-9
    # badges, lettering, plates: every texel takes the colour of the nearest place outside the box, measured on the car, not on the picture
    W=np.zeros_like(cov)
    for b in C['wipe']: W|=inbox(P,b)&cov
    for b in C['wipe']:
        q=inbox(P,b)&cov;g=np.array([.05,.03,.05]);ring=inbox(P,[b[0]-g[0],b[1]+g[0],b[2]-g[1],b[3]+g[1],b[4]-g[2],b[5]+g[2]])&cov&~W
        if q.sum()<4 or ring.sum()<50: print('  empty box',b,q.sum(),ring.sum());continue
        if (b[3]-b[2])>.1 and C['src'] in('gt3','sto') and abs(b[0]+b[1])>.3:      # lettering on a door that carries two colours: the paint side wins
            h,s,v=hsv(a[ring]);k=s>.45;rr=np.zeros_like(ring);rr[ring]=k;ring=rr
        d,i=cKDTree(P[ring]).query(P[q],k=24);w=1/(d+.004);a[q]=(a[ring][i]*w[...,None]).sum(1)/w.sum(1)[:,None]
    h,s,v=hsv(a);L=lin(a)@np.array([.21,.72,.07]);y0,y1,z0,z1=C['gl']
    if C['paint']=='red': m=sst(.13,.27,s)*(np.minimum(h,360-h)<30)*sst(.2,.35,v)
    elif C['paint']=='blue': m=sst(.32,.5,s)*(np.abs(h-207)<26)
    elif C['paint']=='orange': m=sst(.17,.32,s)*(np.abs(h-28)<26)*sst(.30,.45,v)
    else:   # grey car with reflections painted on: everything that is not dark or a window
        m=sst(.12,.24,v);roof=(P[...,1]>y0+.012)&(P[...,2]<z1)&(P[...,2]>z0)&(np.abs(P[...,0])<.36);m=m*(1-ndimage.gaussian_filter(roof.astype(float),1.2))
    if cid in SOLID:        # w: how surely a texel is a painted panel
        D=SOLID[cid];X=np.abs(P[...,0]);Y=P[...,1];Z=P[...,2];glass=(Y>y0+.006)&(Z<z1+.03)&(Z>z0)&(X<.37);top=sst(.25,.4,Nm[...,1])*(Y>-.05);flank=sst(.45,.6,np.abs(Nm[...,0]))*(X>.27)*(Y>-.195);rear=sst(.2,.35,-Nm[...,2])*(Z<-.6)*(Y>-.13);n0,n1,nx=D['nose'];nose=sst(.2,.35,Nm[...,2])*(Z>.5)*(Y>n0)*(Y<n1)*(X<nx)
        w=np.maximum.reduce([top,flank,rear,nose])*(~glass)*cov
        for b in D['keep']: w*=~inbox(P,b)
        for zc in(.529,-.611) if cid=='aether' else(.50,-.615): w*=np.where(np.abs(Nm[...,0])>.45,sst(-.002,.006,np.hypot(Z-zc,Y+.094)-C['r'][0]*1.04),1)
        pw=ndimage.gaussian_filter(w,1.)*cov;m=np.maximum(m,pw)
    m=m*cov
    # windows: dark and high up between the pillars
    G=(P[...,1]>y0)&(P[...,1]<y1)&(P[...,2]>z0)&(P[...,2]<z1)&(m<.5)&cov
    if C['paint']!='lum': G&=(v<(1.01 if C['src']=='m720' else .62))&(s<.35)&(np.abs(P[...,0])<.40)
    G=ndimage.gaussian_filter(ndimage.binary_opening(G,iterations=2).astype(float),1.)
    # shade of the paint: relative brightness with the painted-on reflections pressed flat, 0.5 = the plain colour
    ref=np.median(L[m>.9]);lum=C['paint']=='lum';q=np.log(np.maximum(L,1e-4)/ref);w=(m>.5).astype(float);g=lambda t,s:ndimage.gaussian_filter(t*w,s)/np.maximum(ndimage.gaussian_filter(w,s),1e-3);fine=g(q,.8)-g(q,9.)
    # gaps, vents and edges come from the fine part of the picture; the coarse part holds painted-on light, the game lights the car itself
    back=sst(.15,.45,-Nm[...,2])*(P[...,2]<-.62);fine=np.where(fine<0,fine*(1.05 if not lum else .75),fine*.15);fine*=1-back*(1. if lum else .5);sh=np.clip(np.exp(fine+g(q,9.)*(.22 if not lum else .05)),.10,1.25)
    if cid in SOLID: sh=sh*(1-pw)+pw
    out=lin(a);out=out*(1-m[...,None])+(sh*.5)[...,None]*m[...,None]
    if C['paint']!='lum': out=np.where((m<.5)[...,None],out*.62,out)         # the pictures are lit evenly and too bright for rubber and plastic
    B=np.zeros((S,S))
    for b in C.get('black',[]): q=inbox(P,b)&(Nm[...,2]<-.15);out[q]=.006;m[q]=0;G[q]=1
    for b in C['tail']:
        q=inbox(P,b)&(Nm[...,2]<-.05)&cov
        if C.get('tailhue'): q&=(h<50)&(s>.4)
        out[q]=[.35,.006,.003];m[q]=0;G[q]=0;B[q]=1
    if cid in BACK:         # lamps, grilles, plate and seams, projected onto everything that looks back
        q=cov&(P[...,2]<-.60)&(Nm[...,2]<-.22)&(P[...,1]<.125);d=sheet(BACK[cid])(P[...,0][q],P[...,1][q]);c=d[:,1:2]*sst(.22,.42,-Nm[...,2][q])[:,None];col=np.clip(d[:,:1]/np.maximum(d[:,1:2],1e-3),0,1);col=np.where(d[:,3:4]>.3,[[.35,.006,.003]],lin(col)*[[1,1,1]]);out[q]=out[q]*(1-c)+col*c;m[q]*=1-c[:,0];G[q]=G[q]*(1-c[:,0])+d[:,2]*c[:,0];B[q]=np.maximum(B[q]*(1-c[:,0]),d[:,3]*sst(.22,.42,-Nm[...,2][q]))
    if cid in SOLID:
        for nm,q,u,v,f in(('side',cov&(np.abs(P[...,0])>.27),-P[...,2],P[...,1],np.abs(Nm[...,0])),('front',cov&(P[...,2]>.6),-P[...,0],P[...,1],Nm[...,2]),('top',cov&(P[...,1]>-.06)&(P[...,2]>.3),P[...,0],P[...,2],Nm[...,1])):
            it=SOLID[cid][nm]
            if not it: continue
            if nm=='front': f0=.06,.18
            else: f0=.35,.5
            d=sheet(it,**({} if nm=='front' else dict(K=2600,W=2.1,y0=-.25,y1=.17) if nm=='side' else dict(K=2600,y0=.3,y1=1.)))(u[q],v[q]);c=d[:,1:2]*sst(*f0,f[q])[:,None];d[:,2]*=d[:,3]<.5
            if nm=='front': FL=np.zeros((S,S),bool);FL[q]=(d[:,3]>.5)&(c[:,0]>.5)
            out[q]=out[q]*(1-c)+lin(np.clip(d[:,:1]/np.maximum(d[:,1:2],1e-3),0,1))*c;m[q]*=1-c[:,0];G[q]=G[q]*(1-c[:,0])+d[:,2]*c[:,0]
    hl=np.zeros((S,S),bool)
    for b in C['head']:
        for sg in(1,-1): bb=[b[0],b[1],*b[2:]] if sg>0 else [-b[1],-b[0],*b[2:]];hl|=inbox(P,bb)
    hl&=(s<.22)&(v>(.72 if C['src']!='gt3' else .60))&cov&(Nm[...,2]>.05)
    if cid in SOLID: hl=FL
    m[hl]=0;B[hl]=.5;G[hl]=0
    for A in (out,): pass
    # fill between the islands
    idx=ndimage.distance_transform_edt(~cov,return_distances=False,return_indices=True);col=np.clip(srgb(out),0,1)[tuple(idx)];msk=np.stack([m,G,B],-1)[tuple(idx)]
    lamp=[float(np.median(np.abs(P[...,0])[hl])),*[float(np.median(P[...,k][hl])) for k in(1,2)]] if hl.sum()>40 else None
    q=B>.9;tl=[float(np.quantile(np.abs(P[...,0])[q],.7)),*[float(np.median(P[...,k][q])) for k in(1,2)]] if q.sum() else None
    print('  paint %.2f glass %.2f head %d tail %d'%(m[cov].mean(),G[cov].mean(),hl.sum(),q.sum()),lamp,tl);return col,msk,lamp,tl
def donor(out,d):
    h=json.load(open(f'{out}/{d}.json'));R={}
    for n,(nv,nt) in h['parts'].items():
        f=np.fromfile(f'{out}/{d}_{n}.f32','<f4');R[n]=dict(V=f[:nv*3].reshape(-1,3).astype(float),N=f[nv*3:nv*6].reshape(-1,3).astype(float),U=f[nv*6:nv*8].reshape(-1,2),A=f[nv*8:],M=np.fromfile(f'{out}/{d}_{n}.u8',np.uint8),I=np.fromfile(f'{out}/{d}_{n}.u32','<u4').reshape(-1,3).astype(np.int64))
    return h,R
def pick(P,keep):
    I=P['I'][keep];u,i=np.unique(I,return_inverse=True);return {**{k:P[k][u] for k in('V','N','U','A','M')},'I':i.reshape(-1,3)}
def join(*Q):
    o=0;I=[]
    for q in Q: I.append(q['I']+o);o+=len(q['V'])
    return {**{k:np.concatenate([q[k] for q in Q]) for k in('V','N','U','A','M')},'I':np.concatenate(I)}
def main():
    out=sys.argv[1]
    for arg in sys.argv[2:]:
        cid,fn=arg.split('=');C=CFG[cid];V,N,U,I,im=glb(fn);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12;print(cid,len(I),'tris');
        if cid in LIM: V,N,U,I=refine(V.astype(float),U,I,lim=LIM[cid]);print('  refined',len(I),'tris',len(V),'verts')
        h,D=donor(out,C['donor']);pal=h['pal'];names=[p['n'] for p in pal]
        tx=len(pal)
        for p in pal:
            if p['k']==1 : p['k']=0
        pal.append(dict(n='Paint_Tex',k=20,c=[.5,.5,.5,1],r=.42,m=0,cc=0,e=[0,0,0],i=0));pal.append(dict(n='Paint_Main',k=1,c=[*C['c'],1],r=.4,m=C['m'],cc=1,e=[0,0,0],i=0))
        for n in('Exhaust','Chrome','Gap'):
            if n not in names: pal.append(dict(n=n,k=0,c=[.02,.02,.02,1] if n=='Gap' else [.45,.45,.46,1],r=.3 if n!='Gap' else .9,m=0 if n=='Gap' else 1,cc=0,e=[0,0,0],i=0))
        # wheels: lowest points give the axle line, the measured radius the height of the hub
        g=V[:,1].min();k=C['L']/(V[:,2].max()-V[:,2].min());cen=[];cut=np.zeros(len(I),bool);tc=V[I].mean(1)
        for f,(sx,sz) in enumerate([(1,1),(-1,1),(1,-1),(-1,-1)]):
            q=(V[:,0]*sx>.2)&(V[:,2]*sz>.25)
            if C['r'] is None:      # separate wheel pieces
                q&=(V[:,1]<.06)&(np.hypot(V[:,1]+.115,V[:,2]-(.495 if sz>0 else -.62))<.172)
                r=.160 if sz>0 else .167;y=V[q][:,1].min();z=(V[q][:,2].min()+V[q][:,2].max())/2
            else: r=C['r'][f//2];y=V[q][:,1].min();z=np.median(V[q&(V[:,1]<y+.004)][:,2])
            yc=y+r;ins=np.hypot(tc[:,1]-yc,tc[:,2]-z);cz=(tc[:,0]*sx>.24)&(ins<r*1.035);xo=np.quantile((V[:,0]*sx)[np.unique(I[cz&(ins>r*.8)])],.985);cut|=cz;cen.append((xo,yc,z,r))
            print('  wheel',f,'x %.3f y %.3f z %.3f r %.3f'%(xo,yc,z,r),cz.sum())
        if len(I)>100000: V,N,U,I,im=remake(V,N,U,I,im,cut,60000);cut=np.zeros(len(I),bool)
        F=[tuple((np.array(cen[a])+np.array(cen[a+1]))/2) for a in(0,2)];col,msk,hl,tl=picture(cid,C,V,N,U,I,im)
        Image.fromarray((col*255).round().astype(np.uint8)).save(f'{out}/{cid}_col.jpg',quality=84,subsampling=0);Image.fromarray((msk*255).round().astype(np.uint8)).save(f'{out}/{cid}_mask.jpg',quality=84,subsampling=0)
        gy=min(c[1]-c[3] for c in F);T=lambda p:(np.asarray(p,float)-[0,gy,0])*k;W=T(V);b=dict(V=W,N=N,U=U,A=np.ones(len(W)),M=np.full(len(W),tx,np.uint8),I=I[~cut]);b=pick(b,slice(None));par={};wheels=[];extra=[]
        for f,nm in((0,'whF'),(1,'whR')):
            xo,yc,z,r=F[f];q=D[nm];rd=np.hypot(q['V'][:,1],q['V'][:,2]).max();s=r*k/rd;w=dict(q);w['V']=q['V']*[1,s,s];par[nm]=w;ox=xo*k-w['V'][:,0].max()-.004;c=T([0,yc,z]);wheels+=[[round(ox,4),round(c[1],4),round(c[2],4)],[round(-ox,4),round(c[1],4),round(c[2],4)]];old=h['wheels'][f*2]
            mv=lambda p:dict(p,V=np.where(p['V'][:,:1]>0,(p['V']-old)*[1,s,s]+[ox,c[1],c[2]],(p['V']-[-old[0],old[1],old[2]])*[1,s,s]+[-ox,c[1],c[2]]))
            if f==0: par['calF']=mv(D['calF'])
            else: bb=D['body'];mm=np.array([p['n'].startswith('Caliper') or p['n']=='Pad' for p in pal[:len(names)]])[bb['M']][bb['I'][:,0]];extra.append(mv(pick(bb,mm&(bb['V'][bb['I'][:,0],2]<0))))
            # wheel arch: a dark drum around the wheel, open to the outside and below
            A=names.index('Arch');n=22;ro=r*k*1.10;xi=.42;P=[];Q=[];J=[]
            for sx in(1,-1):
                o=len(P)
                for i in range(n+1):
                    t=-.55+i/n*(np.pi+1.1);ca,sa=np.cos(t),np.sin(t);y=max(.03,c[1]+sa*ro)
                    for x,nx in((xo*k-.035,0),(xi,0),(xi,1)): P.append([sx*x,y if nx==0 else y,c[2]+ca*ro]);Q.append([sx,0,0] if nx else [0,-sa,-ca])
                ctr=len(P);P.append([sx*xi,c[1],c[2]]);Q.append([sx,0,0])
                for i in range(n):
                    a=o+i*3;e=[a,a+3,a+1,a+1,a+3,a+4] if sx>0 else [a,a+1,a+3,a+1,a+4,a+3];J+=[e[:3],e[3:]];J.append([ctr,a+2,a+5] if sx>0 else [ctr,a+5,a+2])
            P=np.array(P);Q=np.array(Q,float);J=np.array(J)
            fn_=np.cross(P[J[:,1]]-P[J[:,0]],P[J[:,2]]-P[J[:,0]]);bad=(fn_*Q[J[:,0]]).sum(1)<0;J[bad]=J[bad][:,::-1];extra.append(dict(V=P,N=Q,U=np.zeros((len(P),2)),A=np.full(len(P),.25),M=np.full(len(P),A,np.uint8),I=J))
        # dashboard of the donor behind the closed bodywork: only the driver's eye sees it
        bb=D['body'];inn=np.array([bool(p['i']) and p['n'] not in('Seat','Seat_Insert','Seat_Cream','Belt','Belt_Red','Headliner_Dark','Skin') for p in pal[:len(names)]])[bb['M']][bb['I'][:,0]];ct=bb['V'][bb['I']].mean(1);sp=np.array(h['steer']['p']);y0,y1,z0,z1=C['gl'];top=(y1-gy)*k;zs=.30;ys=min(sp[1],(y0-gy)*k-.10);mvd=np.array([0,ys-sp[1],zs-sp[2]])
        da=pick(bb,inn&(ct[:,2]>sp[2]-.05)&(ct[:,2]<sp[2]+.55)&(np.abs(ct[:,0])<.66)&(ct[:,1]>sp[1]-.25));da['V']=da['V']+mvd;extra.append(da);par['steer']=D['steer'];st=dict(p=(sp+mvd).round(4).tolist(),q=h['steer']['q'])
        gl=D['glass'];par['glass']=pick(gl,slice(0,1));par['glass']['V']=par['glass']['V']*0+[0,.3,0]
        nb=len(b['V']);OP=np.concatenate([b['V'],*[(par[n]['V']*[sx,1,1]+np.array(wheels[i])) for i,(n,sx) in enumerate((('whF',1),('whF',-1),('whR',1),('whR',-1)))]]);o=nb;OT=[b['I']]
        for n in('whF','whF','whR','whR'): OT.append(par[n]['I']+o);o+=len(par[n]['V'])
        b['A']=.25+.75*bake(b['V'],b['N'],OP,np.concatenate(OT),True);par['body']=join(b,*extra)
        # mouths of the tailpipes stand 2 cm proud of the bodywork at that place
        ce,yp=PLATE[cid];yp=(yp-gy)*k;t=b['V'][b['I']];t=t[t[...,2].max(1)<-1.4];near=np.concatenate([(t*np.array(w)[None,:,None]).sum(1) for w in np.random.default_rng(1).dirichlet((1,1,1),60)]);near=near[(np.abs(near[:,0])<.20)&(np.abs(near[:,1]-yp)<.052)];par['body']=join(par['body'],plate(ce,yp,near[:,2].min()-.008,names.index('Plate')))
        Q=C['pipes'];y=(Q['y']-gy)*k;x=Q['x'][0];x=x if x>.3 or True else x;px=[a*(k if cid=='torrent__' else 1) for a in Q['x']];near=b['V'][(np.abs(b['V'][:,0]-px[0])<.09)&(np.abs(b['V'][:,1]-y)<.08)&(b['V'][:,2]<-1.6)];z=float(near[:,2].min()) if len(near) else float(b['V'][:,2].min())
        pipes=dict(x=px,y=round(y,4),r=Q['r'],R=round(Q['r']+.007,4),z=round(z-.022,4),base=round(z+.16,4),deep=round(z+.085,4),skin='Chrome',add=1);print('  pipes',pipes)
        L=lambda p:None if p is None else [round(float(t),3) for t in T(p)];head=dict(id=cid,pal=pal,wheels=wheels,steer=st,tex=1,pipes=pipes,lamps=dict(h=L(hl),t=L(tl)),title=C['src'],license='',source='',box=[b['V'].min(0).round(4).tolist(),b['V'].max(0).round(4).tolist()],parts={})
        for nm,p in par.items():
            np.concatenate([p['V'].astype('<f4').reshape(-1),p['N'].astype('<f4').reshape(-1),p['U'].astype('<f4').reshape(-1),p['A'].astype('<f4')]).tofile(f'{out}/{cid}_{nm}.f32');p['M'].astype(np.uint8).tofile(f'{out}/{cid}_{nm}.u8');p['I'].astype('<u4').tofile(f'{out}/{cid}_{nm}.u32');head['parts'][nm]=[len(p['V']),len(p['I'])]
        json.dump(head,open(f'{out}/{cid}.json','w'));print('  box',head['box'],'lamps',head['lamps'],head['parts'],flush=True)
if __name__=='__main__': main()
