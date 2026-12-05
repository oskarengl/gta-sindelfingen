"""Neues Rathaus Sindelfingen (1960s/70s, listed since 2014; LGL spCou, plus the dark glass block spJfi beside it).
A tall slab in light, slightly warm concrete. Each storey is a spandrel band over a continuous dark window ribbon
with blinds. The stair towers are blind, in darker grey panels. The top storeys form a light crown of close vertical
concrete fins, and the podium wings have the same ribbons. The block next to it is dark glass with thin mullions.
Refs: Commons "Neues Rathaus Sindelfingen 01 / 10 / 16" (viewed, not saved). Shell: ref/neuesrathaus_lod2.obj.
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

reset()
B = os.path.dirname(os.path.abspath(__file__))
ST = 3.45
ribbon = material('nr_ribbon', tex_facade('nr_ribbon', 1.25, ST, [
    (0.0, 1.25, 1.3, 3.4, '#4d5d6c'),           # glass ribbon
    (0.0, 1.25, 1.3, 1.95, '#8a949a'),          # blinds half down
    (0.0, 0.06, 1.3, 3.4, '#c9c3b6'),           # mullion
    (0.0, 1.25, 1.18, 1.3, '#d9d3c4'),          # sill fin edge
], base='#cbc5b7', ppm=48), rough=0.85, metres=(1.25, ST))
stair = material('nr_stair', tex_facade('nr_stair', 1.2, ST, [(0.0, 0.04, 0, ST, '#4c4844'), (0, 1.2, 0, 0.04, '#4c4844')], base='#5c5852', ppm=40), rough=0.9, metres=(1.2, ST))
crown = material('nr_crown', tex_facade('nr_crown', 0.9, 6.0, [(0.0, 0.3, 0, 6.0, '#ddd8cc'), (0.3, 0.38, 0, 6.0, '#9c978c')], base='#c4bfb2', ppm=40), rough=0.85, metres=(0.9, 6.0))
dglass = material('nr_dglass', tex_facade('nr_dglass', 1.5, ST, [(0, 0.05, 0, ST, '#5d6670'), (0, 1.5, 0, 0.12, '#3a4048')], base='#26313b', ppm=40), rough=0.2, metal=0.4, metres=(1.5, ST))
gravel = material('nr_gravel', tex_flat('nr_gravel', '#9d9a92', 0.08), rough=0.95, metres=4)

walls, roofs = import_shell('neuesrathaus')
meta = json.load(open(os.path.join(B, 'ref', 'neuesrathaus.json')))
c, g0 = meta['c'], meta['g']
L = json.load(open(os.path.join(ROOT.split(os.sep + '.claude' + os.sep)[0], 'city', 'buildings.json'), encoding='utf-8'))
fp = next(b for b in L if b['id'] == 'DEBW_001000spJfi')['fp'][0]
poly = [(x - c[0], -(z - c[1])) for x, z in fp]


def inside(x, y):
    n = len(poly); j = n - 1; r = False
    for i in range(n):
        xi, yi = poly[i]; xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi: r = not r
        j = i
    return r


for m in (ribbon, stair, crown, dglass): walls.data.materials.append(m)
me = walls.data
bm = bmesh.new(); bm.from_mesh(me)                  # cut the walls at the crown line so the top storeys get their own faces
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 30.6), plane_no=(0, 0, 1))
bm.to_mesh(me); bm.free()
# group wall polygons by plane, to find the narrow tall stair-tower faces
planes = {}
for p in me.polygons:
    n = p.normal; key = (round(n.x, 2), round(n.y, 2), round(n.dot(p.center), 0))
    planes.setdefault(key, []).append(p)
for key, ps in planes.items():
    t = Vector((-key[1], key[0], 0))
    us = [t.dot(me.vertices[v].co) for p in ps for v in p.vertices]
    width = max(us) - min(us); top = max(me.vertices[v].co.z for p in ps for v in p.vertices)
    for p in ps:
        q = p.center - p.normal * 0.4          # a point just inside the wall (centres lie on the footprint edge)
        if inside(q.x, q.y): p.material_index = 3
        elif p.center.z > 30.6: p.material_index = 2
        elif 2.5 < width < 8.5 and top > 15: p.material_index = 1
        else: p.material_index = 0
roofs.data.materials.append(gravel)

out = os.path.join(ROOT, 'assets', 'landmarks', 'neuesrathaus.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([(os.path.join(P, 'nr_a.png'), (-80, -90, 25), (0, 0, 16), 34), (os.path.join(P, 'nr_b.png'), (90, 70, 35), (0, 0, 16), 34)])
