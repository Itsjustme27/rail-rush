"""Repairs for fused single-mesh cars: calms the wavy bodywork without rounding its creases, makes it finer, and draws the parts that the source leaves blank at the back."""
import numpy as np
from scipy import sparse
from PIL import Image,ImageDraw,ImageFont
unit=lambda a:a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def fnorm(P,J): return np.cross(P[J[:,1]]-P[J[:,0]],P[J[:,2]]-P[J[:,0]])
def calm(P,J,T=.80,rounds=10,moves=12,lim=.006):
    """bilateral filter on the face normals (faces that differ by more than acos(T) do not mix), then the points follow. lim: furthest move"""
    n,f=len(P),len(J);M=sparse.csr_matrix((np.ones(f*3),(np.repeat(np.arange(f),3),J.ravel())),(f,n));A=(M@M.T).tocoo();k=A.row!=A.col;a,b=A.row[k],A.col[k]
    c=fnorm(P,J);ar=np.linalg.norm(c,axis=1);m=unit(c)
    for _ in range(rounds):
        w=np.clip((m[a]*m[b]).sum(1)-T,0,None)**2*ar[b];o=m*(ar*(1-T)**2)[:,None]
        for q in range(3): o[:,q]+=np.bincount(a,w*m[b,q],f)
        m=unit(o)
    X=P.copy();cnt=np.bincount(J.ravel(),minlength=n)[:,None]
    for _ in range(moves):
        g=X[J].mean(1);d=np.zeros_like(X)
        for q in range(3):
            e=(m*(g-X[J[:,q]])).sum(1)[:,None]*m
            for z in range(3): d[:,z]+=np.bincount(J[:,q],e[:,z],n)
        X+=d/np.maximum(cnt,1)
    d=X-P;l=np.linalg.norm(d,axis=1,keepdims=True);return P+d*np.minimum(1,lim/(l+1e-12))
def loop(P,J,I,U,crease=.72):
    """one Loop subdivision; edges sharper than acos(crease) stay sharp. J: welded corners, I: corners with their own picture coordinate"""
    n=len(P);e=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]);op=np.concatenate([J[:,2],J[:,0],J[:,1]]);es=np.sort(e,1);E,inv=np.unique(es,axis=0,return_inverse=True);inv=inv.ravel();ne=len(E);cnt=np.bincount(inv,minlength=ne)
    m=unit(fnorm(P,J));F=np.tile(np.arange(len(J)),3);o=np.argsort(inv,kind='stable');first=np.searchsorted(inv[o],np.arange(ne));f0=F[o[first]];f1=F[o[np.minimum(first+1,len(o)-1)]];sharp=(cnt!=2)|((m[f0]*m[f1]).sum(1)<crease)
    mid=(P[E[:,0]]+P[E[:,1]])/2;so=np.zeros((ne,3))
    for q in range(3): so[:,q]=np.bincount(inv,P[op,q],ne)
    Q=np.where(sharp[:,None],mid,mid*.75+so*.125)
    deg=np.bincount(E.ravel(),minlength=n);sn=np.zeros((n,3));sc=np.zeros((n,3));ns=np.bincount(E[sharp].ravel(),minlength=n)
    for q in range(3):
        sn[:,q]=np.bincount(E[:,0],P[E[:,1],q],n)+np.bincount(E[:,1],P[E[:,0],q],n);s=E[sharp];sc[:,q]=np.bincount(s[:,0],P[s[:,1],q],n)+np.bincount(s[:,1],P[s[:,0],q],n)
    d=np.maximum(deg,1);be=(.625-(.375+.25*np.cos(2*np.pi/d))**2)/d;R=P*(1-d*be)[:,None]+sn*be[:,None];R=np.where((ns==2)[:,None],P*.75+sc*.125,np.where((ns>2)[:,None],P,R))
    a,b,c=[n+inv[k*len(J):(k+1)*len(J)] for k in range(3)];J2=np.concatenate([np.stack(t,1) for t in((J[:,0],a,c),(J[:,1],b,a),(J[:,2],c,b),(a,b,c))])
    we=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);W,wi=np.unique(we,axis=0,return_inverse=True);wi=wi.ravel();U2=np.concatenate([U,(U[W[:,0]]+U[W[:,1]])/2]);a,b,c=[len(U)+wi[k*len(I):(k+1)*len(I)] for k in range(3)];I2=np.concatenate([np.stack(t,1) for t in((I[:,0],a,c),(I[:,1],b,a),(I[:,2],c,b),(a,b,c))])
    return np.concatenate([R,Q]),J2,I2,U2
def shade(P,J,sharp=.70,soft=3):
    """normals per corner: faces around a point count when they do not differ by more than acos(sharp)"""
    c=fnorm(P,J);m=unit(c);n=len(P);f=len(J);fi=np.repeat(np.arange(f),3);vi=J.ravel();o=np.argsort(vi,kind='stable');st=np.searchsorted(vi[o],np.arange(n+1));deg=np.diff(st);out=np.zeros((f*3,3));mx=deg.max();cf=c[fi]
    for k in range(mx):
        h=k<deg[vi];g=fi[o[np.minimum(st[vi]+k,len(o)-1)]];w=h&((m[fi]*m[g]).sum(1)>sharp);out+=np.where(w[:,None],c[g],0)
    return unit(out)
