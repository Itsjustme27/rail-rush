"""Third kind of source: a detailed model in metres with node names 'Body', 'Wheel.Ft.L' ... and materials without colours. usage: prep_gtr.py OUTDIR id=file.glb   (OUTDIR must hold the raw parts of the donor car, see prep.py: steering wheel, dashboard)
Brand marks (badges, plate) are left out. The colours below are ours: the file defines hardly any."""
import sys,json,numpy as np
from prep import load,quat,bake
from prep_tex import donor,pick,join
from refine import plate
#            name: (kind, colour, roughness, metal, clear coat) or None = leave out
MAT={'CarpaintMetallicBlack':(1,[.60,.61,.60],.40,0,1),'CarpaintGlossBlack':(0,[.010,.010,.011],.25,0,1),'CarpaintMetallicDarkGrey':(0,[.05,.052,.056],.4,.4,.6),'CarpaintMatteBlack':(0,[.012,.012,.013],.65,0,0),
 'chrome_a':(0,[.55,.56,.58],.22,1,0),'chrome_b':(0,[.42,.42,.44],.25,1,0),'redg':(0,[.42,.010,.010],.35,0,1),'blackmatt2b':(0,[.010,.010,.010],.7,0,0),'goldstripe':(0,[.62,.30,.03],.3,.8,.5),'taillight':(5,[.35,.01,.01],.3,0,1),'headlight':(6,[.7,.7,.7],.3,0,0),
 'gloassywhitemat':(0,[.42,.43,.45],.25,.3,1),'whitemat':(0,[.35,.36,.38],.3,.8,0),'PlasticGlassRed':(4,[.2,.004,.004],.05,0,1),'PlasticGlassWhite':(3,[.9,.9,.9],.05,0,1),'PlasticGlassWhitewindshield':(2,[.02,.02,.02],.05,0,1),'Leather_all':(0,[.030,.026,.026],.7,0,0),'CarbonFiberBlack':(0,[.020,.020,.022],.35,.2,1),'CarbonFiberBlackmatte':(0,[.022,.022,.023],.6,.1,0),
 'PianoBlack':(0,[.008,.008,.009],.2,0,1),'gloassygreyishblackmat':(0,[.02,.02,.02],.3,.3,0),'mattblack':(0,[.008,.008,.008],.8,0,0),'redlogo':None,'redlogob':None,'plate':None,'tirerubber':(0,[.014,.014,.015],.85,0,0),'CarpaintMetallicGoldenYellow':(0,[.035,.036,.040],.3,.8,.5),'blackglossmat':(0,[.02,.02,.02],.3,.5,0),'disc':(0,[.30,.30,.31],.35,1,0),'brakedisc':(0,[.50,.24,.02],.4,.3,.5)}
