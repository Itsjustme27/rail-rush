"""Cars that arrive as one clean body without wheels (made in Blender after the owner's files, see docs/CAR_SPEC.md): materials by name, metres, nose +z, ground y=0.
Adds wheels, brakes and steering wheel of a donor car, puts the picture coordinates in place, bakes ambient occlusion.
usage: prep_clean.py OUTDIR id=file.glb ...   (OUTDIR must already hold the raw parts of the donor cars, see prep.py)"""
import sys,json,numpy as np
from prep import load,bake
#          donor of the wheels, paint, metal, cell of the plate picture, wheel radii
CARS=dict(veyra=('valko',[.62,.016,.014],0.,(0,2),(.354,.358)),torrent=('aurel',[.02,.30,.86],0.,(1,2),(.348,.356)),aether=('arktis',[.34,.36,.39],.75,(1,5),(.374,.370)),solenne=('lumen',[.36,.225,.13],.8,(1,3),(.379,.381)),corvane=('ridgeback',[.90,.24,.012],0.,(1,6),(.386,.400)))
#        kind for the shader, colour, roughness, metal, clear coat, inside
MAT=dict(Paint_Main=(1,None,.4,0,1,0),Paint_Stripe=(0,None,.3,0,1,0),Carbon=(9,[.02,.02,.022],.35,0,1,0),Plastic=(0,[.020,.020,.022],.6,0,0,0),Piano=(0,[.006,.006,.007],.2,0,1,0),Frit=(0,[.004,.004,.004],.25,0,.6,0),Gap=(0,[.003,.003,.003],.9,0,0,0),Arch=(0,[.008,.008,.008],.9,0,0,0),Under=(0,[.012,.012,.012],.85,0,0,0),
 Glass=(2,[.02,.024,.027,.55],.05,0,1,0),Lens=(3,[.9,.9,.9,.12],.05,0,1,0),Lens_Red=(4,[.2,.004,.004,.35],.05,0,1,0),Lamp_Black=(0,[.008,.008,.009],.3,0,.6,0),LED=(6,[.7,.7,.7],.3,0,0,0),LED_Red=(5,[.3,.004,.002],.3,0,0,0),Lamp_Amber=(7,[.5,.12,.005],.3,0,.6,0),Mesh_Hex=(8,[.015,.015,.016],.55,0,0,0),Plate=(10,[.8,.8,.78],.45,0,0,0),
 Chrome=(0,[.8,.82,.85],.06,1,0,0),Exhaust=(0,[.32,.30,.28],.25,1,0,0),Trim=(0,[.020,.020,.022],.8,0,0,1),Seat=(0,[.045,.045,.05],.7,0,0,1))
unit=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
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
def plate(cell,y,z,M,tilt=.07,w=.205,h=.049,sign=-1):
    """number plate no. cell (column, row of the picture tex_plates) at the back, sign=1 at the front"""
    c,r=cell;u0,u1,v0,v1=c*.5+.002,c*.5+.498,r*.125+.001,r*.125+.124;P=np.array([[w,y-h,z],[-w,y-h,z],[-w,y+h,z-sign*2*h*tilt],[w,y+h,z-sign*2*h*tilt]],float);U=np.array([[u0,v1],[u1,v1],[u1,v0],[u0,v0]]);I=np.array([[0,2,1],[0,3,2]])
    if sign>0: P[:,0]*=-1
    n=unit(np.cross(P[I[0,1]]-P[I[0,0]],P[I[0,2]]-P[I[0,0]]));I=I if n[2]*sign>0 else I[:,::-1];n=n if n[2]*sign>0 else -n;return dict(V=P,N=np.tile(n,(4,1)),U=U,A=np.ones(4),M=np.full(4,M,np.uint8),I=I.astype(np.int64))

def arch(V,s):
    """centre and radius of the wheel opening, front (s=1) or rear"""
    q=V[(V[:,0]>.3)&(V[:,2]*s>0)&(V[:,1]>.5)];x=np.linalg.lstsq(np.c_[2*q[:,2],2*q[:,1],np.ones(len(q))],(q[:,1:]**2).sum(1),rcond=None)[0];return x[0],x[1],float(np.sqrt(x[2]+x[0]**2+x[1]**2))
