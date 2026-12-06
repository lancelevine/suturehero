# Cuts body-part meshes from the MakeHuman base mesh (CC0) for the case builder's real body models.
# Usage: python3 -I scripts/extract-makehuman-region.py <makehuman>/makehuman/data/3dobjs/base.obj public/models [region ...]
# Regions: forearm (left forearm + hand; z = elbow -> wrist, +y = back of the hand), head, torso.
# Output: public/models/<region>.json = { positions (scene units, 27 mm each), indices (triangles) }.
# Where a wound goes on each mesh is set separately in public/models/sites.json (placement.html helps).
# To add a region: add a function to REGIONS returning (keep(vertex) -> bool, origin, rotation rows).
import sys, json, numpy as np

MM_PER_DM = 100  # base.obj is in decimetres
MM_PER_UNIT = 27


def load(path):
    vertices, groups, group = [], {}, None
    for line in open(path):
        if line.startswith('v '):
            vertices.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('g '):
            group = line.split()[1]
            groups.setdefault(group, [])
        elif line.startswith('f '):
            groups[group].append([int(t.split('/')[0]) - 1 for t in line.split()[1:]])
    return np.array(vertices), groups


def joint(vertices, groups, name):
    return vertices[sorted({i for f in groups[name] for i in f})].mean(0)


def forearm(V, joints):
    elbow, wrist = joints('joint-l-elbow'), joints('joint-l-hand')
    axis = wrist - elbow
    length = np.linalg.norm(axis)
    axis /= length

    def keep(i):
        p = V[i] - elbow
        t = p @ axis / length
        r = np.linalg.norm(p - (p @ axis) * axis)
        return -0.6 <= t <= 2.2 and r < (0.9 if t < 1.05 else 1.3)
    up = np.array([0, 1, 0.])
    y = up - (up @ axis) * axis
    y /= np.linalg.norm(y)
    x = np.cross(y, axis)
    return keep, (elbow + wrist) / 2, np.stack([x, y, axis])


def head(V, joints):
    neck = joints('joint-neck')
    return (lambda i: V[i][1] >= neck[1] and abs(V[i][0]) < 1.4), joints('joint-head'), np.eye(3)
head.extra_groups = ['helper-l-eye', 'helper-r-eye']  # eyeballs, so the eye sockets are not holes


def torso(V, joints):
    pelvis, neck, shoulder = joints('joint-pelvis'), joints('joint-neck'), joints('joint-l-shoulder')
    half_width = abs(shoulder[0]) - 0.15
    return (lambda i: pelvis[1] - 0.4 <= V[i][1] <= neck[1] and abs(V[i][0]) < half_width), joints('joint-spine-2'), np.eye(3)


REGIONS = {'forearm': forearm, 'head': head, 'torso': torso}


def extract(V, groups, region):
    keep, origin, rotation = REGIONS[region](V, lambda name: joint(V, groups, name))
    region_groups = ['body'] + getattr(REGIONS[region], 'extra_groups', [])
    faces = [f for g in region_groups for f in groups[g] if all(keep(i) for i in f)]
    used = sorted({i for f in faces for i in f})
    remap = {v: k for k, v in enumerate(used)}
    P = (V[used] - origin) @ rotation.T * (MM_PER_DM / MM_PER_UNIT)
    tris = []
    for f in faces:
        f = [remap[i] for i in f]
        for k in range(1, len(f) - 1):
            tris += [f[0], f[k], f[k + 1]]
    return {"source": "MakeHuman base.obj (CC0)", "unitsMm": MM_PER_UNIT,
            "positions": [round(float(v), 4) for v in P.ravel()], "indices": tris}, len(used), len(tris) // 3


if __name__ == '__main__':
    V, groups = load(sys.argv[1])
    for region in sys.argv[3:] or list(REGIONS):
        data, vertex_count, tri_count = extract(V, groups, region)
        json.dump(data, open(f'{sys.argv[2]}/{region}.json', 'w'), separators=(',', ':'))
        print(region, vertex_count, 'verts', tri_count, 'tris')
