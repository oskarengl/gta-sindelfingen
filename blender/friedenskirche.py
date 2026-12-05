"""Friedenskirche Sindelfingen (Baptist church hall, Altinger Straße 4; LGL spyYU): white rendered hall whose roof
rises to a sharp 22.8 m point at the west corner, mostly blank walls, the big blue Friedenskirche emblem (cross with
dove arcs and waves) and FRIEDENSKIRCHE in blue letters on the NE wall facing Altinger Straße, a row of
small windows low down, a glass-block strip. The neighbouring community centre (spz3a) stays a city.html restyle.
Refs: Commons "Friedenskirche Sindelfingen 04 / 09 / 10" (viewed, not saved). Shell: ref/friedenskirche_lod2.obj.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _solid
from mathutils import Matrix

reset()
B = os.path.dirname(os.path.abspath(__file__))
white = material('fk_white', tex_flat('fk_white', '#ecebe6', 0.035), rough=0.9, metres=4)
roofm = material('fk_roof', tex_flat('fk_roof', '#b7babd', 0.05), rough=0.5, metal=0.3, metres=4)
blue = material('fk_blue', color='#24409c', rough=0.4)
dark = material('fk_glass', color='#3d4a55', rough=0.2, metal=0.3)
gblock = material('fk_gblock', tex_facade('fk_gblock', 0.6, 0.6, [(0.03, 0.57, 0.03, 0.57, '#c9d6dc')], base='#eef0ee', ppm=40), rough=0.3, metres=(0.6, 0.6))

walls, roofs = import_shell('friedenskirche')
walls.data.materials.append(white)
split_roof_materials(roofs, roofm, roofm)

# wall facing the main road: from the west corner (-14.8, 3.2) to (5.3, -9.2)
A, Bp = Vector((-14.8, 3.2, 0)), Vector((5.3, -9.2, 0))
WS = Wall(A, Bp - A, (-0.525, -0.851, 0))            # SW wall (main road): only slit windows up the wedge
# NE wall towards Altinger Straße (photo 09: community centre on the left, emblem hall on the right): u runs SE -> NW
A2, B2 = Vector((12.0, 1.0, 0)), Vector((-8.2, 13.6, 0))
W = Wall(A2, B2 - A2, (0.53, 0.85, 0)); L = (B2 - A2).length


probe = wall_probe(walls)


def flat_poly(name, pts_uv, wall, e0, e1, mat):
    """Extruded flat shape on a wall: pts in (u, z), from e0 to e1 metres off the real wall surface (probed at its centre)."""
    cu_ = sum(p[0] for p in pts_uv) / len(pts_uv); cz_ = sum(p[1] for p in pts_uv) / len(pts_uv); base = probe(wall, cu_, cz_)
    e0 += base; e1 += base
    bm = bmesh.new()
    f0 = [bm.verts.new(wall.p(u, z, e0)) for u, z in pts_uv]; f1 = [bm.verts.new(wall.p(u, z, e1)) for u, z in pts_uv]
    bm.faces.new(f0); bm.faces.new(f1[::-1])
    for i in range(len(pts_uv)):
        j = (i + 1) % len(pts_uv); bm.faces.new((f0[i], f0[j], f1[j], f1[i]))
    _solid(bm); return obj_from_bm(name, bm, mat)


def bar(u0, z0, u1, z1, w, e=0.12):
    d = Vector((u1 - u0, z1 - z0)); n = Vector((-d.y, d.x)).normalized() * w / 2
    return flat_poly('emblem', [(u0 - n.x, z0 - n.y), (u1 - n.x, z1 - n.y), (u1 + n.x, z1 + n.y), (u0 + n.x, z0 + n.y)], W, 0.02, e, blue)


def arc(cu, cz, r, a0, a1, w, seg=14):
    out = [(cu + (r + w / 2) * math.cos(math.radians(a0 + (a1 - a0) * k / seg)), cz + (r + w / 2) * math.sin(math.radians(a0 + (a1 - a0) * k / seg))) for k in range(seg + 1)]
    inn = [(cu + (r - w / 2) * math.cos(math.radians(a1 - (a1 - a0) * k / seg)), cz + (r - w / 2) * math.sin(math.radians(a1 - (a1 - a0) * k / seg))) for k in range(seg + 1)]
    return flat_poly('emblem', out + inn, W, 0.02, 0.12, blue)


# emblem: cross stem with a crossbar, two arcs (dove / flame) round the top, two waves below
EU, EZ = 14.9, 7.6      # centred on the flat wall segment u 10.9 .. 18.8 (top at 12.7 m)
bar(EU, EZ - 2.6, EU, EZ + 2.4, 0.38)
bar(EU - 1.4, EZ + 0.6, EU + 1.4, EZ + 0.6, 0.34)
arc(EU - 0.55, EZ + 1.1, 1.45, -10, 160, 0.34); arc(EU + 0.55, EZ + 1.1, 1.45, 20, 190, 0.34)
for k, dz in enumerate((-1.2, -2.2)):
    pts = []
    for s in range(13):
        t = s / 12; pts.append((EU - 1.6 + 3.2 * t, EZ + dz + 0.22 * math.sin(t * math.pi * 2)))
    for a, b in zip(pts, pts[1:]): bar(a[0], a[1], b[0], b[1], 0.3)

# lettering FRIEDENSKIRCHE under the emblem
cu = bpy.data.curves.new('fk_text', 'FONT'); cu.body = 'FRIEDENSKIRCHE'; cu.size = 0.6; cu.extrude = 0.04; cu.align_x = 'CENTER'
tob = bpy.data.objects.new('fk_text', cu); bpy.context.scene.collection.objects.link(tob)
bpy.context.view_layer.objects.active = tob; tob.select_set(True)
bpy.ops.object.convert(target='MESH')
tob = bpy.context.view_layer.objects.active
tob.data.materials.clear(); tob.data.materials.append(blue)
M = Matrix(((W.u.x, W.up.x, W.n.x), (W.u.y, W.up.y, W.n.y), (W.u.z, W.up.z, W.n.z))).to_4x4()
tob.matrix_world = Matrix.Translation(W.p(EU, EZ - 4.0, probe(W, EU, EZ - 3.6) + 0.06)) @ M

# small windows low on the road wall, a glass-block strip near the east end, slit windows up the wedge
for k in range(3):
    u = 19.4 + k * 1.5
    flat_poly('win', [(u, 2.6), (u + 0.9, 2.6), (u + 0.9, 3.5), (u, 3.5)], W, -0.05, 0.03, dark)
for k in range(2):
    u = 12.0 + k * 4.6
    flat_poly('win', [(u, 1.2), (u + 0.8, 1.2), (u + 0.8, 2.3), (u, 2.3)], W, -0.05, 0.03, dark)
flat_poly('gblock', [(1.2, 0.4), (2.2, 0.4), (2.2, 11.0), (1.2, 11.0)], W, -0.05, 0.03, gblock)
for z in (6.0, 9.0, 12.0, 15.0):
    flat_poly('slit', [(1.2, z), (1.5, z), (1.5, z + 2.0), (1.2, z + 2.0)], WS, -0.05, 0.03, dark)

out = os.path.join(ROOT, 'assets', 'landmarks', 'friedenskirche.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    c = W.p(L / 2, 6, 0)
    preview([(os.path.join(P, 'fk_a.png'), tuple(c + W.n * 40 + Vector((0, 0, 4))), tuple(c + Vector((0, 0, 4))), 30),
             (os.path.join(P, 'fk_b.png'), (-45, 30, 15), (0, 0, 8), 30)])
