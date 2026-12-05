"""Export LoD2 shells from city/*.bin into OBJ files in Blender coordinates (plain Python + numpy, no Blender).

  python blender/lod2.py near X Z [R]          list buildings around game position (x, z)
  python blender/lod2.py export NAME ID [ID..]  write blender/ref/NAME_lod2.obj + NAME.json (origin = first id's centre)

Blender coords: X = game x - c[0], Y = -(game z - c[1]), Z = game y - g. Walls go in group 'walls', roofs in 'roofs'.
"""
import sys, os, json
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CITY = os.path.join(ROOT, 'city')
if not os.path.exists(os.path.join(CITY, 'buildings.json')):          # worktree without data: use the main checkout
    CITY = os.path.join(ROOT.split(os.sep + '.claude' + os.sep)[0], 'city')


def load():
    L = json.load(open(os.path.join(CITY, 'buildings.json'), encoding='utf-8'))
    wp = np.fromfile(os.path.join(CITY, 'walls_pos.bin'), np.float32).reshape(-1, 3)
    wb = np.fromfile(os.path.join(CITY, 'walls_bid.bin'), np.uint16)
    rp = np.fromfile(os.path.join(CITY, 'roofs_pos.bin'), np.float32).reshape(-1, 3)
    rb = np.fromfile(os.path.join(CITY, 'roofs_bid.bin'), np.uint16)
    return L, wp, wb, rp, rb


def near(x, z, r=60):
    L = load()[0]
    for i, b in enumerate(L):
        d = ((b['c'][0] - x) ** 2 + (b['c'][1] - z) ** 2) ** 0.5
        if d < r and b['t'] - b['g'] > 3:
            print(i, b['id'], b['f'], 'h=%.1f' % (b['t'] - b['g']), 'c=%s' % b['c'], 'd=%.0f' % d)


def export(name, ids):
    L, wp, wb, rp, rb = load()
    idx = [next(i for i, b in enumerate(L) if b['id'] == s) if not s.isdigit() else int(s) for s in ids]
    b0 = L[idx[0]]; c, g = b0['c'], b0['g']
    out = ['# LoD2 %s %s' % (name, ' '.join(L[i]['id'] for i in idx))]; nv = 0
    for grp, P, B in (('walls', wp, wb), ('roofs', rp, rb)):
        out.append('g ' + grp)
        for i in idx:
            tri = P[B == i]
            for v in tri: out.append('v %.3f %.3f %.3f' % (v[0] - c[0], -(v[2] - c[1]), v[1] - g))
            for k in range(0, len(tri), 3): out.append('f %d %d %d' % (nv + k + 1, nv + k + 2, nv + k + 3))
            nv += len(tri)
    d = os.path.join(ROOT, 'blender', 'ref'); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, name + '_lod2.obj'), 'w').write('\n'.join(out) + '\n')
    meta = {'ids': [L[i]['id'] for i in idx], 'bi': idx, 'c': c, 'g': g,
            'parts': [{'id': L[i]['id'], 'f': L[i]['f'], 'g': L[i]['g'], 'h': round(L[i]['t'] - L[i]['g'], 2), 'c': L[i]['c']} for i in idx]}
    json.dump(meta, open(os.path.join(d, name + '.json'), 'w'), indent=1)
    print('wrote', name, nv, 'verts', meta['ids'])


if __name__ == '__main__':
    if sys.argv[1] == 'near': near(float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]) if len(sys.argv) > 4 else 60)
    else: export(sys.argv[2], sys.argv[3:])
