"""Mosaico propio sin nubes: mediana de muchas pasadas de Sentinel-2 L2A (datos Copernicus, libres con atribución). Uso: sentinel.py lugar carpeta [pasadas]"""
import sys,os,json,subprocess,numpy as np,concurrent.futures as cf,rasterio
from rasterio.warp import transform; from rasterio.windows import from_bounds
from scipy.ndimage import map_coordinates,zoom,binary_dilation; from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from geo import Marco,SIZE
k,out=sys.argv[1:3]; N=int(sys.argv[3]) if len(sys.argv)>3 else 13; m=Marco(k); c=m.c
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='40',CPL_VSIL_CURL_CHUNK_SIZE='262144',GDAL_HTTP_MULTIRANGE='YES',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',GDAL_HTTP_MAX_RETRY='3',VSI_CACHE='TRUE')
cc=[float(q) for q in m.local(*c['centro'])]; fc=[float(q) for q in m.local(*c['foto'][:2])]
X,Z=m.malla(cc,SIZE,65); la,lo=m.geo(X,Z); bb=[lo.min(),la.min(),lo.max(),la.max()]
esc={}
for y in range(2019,2027):
    q={"collections":["sentinel-2-l2a"],"bbox":bb,"datetime":f"{y}-01-01T00:00:00Z/{y}-12-31T00:00:00Z","query":{"eo:cloud_cover":{"lt":45}},"limit":100,"sortby":[{"field":"properties.eo:cloud_cover","direction":"asc"}]}
    r=subprocess.run(['curl','-s','-m','40','-X','POST','https://earth-search.aws.element84.com/v1/search','-H','Content-Type: application/json','-d',json.dumps(q)],capture_output=True).stdout
    for f in json.loads(r).get('features',[]):
        p=f['properties']; esc.setdefault(p['grid:code'],{})[p['datetime'][:10]]=(p['eo:cloud_cover']+(100-p.get('s2:nodata_pixel_percentage',0)<60)*30,f['assets']['visual']['href'],f['assets']['scl']['href'])
def leer(u,B,paso,b,CR):
    with rasterio.open('/vsicurl/'+u) as d:
        t=d.bounds; q=(max(B[0],t.left),max(B[1],t.bottom),min(B[2],t.right),min(B[3],t.top))
        if q[0]>=q[2]-100 or q[1]>=q[3]-100: return None
        sh=(int((q[3]-q[1])/paso),int((q[2]-q[0])/paso)); return q,sh,d.read(b,window=from_bounds(*q,transform=d.transform),out_shape=(len(b),)+sh,resampling=rasterio.enums.Resampling.bilinear if len(b)>1 else rasterio.enums.Resampling.nearest)
def hacer(cen,lado,n,nom,paso):
    X,Z=m.malla(cen,lado,65); q=(np.arange(n)+.5)/n*65-.5; pil=[]
    malla=np.meshgrid(q,q,indexing='ij')
    trab=[(g,)+v for g,d in esc.items() for v in sorted(d.values())[:N]]
    la,lo=m.geo(X,Z); UT={}
    def una(t):
        g,_,v,s=t
        try:
            with rasterio.open('/vsicurl/'+v) as d: cr=d.crs
            e,nn=transform('EPSG:4326',cr,lo.ravel(),la.ravel()); E=np.reshape(e,X.shape); Y=np.reshape(nn,X.shape); B=(E.min()-600,Y.min()-600,E.max()+600,Y.max()+600)
            a=leer(v,B,paso,[1,2,3],cr); w=leer(s,B,max(20,paso),[1],cr)
            if a is None or w is None: return None
            U=map_coordinates(E,malla,order=1,mode='nearest').astype(np.float32) if 0 else None
            i=np.arange(n); f=lambda A: A[0,0]+(A[0,-1]-A[0,0])/(64)*q[None,:]+(A[-1,0]-A[0,0])/(64)*q[:,None]  # el marco es casi afín en UTM
            EE,YY=f(E),f(Y); (b,sh,im)=a; col=(EE-b[0])/(b[2]-b[0])*sh[1]-.5; fil=(b[3]-YY)/(b[3]-b[1])*sh[0]-.5; den=(col>=0)&(col<=sh[1]-1)&(fil>=0)&(fil<=sh[0]-1)
            if den.mean()<.01: return None
            R=np.stack([map_coordinates(im[z],[fil,col],order=1,mode='nearest') for z in range(3)],-1)
            b,sh,sc=w; mal=np.isin(sc[0],[0,1,3,8,9,10]); mal=binary_dilation(mal,iterations=4); c2=np.clip(((EE-b[0])/(b[2]-b[0])*sh[1]).astype(int),0,sh[1]-1); f2=np.clip(((b[3]-YY)/(b[3]-b[1])*sh[0]).astype(int),0,sh[0]-1)
            return R,(den&~mal[f2,c2]&(R.max(-1)>0))
        except Exception as e: print('fallo',v[-40:],str(e)[:90]); return None
    S=[];V=[]
    with cf.ThreadPoolExecutor(10) as ex:
        for r in ex.map(una,trab):
            if r: S.append(r[0]); V.append(r[1])
    S=np.stack(S);V=np.stack(V); O=np.zeros((n,n,3),np.uint8); hueco=0
    for j in range(0,n,128): # percentil 42 de los píxeles limpios, por orden: mucho más rápido que nanpercentile
        s=S[:,j:j+128].astype(np.float32); v=V[:,j:j+128]; c0=v.sum(0); t=np.where(s.max(-1,keepdims=True)==0,999,s); s=np.sort(np.where(v[...,None],s,np.inf),axis=0); q=np.maximum(c0-1,0)*.42; a=np.floor(q).astype(int); b=np.minimum(a+1,np.maximum(c0-1,0)); w=(q-a)[...,None]; T=lambda z: np.take_along_axis(s,z[None,...,None].repeat(3,-1),0)[0]
        h=c0==0; A_=T(a); A_[h]=0; B_=T(b); B_[h]=0; o=A_*(1-w)+B_*w; hueco+=h.sum(); o[h]=t.min(0)[h]; O[j:j+128]=np.clip(o,0,255)
    Image.fromarray(O).save(f'{out}/{nom}.png'); print(k,nom,len(S),'pasadas, sin dato limpio',round(100*hueco/n/n,2),'%',flush=True)
print(k,{g:len(d) for g,d in esc.items()},flush=True)
hacer(cc,SIZE,4096,'lejos',20); hacer(fc,c['foto'][2],2048,'cerca',10)
