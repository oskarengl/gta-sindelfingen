"""Green map for city.html: what grows where, from the LGL aerial photo (DOP20), the surface model (nDOM1),
the LoD2 footprints, OSM roads and OSM green areas (raw/osm_green.json).
Writes city/veg.png (1 m/px class map), city/lilies.bin (lily cells), city/trees2.bin (trees with type + photo colour), city/bushes.bin.
Run from the project root:  python "helper scripts/green.py"
"""
import json, glob, os, sys, math, numpy as np, rasterio
from rasterio.enums import Resampling
from PIL import Image, ImageDraw
ROOT = os.getcwd()
X = os.path.join(ROOT, 'raw', 'lgl', 'x')
meta = json.load(open(os.path.join(ROOT, 'city', 'meta.json')))
E0, N0, EMIN, NMAX, W, H = meta['E0'], meta['N0'], meta['EMIN'], meta['NMAX'], meta['W'], meta['H']
X0, Z0 = EMIN - E0, N0 - NMAX                       # game coords of pixel (0,0) corner
def px(x, z): return (x - X0, z - Z0)               # game -> pixel (1 m)

# ---- aerial photo, averaged to 1 m
rgb = np.zeros((H, W, 3), np.uint8)
for f in glob.glob(os.path.join(X, 'dop', '*.tif')):
    with rasterio.open(f) as r:
        b = r.bounds; w = int(round(b.right - b.left)); h = int(round(b.top - b.bottom))
        i0 = int(round(b.left - EMIN)); j0 = int(round(NMAX - b.top))
        if i0 >= W or j0 >= H or i0 + w <= 0 or j0 + h <= 0: continue
        a = r.read([1, 2, 3], out_shape=(3, h, w), resampling=Resampling.average)
        a = np.moveaxis(a, 0, -1)
        si, sj = max(0, -i0), max(0, -j0); ei, ej = min(w, W - i0), min(h, H - j0)
        rgb[j0 + sj:j0 + ej, i0 + si:i0 + ei] = a[sj:ej, si:ei]
print('photo done')
ndom = np.zeros((H, W), np.float32)
for f in glob.glob(os.path.join(X, 'ndom1_*.tif')):
    with rasterio.open(f) as r:
        b = r.bounds; a = r.read(1); h, w = a.shape
        i0 = int(round(b.left - EMIN)); j0 = int(round(NMAX - b.top))
        if i0 >= W or j0 >= H or i0 + w <= 0 or j0 + h <= 0: continue
        si, sj = max(0, -i0), max(0, -j0); ei, ej = min(w, W - i0), min(h, H - j0)
        ndom[j0 + sj:j0 + ej, i0 + si:i0 + ei] = a[sj:ej, si:ei]
ndom[(ndom < 0) | (ndom > 80)] = 0
print('ndom done')
if os.environ.get('DUMP'): np.save(os.environ['DUMP'] + '/rgb.npy', rgb); np.save(os.environ['DUMP'] + '/ndom.npy', ndom)

# ---- masks: buildings, roads
bimg = Image.new('L', (W, H), 0); bd = ImageDraw.Draw(bimg)
for bl in json.load(open(os.path.join(ROOT, 'city', 'buildings.json'))):
    for tri in bl['fp']: bd.polygon([px(x, z) for x, z in tri], fill=1)
city = json.loads(open(os.path.join(ROOT, 'data-utm.js'), encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))
rimg = Image.new('L', (W, H), 0); rd = ImageDraw.Draw(rimg)
for r in city['roads']:
    pts = [px(r['p'][k], r['p'][k + 1]) for k in range(0, len(r['p']) - 1, 2)]
    if len(pts) > 1: rd.line(pts, fill=1 if r.get('d') else 2, width=max(1, int(round(r.get('w', 2)))))
bmask = np.array(bimg) > 0; road = np.array(rimg)
print('masks done')