NAME={'CarpaintMetallicBlack':'Paint_Main','tirerubber':'Tyre_','CarpaintMetallicGoldenYellow':'Alloy_Black','PlasticGlassWhitewindshield':'Glass','PlasticGlassWhite':'Lens','PlasticGlassRed':'Lens_Red','taillight':'LED_Red','headlight':'LED','disc':'Disc','brakedisc':'Caliper_Gold','goldstripe':'Gold','CarbonFiberBlack':'Carbon_','CarpaintMatteBlack':'Under','CarpaintGlossBlack':'Piano','CarpaintMetallicDarkGrey':'Paint_Grey','redg':'Paint_Red','gloassywhitemat':'Frit','chrome_a':'Alu','chrome_b':'Chrome'}
out=sys.argv[1]
for arg in sys.argv[2:]:
    cid,fn=arg.split('=');j,_,acc=load(fn);h,D=donor(out,'valko');pal=[dict(p,k=0 if p['k']==1 else p['k']) for p in h['pal']];nd=len(pal);ix={};off=0
    # the palette holds 64 entries: keep only what the donor parts use
    bb=D['body'];sp=np.array(h['steer']['p']);inn=np.array([bool(p['i']) and p['n'] not in('Seat','Seat_Insert','Belt','Belt_Red','Headliner_Dark','Skin') for p in pal])[bb['M']][bb['I'][:,0]];ct=bb['V'][bb['I']].mean(1);da=pick(bb,inn&(ct[:,2]>sp[2]-.05)&(ct[:,2]<sp[2]+.55)&(np.abs(ct[:,0])<.66)&(ct[:,1]>sp[1]-.25))
    tyre=[i for i,p in enumerate(pal) if p['n'] in('Tyre','Tread_Sport','Sidewall')];use=np.unique(np.concatenate([da['M'],D['steer']['M'],tyre]));re=np.zeros(256,np.uint8);re[use]=np.arange(len(use));P2=[pal[u] for u in use];da['M']=re[da['M']];sw=dict(D['steer'],M=re[D['steer']['M']])
    for i,m in enumerate(j['materials']):
        v=MAT[m['name']]
        if v is None: continue
        ix[i]=len(P2);P2.append(dict(n=NAME.get(m['name'],m['name']),k=v[0],c=[*v[1],1],r=v[2],m=v[3],cc=v[4],e=[0,0,0],i=0))
    P2.append(dict(next(p for p in pal if p['n']=='Plate')));pm=len(P2)-1
    for n,c,r,m in(('Exhaust',[.12,.11,.10,1],.5,1),('Gap',[.004,.004,.004,1],.9,0)): P2.append(dict(n=n,k=0,c=c,r=r,m=m,cc=0,e=[0,0,0],i=0))
    N=j['nodes'];by={n['name']:n for n in N}
    def mesh(n,frame=None):
        q=N[n] if isinstance(n,int) else by[n];R=[]
        for p in j['meshes'][q['mesh']]['primitives']:
            if p['material'] not in ix: continue
            A=p['attributes'];V=acc(A['POSITION']).astype(float);Q=acc(A['NORMAL']).astype(float);I=acc(p['indices']).reshape(-1,3).astype(np.int64);R.append(dict(V=V,N=Q,U=np.zeros((len(V),2)),A=np.ones(len(V)),M=np.full(len(V),ix[p['material']],np.uint8),I=I))
        r=join(*R);m=quat(q.get('rotation',[0,0,0,1]));r['V']=r['V']@m.T+np.array(q.get('translation',[0,0,0]));r['N']=r['N']@m.T;return r
    i0=next(i for i,m in enumerate(j['materials']) if m['name']=='plate');ix[i0]=255;body=mesh('Body');pq=body['V'][body['M']==255];yp=(pq[:,1].min()+pq[:,1].max())/2;zp=pq[:,2].min();print('plate',pq.min(0),pq.max(0));body=pick(body,body['M'][body['I'][:,0]]!=255)
    # small raised badges at the nose and the tail
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    _,q=np.unique(np.round(body['V'],4),axis=0,return_inverse=True);q=q.ravel();t=q[body['I']];c=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(q.max()+1,)*2),False)[1][q];nc=c.max()+1;lo=np.full((nc,3),9.);hi=-lo;np.minimum.at(lo,c,body['V']);np.maximum.at(hi,c,body['V']);sz=hi-lo;ce=(hi+lo)/2
    bad=(sz.max(1)<.22)&(np.abs(ce[:,0])<.42)&((ce[:,2]<-1.9)&(ce[:,1]>.80)&(ce[:,1]<1.02)|(ce[:,2]>1.9)&(np.abs(ce[:,0])<.14)&(ce[:,1]>.5));print('badge pieces',bad.sum(),np.c_[ce[bad],sz[bad]].round(2)[:14].tolist());body=pick(body,~bad[c[body['I'][:,0]]]);gl=np.isin(body['M'],[i for i,p in enumerate(P2) if p['k'] in(2,3,4)])[body['I'][:,0]];par=dict(body=pick(body,~gl),glass=pick(body,gl));W=[]
    for nm,l in(('whF','Wheel.Ft.L'),('whR','Wheel.Bk.L')):
        w=mesh(l);q=by[l];m=quat(q['rotation'])
        for c in q.get('children',[]): d=mesh(c);d['V']=d['V']@m.T+np.array(q['translation']);d['N']=d['N']@m.T;w=join(w,d)
        w['V']=w['V']-np.array(q['translation']);rub=np.array([p['n']=='Tyre_' for p in P2])[w['M']];rv=w['V'][rub];ro=np.hypot(rv[:,1],rv[:,2]).max();w=pick(w,~rub[w['I'][:,0]]);dt=D[nm];dt=pick(dt,np.isin(dt['M'],tyre)[dt['I'][:,0]]);dt['M']=re[dt['M']];dr=np.hypot(dt['V'][:,1],dt['V'][:,2]).max();dx=dt['V'][:,0];rx=np.quantile(rv[:,0],[.01,.99]);print('tyre',ro,dr,rx,dx.min(),dx.max());dt['V']=np.c_[(dx-dx.min())/(dx.max()-dx.min())*(rx[1]-rx[0])+rx[0],dt['V'][:,1:]*ro/dr];w=join(w,dt);w['N']/=np.linalg.norm(w['N'],axis=1)[:,None]+1e-12;par[nm]=w;r=by[l.replace('.L','.R')]['translation'];x=(q['translation'][0]-r[0])/2;W+=[[round(x,4),round(q['translation'][1],4),round(q['translation'][2],4)],[round(-x,4),round(q['translation'][1],4),round(q['translation'][2],4)]]
    par['calF']=join(mesh('WheelBrake.Ft.L'),mesh('WheelBrake.Ft.R'));par['body']=join(par['body'],mesh('WheelBrake.Bk.L'),mesh('WheelBrake.Bk.R'));gy=par['body']['V'][:,1].min();print('lowest',gy,'wheel bottom',W[0][1]-np.hypot(par['whF']['V'][:,1],par['whF']['V'][:,2]).max())
    st=dict(p=[.37,.74,.38],q=h['steer']['q']);da['V']=da['V']+np.array(st['p'])-sp;par['steer']=sw;occ=[pick(par['body'],slice(None,None,3))]
    for i,(n,s) in enumerate((('whF',1),('whF',-1),('whR',1),('whR',-1))): occ.append(dict(par[n],V=par[n]['V']*[s,1,1]+np.array(W[i])))
    O=join(*occ);par['body']['A']=bake(par['body']['V'],par['body']['N'],O['V'],O['I'],True,n=96)
    for n in('whF','whR'): par[n]['A']=bake(par[n]['V'],par[n]['N'],par[n]['V'],par[n]['I'],False,n=64,ext=.5,S=512)
    par['body']=join(par['body'],da,plate((0,3),yp,zp-.006,pm));head=dict(id=cid,pal=P2,wheels=W,steer=st,title='GTR+35',license='',source='',box=[O['V'].min(0).round(4).tolist(),O['V'].max(0).round(4).tolist()],parts={})
    assert len(P2)<=64
    for nm,p in par.items():
        np.concatenate([p['V'].astype('<f4').reshape(-1),p['N'].astype('<f4').reshape(-1),p['U'].astype('<f4').reshape(-1),p['A'].astype('<f4')]).tofile(f'{out}/{cid}_{nm}.f32');p['M'].astype(np.uint8).tofile(f'{out}/{cid}_{nm}.u8');p['I'].astype('<u4').tofile(f'{out}/{cid}_{nm}.u32');head['parts'][nm]=[len(p['V']),len(p['I'])]
    # where the tailpipes are: chrome or steel rings low at the back
    q=par['body'];b=q['V'];m=(b[:,2]<b[:,2].min()+.30)&(b[:,1]<.5)&np.isin(q['M'],[i for i,p in enumerate(P2) if p['n'] in('Chrome','Alu','CarbonFiberBlackmatte','whitemat')])
    print('rear low',b[m].min(0) if m.any() else '',b[m].max(0) if m.any() else '',m.sum());json.dump(head,open(f'{out}/{cid}.json','w'));print(cid,head['box'],head['parts'],W,flush=True)