def refine(V,U,I,T=.80,rounds=10,levels=1,lim=.006):
    q,ix,inv=np.unique(np.round(V,5),axis=0,return_index=True,return_inverse=True);J=inv.ravel()[I];P=V[ix].astype(float);k=(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2]);J=J[k];I=I[k];P=calm(P,J,T,rounds,12,lim)
    for _ in range(levels): P,J,I,U=loop(P,J,I,U)
    P=calm(P,J,.90,4,4,.002);N=shade(P,J).reshape(-1,3);key=np.c_[J.ravel(),I.ravel(),np.round(N*60)].astype(np.int64);_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    return P[J.ravel()[ix]],N[ix],U[I.ravel()[ix]],inv.reshape(-1,3).astype(np.int64)
def plate(cell,y,z,M,tilt=.07,w=.205,h=.049,sign=-1):
    """number plate no. cell (column, row of the picture tex_plates) at the back, sign=1 at the front"""
    c,r=cell;u0,u1,v0,v1=c*.5+.002,c*.5+.498,r*.125+.001,r*.125+.124;P=np.array([[w,y-h,z],[-w,y-h,z],[-w,y+h,z-sign*2*h*tilt],[w,y+h,z-sign*2*h*tilt]],float);U=np.array([[u0,v1],[u1,v1],[u1,v0],[u0,v0]]);I=np.array([[0,2,1],[0,3,2]])
    if sign>0: P[:,0]*=-1
    n=unit(np.cross(P[I[0,1]]-P[I[0,0]],P[I[0,2]]-P[I[0,0]]));I=I if n[2]*sign>0 else I[:,::-1];n=n if n[2]*sign>0 else -n;return dict(V=P,N=np.tile(n,(4,1)),U=U,A=np.ones(4),M=np.full(4,M,np.uint8),I=I.astype(np.int64))
# ---------------------------------------------------------------- the back, drawn as seen from behind. x to both sides, y up, source units
def sheet(items,K=3200,W=1.1,y0=-.27,y1=.17):
    """four layers: colour (grey), cover, gloss, lamp"""
    s=(int(W*K),int((y1-y0)*K));L={n:Image.new('L',s,0) for n in('col','cov','gloss','lamp')};D={n:ImageDraw.Draw(i) for n,i in L.items()};px=lambda x,y:((W/2+x)*K,(y1-y)*K)
    def fill(pts,col,gloss,lamp):
        for n,v in(('col',col),('cov',255),('gloss',gloss),('lamp',lamp)): D[n].polygon(pts,fill=v)
    def rr(x,y,w,h,r,col,gloss=0,lamp=0):
        a,b=px(x-w,y+h),px(x+w,y-h)
        for n,v in(('col',col),('cov',255),('gloss',gloss),('lamp',lamp)): D[n].rounded_rectangle([*a,*b],r*K,fill=v)
    for t,*a in items:
        if t=='box': x,y,w,h,r,kind=a;[rr(q,y,w,h,r,*dict(black=(4,255),dark=(16,0),lamp=(255,0,255),grey=(70,0))[kind]) for q in({x,-x})]
        elif t=='poly':
            pts,kind=a
            for q in(1,-1): fill([px(q*x,y) for x,y in pts],*dict(black=(4,255,0),dark=(16,0,0),lamp=(255,0,255),seam=(6,0,0))[kind])
        elif t=='seam':
            pts,w=a
            for q in(1,-1):
                for n,v in(('col',8),('cov',255),('gloss',0),('lamp',0)): D[n].line([px(q*x,y) for x,y in pts],fill=v,width=int(w*K),joint='curve')
        elif t=='line':       # like seam, on one side only
            pts,w=a;[D[n].line([px(x,y) for x,y in pts],fill=v,width=int(w*K),joint='curve') for n,v in(('col',8),('cov',255),('gloss',0),('lamp',0))]
        elif t=='face': pts,kind=a;fill([px(x,y) for x,y in pts],*dict(dark=(14,0,0),black=(4,255,0))[kind])
        elif t=='mesh':       # honeycomb grille inside a rounded box
            x,y,w,h,r=a;c=.0085
            for q in({x,-x}):
                rr(q,y,w,h,r,6);j=0;yy=y-h+c*.6
                while yy<y+h-c*.4:
                    xx=q-w+c*(.5 if j&1 else 1)
                    while xx<q+w-c*.4:
                        p=[px(xx+c*.62*np.cos(t),yy+c*.62*np.sin(t)) for t in np.arange(7)*np.pi/3+np.pi/6];D['col'].line(p,fill=62,width=max(2,int(.0011*K)));xx+=c*1.08
                    yy+=c*.94;j+=1
        elif t=='plate':
            y,w,h,txt=a;rr(0,y,w+.006,h+.006,.006,10);rr(0,y,w,h,.004,205);f=ImageFont.load_default(int(h*1.75*K));D['col'].text(px(0,y),txt,fill=18,font=f,anchor='mm',stroke_width=int(.0012*K),stroke_fill=18)
        elif t=='fin':
            x,ya,yb,w=a
            for q in(1,-1): fill([px(q*x-w,ya),px(q*x+w,ya),px(q*x+w,yb),px(q*x-w,yb)],58,0,0)
    A=np.stack([np.asarray(L[n],float)/255 for n in('col','cov','gloss','lamp')],-1)
    def at(x,y):      # x: + is the car's left, which is the left of the picture when seen from behind
        u=np.clip((W/2-x)*K,0,s[0]-1).astype(int);v=(y1-y)*K;ok=(v>=0)&(v<s[1]);r=A[np.clip(v,0,s[1]-1).astype(int),u];r[~ok]=0;return r
    r=max(1,round(.0009*K));from scipy.ndimage import uniform_filter;A=uniform_filter(A,(2*r+1,2*r+1,1));return at
