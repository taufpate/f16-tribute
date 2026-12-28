"""Edificios de Overture Maps (ODbL; OpenStreetMap y otras fuentes) en el mismo formato que osm.py. Uso: overture.py lugar carpeta"""
import sys,os,json,gzip,time,duckdb
from shapely import wkb
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from geo import L
k,out=sys.argv[1:3]; a,b,c,d=L[k]['edif'] if k in L else (0,0,0,0); R='s3://overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/'
q=duckdb.connect(); q.execute("install httpfs; load httpfs; set s3_region='us-west-2'; set threads=32; set memory_limit='3GB'")
def ficheros(tipo): # el catálogo STAC trae el cuadro de cada fichero
    import subprocess; j=json.loads(subprocess.run(['curl','-s','-m','40',f'https://stac.overturemaps.org/2026-12-16.0/buildings/{tipo}/collection.json'],capture_output=True).stdout); B=j['extent']['spatial']['bbox']; B=B[1:] if len(B)>1 else B
    I=[l['href'] for l in j['links'] if l['rel']=='item']; H=[i for i,x in enumerate(B) if x[0]<=d and x[2]>=b and x[1]<=c and x[3]>=a]; F=[]
    for i in H:
        u=I[i] if I[i].startswith('http') else f'https://stac.overturemaps.org/2026-12-16.0/buildings/{tipo}/'+I[i].lstrip('./'); it=json.loads(subprocess.run(['curl','-s','-m','40',u],capture_output=True).stdout); F.append(next(x['href'] for x in it['assets'].values() if x['href'].startswith('http') and 'amazonaws' in x['href']))
    print(k,tipo,len(F),'ficheros',flush=True); return F
E=[]; n=0
for tipo,extra in (('building','has_parts,class,subtype'),('building_part','min_height,min_floor')):
    t=time.time(); f=q.execute(f"select id,geometry::blob,height,num_floors,roof_shape,roof_height,facade_color,facade_material,names.primary,{extra} from read_parquet({ficheros(tipo)}) where bbox.xmin between {b} and {d} and bbox.ymin between {a} and {c} and coalesce(is_underground,false)=false").fetchall()
    for r in f:
        g=wkb.loads(bytes(r[1])); T={'building' if tipo=='building' else 'building:part':(r[10] if tipo=='building' else None) or 'yes'}
        for x,y in (('height',r[2]),('building:levels',r[3]),('roof:shape',r[4]),('roof:height',r[5]),('building:colour',r[6]),('building:material',r[7]),('name',r[8])):
            if y is not None: T[x]=str(y)
        if tipo!='building' and r[9]: T['min_height']=str(r[9])
        for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
            n+=1; an=lambda q:[{'lat':y,'lon':x} for x,y in q.coords]
            if p.interiors: E.append({'type':'relation','id':n,'tags':T,'members':[{'type':'way','role':'outer','geometry':an(p.exterior)}]+[{'type':'way','role':'inner','geometry':an(i)} for i in p.interiors]})
            else: E.append({'type':'way','id':n,'tags':T,'geometry':an(p.exterior)})
    print(k,tipo,len(f),round(time.time()-t),'s',flush=True)
gzip.open(f'{out}/{k}-0ov.json.gz','wt').write(json.dumps({'elements':E}))
