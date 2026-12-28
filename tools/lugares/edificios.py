"""Edificios de OpenStreetMap (ODbL) → binario compacto, ordenados por importancia. Uso: edificios.py lugar carpeta_osm salida.bin"""
import sys,os,glob,json,gzip,re,struct,numpy as np
from shapely.geometry import Polygon,Point; from shapely.strtree import STRtree; from scipy.spatial import cKDTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from geo import Marco
k,ent,sal=sys.argv[1:4]; m=Marco(k); c=m.c; fx,fz=[float(q) for q in m.local(*c['foto'][:2])]
def num(s):
    if not s: return None
    q=re.match(r"\s*([\d.]+)\s*(m|ft|')?",s.replace(',','.'))
    try: return float(q[1])*(.3048 if q[2] in ('ft',"'") else 1) if q else None
    except ValueError: return None
CSS={'white':'eeeeee','grey':'8a8a8a','gray':'8a8a8a','black':'2b2b2b','brown':'7a5a40','red':'9c4436','beige':'d8c9a8','yellow':'d8c070','tan':'c8ae88','silver':'b8bcc0','lightgrey':'c8c8c8','lightgray':'c8c8c8','darkgray':'5a5a5a','blue':'5b7590','green':'5d7a5e','orange':'c07a44','pink':'d0a09a','maroon':'6b3030','cream':'e8dcc0'}
def color(s):
    if not s: return None
    s=s.strip().lower().lstrip('#'); s=CSS.get(s,s); s=''.join(q*2 for q in s) if re.fullmatch('[0-9a-f]{3}',s) else s
    return tuple(int(s[i:i+2],16) for i in (0,2,4)) if re.fullmatch('[0-9a-f]{6}',s) else None
vis=set(); E=[]
def anillo(g): return [tuple(map(float,m.local(p['lat'],p['lon']))) for p in g if p]
def une(w):  # une tramos de una relación en anillos cerrados
    w=[[(p['lat'],p['lon']) for p in x['geometry'] if p] for x in w if x.get('geometry')]; R=[]
    while w:
        r=w.pop(0)
        while r[0]!=r[-1]:
            for i,s in enumerate(w):
                if s[0]==r[-1]: r+=s[1:]; w.pop(i); break
                if s[-1]==r[-1]: r+=s[::-1][1:]; w.pop(i); break
            else: break
        if len(r)>3 and r[0]==r[-1]: R.append([tuple(map(float,m.local(*p))) for p in r])
    return R
for f in sorted(glob.glob(f'{ent}/{k}-[0-9]*.json.gz')):
    for e in json.loads(gzip.open(f).read())['elements']:
        q=(e['type'],e['id']); t=e.get('tags',{})
        if q in vis or t.get('location')=='underground' or t.get('building')=='no' or t.get('building:part')=='no': continue
        vis.add(q)
        if e['type']=='way': G=[(anillo(e.get('geometry',[])),[])]
        else:
            o=une([w for w in e.get('members',[]) if w['type']=='way' and w.get('role')=='outer']); i=une([w for w in e.get('members',[]) if w['type']=='way' and w.get('role')=='inner']); G=[(r,[h for h in i if Polygon(r).buffer(0).contains(Point(h[0]))]) for r in o if len(r)>3]
        for r,h in G:
            if len(r)<4: continue
            p=Polygon(r,h)
            if not p.is_valid: p=p.buffer(0)
            if p.geom_type=='MultiPolygon': p=max(p.geoms,key=lambda a:a.area)
            if p.is_empty or p.geom_type!='Polygon' or p.area<(6 if 'building:part' in t else 45): continue
            E.append([p,t,'building:part' in t])
P=[e for e in E if e[2]]; B=[e for e in E if not e[2]]
if P:
    T=STRtree([p[0].representative_point() for p in P]); fuera=set()
    for i,b in enumerate(B):
        j=T.query(b[0],predicate='contains')
        if len(j) and sum(P[q][0].area for q in j if not num(P[q][1].get('min_height')))>.35*b[0].area: fuera.add(i)
    B=[b for i,b in enumerate(B) if i not in fuera]
def altura(t):
    h=num(t.get('height'))
    if h: return h
    l=num(t.get('building:levels'))
    return l*3.25+(num(t.get('roof:levels')) or 0)*2.4+1 if l else None