# ---- OSM green areas (later = higher priority)
g = json.load(open(os.path.join(ROOT, 'raw', 'osm_green.json'), encoding='utf-8'))
lat0, lon0 = None, None
from pyproj import Transformer
tr = Transformer.from_crs('EPSG:4326', 'EPSG:25832', always_xy=True)
def gpts(geom): 
    out = []
    for p in geom:
        e, n = tr.transform(p['lon'], p['lat']); out.append((e - EMIN, NMAX - n))
    return out
AREA = {  # OSM tag -> area code
    'farmland': 1, 'meadow': 2, 'greenfield': 2, 'grassland': 2, 'grass': 3, 'village_green': 3, 'recreation_ground': 3, 'park': 3,
    'residential': 4, 'garden': 5, 'allotments': 6, 'cemetery': 7, 'orchard': 8, 'forest': 9, 'wood': 9, 'scrub': 10, 'flowerbed': 11,
    'pitch': 12, 'playground': 13, 'farmyard': 14, 'plant_nursery': 6, 'wetland': 2, 'heath': 10}
PRI = [4, 1, 14, 2, 9, 10, 8, 3, 7, 5, 6, 13, 12, 11]
layers = {k: [] for k in PRI}; hedges = []; tnodes = []
def tagcode(t):
    for k in ('landuse', 'leisure', 'natural'):
        if t.get(k) in AREA: return AREA[t[k]]
for e in g['elements']:
    t = e.get('tags', {})
    if e['type'] == 'node':
        e2, n2 = tr.transform(e['lon'], e['lat']); tnodes.append((e2 - E0, N0 - n2, t)); continue
    if e['type'] == 'way' and t.get('barrier') == 'hedge': hedges.append(gpts(e['geometry'])); continue
    if e['type'] == 'way' and t.get('natural') == 'tree_row': hedges.append(None); continue
    c = tagcode(t)
    if not c: continue
    if e['type'] == 'way' and e['geometry'][0] == e['geometry'][-1]: layers[c].append([gpts(e['geometry'])])
    elif e['type'] == 'relation':
        rings = [gpts(m['geometry']) for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]
        layers[c].append(rings)
aimg = Image.new('L', (W, H), 0); ad = ImageDraw.Draw(aimg)
for c in PRI:
    for rings in layers[c]:
        for ring in rings:
            if len(ring) > 2: ad.polygon(ring, fill=c)
area = np.array(aimg)
himg = Image.new('L', (W, H), 0); hd = ImageDraw.Draw(himg)
for h in hedges:
    if h and len(h) > 1: hd.line(h, fill=1, width=2)
hedge = np.array(himg) > 0
wimg = Image.new('L', (W, H), 0); wd = ImageDraw.Draw(wimg); pimg = Image.new('L', (W, H), 0); pd = ImageDraw.Draw(pimg)
for e in json.load(open(os.path.join(ROOT, 'raw', 'osm.json'), encoding='utf-8'))['elements']:
    t = e.get('tags', {}); geo = e.get('geometry')
    if e['type'] != 'way' or not geo or len(geo) < 3 or geo[0] != geo[-1]: continue
    if t.get('natural') == 'water' and t.get('intermittent') != 'yes' and t.get('basin') != 'detention':
        wd.polygon(gpts(geo), fill=2 if t.get('water') in (None, 'lake', 'pond') else 1)      # 2 = still water (lilies possible)
    elif t.get('amenity') == 'parking' and not t.get('building'): pd.polygon(gpts(geo), fill=1)
water = np.array(wimg); parking = np.array(pimg) > 0
print('osm done', {c: len(layers[c]) for c in PRI}, 'hedges', len(hedges), 'tree nodes', len(tnodes))

