"""Owner's GLB -> raw parts for pack.mjs: merges all materials of a part into one mesh with a palette index per vertex and bakes ambient occlusion.
usage: prep.py OUTDIR id=file.glb ..."""
import sys,json,struct,os,hashlib,numpy as np
from numba import njit,prange
def load(fn):
    b=open(fn,'rb').read();jl=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jl]);bin_=b[20+jl+8:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride') or n*np.dtype(dt).itemsize
        raw=np.frombuffer(bin_,np.uint8,count=st*(a['count']-1)+n*np.dtype(dt).itemsize,offset=o);k=np.lib.stride_tricks.as_strided(raw,(a['count'],n*np.dtype(dt).itemsize),(st,1))
        return np.ascontiguousarray(k).view(dt).reshape(a['count'],n)
    return j,bin_,acc
def quat(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
@njit(parallel=True,fastmath=True)
def depth(P,T,R,S,lo,k,nd):
    Z=np.full((nd,S,S),1e9,np.float32)
    for d in prange(nd):
        r=R[d];n=len(P);X=np.empty((n,3))
        for i in range(n):
            for a in range(3): X[i,a]=r[a,0]*P[i,0]+r[a,1]*P[i,1]+r[a,2]*P[i,2]
            X[i,0]=(X[i,0]-lo)*k;X[i,1]=(X[i,1]-lo)*k
        z=Z[d]
        for t in range(len(T)):
            a,b,c=X[T[t,0]],X[T[t,1]],X[T[t,2]]
            x0=int(max(0,min(a[0],b[0],c[0])));x1=int(min(S-1,max(a[0],b[0],c[0])+1));y0=int(max(0,min(a[1],b[1],c[1])));y1=int(min(S-1,max(a[1],b[1],c[1])+1))
            D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
            if abs(D)<1e-9: continue
            for y in range(y0,y1+1):
                for x in range(x0,x1+1):
                    u=((b[0]-x)*(c[1]-y)-(c[0]-x)*(b[1]-y))/D;v=((c[0]-x)*(a[1]-y)-(a[0]-x)*(c[1]-y))/D;w=1-u-v
                    if u<-.02 or v<-.02 or w<-.02: continue
                    q=u*a[2]+v*b[2]+w*c[2]
                    if q<z[y,x]: z[y,x]=q
    return Z
@njit(parallel=True,fastmath=True)
def gather(V,N,Z,R,D,S,lo,k,ground):
    o=np.zeros(len(V),np.float32);nd=len(D)
    for i in prange(len(V)):
        s=0.;w=0.
        for d in range(nd):
            c=N[i,0]*D[d,0]+N[i,1]*D[d,1]+N[i,2]*D[d,2]
            if c<=.03: continue
            w+=c;p=V[i]+N[i]*.012;r=R[d]
            x=(r[0,0]*p[0]+r[0,1]*p[1]+r[0,2]*p[2]-lo)*k;y=(r[1,0]*p[0]+r[1,1]*p[1]+r[1,2]*p[2]-lo)*k;z=r[2,0]*p[0]+r[2,1]*p[1]+r[2,2]*p[2]
            xi=int(x+.5);yi=int(y+.5)
            if xi<0 or yi<0 or xi>=S or yi>=S: v=1.
            else: v=1. if z<Z[d,yi,xi]+.022 else 0.
            if ground and D[d,1]<-.05 and v>0:
                t=p[1]/-D[d,1];gx=p[0]+t*D[d,0];gz=p[2]+t*D[d,2];e=max(abs(gx)-.95,abs(gz)-2.15)
                v=min(1.,max(0.,.12+e*1.1))
            s+=c*v
        o[i]=s/max(w,1e-6)
    return o
def dirs(n):
    i=np.arange(n)+.5;y=1-2*i/n;ph=i*2.399963;r=np.sqrt(1-y*y);return np.stack([r*np.cos(ph),y,r*np.sin(ph)],1)
def bake(V,N,OP,OT,ground,n=160,S=640,ext=2.75):
    D=dirs(n);R=np.empty((n,3,3))
    for i,d in enumerate(D):
        u=np.array([0,1,0.]) if abs(d[1])<.9 else np.array([1.,0,0]);x=np.cross(u,d);x/=np.linalg.norm(x);R[i]=np.stack([x,np.cross(d,x),-d])
    o=np.zeros(len(V),np.float32);k=(S-1)/(2*ext)
    # depth is measured along -d, so "nearer to the light" = smaller
    for s in range(0,n,32):
        q=slice(s,min(n,s+32));Z=depth(OP,OT,R[q],S,-ext,k,len(D[q]));m=(N@D[q].T);m=np.where(m>.03,m,0).sum(1);o+=gather(V,N,Z,R[q],D[q],S,-ext,k,ground)*m
    m=(N@D.T);return o/np.maximum(np.where(m>.03,m,0).sum(1),1e-6)
KIND=dict(Glass=2,Glass_Dark=2,Lens=3,Lens_Red=4,LED_Red=5,LED=6,Lamp_Amber=7,Mesh_Hex=8,Carbon=9,Plate=10,Screens=11,Tread_Sport=12,Tread_Car=12,Sidewall=13,Projector=14,Lamp_RedDark=15,Reflector=15)
BLEND={'Glass','Glass_Dark','Lens','Lens_Red'}
INTERIOR={'Skin','Trim','Carpet','Headliner_Dark','Seat','Seat_Insert','Seat_Cream','Belt','Belt_Red','Pedal','Speaker','Screens','Screen_Edge','Wood'}
def main():
    out=sys.argv[1];os.makedirs(out,exist_ok=True)
    for a in sys.argv[2:]:
        cid,fn=a.split('=');j,bin_,acc=load(fn);mats=j['materials'];pal=[]
        for m in mats:
            p=m['pbrMetallicRoughness'];x=m.get('extensions',{}).get('KHR_materials_clearcoat',{});n=m['name'];k=1 if n.startswith('Paint_') and ('Stripe' not in n and n!='Paint_Race_Blue') else KIND.get(n,0)
            c=p.get('baseColorFactor',[1,1,1,1]);
            if 'baseColorTexture' in p and k not in(8,9,10,11,12,13):   # tiny grain textures become their mean colour
                import io;from PIL import Image
                im=j['images'][j['textures'][p['baseColorTexture']['index']]['source']];v=j['bufferViews'][im['bufferView']];t=np.asarray(Image.open(io.BytesIO(bin_[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB'))/255.;t=np.where(t<.04045,t/12.92,((t+.055)/1.055)**2.4).reshape(-1,3).mean(0);c=[*(np.array(c[:3])*t),c[3]]
            pal.append(dict(n=n,k=k,c=[round(float(q),4) for q in c],r=round(p.get('roughnessFactor',1),3),m=round(p.get('metallicFactor',1),3),cc=x.get('clearcoatFactor',0),e=[round(q,3) for q in m.get('emissiveFactor',[0,0,0])],i=int(n in INTERIOR)))
        nodes=j['nodes'];by={n['name']:n for n in nodes};parts={}
        def add(name,V,N,U,I,mi):
            P=parts.setdefault(name,dict(V=[],N=[],U=[],M=[],I=[],n=0));P['V'].append(V);P['N'].append(N);P['U'].append(U);P['M'].append(np.full(len(V),mi,np.uint8));P['I'].append(I+P['n']);P['n']+=len(V)
        def prims(node):
            for p in j['meshes'][node['mesh']]['primitives']:
                A=p['attributes'];V=acc(A['POSITION']).astype(np.float64);N=acc(A['NORMAL']).astype(np.float64);U=acc(A['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in A else np.zeros((len(V),2));I=acc(p['indices']).reshape(-1,3).astype(np.int64);yield p['material'],V,N,U,I
        zf=by['Wheel_FL']['translation'][2]
        for mi,V,N,U,I in prims(by['Body']):
            n=mats[mi]['name']
            if n in BLEND: add('glass',V,N,U,I,mi);continue
            if n.startswith('Caliper') or n=='Pad':     # front calipers steer with the hub
                f=V[I[:,0],2]>0
                for q,nm in ((f,'calF'),(~f,'body')):
                    if q.any(): u,inv=np.unique(I[q],return_inverse=True);add(nm,V[u],N[u],U[u],inv.reshape(-1,3),mi)
                continue
            add('body',V,N,U,I,mi)
        sw=by['Steering_Wheel']
        for x in prims(sw): add('steer',x[1],x[2],x[3],x[4],x[0])
        for w,nm in(('Wheel_FL','whF'),('Wheel_RL','whR')):
            for x in prims(by[w]): add(nm,x[1],x[2],x[3],x[4],x[0])
        for P in parts.values():
            for k in 'VNUMI': P[k]=np.concatenate(P[k])
            P['N']/=np.linalg.norm(P['N'],axis=1)[:,None]+1e-20
        # occluders of the whole car: opaque parts at rest
        OP=[];OT=[];o=0;Rs=quat(sw.get('rotation',[0,0,0,1]))
        def occ(V,I):
            nonlocal o;OP.append(V);OT.append(I+o);o+=len(V)
        occ(parts['body']['V'],parts['body']['I']);occ(parts['calF']['V'],parts['calF']['I']);occ(parts['steer']['V']@Rs.T+sw['translation'],parts['steer']['I'])
        for w,nm in(('Wheel_FL','whF'),('Wheel_FR','whF'),('Wheel_RL','whR'),('Wheel_RR','whR')): occ(parts[nm]['V']@quat(by[w].get('rotation',[0,0,0,1])).T+by[w]['translation'],parts[nm]['I'])
        OPc=np.concatenate(OP);OTc=np.concatenate(OT)
        head=dict(id=cid,pal=pal,wheels=[by[w]['translation'] for w in('Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR')],steer=dict(p=sw['translation'],q=sw.get('rotation',[0,0,0,1])),title=j['asset']['extras']['title'],license=j['asset']['extras']['license'],source=j['asset']['extras']['source'],parts={})
        body=parts['body']['V'];head['box']=[OPc.min(0).round(4).tolist(),OPc.max(0).round(4).tolist()]
        for nm,P in parts.items():
            V=P['V'];N=P['N']
            if nm=='steer': W=V@Rs.T+sw['translation'];Nw=N@Rs.T;ao=bake(W,Nw,OPc,OTc,False)
            elif nm in('whF','whR'):                                    # wheels spin: average over a self-contained bake
                ao=bake(V,N,V,P['I'],False,ext=.5,S=512)
            else: ao=bake(V,N,OPc,OTc,True)
            q=[pal[m]['k'] for m in range(len(pal))];em=np.array([k in(5,6,2,3,4) for k in q])[P['M']];ao=np.where(em,1,ao)
            np.concatenate([V.astype('<f4').reshape(-1),N.astype('<f4').reshape(-1),P['U'].astype('<f4').reshape(-1),ao.astype('<f4')]).tofile(f'{out}/{cid}_{nm}.f32');P['M'].tofile(f'{out}/{cid}_{nm}.u8');P['I'].astype('<u4').tofile(f'{out}/{cid}_{nm}.u32')
            head['parts'][nm]=[len(V),len(P['I'])];print(cid,nm,len(V),len(P['I']),'ao %.2f'%ao.mean(),flush=True)
        json.dump(head,open(f'{out}/{cid}.json','w'))
        for i in j['images']:
            v=j['bufferViews'][i['bufferView']];open(f"{out}/tex_{i['name']}.{'png' if 'png' in i['mimeType'] else 'jpg'}",'wb').write(bin_[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])
if __name__=="__main__": main()
