"""Baja los edificios de OpenStreetMap de un lugar por cuadros. Uso: osm.py lugar carpeta"""
import sys,os,json,subprocess,time,gzip
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from geo import L
k,out=sys.argv[1:3]; a,b,c,d=L[k]['edif']; N=3
for i in range(N):
    for j in range(N):
        p=f'{out}/{k}-{i}{j}.json.gz'
        if os.path.exists(p): continue
        q=f"{a+(c-a)*i/N:.5f},{b+(d-b)*j/N:.5f},{a+(c-a)*(i+1)/N:.5f},{b+(d-b)*(j+1)/N:.5f}"
        Q=f'[out:json][timeout:90];(way["building"]({q});way["building:part"]({q});relation["building"]({q});relation["building:part"]({q}););out tags geom qt;'
        for r in range(6):
            x=subprocess.run(['curl','-s','-m','110','-A','geo-build/1.0','-H','Accept-Encoding: gzip','--compressed','--data-urlencode','data='+Q,['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'][r%2]],capture_output=True).stdout
            try: n=len(json.loads(x)['elements']); break
            except Exception: n=-1; time.sleep(6+4*r)
        if n>=0: gzip.open(p,'wb').write(x)
        print(k,i,j,n,len(x)//1000,'kB',flush=True); time.sleep(1)