# ---- classify
R, G, B = (rgb[..., k].astype(np.float32) for k in range(3))
s = R + G + B + 1; exg = (2 * G - R - B) / s; lum = s / 3
veg = (exg > 0.02) & (lum > 18)
drylawn = (~veg) & (G >= R * 0.9) & (B < G * 0.86) & (lum > 40)
dry = (~veg) & (R > G * 0.92) & (R < G * 1.35) & (lum > 70)                 # straw / dry grass colour
browngrass = (~veg) & (R - B > 14) & (G > B + 6) & (G >= R * 0.8) & (lum > 45)   # summer-dry lawn and long grass: brownish, not grey
cls = np.zeros((H, W), np.uint8)
# 13 water lilies  12 maize  1 lawn  2 meadow  3 green crop  4 stubble/bare field  5 bush  6 hedge  7 flowerbed  8 forest floor  9 garden mix  10 under tree  11 sports turf
low = ndom < 0.45
cls[(veg | drylawn | browngrass) & low] = 1
cls[browngrass & low & np.isin(area, [2, 3, 7, 8, 10])] = 2
cls[veg & low & np.isin(area, [2, 10, 8])] = 2
cls[dry & low & np.isin(area, [2, 3, 8, 10])] = 2
cls[veg & low & (area == 1)] = 3
cls[(~veg) & low & (area == 1)] = 4
cls[veg & low & (area == 6)] = 9
from scipy.ndimage import binary_dilation
canopy = binary_dilation(ndom >= 3.5, iterations=2)
cls[veg & (ndom >= 0.45) & (ndom < 3.5) & ~canopy] = 5
cls[veg & (ndom >= 0.45) & (ndom < 3.5) & canopy] = 10
treeish = (exg > -0.01) | (lum < 60)
nearb = binary_dilation(bmask, iterations=2)
cls[(ndom >= 3.5) & treeish & ~(nearb & ~veg)] = 10
cls[(ndom >= 3.5) & (area == 9)] = 8
from scipy.ndimage import uniform_filter
dense = uniform_filter((ndom >= 3.5).astype(np.float32), 31) > 0.72      # closed canopy: a wood, even where OSM has none
cls[(ndom >= 3.5) & dense] = 8
cls[veg & low & (area == 12)] = 11
cls[(area == 11) & low] = 7
cls[(cls == 5) & (area == 1)] = 12                                          # maize: tall crop in a field
cls[hedge & ~bmask] = 6
# deep photo shadows (trees, houses) hide what is on the ground: take the grass class from the neighbours
from scipy.ndimage import maximum_filter
shadow = ((lum < 55) | ((lum < 85) & (B >= G * 0.92) & (B >= R * 0.95))) & low & ~veg & ~bmask & (road == 0)   # dark or blue-tinted shade
grassy = np.isin(cls, [1, 2, 3, 9, 11])
for _ in range(25):
    cand = maximum_filter(np.where(grassy, cls, 0), 3)
    fill = shadow & (cls == 0) & (cand > 0)
    if not fill.any(): break
    cls[fill] = cand[fill]; grassy |= fill
