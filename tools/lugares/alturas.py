"""Altura de edificios de Open Buildings 2.5D Temporal (Google, CC BY 4.0) para Bogotá y Caracas, a 4 m. Uso: alturas.py lugar salida.npz"""
import sys,os,json,subprocess,numpy as np,rasterio
from rasterio.warp import transform
from rasterio.windows import from_bounds
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from geo import L
k,out=sys.argv[1:3]; cel,z={'bogota':('8f',32618),'caracas':('8d',32619),'rio':('01',32723)}[k]; a,b,c,d=L[k]['edif']
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='40')
B='https://storage.googleapis.com/open-buildings-temporal-data/v1/'
M=json.loads(subprocess.run(['curl','-s',f'{B}manifests/{cel}_EPSG_{z}_2023_06_30.json'],capture_output=True).stdout); pre=M['uriPrefix'].replace('gs://open-buildings-temporal-data/v1/',B)
X,Y=transform('EPSG:4326',f'EPSG:{z}',[b,d,b,d],[a,a,c,c]); x0,x1,y0,y1=min(X),max(X),min(Y),max(Y); w,h=int((x1-x0)/4),int((y1-y0)/4); H=np.zeros((h,w),np.float32); n=0
for t in M['tilesets']:
    for s in t['sources']:
        f=s['affineTransform'];l,tp=f['translateX'],f['translateY'];r,bt=l+s['dimensions']['width']*.5,tp-s['dimensions']['height']*.5
        q=(max(l,x0),max(bt,y0),min(r,x1),min(tp,y1))
        if q[0]>=q[2]-8 or q[1]>=q[3]-8: continue
        with rasterio.open('/vsicurl/'+pre+s['uris'][0]) as g:
            if not n: print(k,g.descriptions,g.dtypes,g.overviews(1),g.crs)
            i0,i1=int((q[0]-x0)/4),int((q[2]-x0)/4);j0,j1=int((y1-q[3])/4),int((y1-q[1])/4); bi=[i for i,e in enumerate(g.descriptions,1) if e and 'height' in e][0]
            v=g.read(bi,window=from_bounds(*q,transform=g.transform),out_shape=(j1-j0,i1-i0)); H[j0:j1,i0:i1]=np.maximum(H[j0:j1,i0:i1],np.nan_to_num(v)); n+=1
np.savez_compressed(out,H=H,x0=x0,y1=y1,epsg=z); print(k,n,'teselas',H.shape,'max',H.max(),'p99',np.percentile(H,99))
