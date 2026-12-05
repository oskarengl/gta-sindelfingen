"""Bahnhof Sindelfingen (1914; LGL spzAv): ochre sandstone ashlar station building with red tile roofs. A tall
cross gable projects on the forecourt (north) side. A round stair tower with a pointed roof stands at its east
corner, and an arched entrance porch with a small hipped roof sits in front of the east wing. The west wing has big
round-arched ground-floor windows and a half-hipped roof; its west gable end has three arched windows below and four
windows in the gable.
Refs: Commons "Bahnhof Sindelfingen 01 / 05" (viewed, not saved). Shell: ref/bahnhof_lod2.obj (eave 5.9 m,
ridge 14.3 m, cross gable 16.6 m).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _solid

reset()
B = os.path.dirname(os.path.abspath(__file__))
sand = material('bf_sand', tex_rubble('bf_sand', ['#c9a35e', '#bf9852', '#d1ad6a', '#c49c58', '#b8904f', '#cda866'], '#a88a52', metres=4,
                                      course=(0.36, 0.5), block=(0.6, 1.2)), metres=4)
dress = material('bf_dress', tex_flat('bf_dress', '#dcc28a', 0.04), rough=0.8, metres=2)
tiles = material('bf_tiles', tex_tiles('bf_tiles', '#a5492c', row=0.28, col=0.22), rough=0.8, metres=4)
glass = material('bf_glass', color='#34404a', rough=0.15, metal=0.3)
frame = material('bf_frame', color='#efe9dc', rough=0.6)
wood = material('bf_door', color='#5a3424', rough=0.8)

walls, roofs = import_shell('bahnhof')
walls.data.materials.append(sand)
split_roof_materials(roofs, tiles, tiles)
probe = wall_probe(walls)
CEN = Vector((-2.0, -1.0, 0))


def W(a, b):
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = (b - a).normalized(); n = Vector((d.y, -d.x, 0))
    if n.dot(a - CEN) < 0: n = -n
    w = Wall(a, b - a, n); w.L = (b - a).length; return w


back = W((-16.3, 0.3), (9.7, -12.3))       # track side (south)
endw = W((-12.2, 8.9), (-16.3, 0.3))       # west gable end (photo 05)
frw = W((-12.2, 8.9), (-1.9, 3.9))         # west wing, forecourt side
proj = W((-0.8, 6.1), (5.9, 2.8))          # projecting cross gable
fre = W((4.0, -1.2), (13.0, -5.5))         # east wing, forecourt side (porch in front)
ende = W((13.0, -5.5), (9.7, -12.3))


def flat(name, pts, wall, e0, e1, mat, base=None):
    if base is None:
        cu_ = sum(p[0] for p in pts) / len(pts); cz_ = sum(p[1] for p in pts) / len(pts); base = probe(wall, cu_, cz_)
    bm = bmesh.new()
    f0 = [bm.verts.new(wall.p(u, z, base + e0)) for u, z in pts]; f1 = [bm.verts.new(wall.p(u, z, base + e1)) for u, z in pts]
    bm.faces.new(f0); bm.faces.new(f1[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((f0[i], f0[j], f1[j], f1[i]))
    _solid(bm); return obj_from_bm(name, bm, mat)


def rect(w, h): return [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]


def win(wall, u, z, w, h, arch=False, cross=True):
    """Window applied on the wall: sandstone surround, glass, white frame bars."""
    base = probe(wall, u, z + h / 2)
    out = arch_outline(w + 0.36, h + 0.18) if arch else rect(w + 0.36, h + 0.36)
    flat('surround', [(u + a, z - 0.18 + b) for a, b in out], wall, 0.0, 0.08, dress, base)
    gl = arch_outline(w, h) if arch else rect(w, h)
    flat('glass', [(u + a, z + b) for a, b in gl], wall, 0.08, 0.1, glass, base)
    if cross:
        flat('bar', [(u - 0.04, z), (u + 0.04, z), (u + 0.04, z + h - (w / 2 if arch else 0)), (u - 0.04, z + h - (w / 2 if arch else 0))], wall, 0.1, 0.13, frame, base)
        tz = z + (h - w / 2 if arch else h * 0.68)
        flat('bar', [(u - w / 2, tz - 0.04), (u + w / 2, tz - 0.04), (u + w / 2, tz + 0.04), (u - w / 2, tz + 0.04)], wall, 0.1, 0.13, frame, base)


# west gable end is a stone gable with a small half-hip on top (photo 05); the LoD2 roof is a full hip there
GE, GT, GH = 5.9, 11.8, 1.3          # eave, top of the gable wall, half-width of the half-hip at the top
gpts = [(0, GE), (endw.L, GE), (endw.L / 2 + GH, GT), (endw.L / 2 - GH, GT)]
flat('west_gable', gpts, endw, -4.0, 0.0, sand, 0.0)
for side in (0, 1):                  # roof edges along the rakes, overhanging the gable by 0.35 m
    a = (0, GE) if side == 0 else (endw.L, GE); b = (endw.L / 2 - GH, GT) if side == 0 else (endw.L / 2 + GH, GT)
    d = Vector((b[0] - a[0], b[1] - a[1])).normalized(); nn = Vector((-d.y, d.x)) * (1 if side == 0 else -1)
    q = [(a[0] - d.x * 0.3, a[1] - d.y * 0.3), (b[0] + d.x * 0.3, b[1] + d.y * 0.3)]
    pts = [q[0], q[1], (q[1][0] + nn.x * 0.25, q[1][1] + nn.y * 0.25), (q[0][0] + nn.x * 0.25, q[0][1] + nn.y * 0.25)]
    flat('rake', pts, endw, -0.5, 0.35, tiles, 0.0)
bm = bmesh.new()                      # little half-hip roof over the gable top
h0 = [endw.p(endw.L / 2 - GH - 0.3, GT - 0.1, 0.35), endw.p(endw.L / 2 + GH + 0.3, GT - 0.1, 0.35)]
top = endw.p(endw.L / 2, GT + 1.1, -1.6)
v = [bm.verts.new(h0[0]), bm.verts.new(h0[1]), bm.verts.new(top)]; bm.faces.new(v); obj_from_bm('half_hip', bm, tiles)
flat('gable_ledge', [(0, GE - 0.05), (endw.L, GE - 0.05), (endw.L, GE + 0.2), (0, GE + 0.2)], endw, 0.0, 0.12, dress, 0.0)

# west wing forecourt side: four big round-arched windows (photo 01, right of the gable)
for k in range(4):
    win(frw, 1.6 + k * 2.6, 1.0, 1.6, 2.6, arch=True)
# west gable end: three arched windows below, four windows in the gable (photo 05)
for k in range(3):
    win(endw, 1.9 + k * 2.9, 1.0, 1.6, 2.4, arch=True)
for k in range(4):
    win(endw, 2.0 + k * 1.85, 6.6, 0.9, 1.4)
win(endw, endw.L / 2, 9.8, 0.7, 1.0, cross=False)
# cross gable: ground floor, two upper floors, attic
for k in range(3): win(proj, 1.6 + k * 2.15, 1.2, 1.1, 1.8)
for z, n, w, h in ((4.3, 4, 0.85, 1.45), (7.4, 4, 0.8, 1.35)):
    for k in range(n): win(proj, 1.0 + k * (proj.L - 2.0) / (n - 1), z, w, h)
for k in range(2): win(proj, proj.L / 2 - 0.8 + k * 1.6, 10.6, 0.7, 1.1, cross=False)
flat('band', [(0, 3.75), (proj.L, 3.75), (proj.L, 4.0), (0, 4.0)], proj, 0.0, 0.1, dress)
flat('band', [(0, 3.75), (frw.L, 3.75), (frw.L, 4.0), (0, 4.0)], frw, 0.0, 0.1, dress)
# east wing behind the porch: door and windows
win(fre, 6.2, 1.1, 1.2, 2.0)
win(fre, 8.2, 1.1, 1.2, 2.0)
# track side: a long row of windows, arched in the west wing
for k in range(9):
    u = 2.0 + k * 3.0
    win(back, u, 1.0, 1.3, 2.3, arch=(u < 14))
for k in range(2): win(ende, 2.2 + k * 3.2, 1.1, 1.2, 2.0)

# round stair tower at the east corner of the cross gable, pointed roof
TC = Vector((5.6, 1.0, 0)); TR = 1.9
cyl = bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=TR, depth=9.2, location=(TC.x, TC.y, 4.6))
t = bpy.context.active_object; t.name = 'tower'; t.data.materials.append(sand)
bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=TR + 0.45, radius2=0.05, depth=4.2, location=(TC.x, TC.y, 9.2 + 2.1))
c = bpy.context.active_object; c.name = 'tower_roof'; c.data.materials.append(tiles)
bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=TR + 0.12, depth=0.35, location=(TC.x, TC.y, 9.05))
ob = bpy.context.active_object; ob.name = 'tower_cornice'; ob.data.materials.append(dress)
for ang in (40, 100, 160):                      # small windows round the tower, facing the forecourt
    a = math.radians(ang); n = Vector((math.cos(a), math.sin(a), 0))
    tw = Wall(TC + n * TR - Vector((-n.y, n.x, 0)) * 0.5, Vector((-n.y, n.x, 0)), n)
    for z in (4.6, 7.2):
        flat('tw_s', [(0.5 + a_, z - 0.12 + b_) for a_, b_ in rect(0.95, 1.4)], tw, 0.0, 0.08, dress, 0.0)
        flat('tw_g', [(0.5 + a_, z + b_) for a_, b_ in rect(0.7, 1.15)], tw, 0.08, 0.1, glass, 0.0)

# entrance porch in front of the east wing: two round arches, small hipped roof
P0, P1, PD, PH = 0.6, 5.4, 3.2, 3.9
base = probe(fre, 3.0, 2.0)


def wbox(name, wall, u0, u1, e0, e1, z0, z1, mat, base):
    """Box in wall coordinates: u0..u1 along, e0..e1 out from the surface, z0..z1 up."""
    bm = bmesh.new()
    v = [bm.verts.new(wall.p(u, z, base + e)) for z in (z0, z1) for e in (e0, e1) for u in (u0, u1)]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): bm.faces.new([v[i] for i in f])
    _solid(bm); return obj_from_bm(name, bm, mat)


MID = (P0 + P1) / 2
wbox('porch_pier', fre, P0, P0 + 0.6, 0, PD, 0, PH, sand, base)
wbox('porch_pier', fre, P1 - 0.6, P1, 0, PD, 0, PH, sand, base)
wbox('porch_pier', fre, MID - 0.3, MID + 0.3, PD - 0.6, PD, 0, PH, sand, base)
wbox('porch_lintel', fre, P0, P1, PD - 0.6, PD, 2.9, PH, sand, base)
wbox('porch_ledge', fre, P0 - 0.15, P1 + 0.15, -0.05, PD + 0.15, PH, PH + 0.25, dress, base)
pw = Wall(fre.p(0, 0, base + PD + 0.005), fre.u, fre.n)
for cu_ in ((P0 + 0.6 + MID - 0.3) / 2, (MID + 0.3 + P1 - 0.6) / 2):      # round arch heads under the lintel
    hw = (MID - 0.3 - P0 - 0.6) / 2
    spand = [(cu_ - hw, 2.2)] + [(cu_ - hw * math.cos(math.pi * k / 12), 2.2 + hw * 0.55 * math.sin(math.pi * k / 12)) for k in range(13)] + [(cu_ + hw, 2.9), (cu_ - hw, 2.9)]
    flat('spandrel', spand[1:], pw, -0.6, 0.0, sand, 0.0)
# hipped porch roof
bm = bmesh.new()
a0, a1, d0, d1, zr, zt = P0 - 0.4, P1 + 0.4, -0.1, PD + 0.45, PH + 0.25, PH + 1.6
q = [fre.p(a0, zr, base + d0), fre.p(a1, zr, base + d0), fre.p(a1, zr, base + d1), fre.p(a0, zr, base + d1)]
r0 = fre.p(a0 + 1.4, zt, base + d0 + 0.3); r1 = fre.p(a1 - 1.4, zt, base + d0 + 0.3)
vq = [bm.verts.new(v) for v in q]; vr = [bm.verts.new(r0), bm.verts.new(r1)]
bm.faces.new((vq[0], vq[1], vq[2], vq[3]))
bm.faces.new((vq[3], vq[2], vr[1], vr[0])); bm.faces.new((vq[1], vr[1], vq[2])); bm.faces.new((vq[0], vq[3], vr[0]))
bm.faces.new((vq[0], vr[0], vr[1], vq[1]))
_solid(bm); obj_from_bm('porch_roof', bm, tiles)
# entrance door in the east wing behind the porch
flat('door', [(3.0 + a, b) for a, b in arch_outline(1.5, 2.7)], fre, 0.0, 0.06, wood)

out = os.path.join(ROOT, 'assets', 'landmarks', 'bahnhof.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    c = proj.p(proj.L / 2, 0, 0)
    preview([(os.path.join(P, 'bf_front.png'), tuple(c + proj.n * 34 + fre.u * 6 + Vector((0, 0, 4))), tuple(c + Vector((0, 0, 6))), 34),
             (os.path.join(P, 'bf_west.png'), tuple(endw.p(endw.L / 2, 0, 0) + endw.n * 26 + Vector((0, 0, 3))), tuple(endw.p(endw.L / 2, 6, 0)), 34),
             (os.path.join(P, 'bf_back.png'), tuple(back.p(back.L / 2, 0, 0) + back.n * 40 + Vector((0, 0, 8))), tuple(back.p(back.L / 2, 5, 0)), 34)])
