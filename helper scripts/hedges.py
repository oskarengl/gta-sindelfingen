"""Hedges and pavement trees (Oskar 2026-12-10: "trees are standing on the Buergersteig, move them off"; "most of the
hedges are not made as hedges, they look like bushes and trees").

Run after green.py (it needs green.py's fresh trees2.bin / bushes.bin, so running it twice on its own output is no use;
restore those two files from git or re-run green.py first):
    python "helper scripts/hedges.py" [folder with ndom1_*.tif, default raw/lgl/x]

1. Hedges: green.py puts one round bush on every 2 m cell of low greenery, so a clipped hedge became a string of blobs.
   Straight strips of low greenery (veg.png classes 5, 6) with at least one clear side become lines -> city/hedges.bin
   (float32 x0, z0, x1, z1, height, width, R, G, B per hedge; foliage.js buildHedges). Bushes and small "trees" (< 5 m)
   standing in a hedge are removed. OSM hedges (barriers) are drawn by city.html already and are left out.
2. Trees on a pavement, footway, cycleway or steps move to the nearest free ground within 6 m, or go if there is none.
   Trees on squares stay, but on the Marktplatz (round beds, 2.2 m radius) the whole bed has to clear the pavement.
"""
import glob, json, math, os, sys
import cv2, numpy as np, rasterio
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
C = lambda n: os.path.join(ROOT, 'city', n)
LGLX = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'raw', 'lgl', 'x')
m = json.load(open(C('meta.json'))); W, H = m['W'], m['H']; X0, Z0 = m['EMIN'] - m['E0'], m['N0'] - m['NMAX']
veg = np.array(Image.open(C('veg.png')))
ndom = np.zeros((H, W), np.float32)
for f in glob.glob(os.path.join(LGLX, '**', 'ndom1_*.tif'), recursive=True):
    with rasterio.open(f) as r:
        b = r.bounds; a = r.read(1); h, w = a.shape; i0 = int(round(b.left - m['EMIN'])); j0 = int(round(m['NMAX'] - b.top))
        if i0 >= W or j0 >= H or i0 + w <= 0 or j0 + h <= 0: continue
        si, sj, ei, ej = max(0, -i0), max(0, -j0), min(w, W - i0), min(h, H - j0)
        ndom[j0 + sj:j0 + ej, i0 + si:i0 + ei] = a[sj:ej, si:ei]
ndom[(ndom < 0) | (ndom > 80)] = 0
if not ndom.any(): sys.exit('no ndom1_*.tif found in ' + LGLX)
city = json.loads(open(os.path.join(ROOT, 'data-utm.js'), encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))
pairs = lambda p: [(p[k], p[k + 1]) for k in range(0, len(p) - 1, 2)]
at = lambda A, x, z: A[min(H - 1, max(0, int(z - Z0))), min(W - 1, max(0, int(x - X0)))]

# ---- what must stay free: (centre line, carriageway half width, outer half width of the paving, is it a road with a pavement band)
WAYS = []
for r in city['roads']:
    if len(r['p']) < 4 or r.get('b') or r.get('tu'): continue
    w = r.get('w', 2); ls = LineString(pairs(r['p']))
    if r.get('d'): WAYS.append((ls, w / 2, w / 2 + (0 if r['t'] == 'service' else 3 if w >= 7 else 2.5), r['t'] != 'service'))   # bands as in city.html buildLGLRoads
    elif r['t'] in ('footway', 'cycleway', 'steps', 'path'): WAYS.append((ls, 0, max(w, 1.8) / 2, False))
WT = STRtree([w[0] for w in WAYS])
LAWN = np.isin(veg, [1, 2, 3, 4, 7, 9, 11])
def lawn(x, z):                                          # the pavement band is hidden here (same majority test as the kerb shader)
    i, j = int(x - X0), int(z - Z0); return LAWN[max(0, j - 1):j + 2, max(0, i - 1):i + 2].sum() >= 5
def paved(x, z, margin):
    """how deep (x, z) stands in paving + margin (0 = free)"""
    P = Point(x, z); deep = 0.0; isl = None
    for k in WT.query(P.buffer(9.5 + margin)):
        ls, c, o, band = WAYS[k]; d = ls.distance(P)
        if d >= o + margin: continue
        if band and d > c + 0.6 + margin:
            if isl is None: isl = lawn(x, z)
            if isl: continue
        deep = max(deep, o + margin - d)
    return deep
bimg = Image.new('L', (W, H), 0); bd = ImageDraw.Draw(bimg)
for bl in json.load(open(C('buildings.json'))):
    for tri in bl['fp']: bd.polygon([(x - X0, z - Z0) for x, z in tri], fill=1)
