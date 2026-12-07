# uso: python3 hacer2.py nombre fichero_lista impacto_t [espejo]
# lista: una línea por fotograma "t clave px py" (px py = centro de la cabeza de la pala en la imagen, o - -)
import sys,json,glob,numpy as np,mediapipe as mp
from mediapipe.tasks import python as mpt
from mediapipe.tasks.python import vision
nom,lst=sys.argv[1],sys.argv[2]; esp=len(sys.argv)>4 and sys.argv[4]=='1'
D=glob.glob('/tmp/claude-tool-results/*/')[0]
filas=[l.split() for l in open(lst) if l.strip()]
opt=vision.PoseLandmarkerOptions(base_options=mpt.BaseOptions(model_asset_path='pose_heavy.task'),running_mode=vision.RunningMode.VIDEO,num_poses=1,min_pose_detection_confidence=0.3,min_tracking_confidence=0.3)
det=vision.PoseLandmarker.create_from_options(opt)
T=[];W=[];N=[];PX=[];IMS=[]
for t,k,px,py in filas:
    f=glob.glob(D+'*-'+k+'-*')[0]; img=mp.Image.create_from_file(f); IMS.append(f)
    r=det.detect_for_video(img,int(float(t)*1000))
    if not r.pose_world_landmarks: print(t,'sin cuerpo'); continue
    T.append(float(t)); W.append([[l.x,-l.y,-l.z] for l in r.pose_world_landmarks[0]])
    N.append([[l.x*img.width,l.y*img.height] for l in r.pose_landmarks[0]])
    PX.append(None if px=='-' else (float(px),float(py)))
    if esp:  # espejo completo (zurdo → diestro): x al revés y lados cambiados
        W[-1]=[[-p[0],p[1],p[2]] for p in W[-1]]; N[-1]=[[img.width-p[0],p[1]] for p in N[-1]]
        if PX[-1]: PX[-1]=(img.width-PX[-1][0],PX[-1][1])
        for a,b in [(1,4),(2,5),(3,6),(7,8),(9,10),(11,12),(13,14),(15,16),(17,18),(19,20),(21,22),(23,24),(25,26),(27,28),(29,30),(31,32)]:
            W[-1][a],W[-1][b]=W[-1][b],W[-1][a]; N[-1][a],N[-1][b]=N[-1][b],N[-1][a]
T=np.array(T);W=np.array(W);N=np.array(N)
print('fotogramas',len(T))
PR=[(1,4),(2,5),(3,6),(7,8),(9,10),(11,12),(13,14),(15,16),(17,18),(19,20),(21,22),(23,24),(25,26),(27,28),(29,30),(31,32)]
# 0) izquierda/derecha cambiadas: la muñeca de la pala es la más cercana a la pala marcada
for i in range(len(T)):
    if PX[i] is None: continue
    p=np.array(PX[i])
    if np.linalg.norm(N[i,15]-p) < np.linalg.norm(N[i,16]-p)*0.5:
        print('izq/dcha cambiadas en',T[i])
        for a,b in PR: W[i,[a,b]]=W[i,[b,a]]; N[i,[a,b]]=N[i,[b,a]]
# 1) tronco sin saltos: fotogramas cuyo giro de hombros o cadera se aparta de la mediana de sus vecinos
def yaw(a,b): v=W[:,a]-W[:,b]; return np.unwrap(np.arctan2(v[:,2],v[:,0]))
malos=set()
for a,b in [(11,12),(23,24)]:
    y=yaw(a,b); n=len(y)
    med=np.array([np.median(y[max(0,i-3):i+4]) for i in range(n)])
    for i in np.where(np.abs(y-med)>np.radians(35))[0]: malos.add(int(i))
print('fotogramas raros (se rellenan con los vecinos):',[T[i] for i in sorted(malos)])
if malos:
    ok=[i for i in range(len(T)) if i not in malos]; bad=sorted(malos)
    for k in range(33):
        for c in range(3): W[bad,k,c]=np.interp(T[bad],T[ok],W[ok,k,c])
# 2) suavizado gaussiano (sigma 1 fotograma)
g=np.array([0.25,0.5,0.25]); S=W.copy()
for _ in range(2):
    S[1:-1]=(S[:-2]*g[0]+S[1:-1]*g[1]+S[2:]*g[2])
# 3) pala: dirección en la imagen + profundidad por su largo (0,27 m de la mano al centro de la cabeza)
L=0.27
esc=[]
for i in range(len(T)):
    m2=np.linalg.norm((N[i,11]+N[i,12])/2-(N[i,23]+N[i,24])/2); m3=np.linalg.norm((S[i,11]+S[i,12])/2-(S[i,23]+S[i,24])/2)
    esc.append(m3/m2)
dirs=[None]*len(T); prev=None
for i in range(len(T)):
    if PX[i] is None: continue
    w=N[i,16]; dx=(PX[i][0]-w[0])*esc[i]; dy=-(PX[i][1]-w[1])*esc[i]
    l2=min(L,np.hypot(dx,dy)); dz=np.sqrt(max(0,L*L-l2*l2))
    fa=S[i,16]-S[i,14]; cands=[np.array([dx,dy,dz]),np.array([dx,dy,-dz])]
    ref=prev if prev is not None else fa
    v=max(cands,key=lambda c:np.dot(c/np.linalg.norm(c),ref/np.linalg.norm(ref)))
    v=v/np.linalg.norm(v); dirs[i]=v; prev=v
ok=[i for i in range(len(T)) if dirs[i] is not None]
P=np.array([[np.interp(T[i],T[ok],[dirs[j][c] for j in ok]) for c in range(3)] for i in range(len(T))])
P=P/np.linalg.norm(P,axis=1,keepdims=True)
Q=P.copy(); Q[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4; Q/=np.linalg.norm(Q,axis=1,keepdims=True)
imp=int(np.argmin(np.abs(T-float(sys.argv[3]))))
out={'t0':round(float(T[0]),3),'dt':round(float(np.median(np.diff(T))),3),'f':np.round(S,3).tolist(),'p':np.round(Q,3).tolist(),'impacto':imp}
json.dump(out,open(nom+'-mov2.json','w'),separators=(',',':'))
print('impacto',imp,'de',len(T))
# dibujo de control: esqueleto + pala en la imagen
from PIL import Image,ImageDraw
th=[]
for i,f in enumerate(IMS[:len(T)]):
    im=Image.open(f).convert('RGB'); d=ImageDraw.Draw(im)
    for a,b in [(11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),(23,24),(23,25),(25,27),(24,26),(26,28)]:
        d.line([tuple(N[i,a]),tuple(N[i,b])],fill=(255,0,0) if a%2==0 else (0,200,0),width=3)
    if PX[i]: d.line([tuple(N[i,16]),PX[i]],fill=(255,255,0),width=4)
    im.thumbnail((160,180)); th.append(im)
c=8; M=Image.new('RGB',(160*c,180*((len(th)+c-1)//c)))
for i,im in enumerate(th): M.paste(im,((i%c)*160,(i//c)*180))
M.save(nom+'-v2.jpg',quality=80)
