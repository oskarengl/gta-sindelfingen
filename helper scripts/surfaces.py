"""Ground surface map for city.html: which hard-surface cells (not lawn, not building) get which paving.
Reads city/veg.png (1 m class map from green.py), buildings, roads, OSM parking / plazas / green areas.
Writes city/surf.png (1 m/px, rows north to south): 0 keep the aerial photo, 1 pavement slabs (Gehweg), 2 asphalt,
3 granite cobbles (squares), 4 grey concrete pavers (courtyards, yards).
Run from the project root:  python "helper scripts/surfaces.py"
"""
import json, os, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, binary_opening
from pyproj import Transformer
ROOT = os.getcwd()
meta = json.load(open(os.path.join(ROOT, 'city', 'meta.json')))
E0, N0, EMIN, NMAX, W, H = meta['E0'], meta['N0'], meta['EMIN'], meta['NMAX'], meta['W'], meta['H']
X0, Z0 = EMIN - E0, N0 - NMAX
px = lambda x, z: (x - X0, z - Z0)
veg = np.array(Image.open(os.path.join(ROOT, 'city', 'veg.png')))
city = json.loads(open(os.path.join(ROOT, 'data-utm.js'), encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))
def mask(draw):
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); draw(d); return np.array(im) > 0
def bfn(d):
    for b in json.load(open(os.path.join(ROOT, 'city', 'buildings.json'))):
        for tri in b['fp']: d.polygon([px(x, z) for x, z in tri], fill=1)
bld = mask(bfn)
# drivable road distance (to the edge of the carriageway) and the road class that is nearest is not needed: any drivable road
def rfn(d):
    for r in city['roads']:
        if not r.get('d') or r['t'] == 'service': continue
        p = r['p']; pts = [px(p[k], p[k + 1]) for k in range(0, len(p) - 1, 2)]
        if len(pts) > 1: d.line(pts, fill=1, width=max(1, int(round(r.get('w', 6)))))
road = mask(rfn)
def sfn(d):
    for r in city['roads']:
        if r['t'] != 'service' or not r.get('d'): continue
        p = r['p']; pts = [px(p[k], p[k + 1]) for k in range(0, len(p) - 1, 2)]
        if len(pts) > 1: d.line(pts, fill=1, width=max(1, int(round(r.get('w', 3)))))
service = mask(sfn)
def pfn(d):
    for a in city['areas']:
        if a['k'] == 'plaza':
            p = a['p']; d.polygon([px(p[k], p[k + 1]) for k in range(0, len(p) - 1, 2)], fill=1)
plaza = mask(pfn)
def wfn(d):
    for a in city['areas']:
        if a['k'] == 'water':
            p = a['p']; d.polygon([px(p[k], p[k + 1]) for k in range(0, len(p) - 1, 2)], fill=1)
    for w in city['water']:
        p = w['p']; pts = [px(p[k], p[k + 1]) for k in range(0, len(p) - 1, 2)]
        if len(pts) > 1: d.line(pts, fill=1, width=int(w.get('w', 3)) + 2)
water = mask(wfn)
# OSM: parking lots and green areas
tr = Transformer.from_crs('EPSG:4326', 'EPSG:25832', always_xy=True)
def gpts(geom):
    out = []
    for p in geom:
        e, n = tr.transform(p['lon'], p['lat']); out.append((e - EMIN, NMAX - n))
    return out
park = Image.new('L', (W, H), 0); pd = ImageDraw.Draw(park)
for e in json.load(open(os.path.join(ROOT, 'raw', 'osm.json'), encoding='utf-8'))['elements']:
    t = e.get('tags', {}); geo = e.get('geometry')
    if e['type'] == 'way' and geo and len(geo) > 3 and geo[0] == geo[-1] and t.get('amenity') == 'parking' and not t.get('building') and t.get('parking') != 'underground':
        pd.polygon(gpts(geo), fill=1)
park = np.array(park) > 0
GREEN = {'farmland', 'meadow', 'greenfield', 'grassland', 'grass', 'village_green', 'recreation_ground', 'park', 'garden', 'allotments', 'cemetery', 'orchard', 'forest', 'wood', 'scrub', 'flowerbed', 'heath', 'wetland', 'pitch', 'playground'}
gim = Image.new('L', (W, H), 0); gd = ImageDraw.Draw(gim)
for e in json.load(open(os.path.join(ROOT, 'raw', 'osm_green.json'), encoding='utf-8'))['elements']:
    t = e.get('tags', {})
    if not (t.get('landuse') in GREEN or t.get('leisure') in GREEN or t.get('natural') in GREEN): continue
    if e['type'] == 'way' and e.get('geometry') and e['geometry'][0] == e['geometry'][-1]: gd.polygon(gpts(e['geometry']), fill=1)
    elif e['type'] == 'relation':
        for m in e.get('members', []):
            if m.get('role') == 'outer' and 'geometry' in m: gd.polygon(gpts(m['geometry']), fill=1)
green = np.array(gim) > 0
print('masks done')
dbld = distance_transform_edt(~bld)              # metres to the nearest building
droad = distance_transform_edt(~road)
cand = (veg == 0) & ~bld & ~water
cand &= (dbld <= 12) | (droad <= 6)                # only near houses and streets: never deep in parks and woods
cand &= ~(green & ~park & ~plaza & (droad > 4) & (dbld > 3))   # OSM lawn/park/wood far from road and walls stays photo
# thin single-pixel scatter inside canopies is not ground: drop specks
cand = binary_opening(cand, structure=np.ones((2, 2), bool)) | (cand & ((droad <= 4) | plaza | park))
surf = np.zeros((H, W), np.uint8)
surf[cand] = 4
surf[cand & (droad <= 6) & (droad > 0)] = 1       # pavement beside the carriageway (the kerb band itself is drawn as geometry)
surf[cand & service] = 2
surf[cand & park] = 2
surf[cand & plaza] = 3
Image.fromarray(surf).save(os.path.join(ROOT, 'city', 'surf.png'), optimize=True)
print('surf', np.bincount(surf.ravel(), minlength=5))