bdist = distance_transform_edt(np.array(bimg) == 0)      # metres to the nearest building
wimg = Image.new('L', (W, H), 0); wd = ImageDraw.Draw(wimg)
for a in city['areas']:
    if a['k'] == 'water' and len(a['p']) > 5: wd.polygon([(x - X0, z - Z0) for x, z in pairs(a['p'])], fill=1)
for s in city['water']:
    if len(s['p']) > 3: wd.line([(x - X0, z - Z0) for x, z in pairs(s['p'])], fill=1, width=int(max(2, s.get('w', 2))))
wet = np.array(wimg) > 0

# ---- 1. hedges
low = np.isin(veg, [5, 6]) & (ndom < 3.6)
for B in city['barriers']:                               # already drawn as a hedge by city.html
    if B.get('k') == 'hedge': cv2.polylines(lo := low.astype(np.uint8), [np.int32([(x - X0, z - Z0) for x, z in pairs(B['p'])])], False, 0, 3); low = lo > 0
low &= (bdist > 0.9) & (bdist < 45)                      # gardens and streets; further out it is scrub
SC = 2; up = cv2.resize(low.astype(np.uint8) * 255, None, fx=SC, fy=SC, interpolation=cv2.INTER_NEAREST)
up = cv2.morphologyEx(up, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
inside = lambda A, x, z: A[np.clip(((z - Z0) * SC).astype(int), 0, A.shape[0] - 1), np.clip(((x - X0) * SC).astype(int), 0, A.shape[1] - 1)] > 0
left = up.copy(); cand = []; T = 400
for pas in (9.0, 6.0, 4.0):                              # long ones first
    found = []
    for tj in range(0, left.shape[0], T):
        for ti in range(0, left.shape[1], T):
            t = left[tj:tj + T + 40, ti:ti + T + 40]
            if cv2.countNonZero(t) < 20: continue
            ls = cv2.HoughLinesP(t, 0.5, math.pi / 120, 10, minLineLength=pas * SC, maxLineGap=1.5 * SC)
            if ls is None: continue
            for x0, y0, x1, y1 in ls.reshape(-1, 4): found.append(((x0 + ti + .5) / SC + X0, (y0 + tj + .5) / SC + Z0, (x1 + ti + .5) / SC + X0, (y1 + tj + .5) / SC + Z0))
    found.sort(key=lambda s: -math.hypot(s[2] - s[0], s[3] - s[1]))
    for x0, z0, x1, z1 in found:
        L = math.hypot(x1 - x0, z1 - z0); n = max(4, int(L / 0.5)); u = np.linspace(0, 1, n); ux, uz = (x1 - x0) / L, (z1 - z0) / L
        best = None
        for o in (0, .4, -.4, .8, -.8):                  # centre it in the strip
            X, Z = x0 + (x1 - x0) * u - uz * o, z0 + (z1 - z0) * u + ux * o
            s = sum(inside(left, X - uz * q, Z + ux * q).mean() for q in (-.5, 0, .5))
            if best is None or s > best[0] + 0.05: best = (s, o)
        o = best[1]; x0, x1, z0, z1 = x0 - uz * o, x1 - uz * o, z0 + ux * o, z1 + ux * o
        X, Z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * u
        if inside(left, X, Z).mean() < 0.8: continue
        sides = [1 - inside(up, X - uz * q, Z + ux * q).mean() for q in (-2.2, 2.2)]
        if max(sides) < 0.7: continue                    # in the middle of a thicket
        cand.append((x0, z0, x1, z1, 1.0 if min(sides) > 0.6 else 1.2))
        cv2.line(left, (int((x0 - X0) * SC), int((z0 - Z0) * SC)), (int((x1 - X0) * SC), int((z1 - Z0) * SC)), 0, int(2.6 * SC))
print('hedge lines', len(cand), 'm', round(sum(math.hypot(c[2] - c[0], c[3] - c[1]) for c in cand)))
bush = np.fromfile(C('bushes.bin'), np.float32).reshape(-1, 7); bt = cKDTree(bush[:, :2])
hedges = []; shifted = 0
for x0, z0, x1, z1, wd_ in cand:
    L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L; n = max(3, int(round(L / 0.5)) + 1); u = np.linspace(0, 1, n); half = wd_ / 2 + 0.1
    bestrun = None
    for o in (0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2.0, -2.0):      # off the pavement: slide it sideways if that frees more of it
        X, Z = x0 + (x1 - x0) * u - uz * o, z0 + (z1 - z0) * u + ux * o
        ok = np.array([at(bdist, x, z) > 0.8 and not at(wet, x, z) and paved(x, z, half) == 0 for x, z in zip(X, Z)])
        sc = ok.mean() - abs(o) * 0.06
        if bestrun is None or sc > bestrun[0] + 1e-6: bestrun = (sc, o, X, Z, ok)
        if o == 0 and ok.all(): break
    _, o, X, Z, ok = bestrun; shifted += o != 0
    hs = np.array([ndom[max(0, int(z - Z0) - 1):int(z - Z0) + 2, max(0, int(x - X0) - 1):int(x - X0) + 2].max() for x, z in zip(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u)])
    hgt = float(np.clip(np.median(hs), 0.8, 2.3))
    k = bt.query([(x0 + x1) / 2, (z0 + z1) / 2])[1]
    i = 0
    while i < n:                                         # every free run of 2.5 m or more (gaps = driveways and paths)
        if not ok[i]: i += 1; continue
        j = i
        while j + 1 < n and ok[j + 1]: j += 1
        if (j - i) * L / (n - 1) >= 2.5: hedges.append((X[i], Z[i], X[j], Z[j], hgt, wd_, *bush[k, 4:7]))
        i = j + 1
hedges = np.array(hedges, np.float32); hedges.tofile(C('hedges.bin'))
HL = [LineString([(h[0], h[1]), (h[2], h[3])]) for h in hedges]; HT = STRtree(HL)
print('hedges', len(hedges), 'm', round(sum(l.length for l in HL)), 'moved sideways', shifted, 'height pct', np.percentile(hedges[:, 4], [10, 50, 90]).round(2))
CL = [LineString([(c[0], c[1]), (c[2], c[3])]) for c in cand]; CT = STRtree(CL)
inhedge = lambda x, z, d: len(HT.query(Point(x, z), predicate='dwithin', distance=d)) > 0 or len(CT.query(Point(x, z), predicate='dwithin', distance=d)) > 0
keep = np.array([not inhedge(b[0], b[1], 1.75) and paved(b[0], b[1], 0.5) == 0 for b in bush])
print('bushes', len(bush), '->', int(keep.sum())); bush[keep].tofile(C('bushes.bin'))

# ---- 2. trees
t = np.fromfile(C('trees2.bin'), np.float32).reshape(-1, 9).copy(); n0 = len(t)
isH = np.array([q[3] < 5 and inhedge(q[0], q[2], 1.3) for q in t]); t = t[~isH]
plaza = [Polygon(pairs(a['p'])) for a in city['areas'] if a['k'] == 'plaza' and len(a['p']) > 5]; PT = STRtree(plaza)
markt = next(p for p in plaza if any(math.hypot(x + 41, z - 92) < 3 for x, z in p.exterior.coords))
TER = np.fromfile(C('terrain.bin'), np.uint16).reshape(H, W)
P = t[:, [0, 2]].astype(float).copy(); kt = cKDTree(P); drop = np.zeros(len(t), bool); moved = []
ring = sorted([(i * .5, j * .5) for i in range(-16, 17) for j in range(-16, 17)], key=lambda d: math.hypot(*d))
for i, q in enumerate(t):
    x, z = float(q[0]), float(q[2]); pt = Point(x, z); mk = markt.contains(pt)
    onsq = not mk and len(PT.query(pt, predicate='within')) > 0
    if onsq: continue
    mar = 2.5 if mk else 0.45
    if paved(x, z, mar if mk else 0.15) == 0: continue
    near = [k for k in kt.query_ball_point((x, z), 14) if k != i and not drop[k]]; sp = min(3.0, 0.8 * min([math.hypot(*(P[k] - P[i])) for k in near] or [9])) if not mk else 5.5
    for dx, dz in ring:
        d = math.hypot(dx, dz)
        if d > (8 if mk else 6): drop[i] = True; break
        a, b = x + dx, z + dz
        if at(bdist, a, b) < (3.2 if mk else 1.3) or at(wet, a, b) or (mk and not markt.contains(Point(a, b).buffer(2.4))): continue
        if any(math.hypot(P[k][0] - a, P[k][1] - b) < sp for k in near) or paved(a, b, mar) > 0: continue
        if not mk and len(HT.query(Point(a, b), predicate='dwithin', distance=0.5)): continue
        P[i] = (a, b); moved.append(d); break
    else: drop[i] = True
t[:, 0] = P[:, 0]; t[:, 2] = P[:, 1]
for i in range(len(t)): t[i, 1] = at(TER, *P[i]) / 100 + 380 - m['HBASE']
t = t[~drop]; t.tofile(C('trees2.bin'))
print('trees', n0, 'were hedges', int(isH.sum()), 'moved off paving', len(moved), 'median m', round(float(np.median(moved)), 1), 'no room, removed', int(drop.sum()), '->', len(t))
left_on = sum(1 for q in t if paved(float(q[0]), float(q[2]), 0) > 0 and not len(PT.query(Point(q[0], q[2]), predicate='within')))
print('trees still on paving (squares not counted):', left_on)