R=None
if os.path.exists(f'{ent}/{k}-h.npz'):
    from rasterio.warp import transform; z=np.load(f'{ent}/{k}-h.npz'); R=z['H']
A=B+P; hs=[altura(e[1]) for e in A]; C=np.array([[e[0].centroid.x,e[0].centroid.y] for e in A]); con=np.array([h is not None for h in hs]); medidos=0
if R is not None:
    la,lo=m.geo(C[:,0],C[:,1]); x,y=transform('EPSG:4326',f"EPSG:{int(z['epsg'])}",list(lo),list(la)); u=((np.array(x)-z['x0'])/4).astype(int); v=((z['y1']-np.array(y))/4).astype(int)
KD=cKDTree(C[con]); hv=np.array([h for h in hs if h is not None]); _,N=KD.query(C,k=min(9,len(hv))); rng=np.random.default_rng(16)
for i,h in enumerate(hs):
    if h is None:
        if R is not None and 0<=v[i]<R.shape[0] and 0<=u[i]<R.shape[1]:
            r=max(1,int(A[i][0].area**.5/9)); s=R[max(0,v[i]-r):v[i]+r+1,max(0,u[i]-r):u[i]+r+1]; h=float(np.percentile(s,80)); medidos+=h>2.5; h=max(h,3.2)
        else: h=float(np.median(hv[N[i]]))*rng.uniform(.86,1.1); h=min(h,34 if A[i][0].area<2500 else 24,c.get('tope',1.2)*(6+.9*A[i][0].area**.5))
    hs[i]=min(max(h,2.6),829)
quitar=[(tuple(map(float,m.local(a,b))),r) for a,b,r in c.get('quitar',[])]; sal_=[]
for i,(p,t,parte) in enumerate(A):
    x,y=C[i]; h=hs[i]; mn=num(t.get('min_height')) or (num(t.get('building:min_level')) or 0)*3.25
    if h-mn<.4 or any((x-a)**2+(y-b)**2<r*r for (a,b),r in quitar): continue
    if abs(x)<1700 and -620<y<160: continue
    s=p.simplify(.5 if h>25 or parte else .9)
    if s.is_empty or s.geom_type!='Polygon': continue
    an=[list(s.exterior.coords)[:-1]]+[list(q.coords)[:-1] for q in s.interiors if Polygon(q).area>30]
    if len(an[0])<3 or max(map(len,an))>900: continue
    rs={'dome':1,'onion':1,'round':1,'pyramidal':2,'cone':2,'hipped':3,'gabled':3,'mansard':3,'gambrel':3,'half-hipped':3}.get(t.get('roof:shape',''),0); rh=num(t.get('roof:height')) or (min((p.area/3.14)**.5,h-mn) if rs==1 else (num(t.get('roof:levels')) or 1)*3 if rs else 0); rh=min(rh,h-mn)
    if rs==3: rs,rh=(0,0)
    mt=t.get('building:material','')+t.get('building:facade:material',''); v_=2 if 'glass' in mt or (h>95 and t.get('building') in('commercial','office','yes',None) and int(x*7+y*3)%5<2) else 1 if parte else 0
    sal_.append((h**1.35*p.area**.55+(1e6 if parte and h>30 else 0),h,mn,rs,rh,v_,color(t.get('building:colour') or t.get('building:color')),an))
sal_.sort(key=lambda q:-q[0]); sal_=sal_[:c['max']]; o=bytearray(struct.pack('<II',len(sal_),0)); nv=0
for _,h,mn,rs,rh,v_,co,an in sal_:
    o+=struct.pack('<BBBBHHH3BB',len(an),rs,v_,1 if co else 0,round(h*10),round(mn*10),round(rh*10),*(co or (0,0,0)),0)
    for r in an:
        o+=struct.pack('<H',len(r)); nv+=len(r)
        for x,y in r: o+=struct.pack('<hh',int(np.clip(round((x-fx)*2),-32767,32767)),int(np.clip(round((y-fz)*2),-32767,32767)))
struct.pack_into('<I',o,4,nv); open(sal,'wb').write(o)
H=np.array([q[1] for q in sal_]); print(k,'leídos',len(A),'partes',len(P),'con altura',int(con.sum()),'medidos',medidos,'→',len(sal_),'vértices',nv,'alto med/max',round(float(np.median(H)),1),H.max(),len(o)//1000,'kB, gz',len(gzip.compress(bytes(o)))//1000)
