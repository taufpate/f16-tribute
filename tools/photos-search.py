# Busca candidatas en Wikimedia Commons con metadatos de licencia
import json,sys,urllib.error,urllib.request,urllib.parse,concurrent.futures as cf,re
UA={'User-Agent':'f16-tribute-photo-search/1.0'}
import time,os
last=[0]
def get(url):
    # Wikimedia limita la frecuencia: en serie, ~1/s, y respetando Retry-After
    for n in range(5):
        time.sleep(max(0,1.1-(time.time()-last[0]))); last[0]=time.time()
        try: return urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code!=429: raise
            time.sleep(min(20,int(e.headers.get('retry-after') or 1)+2**n))
    raise RuntimeError('429 persistente: '+url[:90])
def api(**k):
    k.update(format='json',action='query')
    for n in range(5):
        d=json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(k)))
        if 'error' not in d: return d
        print('  api:',d['error'].get('code'),flush=True); time.sleep(3+3*n)
    return {}
strip=lambda h:re.sub(r'\s+',' ',re.sub('<[^>]+>','',h or '')).strip()
def search(q,n=45):
    d=api(generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=n,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=330)
    o=[]
    for p in sorted(d.get('query',{}).get('pages',{}).values(),key=lambda p:p['index']):
        i=p['imageinfo'][0];m=i['extmetadata'];g=lambda k:strip(m.get(k,{}).get('value',''))
        lic=g('LicenseShortName')
        if i['width']<1900 or not re.search(r'public domain|CC0|CC BY|PDM',lic,re.I) : continue
        o.append(dict(title=p['title'],w=i['width'],h=i['height'],url=i['url'],thumb=i['thumburl'],page=i['descriptionurl'],lic=lic,licurl=g('LicenseUrl'),artist=g('Artist')[:120],date=g('DateTimeOriginal')[:40],desc=g('ImageDescription')[:300]))
    return o
Q=json.load(open(sys.argv[1]));out=sys.argv[2]
R=json.load(open(out)) if os.path.exists(out) else {}
for k in Q:
    if R.get(k): continue
    seen=set();R[k]=[]
    for q in Q[k]:
        for x in search(q):
            if x['title'] not in seen: seen.add(x['title']);R[k].append(x)
    json.dump(R,open(out,'w'),indent=1);print(k,len(R[k]),flush=True)
