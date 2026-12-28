import warnings; warnings.filterwarnings('ignore')
"""Relieve, agua e imagen → public/lugares/<lugar>. Uso: empaquetar.py lugar carpeta_datos carpeta_salida"""
import sys,os,json,numpy as np
from PIL import Image; from scipy.ndimage import gaussian_filter,grey_opening,grey_closing
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from geo import Marco,SIZE
k,ent,sal=sys.argv[1:4]; m=Marco(k); c=m.c; os.makedirs(sal,exist_ok=True)
cc=[float(q) for q in m.local(*c['centro'])]; fc=[float(q) for q in m.local(*c['foto'][:2])]
H=np.load(ent+'/alto.npy').astype(np.float64); A0=np.asarray(Image.open(ent+'/agua.png')).astype(np.float32)/255
# los tableros de los puentes salen como tierra en el mapa de coberturas: se devuelven al agua (los puentes se modelan aparte)
A4=grey_closing(A0,size=(9,9)) if k in ('sanfrancisco','nuevayork','sidney','tokio','rio') else A0; A=A4.reshape(2048,2,2048,2).mean((1,3)); puente=(A4-A0).reshape(2048,2,2048,2).max((1,3))>.5
if c['dem']=='cop': # el modelo Copernicus incluye los edificios: en zona urbana se queda con el suelo
    U=gaussian_filter((np.asarray(Image.open(ent+'/urbano.png')).astype(np.float32)/255),3); lla=gaussian_filter(grey_opening(H,size=(9,9)),3); H=H+(np.minimum(H,lla)-H)*np.clip((U-.25)*3,0,1)
X,Z=m.malla(cc,SIZE,2048); pista=(np.abs(X)<1500)&(np.abs(Z)<40); E0=float(np.median(H[pista]))
if k!='nuevayork' or 1: H=np.where((A>.5)&((H<4)|puente),0,np.where((A<=.5)&(H<1.6),1.6,H))
# terreno llano bajo la pista y la plataforma, fundido con el real en 900 m
dx=np.maximum(np.abs(X)-1650,0); dz=np.maximum(np.maximum(Z-130,-560-Z),0); d=np.hypot(dx,dz); t=np.clip(d/900,0,1); t=t*t*(3-2*t); E0=max(E0,2.5); H=E0*(1-t)+H*t; A=np.where(d<60,0,A)
# pasillo de aproximación despejado
lane=(1-np.clip((np.abs(Z)-150)/500,0,1))*(np.abs(X)>1600)*(np.abs(X)<9000); H=np.minimum(H,np.where(lane>0,E0+np.maximum(np.abs(X)-1900,0)*.034+(1-lane)*400,1e9))
q=np.clip(np.round(H*4),0,65535).astype(np.uint16); Image.fromarray(np.stack([(q>>8).astype(np.uint8),(q&255).astype(np.uint8),(A*255).astype(np.uint8)],-1)).save(f'{sal}/alto.webp',lossless=True,quality=70,method=5)
def foto(n,cen,lado):
    I=np.asarray(Image.open(f'{ent}/{n}.png')).astype(np.float32); N=I.shape[0]; X,Z=m.malla(cen,lado,N)
    u=np.clip(((Z-cc[1])/SIZE+.5)*4096,0,4095).astype(int); v=np.clip(((X-cc[0])/SIZE+.5)*4096,0,4095).astype(int); w=A4[u,v]; neg=I.max(-1)<3
    L=I/255; L=np.where(L<=.04045,L/12.92,((L+.055)/1.055)**2.4); tierra=(w<.2)&~neg; lum=(L@np.array([.2126,.7152,.0722]))
    p5,p50=np.percentile(lum[tierra],[4,50]); obj={'gsi':.12,'usgs':.115,'ign':.12,'s2':.085}[c['img']]*(.8 if k=='gransabana' else 1); L=np.maximum(L-p5*.6,0)*obj/max(p50-p5*.6,1e-3); g=(L@np.array([.2126,.7152,.0722]))[...,None]; sat={'gsi':1.15,'usgs':1.35,'ign':1.2,'s2':1.05}[c['img']]*(.72 if k=='gransabana' else 1); L=np.clip(g+(L-g)*sat,0,1); L=L/(1+L*.35)*1.2
    agua=np.array([.012,.045,.062]); mal=neg[...,None]; L=np.where(mal,agua,L); S=np.where(L<=.0031308,L*12.92,1.055*np.clip(L,1e-9,1)**(1/2.4)-.055); R=Image.fromarray((np.clip(S,0,1)*255+.5).astype(np.uint8))
    R.save(f'{sal}/{n}.webp',quality=76,method=5); R.resize((2048,2048) if N>2048 else (1024,1024),Image.LANCZOS).save(f'{sal}/{n}-m.webp',quality=74,method=5)
foto('lejos',cc,SIZE); foto('cerca',fc,c['foto'][2])
json.dump({'pista':round(E0,1),'centro':[round(v,1) for v in cc],'foto':[round(fc[0],1),round(fc[1],1),c['foto'][2]],'max':round(float(H.max()))},open(f'{sal}/lugar.json','w'))
print(k,'pista',round(E0,1),'max',round(H.max()),{f:os.path.getsize(f'{sal}/{f}')//1000 for f in sorted(os.listdir(sal))})
