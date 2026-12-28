"""Marco local de cada lugar: origen en el centro de la pista, el despegue va hacia -x y la derecha es -z. Metros."""
import json, math, os, numpy as np
D=os.path.dirname(os.path.abspath(__file__)); L=json.load(open(D+'/lugares.json')); SIZE=65536
class Marco:
    def __init__(s,k):
        s.k=k; s.c=L[k]; s.la,s.lo,h=s.c['pista']; f=math.radians(s.la); s.s,s.co=math.sin(math.radians(h)),math.cos(math.radians(h))
        s.my=111132.92-559.82*math.cos(2*f)+1.175*math.cos(4*f); s.mx=111412.84*math.cos(f)-93.5*math.cos(3*f)
    def local(s,la,lo):
        e=(np.asarray(lo)-s.lo)*s.mx; n=(np.asarray(la)-s.la)*s.my; return -(e*s.s+n*s.co), -(e*s.co-n*s.s)
    def geo(s,x,z):
        e=-x*s.s-z*s.co; n=-x*s.co+z*s.s; return s.la+n/s.my, s.lo+e/s.mx
    def malla(s,c,lado,n):
        cx,cz=c; q=(np.arange(n)+.5)*lado/n-lado/2; X,Z=np.meshgrid(q+cx,q+cz); return X,Z