def main():
    out=sys.argv[1]
    for arg in sys.argv[2:]:
        cid,fn=arg.split('=');dn,col,met,cell,rad=CARS[cid];j,_,acc=load(fn);h,D=donor(out,dn);names=[p['n'] for p in h['pal']];pal=[];ix={}
        cal=np.array([n.startswith('Caliper') or n=='Pad' for n in names]);bb=D['body'];rc=pick(bb,cal[bb['M']][bb['I'][:,0]]&(bb['V'][bb['I'][:,0],2]<0))
        use=np.unique(np.concatenate([D[n]['M'] for n in('whF','whR','calF','steer')]+[rc['M']]));re=np.zeros(256,np.uint8);re[use]=np.arange(len(use));pal=[dict(h['pal'][u],k=0 if h['pal'][u]['k']==1 else h['pal'][u]['k']) for u in use]
        for p in [*[D[n] for n in('whF','whR','calF','steer')],rc]: p['M']=re[p['M']]
        R={}
        for p in j['meshes'][0]['primitives']:
            m=j['materials'][p['material']];n=m['name'];k,c,r,mt,cc,ins=MAT[n];A=p['attributes'];V=acc(A['POSITION']).astype(float);U=acc(A['TEXCOORD_0']).astype(float);c=c or (col if n=='Paint_Main' else [round(float(x),4) for x in m['pbrMetallicRoughness']['baseColorFactor'][:3]]);c=c if len(c)>3 else [*c,1]
            if n=='Plate': y=V[:,1];ce,ro=cell;u=(V[:,0].max()-V[:,0])/np.ptp(V[:,0]);w=(y.max()-y)/np.ptp(y);U=np.c_[ce*.5+.002+u*.496,ro*.125+.001+w*.123]
            U=U*dict(Carbon=16.6,Mesh_Hex=28).get(n,1);U=U-np.floor(U.min(0)) if n in('Carbon','Mesh_Hex') else U
            R[n]=dict(V=V,N=acc(A['NORMAL']).astype(float),U=U,A=np.ones(len(V)),M=np.full(len(V),len(pal),np.uint8),I=acc(p['indices']).reshape(-1,3).astype(np.int64));pal.append(dict(n=n,k=k,c=c,r=r,m=met if n=='Paint_Main' else mt,cc=cc,e=[0,0,0],i=ins))
        assert len(pal)<=64;GL=('Glass','Lens','Lens_Red');par=dict(body=join(*[v for n,v in R.items() if n not in GL]),glass=join(*[R[n] for n in GL]));W=[];P=R['Paint_Main']['V']
        if 'Paint_Stripe' in R: P=np.r_[P,R['Paint_Stripe']['V']]
        P=np.r_[P,R['Plastic']['V']]
        for f,nm in((0,'whF'),(1,'whR')):
            z,y,ro=arch(R['Arch']['V'],1-2*f);r=rad[f];q=D[nm];s=r/np.hypot(q['V'][:,1],q['V'][:,2]).max();w=dict(q);w['V']=q['V']*[1,s,s];par[nm]=w
            # the tyre ends 12 mm inside the lip above the wheel
            d=np.hypot(P[:,2]-z,P[:,1]-r);lip=P[(d>ro-.012)&(d<ro+.012)&(np.abs(P[:,2]-z)<.18)&(P[:,1]>r)&(P[:,0]>.6)][:,0].max();ox=lip-.012-w['V'][:,0].max();W+=[[round(float(ox),4),r,round(float(z),4)],[round(float(-ox),4),r,round(float(z),4)]];old=np.array(h['wheels'][f*2])
            mv=lambda p:dict(p,V=np.where(p['V'][:,:1]>0,(p['V']-old)*[1,s,s]+[ox,r,z],(p['V']-old*[-1,1,1])*[1,s,s]+[-ox,r,z]));print('  wheel',f,'opening %.3f %.3f r %.3f'%(z,y,ro),'lip',round(float(lip),3),'at',W[-2])
            if f==0: par['calF']=mv(D['calF'])
            else: rc=mv(rc)
        par['body']=join(par['body'],rc);T=R['Trim']['V'];se=R['Seat']['V'];sx=float((se[se[:,0]>0][:,0].min()+se[:,0].max())/2)
        q=T[(np.abs(T[:,0]-sx)<.16)&(T[:,2]>.15)&(T[:,1]>.62)&(T[:,1]<.84)];sp=[round(sx,3),.72,round(float(np.quantile(q[:,2],.02))-.07,3)];n=np.abs(T[:,0]-sx)<.22;dash=T[n&(T[:,2]>.2)&(T[:,2]<.75)&(T[:,1]<1.02)][:,1].max();ez=float(se[:,2].min()+.48);ru=T[n&(np.abs(T[:,2]-ez)<.2)&(T[:,1]>1.02)][:,1];roof=ru.min() if len(ru) else 9;eye=[sx,round(float(min(dash+.16,roof-.07)),3),round(ez,3)];print('  steering wheel',sp,'dash %.3f roof %.3f'%(dash,roof),'eye',eye);par['steer']=D['steer']
        # instruments behind the wheel and the map in the middle: pictures of the shared set (tex_screens)
        d=T[(np.abs(T[:,0]-sx)<.14)&(T[:,2]>.2)&(T[:,2]<.75)&(T[:,1]>.74)&(T[:,1]<1.02)];zf=d[:,2].min();fc=d[d[:,2]<zf+.012];yc=float(fc[:,1].min()+fc[:,1].max())/2;sp[2]=round(float(zf)-.09,3);p=R['Piano']['V'];p=p[(np.abs(p[:,0])<.14)&(p[:,1]>.7)&(p[:,1]<1.1)&(p[:,2]>.2)&(p[:,2]<.75)];lo,hi=p[:,1].min(),p[:,1].max();zz=[p[(p[:,1]>a-.02)&(p[:,1]<a+.02)][:,2].min() for a in(lo+.02,hi-.02)];sl=(zz[1]-zz[0])/(hi-lo-.04);mz=lambda y:float(zz[0]+(y-lo-.02)*sl)-.003;pal.append(dict(n='Screens',k=11,c=[.01,.01,.01,1],r=.3,m=0,cc=0,e=[0,0,0],i=1))
        for x,w,a,b,u,v,z0,z1 in((sx,.107,yc-.036,yc+.036,(0,.5),(.25,.5),zf-.004,zf-.004),(0,.119,lo+.010,hi-.010,(.5,1),(0,.25),mz(lo+.010),mz(hi-.010))):
            Q=np.array([[x+w,a,z0],[x-w,a,z0],[x-w,b,z1],[x+w,b,z1]]);par['body']=join(par['body'],dict(V=Q,N=np.tile([0,0,-1.],(4,1)),U=np.array([[u[0],v[1]],[u[1],v[1]],[u[1],v[0]],[u[0],v[0]]]),A=np.ones(4),M=np.full(4,len(pal)-1,np.uint8),I=np.array([[0,1,2],[0,2,3]])))
        print('  screens',round(yc,3),round(float(zf),3),[round(q,3) for q in(lo,hi,*zz)])
        occ=[par['body']]+[dict(par[n],V=par[n]['V']*[s,1,1]+np.array(W[i])) for i,(n,s) in enumerate((('whF',1),('whF',-1),('whR',1),('whR',-1)))];O=join(*occ);b=par['body'];b['A']=np.maximum(.06,bake(b['V'],b['N'],O['V'],O['I'],True));em=np.array([p['k'] in(5,6,7,10,11) for p in pal])[b['M']];b['A'][em]=1
        E=R['Exhaust']['V'];e=E[E[:,0]>0];mid=(e.min(0)+e.max(0))/2;rd=np.hypot(e[:,0]-mid[0],e[:,1]-mid[1]);pipes=dict(x=[round(float(mid[0]),4),round(float(-mid[0]),4)],y=round(float(mid[1]),4),r=round(float(rd.min()),4),R=round(float(rd.max()),4),z=round(float(e[:,2].min()),4),own=1);print('  pipes',pipes)
        g=lambda n,s:[round(float(v),3) for v in (R[n]['V'][(R[n]['V'][:,2]*s>0)&(R[n]['V'][:,0]>.45)]).mean(0)]
        head=dict(id=cid,pal=pal,wheels=W,steer=dict(p=sp,q=h['steer']['q'],e=[round(v,3) for v in eye]),clean=1,pipes=pipes,lamps=dict(h=g('LED',1),t=g('LED_Red',-1)),title=cid,license='',source='',box=[O['V'].min(0).round(4).tolist(),O['V'].max(0).round(4).tolist()],parts={})
        for nm,p in par.items():
            np.concatenate([p['V'].astype('<f4').reshape(-1),p['N'].astype('<f4').reshape(-1),p['U'].astype('<f4').reshape(-1),p['A'].astype('<f4')]).tofile(f'{out}/{cid}_{nm}.f32');p['M'].astype(np.uint8).tofile(f'{out}/{cid}_{nm}.u8');p['I'].astype('<u4').tofile(f'{out}/{cid}_{nm}.u32');head['parts'][nm]=[len(p['V']),len(p['I'])]
        json.dump(head,open(f'{out}/{cid}.json','w'));print(cid,head['box'],head['lamps'],head['parts'],len(pal),flush=True)
if __name__=='__main__': main()
