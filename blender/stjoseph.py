"""St. Joseph Sindelfingen (Catholic, 1960s; LGL nave spCti + campanile spJ3U). Salmon-pink rendered church. The
street front is a sawtooth of tall blue glass bays between dark red pillars, with brown doors at the foot of each
bay, under a thin dark roof edge. The free-standing campanile (33 m) is pink too. Slim white fins run up its
corners and past the top, it has louvred sound openings high up on each face, and a white cross stands on top.
Refs: Commons "St. Joseph Sindelfingen 02" (viewed, not saved). Shell: ref/stjoseph_lod2.obj.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _solid

reset()
B = os.path.dirname(os.path.abspath(__file__))
pink = material('sj_pink', tex_flat('sj_pink', '#dfa594', 0.04), rough=0.9, metres=3)
bay = material('sj_bay', tex_facade('sj_bay', 2.5, 15.0, [
    (0.0, 2.5, 0.0, 2.6, '#d39a88'), (0.45, 2.05, 0.0, 2.3, '#6a4636'),          # pink plinth, brown door
    (0.25, 2.25, 2.6, 9.0, '#2a4466'), (0.25, 2.25, 5.0, 7.0, '#36557c'), (0.25, 2.25, 7.0, 9.0, '#4a6d96'),
    ] + [(0.25, 2.25, z, z + 0.07, '#1d2d40') for z in [2.6 + 0.8 * k for k in range(9)]]
    + [(1.22, 1.28, 2.6, 9.0, '#1d2d40')], base='#d39a88', ppm=40), rough=0.25, metal=0.2, metres=(2.5, 15.0))
roofm = material('sj_roof', tex_flat('sj_roof', '#5b5754', 0.05), rough=0.85, metres=4)
red = material('sj_red', color='#8a3e32', rough=0.7)
white = material('sj_white', color='#f2f0ea', rough=0.5)
louvre = material('sj_louvre', color='#3a3634', rough=0.8)

walls, roofs = import_shell('stjoseph')
me = walls.data
me.materials.append(pink); me.materials.append(bay)
roofs.data.materials.append(roofm)
TA, TB, TC_, TD = (Vector(p + (0,)) for p in ((1.8, -20.5), (4.2, -17.7), (10.6, -22.7), (7.8, -26.0)))
TCEN = (TA + TB + TC_ + TD) / 4


def in_tower(p, pad=1.0):
    return min(v.x for v in (TA, TB, TC_, TD)) - pad < p.x < max(v.x for v in (TA, TB, TC_, TD)) + pad and \
        min(v.y for v in (TA, TB, TC_, TD)) - pad < p.y < max(v.y for v in (TA, TB, TC_, TD)) + pad


BAYLINE = [(-6.8, -8.9, 9.3), (8.2, -12.7, 12.4), (24.3, -1.0, 9.6)]     # x, y, wall top (LoD2): south and south-east fronts
CEN = Vector((5.0, 2.0, 0))


def seg_dist(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length


segs = [(Vector((x0, y0, 0)), Vector((x1, y1, 0)), z0, z1) for (x0, y0, z0), (x1, y1, z1) in zip(BAYLINE, BAYLINE[1:])]
for p in me.polygons:
    if in_tower(p.center, 0.0): continue
    c = Vector((p.center.x, p.center.y, 0))
from mathutils.bvhtree import BVHTree
rtree = BVHTree.FromObject(roofs, bpy.context.evaluated_depsgraph_get())


def top_at(c, n):
    hit = rtree.ray_cast(Vector((c.x, c.y, 60)) - n * 0.4, Vector((0, 0, -1)), 80)[0]
    return hit.z if hit is not None else 9.0


pb = bmesh.new(); gb = bmesh.new(); gb2 = bmesh.new(); db = bmesh.new()


def quad(bm, c0, c1, z0, z1, n, e):
    v = [bm.verts.new(c + n * e + Vector((0, 0, z))) for c, z in ((c0, z0), (c1, z0), (c1, z1), (c0, z1))]
    d = c1 - c0
    bm.faces.new(v if n.dot(Vector((d.y, -d.x, 0))) > 0 else v[::-1])


for a, b, za, zb in segs:
    L = (b - a).length; nb = max(1, round(L / 2.5)); u = (b - a).normalized(); n = Vector((u.y, -u.x, 0))
    if n.dot((a + b) / 2 - CEN) < 0: n = -n
    tops = []
    for k in range(nb + 1):
        c = a + (b - a) * (k / nb); top = top_at(c, n); tops.append(top)
        q = [c + u * s + n * e for s, e in ((-0.28, -0.3), (0.28, -0.3), (0.28, 0.35), (-0.28, 0.35))]
        v = [pb.verts.new((p.x, p.y, z)) for z in (0.0, top + 0.05) for p in q]
        for fc in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): pb.faces.new([v[i] for i in fc])
    w = L / nb
    for k in range(nb):
        c0 = a + u * (k * w + 0.28); c1 = a + u * ((k + 1) * w - 0.28)
        zt = min(tops[k], tops[k + 1]) - 1.5
        if zt > 4.0:
            quad(gb if k % 2 == 0 else gb2, c0, c1, 2.7, zt, n, 0.04)
        m0 = a + u * (k * w + 0.6); m1 = a + u * ((k + 1) * w - 0.6)
        quad(db, m0, m1, 0.0, 2.8, n, 0.05)
glassm = material('sj_glass', tex_facade('sj_glass', 1.0, 0.8, [(0, 1.0, 0, 0.07, '#1d2d40'), (0.47, 0.53, 0, 0.8, '#1d2d40')], base='#34557e', ppm=40),
                  rough=0.2, metal=0.3, metres=(1.0, 0.8))
obj_from_bm('bay_glass', gb, glassm)
obj_from_bm('bay_glass2', gb2, material('sj_glass2', tex_facade('sj_glass2', 1.0, 0.8, [(0, 1.0, 0, 0.07, '#1d2d40'), (0.47, 0.53, 0, 0.8, '#1d2d40')], base='#4f6f92', ppm=40),
                                               rough=0.2, metal=0.3, metres=(1.0, 0.8)))
obj_from_bm('bay_doors', db, material('sj_door', color='#5a3a28', rough=0.8))
obj_from_bm('pillars', pb, red)

# ---- campanile: white corner fins past the top, louvres high on each face, cross
ttop = max(me.vertices[v].co.z for p in me.polygons if in_tower(p.center) for v in p.vertices)
fb = bmesh.new()
for P in (TA, TB, TC_, TD):
    o = P - TCEN; o.z = 0; o.normalize()
    t = Vector((-o.y, o.x, 0))
    c = P + o * 0.1
    q = [c + t * a + o * e for a, e in ((-0.32, -0.3), (0.32, -0.3), (0.32, 0.35), (-0.32, 0.35))]
    v = [fb.verts.new((p.x, p.y, z)) for z in (0.8, ttop + 1.2) for p in q]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): fb.faces.new([v[i] for i in f])
obj_from_bm('fins', fb, white)
lb = bmesh.new()
for a, b in ((TA, TB), (TB, TC_), (TC_, TD), (TD, TA)):
    u = (b - a); L = u.length; u.normalize(); n = Vector((u.y, -u.x, 0))
    if n.dot((a + b) / 2 - TCEN) < 0: n = -n
    m = (a + b) / 2
    cols = [0.0] if L < 5 else [-L * 0.22, L * 0.22]
    for cu in cols:
        for z0 in (ttop - 7.2, ttop - 3.6):
            for k in range(8):                              # slats
                z = z0 + 0.15 + k * 0.38
                base = m + u * cu + n * 0.02
                q = [base + u * s * 0.7 for s in (-1, 1)]
                vv = [lb.verts.new((p.x, p.y, zz)) for zz in (z, z + 0.16) for p in q]
                vv += [lb.verts.new((p.x + n.x * 0.12, p.y + n.y * 0.12, z)) for p in q]
                lb.faces.new((vv[0], vv[1], vv[3], vv[2])); lb.faces.new((vv[4], vv[5], vv[1], vv[0])); lb.faces.new((vv[2], vv[3], vv[5], vv[4]))
            # dark recess behind the slats
            q = [m + u * (cu + s * 0.75) + n * 0.01 for s in (-1, 1)]
            vv = [lb.verts.new((p.x, p.y, zz)) for zz in (z0, z0 + 3.2) for p in q]
            lb.faces.new((vv[0], vv[1], vv[3], vv[2]))
obj_from_bm('louvres', lb, louvre)
box('cross_v', TCEN.x - 0.2, TCEN.y - 0.2, ttop, TCEN.x + 0.2, TCEN.y + 0.2, ttop + 5.2, white)
u = (TC_ - TB).normalized()
cb = bmesh.new()
for z0, z1, w in ((ttop + 3.5, ttop + 3.9, 1.3),):
    q = [TCEN + u * s * w + Vector((-u.y, u.x, 0)) * e for s, e in ((-1, -0.2), (1, -0.2), (1, 0.2), (-1, 0.2))]
    v = [cb.verts.new((p.x, p.y, z)) for z in (z0, z1) for p in q]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): cb.faces.new([v[i] for i in f])
obj_from_bm('cross_h', cb, white)

out = os.path.join(ROOT, 'assets', 'landmarks', 'stjoseph.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([(os.path.join(P, 'sj_a.png'), (-5, -60, 6), (10, -8, 12), 40), (os.path.join(P, 'sj_b.png'), (50, -40, 10), (12, -5, 8), 40)])