cls[bmask] = 0
cls[parking & np.isin(cls, [1, 2, 3, 4, 9, 11])] = 0
from scipy.ndimage import distance_transform_edt
wet = water > 0
cls[wet & ~(ndom >= 3.5)] = 0
shore = distance_transform_edt(wet)
patch = uniform_filter(np.random.default_rng(3).random((H, W)).astype(np.float32), 9)
cls[(water == 2) & (shore > 0.8) & (shore < 6) & (patch > 0.52) & (lum < 120)] = 13               # water lilies
cls[(road == 1)] = 0
cls[(road == 2) & ~veg] = 0
vc = rgb[:H // 2 * 2, :W // 2 * 2].reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)).astype(np.uint8)
Image.fromarray(vc).save(os.path.join(ROOT, 'city', 'vegcol.jpg'), quality=85)
Image.fromarray(cls).save(os.path.join(ROOT, 'city', 'veg.png'), optimize=True)
# water lilies as points (x, z) for the lily layer that shows from a distance (city.html buildLilies)
lj, li = np.nonzero(cls == 13)
np.stack([X0 + li + 0.5, Z0 + lj + 0.5], 1).astype(np.float32).tofile(os.path.join(ROOT, 'city', 'lilies.bin'))
print('lilies', len(li))
print('classes', np.bincount(cls.ravel(), minlength=12))

# ---- bushes: one blob per 2 m cell with enough bush pixels
bush = (cls == 5) | (cls == 6)
out = []
cs = 2
hh, ww = H // cs, W // cs
bb = bush[:hh * cs, :ww * cs].reshape(hh, cs, ww, cs)
cnt = bb.sum((1, 3))
nd = np.where(bush, ndom, 0)[:hh * cs, :ww * cs].reshape(hh, cs, ww, cs).max((1, 3))
hed = hedge[:hh * cs, :ww * cs].reshape(hh, cs, ww, cs).any((1, 3))
col = rgb[:hh * cs, :ww * cs].reshape(hh, cs, ww, cs, 3).astype(np.float32).mean((1, 3))
J, I = np.nonzero(cnt >= 2)
rng = np.random.default_rng(7)
for j, i in zip(J, I):
    x = X0 + i * cs + 1 + rng.uniform(-0.4, 0.4); z = Z0 + j * cs + 1 + rng.uniform(-0.4, 0.4)
    h = float(nd[j, i]) if nd[j, i] > 0.45 else 1.5
    c = col[j, i]
    out += [round(x, 1), round(z, 1), round(min(h, 3.5), 2), 1 if hed[j, i] else 0, int(c[0]), int(c[1]), int(c[2])]
# Wettbachplatz is paved: tree shade there was classed as bush, so drop the 'bushes' on the plaza
out = [v for k in range(0, len(out), 7) for v in out[k:k + 7] if not (-264 < out[k] < -220 and 58 < out[k + 1] < 92)]
np.array(out, np.float32).tofile(os.path.join(ROOT, 'city', 'bushes.bin'))
print('bushes', len(out) // 7)

# ---- trees: type + crown colour
t = np.fromfile(os.path.join(ROOT, 'city', 'trees.bin'), np.float32).reshape(-1, 5)
nodes = np.array([(x, z) for x, z, _ in tnodes]) if tnodes else np.zeros((0, 2))
nodetag = [tt for _, _, tt in tnodes]
res = []; stats = [0, 0, 0]
moved = dropped = 0
# drivable road centre lines (not bridges) in a 20 m grid: a trunk must stand >= half width + VERGE from the centre line
VERGE = 1.2; CG = 20.0; rgrid = {}
for r_ in city['roads']:
    if not r_.get('d') or r_.get('b'): continue
    p, hw = r_['p'], r_.get('w', 6) / 2
    for k in range(0, len(p) - 3, 2):
        ax, az, bx, bz = p[k], p[k + 1], p[k + 2], p[k + 3]
        for gx in range(int(np.floor(min(ax, bx) / CG)) - 1, int(np.floor(max(ax, bx) / CG)) + 2):
            for gz in range(int(np.floor(min(az, bz) / CG)) - 1, int(np.floor(max(az, bz) / CG)) + 2):
                rgrid.setdefault((gx, gz), []).append((ax, az, bx, bz, hw))
def road_push(x, z):
    """(dx, dz) that moves (x, z) out of every drivable road it stands on (onto the verge), or None if it is clear."""
    best = None
    for ax, az, bx, bz, hw in rgrid.get((int(np.floor(x / CG)), int(np.floor(z / CG))), ()):
        dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1.0
        u = min(1.0, max(0.0, ((x - ax) * dx + (z - az) * dz) / L2))
        qx, qz = ax + dx * u - x, az + dz * u - z; d = (qx * qx + qz * qz) ** 0.5
        need = hw + VERGE - d
        if need > 0:
            if d > 0.05: nx, nz = -qx / d, -qz / d
            else: L = L2 ** 0.5; nx, nz = -dz / L, dx / L
            if best is None or need > best[0]: best = (need, nx, nz)
    return None if best is None else (best[1] * (best[0] + 0.1), best[2] * (best[0] + 0.1))
TER = np.fromfile(os.path.join(ROOT, 'city', 'terrain.bin'), np.uint16).reshape(meta['H'], meta['W']).astype(np.float32) / 100 + 380 - meta['HBASE']
def ter(x, z): return float(TER[min(meta['H'] - 1, max(0, int(z + meta['NMAX'] - meta['N0']))), min(meta['W'] - 1, max(0, int(x + meta['E0'] - meta['EMIN'])))])
def blocked(x, z):
    i, j = int(x - X0), int(z - Z0)
    return not (0 <= i < W and 0 <= j < H) or bmask[j, i] or water[j, i] > 0
for x, gy, z, h, r in t:
    # off the driving lanes: push sideways onto the verge (a few steps, for junctions); drop it if there is no room
    if road_push(x, z):
        x0, z0 = x, z
        for _ in range(4):
            mv = road_push(x, z)
            if not mv: break
            x += mv[0]; z += mv[1]
        if road_push(x, z) or blocked(x, z) or (x - x0) ** 2 + (z - z0) ** 2 > 12 ** 2: dropped += 1; continue
        gy = ter(x, z); moved += 1
    i, j = int(x - X0), int(z - Z0)
    if 0 <= i < W and 0 <= j < H and (road[j, i] == 1 or water[j, i] > 0):
        R6 = 6; a0, a1, b0, b1 = max(0, i - R6), min(W, i + R6 + 1), max(0, j - R6), min(H, j + R6 + 1)
        ok = (road[b0:b1, a0:a1] == 0) & ~bmask[b0:b1, a0:a1] & (water[b0:b1, a0:a1] == 0)
        if not ok.any(): dropped += 1; continue
        jj, ii = np.nonzero(ok); k = int(np.argmin((ii + a0 - i) ** 2 + (jj + b0 - j) ** 2))
        x += ii[k] + a0 - i; z += jj[k] + b0 - j; i, j = ii[k] + a0, jj[k] + b0; moved += 1
    rr = max(1, int(r * 0.6))
    i0, i1, j0, j1 = max(0, i - rr), min(W, i + rr + 1), max(0, j - rr), min(H, j + rr + 1)
    c = rgb[j0:j1, i0:i1].reshape(-1, 3).astype(np.float32)
    lm = c.sum(1); c = c[lm >= np.percentile(lm, 35)] if len(c) > 4 else c        # skip the shadow side
    cm = c.mean(0) if len(c) else np.array([70, 90, 50])
    d = max(1.5, r * 0.6)
    ring = [ndom[min(H - 1, max(0, j + int(dj * d))), min(W - 1, max(0, i + int(di * d)))] for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7))]
    peak = float(np.mean(ring)) / h
    L = cm.mean(); blue = cm[2] / max(1, cm[0])
    typ = 0
    if r < 0.2 * h and h > 11: typ = 2                                  # columnar (poplar)
    if peak < 0.8 and L < 75 and blue > 0.85 and r < 0.38 * h: typ = 1  # conifer: peaked, dark, bluish
    a = area[min(H - 1, j), min(W - 1, i)]
    if a == 9 and L < 60 and blue > 0.9: typ = 1
    if len(nodes):
        dd = np.hypot(nodes[:, 0] - x, nodes[:, 1] - z); k = int(dd.argmin())
        if dd[k] < 3:
            tg = nodetag[k]; s2 = (tg.get('genus', '') + ' ' + tg.get('species', '') + ' ' + tg.get('species:de', '')).lower()
            if tg.get('leaf_type') == 'needleleaved' or any(w in s2 for w in ('sequoia', 'picea', 'pinus', 'abies', 'taxus', 'fichte', 'kiefer', 'tanne', 'thuja')): typ = 1
            elif 'populus' in s2 or 'pappel' in s2: typ = 2
            elif 'betula' in s2 or 'birke' in s2: typ = 3
            elif tg.get('leaf_type') == 'broadleaved' and typ == 1: typ = 0
    if a == 8 and h < 9 and typ == 0: typ = 4                            # orchard fruit tree
    stats[min(typ, 2)] += 1
    res += [x, gy, z, h, r, typ, int(cm[0]), int(cm[1]), int(cm[2])]
np.array(res, np.float32).tofile(os.path.join(ROOT, 'city', 'trees2.bin'))
print('trees', len(t), 'broad/conifer/col+', stats, 'moved off roads', moved, 'dropped', dropped)
# ---- thin out duplicate peaks (one crown found as several trees)
import importlib.util as _iu, sys as _sys
_sp = _iu.spec_from_file_location('thin_trees', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'thin_trees.py')); _m = _iu.module_from_spec(_sp); _sp.loader.exec_module(_m); _m.thin()
