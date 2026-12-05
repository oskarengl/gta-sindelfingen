"""CityHotel Sindelfingen (Bahnhofstraße 37): the old hotel house (LGL spyU5) and the white flat-roofed annex
to the north (spySj, which LGL marks as the hotel). The old house is in pale yellow render. It has three storeys
with red-framed windows, red flower boxes and red ground-floor panels and doors, a rounded corner bay and a steep
red-tile mansard roof with round-arched dormers. HOTEL is lettered on the west front towards Bahnhofstraße.
Refs: Commons "City Hotel Sindelfingen 01 / 03 / 04" (viewed, not saved). Shell: ref/cityhotel_lod2.obj.
Origin = centre of spyU5. The annex is everything at Y > 6.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Matrix

reset()
B = os.path.dirname(os.path.abspath(__file__))
BAY, ST = 2.7, 3.0
old = material('ch_old', tex_facade('ch_old', BAY, ST, [
    (0.65, 2.05, 0.75, 2.55, '#a8352b'),          # red window frame
    (0.75, 1.95, 0.85, 2.45, '#3c4850'),          # glass
    (1.33, 1.37, 0.85, 2.45, '#a8352b'),          # mullion
    (0.6, 2.1, 0.62, 0.8, '#b6463a'),             # flower box
    (0.0, BAY, 0.0, 0.08, '#d9cc9c'),             # string course
], base='#ece0b0', ppm=48), rough=0.85, metres=(BAY, ST))
annex = material('ch_annex', tex_facade('ch_annex', 3.0, ST, [
    (0.4, 2.6, 0.8, 2.6, '#47535b'), (0.4, 2.6, 0.8, 0.86, '#d0d2d2'),
], base='#efefeb', ppm=40), rough=0.8, metres=(3.0, ST))
tiles = material('ch_tiles', tex_tiles('ch_tiles', '#a8452f', row=0.28, col=0.22), rough=0.8, metres=4)
flat = material('ch_flat', tex_flat('ch_flat', '#a3a5a2', 0.06), rough=0.9, metres=4)
red = material('ch_red', color='#a8352b', rough=0.7)
glass = material('ch_glass', color='#3c4850', rough=0.2, metal=0.3)
sign = material('ch_sign', color='#4b4038', rough=0.6)

walls, roofs = import_shell('cityhotel')
walls.data.materials.append(old); walls.data.materials.append(annex)
for p in walls.data.polygons: p.material_index = 1 if p.center.y > 6.0 else 0
split_roof_materials(roofs, tiles, flat)
for p in roofs.data.polygons:                 # annex roof: all flat grey
    if p.center.y > 6.0: p.material_index = 1
probe = wall_probe(walls)

# main front (south face of the old house, 13.4 m, five bays as in photo 03), outward normal towards -y
A0, A1 = Vector((-2.9, -9.6, 0)), Vector((10.4, -8.4, 0))
WF = Wall(A0, A1 - A0, (0, -1, 0)); WF.n = Vector((WF.u.y, -WF.u.x, 0)).normalized()


def panel(wall, u0, z0, u1, z1, e0, e1, mat, name='panel'):
    base = probe(wall, (u0 + u1) / 2, (z0 + z1) / 2)
    bm = bmesh.new()
    a = [bm.verts.new(wall.p(u, z, base + e0)) for u, z in ((u0, z0), (u1, z0), (u1, z1), (u0, z1))]
    b = [bm.verts.new(wall.p(u, z, base + e1)) for u, z in ((u0, z0), (u1, z0), (u1, z1), (u0, z1))]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((a[i], a[j], b[j], b[i]))
    return obj_from_bm(name, bm, mat)


# red ground-floor panels / doors along the front
for k in range(4):
    u = (1.35 - A0.dot(WF.u)) % BAY + k * BAY     # centred on the texture's window bays (world_uv grid)
    panel(WF, u - 0.75, 0.0, u + 0.75, 2.5, 0.0, 0.06, red, 'door')
    panel(WF, u - 0.6, 1.0, u + 0.6, 2.35, 0.06, 0.08, glass, 'door_glass')
# HOTEL lettering between ground and first floor
cu = bpy.data.curves.new('ch_text', 'FONT'); cu.body = 'HOTEL'; cu.size = 0.55; cu.extrude = 0.03; cu.align_x = 'CENTER'
tob = bpy.data.objects.new('ch_text', cu); bpy.context.scene.collection.objects.link(tob)
bpy.context.view_layer.objects.active = tob; tob.select_set(True)
bpy.ops.object.convert(target='MESH'); tob = bpy.context.view_layer.objects.active
tob.data.materials.clear(); tob.data.materials.append(sign)
M = Matrix(((WF.u.x, WF.up.x, WF.n.x), (WF.u.y, WF.up.y, WF.n.y), (WF.u.z, WF.up.z, WF.n.z))).to_4x4()
tob.matrix_world = Matrix.Translation(WF.p((1.35 - A0.dot(WF.u)) % BAY + 1.5 * BAY, 5.75, probe(WF, 6.0, 6.0) + 0.04)) @ M


def extrude_outline(name, wall, cu_, z0, pts, e0, e1, mat):
    """Outline pts (u, z) around (cu_, z0) on `wall`, extruded from e0 to e1 (absolute offsets along wall.n)."""
    bm = bmesh.new()
    f0 = [bm.verts.new(wall.p(cu_ + u, z0 + z, e0)) for u, z in pts]; f1 = [bm.verts.new(wall.p(cu_ + u, z0 + z, e1)) for u, z in pts]
    bm.faces.new(f0[::-1]); bm.faces.new(f1)
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((f0[i], f0[j], f1[j], f1[i]))
    return obj_from_bm(name, bm, mat)


# two big round-arched dormers on the front slope (photo 03), over the 2nd and 4th window axes
b0 = probe(WF, 6.0, 4.0)
for k in (1, 3):
    u = (1.35 - A0.dot(WF.u)) % BAY + k * BAY
    extrude_outline('dormer', WF, u, 9.3, arch_outline(2.3, 2.9), b0 - 4.0, b0 - 0.9, old)
    extrude_outline('dormer_win', WF, u, 9.75, arch_outline(1.5, 2.2), b0 - 0.95, b0 - 0.86, glass)
    extrude_outline('dormer_frame', WF, u, 9.65, arch_outline(1.7, 2.4), b0 - 0.93, b0 - 0.88, red)

out = os.path.join(ROOT, 'assets', 'landmarks', 'cityhotel.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([(os.path.join(P, 'ch_a.png'), (5, -45, 6), (3, -5, 7), 34), (os.path.join(P, 'ch_b.png'), (-40, 45, 25), (0, 10, 6), 34)])
