"""Stadthalle Sindelfingen (1970s, renovated; LGL spCjv). The tall hall and stage parts are clad in close silver
vertical metal fins (real 3D fins here). They sit over a fully glazed foyer storey with thin white mullions and a
white fascia, and a big flat white canopy marks the entrance. The low wings are dusty pink with window ribbons and a
pale band on top. Flat roofs are grey-green with vent boxes.
Refs: Commons "Stadthalle Sindelfingen 02 / 09 / 29" (viewed, not saved). Shell: ref/stadthalle_lod2.obj.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _solid
from mathutils.bvhtree import BVHTree

reset()
B = os.path.dirname(os.path.abspath(__file__))
GL = 4.6
tall = material('sh_tall', tex_facade('sh_tall', 2.0, 20.0, [
    (0.0, 2.0, 0.0, GL, '#5e7f8a'), (0.0, 2.0, GL * 0.7, GL, '#6f8f99'),
    (0.0, 0.1, 0.0, GL, '#f0f0ee'), (0.0, 2.0, 2.45, 2.52, '#f0f0ee'),
    (0.0, 2.0, GL, GL + 0.5, '#f0f0ee'),                         # white fascia over the foyer
    (0.0, 2.0, GL + 0.5, 20.0, '#8d9397'),                       # dark backing behind the fins
], ppm=32), rough=0.4, metal=0.3, metres=(2.0, 20.0))
low = material('sh_low', tex_facade('sh_low', 2.0, 8.0, [
    (0.0, 2.0, 0.3, 2.7, '#4a5c66'), (0.0, 0.1, 0.3, 2.7, '#e8e8e6'),
    (0.0, 2.0, 2.7, 3.0, '#d9a6be'),
], base='#d9a6be', ppm=32), rough=0.9, metres=(2.0, 8.0))
fin = material('sh_fin', color='#c3c8cc', rough=0.35, metal=0.6)
white = material('sh_white', color='#e6e6e3', rough=0.6)
roofm = material('sh_roof', tex_flat('sh_roof', '#8e9a98', 0.07), rough=0.95, metres=4)
vent = material('sh_vent', color='#7c8684', rough=0.7)

walls, roofs = import_shell('stadthalle')
walls.data.materials.append(tall); walls.data.materials.append(low)
roofs.data.materials.append(roofm)
me = walls.data
planes = {}
for p in me.polygons:
    n = p.normal; key = (round(n.x, 2), round(n.y, 2), round(n.dot(p.center), 0))
    planes.setdefault(key, []).append(p)
tree = BVHTree.FromObject(walls, bpy.context.evaluated_depsgraph_get())
fb = bmesh.new(); front = None
for key, ps in planes.items():
    n = Vector((key[0], key[1], 0)).normalized(); t = Vector((-n.y, n.x, 0))
    us = [t.dot(me.vertices[v].co) for p in ps for v in p.vertices]
    top = max(me.vertices[v].co.z for p in ps for v in p.vertices)
    is_tall = top > 8.5
    for p in ps: p.material_index = 0 if is_tall else 1
    if not is_tall or max(us) - min(us) < 1.5: continue
    d = ps[0].normal.dot(ps[0].center)
    u0, u1 = min(us), max(us)
    if front is None or (u1 - u0) > front[3] - front[2]: front = (n.copy(), t.copy(), u0, u1, d, top)
    k = 0
    while u0 + 0.6 + k * 1.2 < u1 - 0.3:
        u = u0 + 0.6 + k * 1.2; k += 1
        base = t * u + n * d
        lo, hi = GL + 0.5, top + 0.2                               # find the wall top at this u (walls may slope)
        if tree.ray_cast(Vector((base.x, base.y, lo + 0.3)) + n * 1.0, -n, 1.5)[0] is None: continue
        for _ in range(10):
            mid = (lo + hi) / 2
            if tree.ray_cast(Vector((base.x, base.y, mid)) + n * 1.0, -n, 1.5)[0] is not None: lo = mid
            else: hi = mid
        z0, z1 = GL + 0.5, lo - 0.45
        if z1 - z0 < 1.0: continue
        q = [base + t * a + n * e for a, e in ((-0.06, 0.02), (0.06, 0.02), (0.06, 0.42), (-0.06, 0.42))]
        v = [fb.verts.new((p.x, p.y, z)) for z in (z0, z1) for p in q]
        for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): fb.faces.new([v[i] for i in f])
obj_from_bm('fins', fb, fin)

# entrance canopy on the longest tall wall: flat white slab, two slim posts
n, t, u0, u1, d, top = front
uc = (u0 + u1) / 2; base = t * uc + n * d
bm = bmesh.new()
q = [base + t * a + n * e for a, e in ((-7, 0), (7, 0), (7, 3.4), (-7, 3.4))]
v = [bm.verts.new((p.x, p.y, z)) for z in (GL, GL + 0.4) for p in q]
for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([v[i] for i in f])
_solid(bm); obj_from_bm('canopy', bm, white)
for a in (-6.4, 6.4):
    p = base + t * a + n * 3.0
    box('canopy_post', p.x - 0.1, p.y - 0.1, 0, p.x + 0.1, p.y + 0.1, GL, white)

# vent boxes on the high roof
rb = bmesh.new(); rb.from_mesh(roofs.data)
hi = [f for f in rb.faces if f.normal.z > 0.97 and f.calc_center_median().z > 15]
if hi:
    big = max(hi, key=lambda f: f.calc_area()); c = big.calc_center_median()
    for dx, dy in ((-6, -3), (5, 4)):
        box('vent', c.x + dx - 3, c.y + dy - 1.5, c.z, c.x + dx + 3, c.y + dy + 1.5, c.z + 1.0, vent)
rb.free()

out = os.path.join(ROOT, 'assets', 'landmarks', 'stadthalle.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    fc = base + n * 60
    preview([(os.path.join(P, 'sh_front.png'), (fc.x, fc.y, 10), (base.x, base.y, 7), 34), (os.path.join(P, 'sh_b.png'), (-90, 80, 40), (5, 0, 6), 34)])
