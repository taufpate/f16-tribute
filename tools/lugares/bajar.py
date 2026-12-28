"""Baja relieve, imagen y agua y los reproyecta. Uso: bajar.py lugar carpeta_salida carpeta_cache"""
import sys, os, io, math, subprocess, numpy as np, concurrent.futures as cf, rasterio
from rasterio.windows import from_bounds
from scipy.ndimage import map_coordinates, zoom
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from geo import Marco, SIZE
k,out,cache=sys.argv[1:4]; os.makedirs(out,exist_ok=True); os.makedirs(cache,exist_ok=True); m=Marco(k); c=m.c
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='40',GDAL_HTTP_MAX_RETRY='3')
URL={'usgs':'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',
 'ign':'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
 's2':'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
 'gsi':'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
 'terrarium':'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'}
def px(la,lo,z):
    n=256*2**z; f=np.radians(la); return (lo+180)/360*n,(1-np.log(np.tan(f)+1/np.cos(f))/math.pi)/2*n
def tesela(a):
    s,z,x,y=a; p=f'{cache}/{s}-{z}-{x}-{y}'
    if not os.path.exists(p) or os.path.getsize(p)<100:
        for i in range(4):
            subprocess.run(['curl','-s','-f','-m','25','-A','geo-build/1.0','-o',p,URL[s].format(x=x,y=y,z=z)])
            if os.path.exists(p) and os.path.getsize(p)>100: break
    try: return (x,y,np.asarray(Image.open(p).convert('RGB')))
    except Exception: print('falta',a); return (x,y,np.zeros((256,256,3),np.uint8))
def mosaico(s,z,la,lo):
    u,v=px(la,lo,z); x0,x1,y0,y1=int(u.min()//256),int(u.max()//256),int(v.min()//256),int(v.max()//256)
    T=[(s,z,x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]; M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256,3),np.uint8)
    with cf.ThreadPoolExecutor(10) as e:
        for x,y,a in e.map(tesela,T): M[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
    return M,u-x0*256-.5,v-y0*256-.5,len(T)
def foto(centro,lado,n,z,nom):
    X,Z=m.malla(centro,lado,n); la,lo=m.geo(X,Z); M,u,v,t=mosaico(c['img'],z,la,lo)
    R=np.stack([map_coordinates(M[...,i],[v,u],order=1,mode='nearest') for i in range(3)],-1); Image.fromarray(R).save(f'{out}/{nom}.png'); print(k,nom,R.shape,t,'teselas')
cc=[float(q) for q in m.local(*c['centro'])]; fc=[float(q) for q in m.local(*c['foto'][:2])]
def ventana(us,la,lo,n,cl=80):
    """lee varios GeoTIFF en grados y muestrea"""
    b=(lo.min()-.002,la.min()-.002,lo.max()+.002,la.max()+.002); R=np.zeros(la.shape,np.float32)
    for u,(w,s0) in us:
        g=3 if n else 1; B=(max(b[0],w),max(b[1],s0),min(b[2],w+g),min(b[3],s0+g))
        if B[0]>=B[2] or B[1]>=B[3]: continue
        try:
            with rasterio.open('/vsicurl/'+u) as d:
                W=from_bounds(*B,transform=d.transform); sh=(int(min(4096,W.height)),int(min(4096,W.width))); a=d.read(1,window=W,out_shape=sh)
        except Exception as e: print('sin',u[-40:],str(e)[:80]); continue
        if n: a=(a==cl).astype(np.float32)
        q=(la>=B[1])&(la<=B[3])&(lo>=B[0])&(lo<=B[2]); R[q]=map_coordinates(a,[(B[3]-la[q])/(B[3]-B[1])*sh[0]-.5,(lo[q]-B[0])/(B[2]-B[0])*sh[1]-.5],order=1,mode='nearest')
    return R
def relieve():
    X,Z=m.malla(cc,SIZE,2048); la,lo=m.geo(X,Z)
    if c['dem']=='cop':
        us=[]
        for a in range(math.floor(la.min()),math.floor(la.max())+1):
            for o in range(math.floor(lo.min()),math.floor(lo.max())+1):
                t=f"Copernicus_DSM_COG_10_{'N' if a>=0 else 'S'}{abs(a):02d}_00_{'E' if o>=0 else 'W'}{abs(o):03d}_00_DEM"; us.append((f'https://copernicus-dem-30m.s3.amazonaws.com/{t}/{t}.tif',(o,a)))
        H=ventana(us,la,lo,0)
    else:
        M,u,v,t=mosaico('terrarium',12,la,lo); M=M.astype(np.float32); E=M[...,0]*256+M[...,1]+M[...,2]/256-32768; H=map_coordinates(E,[v,u],order=1,mode='nearest')
    np.save(f'{out}/alto.npy',H.astype(np.float32)); print(k,'relieve',H.min(),H.max(),'pista',H[int((0-cc[1])/32+1024),int((0-cc[0])/32+1024)])
def agua():
    X,Z=m.malla(cc,SIZE,4096); la,lo=m.geo(X,Z); us=[]
    for a in range(math.floor(la.min()/3)*3,math.floor(la.max()/3)*3+1,3):
        for o in range(math.floor(lo.min()/3)*3,math.floor(lo.max()/3)*3+1,3): us.append((f"https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{'N' if a>=0 else 'S'}{abs(a):02d}{'E' if o>=0 else 'W'}{abs(o):03d}_Map.tif",(o,a)))
    A=ventana(us,la,lo,1); U=ventana(us,la[::2,::2],lo[::2,::2],1,50); Image.fromarray((U*255).astype(np.uint8)).save(f'{out}/urbano.png'); Image.fromarray((A*255).astype(np.uint8)).save(f'{out}/agua.png'); print(k,'agua',round(float(A.mean()),3))
solo=sys.argv[4:]
if solo: agua(); sys.exit()
T=[] if c['img']=='s2' else [(cc,SIZE,4096,13,'lejos'),(fc,c['foto'][2],4096,15,'cerca')]
with cf.ThreadPoolExecutor(4) as e:
    for r in [e.submit(relieve),e.submit(agua),*[e.submit(foto,*t) for t in T]]: r.result()
