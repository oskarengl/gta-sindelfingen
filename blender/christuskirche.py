"""Christuskirche Sindelfingen (Protestant, 1960s, architects Heinz Rall and Hans Röper; LGL spCAd + spJgA, and
the parish centre spCAe to the west). The nave is a tall brick hall in a white concrete frame (corner pillars, roof
fascia) with a low glazed ground strip, under a pale copper tent roof (aerial photo). Its campanile stands on the
small southern part of the footprint; LoD2 caps it at 15.5 m, but the real tower is a slim ~36 m shaft. Two pale
concrete slabs form the long sides and stand a little proud of the brick ends. The brick ends have white bands
every storey, small windows, a green clock and a louvred belfry at the top. The parish centre is low, white and
flat-roofed with a green roof.
Refs: Commons "Christuskirche Sindelfingen 01 / 05", "Blick auf die Christuskirche Sindelfingen 01" (viewed, not
saved). Tower position and size: LoD2 footprint + aerial photo. Shell: ref/christuskirche_lod2.obj.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _solid

reset()
B = os.path.dirname(os.path.abspath(__file__))
BASE = 2.9                                        # top of the glazed ground strip / white beam
brick = material('ck_brick', tex_rubble('ck_brick', ['#a8603c', '#9c5634', '#b06a44', '#94502f', '#a35c3a'], '#c2a88e',
                                        metres=2, course=(0.075, 0.075), block=(0.24, 0.26)), rough=0.9, metres=2)
base = material('ck_base', tex_facade('ck_base', 1.1, 4.0, [
    (0.0, 1.1, 0.3, 2.4, '#3d4a54'), (0.0, 0.08, 0.3, 2.4, '#ecebe5'), (0.0, 1.1, 0.25, 0.32, '#ecebe5'),
    (0.0, 1.1, 2.4, BASE, '#ecebe5')], base='#e6e3da', ppm=48), rough=0.6, metres=(1.1, 4.0))
centre = material('ck_centre', tex_facade('ck_centre', 2.6, 8.1, [
    (0.4, 2.2, 3.4, 4.9, '#46535c'), (0.4, 2.2, 6.1, 7.4, '#46535c'), (1.27, 1.33, 3.4, 4.9, '#efeee9'),
    (1.27, 1.33, 6.1, 7.4, '#efeee9'), (0.0, 2.6, 2.57, 2.75, '#cfccc4')], base='#efeee9', ppm=40), rough=0.85, metres=(2.6, 8.1))
copper = material('ck_copper', tex_facade('ck_copper', 0.55, 4.0, [(0.0, 0.04, 0, 4.0, '#8fa9a0')], base='#a6bdb5', ppm=40, var=0.03),
                  rough=0.5, metal=0.3, metres=(0.55, 4.0))
green = material('ck_green', tex_flat('ck_green', '#7f8c5c', 0.12), rough=0.95, metres=4)
white = material('ck_white', color='#ebe9e2', rough=0.6)
slab = material('ck_slab', tex_flat('ck_slab', '#dccb98', 0.025), rough=0.85, metres=3)
dark = material('ck_dark', color='#2b2b2b', rough=0.8)
glass = material('ck_glass', color='#38444d', rough=0.2, metal=0.3)
clockm = material('ck_clock', color='#4f8f7a', rough=0.5)
hand = material('ck_hand', color='#e8e2c8', rough=0.5)
door = material('ck_door', color='#3e3128', rough=0.8)
louv = material('ck_louv', color='#4a4038', rough=0.8)
slit = material('ck_slit', color='#231d19', rough=0.6)

# ---- tower frame: footprint corners from LoD2 (-223.7,-789.1) (-228.4,-786.2) (-230.2,-789.2) -> long axis U, short V
TU = Vector((4.7, 2.9, 0)).normalized(); TV = Vector((-TU.y, TU.x, 0)); TC = Vector((0.35, -9.65, 0))
HL, HS, H = 2.75, 1.75, 36.0


def in_tower(p, pad=0.4):
    d = p - TC; return abs(d.dot(TU)) < HL + pad and abs(d.dot(TV)) < HS + pad


walls, roofs = import_shell('christuskirche')
for ob in (walls, roofs):                         # drop the 15.5 m LoD2 stub where the real tower goes
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if in_tower(f.calc_center_median()) or (ob is roofs and any(in_tower(v.co, 0.1) for v in f.verts))], context='FACES')
    bm.to_mesh(ob.data); bm.free()
me = walls.data
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, BASE), plane_no=(0, 0, 1))
bm.to_mesh(me); bm.free()
for m in (brick, base, centre): me.materials.append(m)
church = []                                       # church wall polygons (not the parish centre)
for p in me.polygons:
    top = max(me.vertices[v].co.z for v in p.vertices)
    is_centre = p.center.x < -9.5 and top < 9.0
    if is_centre: p.material_index = 2
    else:
        p.material_index = 1 if p.center.z < BASE else 0
        if p.center.z > BASE: church.append(p)
roofs.data.materials.append(copper); roofs.data.materials.append(green)
for p in roofs.data.polygons: p.material_index = 1 if p.center.z < 9.0 else 0

# white fascia along the top edge of every church wall, and white pillars on the corners of the hall
fb = bmesh.new()
ecount = {}
for p in church:
    for k in p.edge_keys: ecount[k] = ecount.get(k, 0) + 1
for p in church:
    n = Vector((p.normal.x, p.normal.y, 0)).normalized()
    for k in p.edge_keys:
        if ecount[k] != 1: continue                      # shared with another wall face: a diagonal, not the top
        a, b = me.vertices[k[0]].co.copy(), me.vertices[k[1]].co.copy()
        if (a.xy - b.xy).length < 0.5 or min(a.z, b.z) < 8: continue
        if in_tower(Vector((a.x, a.y, 0)), 1.0) or in_tower(Vector((b.x, b.y, 0)), 1.0): continue
        up, dn = Vector((0, 0, 0.12)), Vector((0, 0, -0.55))
        v = [fb.verts.new(c) for c in (a + n * 0.02 + up, b + n * 0.02 + up, b + n * 0.2 + up, a + n * 0.2 + up, b + n * 0.2 + dn, a + n * 0.2 + dn)]
        fb.faces.new((v[0], v[1], v[2], v[3])); fb.faces.new((v[3], v[2], v[4], v[5]))
obj_from_bm('fascia', fb, white)
corners = {}
for p in church:
    for v in p.vertices:
        c = me.vertices[v].co
        if c.z > 8: corners.setdefault((round(c.x, 1), round(c.y, 1)), []).append((c.z, p.normal.copy()))
cb = bmesh.new()
for (x, y), lst in corners.items():
    ns = [n for _, n in lst]
    if max(n.dot(m) for n in ns for m in ns) < 0.5 or in_tower(Vector((x, y, 0)), 1.0): continue
    if min(n.dot(m) for n in ns for m in ns) > 0.96: continue        # flat joint, not a corner
    top = max(z for z, _ in lst); nn = sum(ns, Vector()); nn.z = 0; nn.normalize()
    t = Vector((-nn.y, nn.x, 0)); c = Vector((x, y, 0)) + nn * 0.05
    q = [c + t * a + nn * e for a, e in ((-0.32, -0.3), (0.32, -0.3), (0.32, 0.12), (-0.32, 0.12))]
    v = [cb.verts.new((p.x, p.y, z)) for z in (0.0, top + 0.1) for p in q]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): cb.faces.new([v[i] for i in f])
obj_from_bm('pillars', cb, white)


# ---- the campanile
def tbox(name, u0, u1, v0, v1, z0, z1, mat):
    bm = bmesh.new()
    q = [TC + TU * u + TV * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    vv = [bm.verts.new((p.x, p.y, z)) for z in (z0, z1) for p in q]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([vv[i] for i in f])
    return obj_from_bm(name, bm, mat)


BEL = H - 8.0                                    # belfry from here up
VTOP, VLOW = H + 2.2, H - 0.6                    # slab tops are cut into a V: high at both ends, low in the middle
CV = HS - 0.6                                    # half-width of the brick core: a dark slit stays beside each slab


def tslab(v0, v1):
    prof = [(-HL - 0.4, 0.0), (HL + 0.4, 0.0), (HL + 0.4, VTOP), (0.0, VLOW), (-HL - 0.4, VTOP)]
    bm = bmesh.new()
    a = [bm.verts.new(TC + TU * u + TV * v0 + Vector((0, 0, z))) for u, z in prof]
    b = [bm.verts.new(TC + TU * u + TV * v1 + Vector((0, 0, z))) for u, z in prof]
    bm.faces.new(a[::-1]); bm.faces.new(b)
    for i in range(len(prof)):
        j = (i + 1) % len(prof); bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return obj_from_bm('slab', bm, slab)


tslab(HS - 0.32, HS); tslab(-HS, -HS + 0.32)
tbox('core', -HL, HL, -CV, CV, 0.0, BEL, brick)
tbox('slit_back', -HL + 0.4, HL - 0.4, -HS + 0.3, HS - 0.3, 0.0, BEL, dark)   # seen through the slits
tbox('belfry_back', -HL + 0.6, HL - 0.6, -HS + 0.3, HS - 0.3, BEL, VLOW - 0.4, dark)
tbox('cap', -HL - 0.1, HL + 0.1, -HS + 0.3, HS - 0.3, VLOW - 0.8, VLOW - 0.4, slab)
for s in (-1, 1):
    e = s * HL
    for k in range(int((VLOW - 1.0 - BEL) / 0.6)):           # louvres in the open belfry: few, thick, dark
        z = BEL + 0.3 + k * 0.6
        tbox('louvre', min(e, e - s * 0.2), max(e, e - s * 0.2), -HS + 0.32, HS - 0.32, z, z + 0.16, louv)
    tbox('belfry_sill', min(e, e + s * 0.12), max(e, e + s * 0.12), -HS + 0.32, HS - 0.32, BEL - 0.25, BEL, white)
    for z in range(4, int(BEL) - 1, 4):                   # white storey bands on the brick end
        tbox('band', min(e, e + s * 0.06), max(e, e + s * 0.06), -CV, CV, z - 0.12, z + 0.06, white)
    for i, z in enumerate(range(6, int(BEL) - 6, 4)):     # small staggered windows
        v = 0.4 if (i % 2) else -0.4
        tbox('win', min(e, e + s * 0.03), max(e, e + s * 0.03), v - 0.2, v + 0.2, z - 2.0, z - 0.8, slit)
    # clock just under the belfry
    cz = BEL - 1.6
    cylinder_y('clock', TC + TU * (e + s * 0.06) + Vector((0, 0, cz)), 0.85, 0.08, clockm, axis=tuple(TU))
    for ang, ln, w in ((65, 0.55, 0.07), (-20, 0.75, 0.05)):
        d = Vector((0, 0, 1)) * math.cos(math.radians(ang)) + TV * math.sin(math.radians(ang))
        tip = TC + TU * (e + s * 0.11) + Vector((0, 0, cz)) + d * ln * 0.5
        bmh = bmesh.new()
        side = d.cross(TU).normalized() * w
        mid = TC + TU * (e + s * 0.11) + Vector((0, 0, cz))
        vv = [bmh.verts.new(c) for c in (mid - side, mid + side, mid + d * ln + side, mid + d * ln - side)]
        bmh.faces.new(vv if s > 0 else vv[::-1]); obj_from_bm('hand', bmh, hand)
tbox('door', HL - 0.0, HL + 0.04, -0.6, 0.6, 0.0, 2.3, door)

out = os.path.join(ROOT, 'assets', 'landmarks', 'christuskirche.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([(os.path.join(P, 'ck_a.png'), (25, -55, 14), (0, -2, 14), 40), (os.path.join(P, 'ck_b.png'), (-55, 30, 40), (-6, 0, 10), 40),
             (os.path.join(P, 'ck_c.png'), (30, -30, 30), (0.5, -9.6, 28), 30)])
