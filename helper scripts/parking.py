# Car parks for city.html (Oskar 2026-12-10: "say goodbye to the maps picture, make it custom really old looking asphalt
# with white lines and put a few cars on it that look parked").
# In:  raw/osm_parking.json (Overpass, out geom: amenity=parking, parking_space, service=parking_aisle)
# Out: city/parking.json  { lots: [{p: [x, z, ...], k: 'surface', n: name, cap}], spaces: [[x, z, ...]], aisles: [[x, z, ...]] }
# Same local frame as convert_osm.js "utm": x = east, z = south, metres from UTM32 of 48.709 N / 9.003 E.
# Run from the project folder: python "helper scripts/parking.py"
import json, math, os
root = os.path.join(os.path.dirname(__file__), '..')
def utm32(lat, lon):
    a, f, k0, lon0 = 6378137, 1 / 298.257222101, 0.9996, math.radians(9)
    n = f / (2 - f); A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    al = [0, n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240]
    phi, lam, e2 = math.radians(lat), math.radians(lon) - lon0, 2 * math.sqrt(n) / (1 + n)
    t = math.sinh(math.atanh(math.sin(phi)) - e2 * math.atanh(e2 * math.sin(phi)))
    xi, eta = math.atan(t / math.cos(lam)), math.atanh(math.sin(lam) / math.sqrt(1 + t * t))
    E, N = eta, xi
    for j in (1, 2, 3): E += al[j] * math.cos(2 * j * xi) * math.sinh(2 * j * eta); N += al[j] * math.sin(2 * j * xi) * math.cosh(2 * j * eta)
    return 500000 + k0 * A * E, k0 * A * N
UE0, UN0 = utm32(48.709, 9.003)
def proj(g): e, n = utm32(g['lat'], g['lon']); return [round(e - UE0, 2), round(UN0 - n, 2)]
D = json.load(open(os.path.join(root, 'raw', 'osm_parking.json'), encoding='utf-8'))
out = {'lots': [], 'spaces': [], 'aisles': []}
for e in D['elements']:
    if e['type'] != 'way' or not e.get('geometry'): continue
    t = e.get('tags', {}); P = [c for g in e['geometry'] for c in proj(g)]
    if t.get('amenity') == 'parking':
        k = t.get('parking', 'surface')
        if k not in ('surface', None) or len(P) < 8 or t.get('access') == 'no': continue
        out['lots'].append({'p': P, 'k': 'surface', 'n': t.get('name', ''), 'cap': int(t['capacity']) if t.get('capacity', '').isdigit() else 0, 'pr': 1 if t.get('access') in ('private', 'customers') else 0})
    elif t.get('amenity') == 'parking_space' and len(P) >= 8: out['spaces'].append(P)
    elif t.get('service') == 'parking_aisle' and len(P) >= 4: out['aisles'].append(P)
json.dump(out, open(os.path.join(root, 'city', 'parking.json'), 'w'), separators=(',', ':'))
print('lots', len(out['lots']), 'spaces', len(out['spaces']), 'aisles', len(out['aisles']))
