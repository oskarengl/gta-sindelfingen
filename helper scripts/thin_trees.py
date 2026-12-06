"""Thin city/trees2.bin: the nDOM tree finder takes every height peak in a 7x7 m window as a tree, so one big bumpy
crown (or a dense wood) became several trees with maxed-out crowns, and places looked overgrown.
Tallest first, a tree removes the lower peaks within 0.65 x its crown radius (at least 3.5 m), unless an OSM
natural=tree node (raw/osm_green.json, the city's tree register) stands within 2.5 m of that peak.
Then crown radii are capped at 0.8 x the distance to the nearest tree + 1 m.
Run after green.py (green.py calls it at the end):  python "helper scripts/thin_trees.py"
"""
import json, os
import numpy as np
from scipy.spatial import cKDTree
from pyproj import Transformer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def thin(path=os.path.join(ROOT, 'city', 'trees2.bin')):
    meta = json.load(open(os.path.join(ROOT, 'city', 'meta.json')))
    t = np.fromfile(path, np.float32).reshape(-1, 9)
    T = Transformer.from_crs(4326, 25832, always_xy=True)
    osm = []
    for e in json.load(open(os.path.join(ROOT, 'raw', 'osm_green.json'), encoding='utf-8'))['elements']:
        if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree':
            E, N = T.transform(e['lon'], e['lat']); osm.append((E - meta['E0'], meta['N0'] - N))
    P = t[:, [0, 2]]
    d_osm = cKDTree(np.array(osm)).query(P)[0] if osm else np.full(len(t), 1e9)
    K = cKDTree(P); keep = np.zeros(len(t), bool); dead = np.zeros(len(t), bool)
    for i in np.argsort(-t[:, 3]):
        if dead[i]: continue
        keep[i] = True
        for j in K.query_ball_point(P[i], max(3.5, 0.65 * t[i, 4])):
            if j != i and not keep[j] and d_osm[j] > 2.5: dead[j] = True
    t = t[keep]
    # crown radius walked out to the 9 m cap in dense groups: keep it within reach of the nearest neighbour
    nn = cKDTree(t[:, [0, 2]]).query(t[:, [0, 2]], k=2)[0][:, 1]
    cap = np.maximum(2.5, 0.8 * nn + 1.0); shrunk = int((t[:, 4] > cap).sum()); t[:, 4] = np.minimum(t[:, 4], cap)
    print('thin_trees: crowns trimmed', shrunk)
    t.astype(np.float32).tofile(path)
    print('thin_trees: kept', int(keep.sum()), 'dropped', int((~keep).sum()))

if __name__ == '__main__': thin()
