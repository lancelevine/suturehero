# Extracts the left forearm and hand from the MakeHuman base mesh (CC0) into public/models/forearm.json.
# Usage: python3 -I scripts/extract-makehuman-forearm.py <makehuman>/makehuman/data/3dobjs/base.obj public/models/forearm.json
# Frame: z = elbow -> wrist, +y = back of the hand, 27 mm per scene unit.
import sys, json, numpy as np
src, out = sys.argv[1], sys.argv[2]
V=[];groups={};g=None
for line in open(src):
    if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '): g=line.split()[1]; groups.setdefault(g,[])
    elif line.startswith('f '): groups[g].append([int(t.split('/')[0])-1 for t in line.split()[1:]])
V=np.array(V)
def c(n): return V[sorted({i for f in groups[n] for i in f})].mean(0)
elbow, wrist = c('joint-l-elbow'), c('joint-l-hand')
axis = wrist-elbow; L=np.linalg.norm(axis); axis/=L
def keep(i):
    p=V[i]-elbow; t=p@axis/L; r=np.linalg.norm(p-(p@axis)*axis)
    return -0.6<=t<=2.2 and r < (0.9 if t<1.05 else 1.3)
faces=[f for f in groups['body'] if all(keep(i) for i in f)]
used=sorted({i for f in faces for i in f}); remap={v:k for k,v in enumerate(used)}
P=V[used]-(elbow+wrist)/2
# frame: z along forearm (elbow->wrist), y = world-up made perpendicular
up=np.array([0,1,0.]); y=up-(up@axis)*axis; y/=np.linalg.norm(y); x=np.cross(y,axis)
R=np.stack([x,y,axis]); P=P@R.T
P*= 100/27  # decimetres -> scene units (27 mm per unit)
tris=[]
for f in faces:
    f=[remap[i] for i in f]
    for k in range(1,len(f)-1): tris += [f[0],f[k],f[k+1]]
json.dump({"source":"MakeHuman base.obj (CC0)","unitsMm":27,"forearmLengthUnits":round(L*100/27,3),
  "positions":[round(float(v),4) for v in P.ravel()],"indices":tris},open(out,'w'),separators=(',',':'))
print(len(used),'verts',len(tris)//3,'tris','len mm',L*100, 'bbox',P.min(0).round(2),P.max(0).round(2))
