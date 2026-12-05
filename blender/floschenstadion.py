"""Floschenstadion Sindelfingen: the long covered stand on the south side (LGL spz0n, 70 x 13 m), plus the blue
400 m running track (renovated; older Commons photos still show it red, the LGL aerial shows light blue lanes and dark blue D-areas) and the football pitch, which the game only shows as a flat green oval.
Refs: Commons "Floschenstadion opposite stand / top / stand and club restaurant" (viewed, not saved);
pitch outline from OSM (105 x 68 m, centred about 54 m north of the stand, same angle).

Origin = LGL centre of the stand at its ground height. Meshes called drape_* are snapped onto the terrain by the game.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _extrude_profile, _solid, _img

reset()
B = os.path.dirname(os.path.abspath(__file__))

concrete = material('concrete', tex_flat('st_concrete', '#a9a8a2', 0.07), metres=3)
wallw = material('stand_wall', tex_facade('stand_wall', 3.5, 3.0, [(0.2, 3.3, 0.9, 2.3, '#3f4a52'), (1.72, 1.78, 0.9, 2.3, '#d6d6d0')], base='#d9d8d2'), metres=(3.5, 3.0))
roofm = material('stand_roof', color='#3b3f44', rough=0.6, metal=0.3)
fascia = material('fascia', color='#e6e6e2', rough=0.5)
steel = material('steel', color='#d8dadb', rough=0.4, metal=0.6)
seat = material('seats', tex_facade('seats', 1.0, 1.0, [(0.05, 0.95, 0.36, 0.62, '#2f5d9e')], base='#a9a8a2', ppm=32), metres=(1.0, 1.0))

def up(bm):
    for f in bm.faces:
        if f.normal.z < 0: f.normal_flip()


# ---------------------------------------------------------------- stand (local: u along, v = 0 back .. 13 front)
stand = bpy.data.objects.new('stand_root', None); bpy.context.scene.collection.objects.link(stand)
stand.rotation_euler = (0, 0, math.radians(-16.6)); stand.location = (0, 0, 0)
LEN, DEP, H = 70.0, 13.0, 7.0
U0, U1, V0 = -LEN / 2, LEN / 2, -DEP / 2
def kid(ob): ob.parent = stand; return ob
kid(box('back_wall', U0, V0, 0, U1, V0 + 1.0, H - 0.2, wallw))
for k in range(10):                                     # terraces rising towards the back
    v_front = V0 + DEP - 1.4 - k * 1.0; z = 0.45 + k * 0.38
    kid(box('terrace', U0 + 0.4, V0 + 1.0, 0, U1 - 0.4, v_front, z, concrete))
    sb = box('seatrow', U0 + 1.2, v_front - 0.55, z, U1 - 1.2, v_front - 0.2, z + 0.42, seat); kid(sb)
for u in (U0, U1 - 0.4):                                # end walls
    kid(box('end_wall', u, V0, 0, u + 0.4, V0 + DEP - 0.6, H - 0.4, wallw))
kid(box('front_wall', U0, V0 + DEP - 1.4, 0, U1, V0 + DEP - 1.2, 1.1, concrete))
kid(box('rail', U0 + 0.4, V0 + DEP - 1.35, 1.1, U1 - 0.4, V0 + DEP - 1.25, 1.18, steel))
# roof: dark slab from the back wall to the front, slightly falling forward, white fascia; slim posts at the front
roof_pts = [(V0 - 0.3, H + 0.15), (V0 + DEP + 0.6, H - 0.35), (V0 + DEP + 0.6, H - 0.7), (V0 - 0.3, H - 0.2)]
bm = bmesh.new(); _extrude_profile(bm, roof_pts, U0 - 0.5, U1 + 0.5, lambda s, u, z: (s, u, z)); _solid(bm); kid(obj_from_bm('roof', bm, roofm))
kid(box('fascia', U0 - 0.5, V0 + DEP + 0.6, H - 0.75, U1 + 0.5, V0 + DEP + 0.75, H - 0.3, fascia))
n = 9
for k in range(n + 1):
    u = U0 + 1 + (LEN - 2) * k / n
    kid(box('post', u - 0.12, V0 + DEP - 0.9, 0, u + 0.12, V0 + DEP - 0.66, H - 0.5, steel))

# ---------------------------------------------------------------- track + pitch (centre from OSM)
field = bpy.data.objects.new('field_root', None); bpy.context.scene.collection.objects.link(field)
field.location = (15.65, 51.4, 0); field.rotation_euler = (0, 0, math.radians(-16.9))
STR, R1, LANES, LW = 84.39, 36.5, 6, 1.22
R2 = R1 + LANES * LW


def ring_point(t, r):
    """t = distance along the inner line (0..perimeter), r = radius; straights along X."""
    P = 2 * STR + 2 * math.pi * R1; t %= P
    if t < STR: return (-STR / 2 + t, -r)
    t -= STR
    if t < math.pi * R1: a = -math.pi / 2 + t / R1; return (STR / 2 + r * math.cos(a), r * math.sin(a))
    t -= math.pi * R1
    if t < STR: return (STR / 2 - t, r)
    t -= STR; a = math.pi / 2 + t / R1; return (-STR / 2 + r * math.cos(a), r * math.sin(a))


track_tex = tex_facade('track', 8.0, R2 - R1 + 1.0, [(0, 8, 0.5 + k * LW - 0.025, 0.5 + k * LW + 0.025, '#f1ece6') for k in range(LANES + 1)], base='#86acd4', ppm=24, var=0.05)
track_m = material('track', track_tex, rough=0.9)
bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
P = 2 * STR + 2 * math.pi * R1; N = 160; rows = [R1 - 0.5, R1 + LANES * LW / 2, R2 + 0.5]
grid = [[bm.verts.new((*ring_point(P * i / N, r), 0)) for r in rows] for i in range(N)]
for i in range(N):
    j = (i + 1) % N
    for k in range(len(rows) - 1):
        f = bm.faces.new((grid[i][k], grid[j][k], grid[j][k + 1], grid[i][k + 1]))
        for lp, (ii, kk) in zip(f.loops, ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))):
            lp[uvl].uv = (P * ii / N / 8.0, (rows[kk] - R1 + 0.5) / (R2 - R1 + 1.0))
bm.free()   # the LGL aerial already shows the current blue track well; only the pitch is modelled

# dark blue D-areas at both ends, outside the pitch
dmat = material('track_d', tex_flat('track_d', '#3d62a8', 0.05), rough=0.9, metres=4)
for sgn in (-1, 1):
    bm = _bm_new = bmesh.new()
    pts = [(sgn * 54.5, -math.sqrt(max(0, (R1 - 0.5) ** 2 - (54.5 - STR / 2) ** 2)))]
    for k in range(33):
        a_ = -math.pi / 2 + math.pi * k / 32; x = sgn * (STR / 2 + (R1 - 0.5) * math.cos(a_)); y = (R1 - 0.5) * math.sin(a_)
        if abs(x) > 54.5: pts.append((x, y))
    pts.append((sgn * 54.5, math.sqrt(max(0, (R1 - 0.5) ** 2 - (54.5 - STR / 2) ** 2))))
    c = bm.verts.new((sgn * 54.5, 0, 0)); vs = [bm.verts.new((x, y, 0)) for x, y in pts]
    for i in range(len(vs) - 1): bm.faces.new((c, vs[i], vs[i + 1]))
    bm.free()   # (D-areas: aerial is better, kept as geometry reference only)

# pitch: striped grass with white markings (texture covers the whole 105 x 68 m pitch + 2 m margin)
PL, PW, M = 105.0, 68.0, 2.0
ppm = 4; Wp, Hp = int((PL + 2 * M) * ppm), int((PW + 2 * M) * ppm)
img = np.zeros((Hp, Wp, 3), np.float32)
for x in range(Wp): img[:, x] = np.array(hexcol('#4f8a3a' if int((x / ppm - M) / 5.25) % 2 else '#5b9843')[:3])
def line(u0, v0, u1, v1, w=0.12):
    for t in np.linspace(0, 1, int(max(abs(u1 - u0), abs(v1 - v0)) * ppm * 2) + 2):
        u = u0 + (u1 - u0) * t + M; v = v0 + (v1 - v0) * t + M
        img[max(0, int((v - w) * ppm)):int((v + w) * ppm) + 1, max(0, int((u - w) * ppm)):int((u + w) * ppm) + 1] = 0.95
def rect(u0, v0, u1, v1): line(u0, v0, u1, v0); line(u1, v0, u1, v1); line(u1, v1, u0, v1); line(u0, v1, u0, v0)
def circ(cu, cv, r, a0=0, a1=360):
    k = int(r * 4) + 12
    for i in range(k):
        a = math.radians(a0 + (a1 - a0) * i / k); b = math.radians(a0 + (a1 - a0) * (i + 1) / k)
        line(cu + r * math.cos(a), cv + r * math.sin(a), cu + r * math.cos(b), cv + r * math.sin(b))
rect(0, 0, PL, PW); line(PL / 2, 0, PL / 2, PW); circ(PL / 2, PW / 2, 9.15)
for side in (0, 1):
    x0 = 0 if side == 0 else PL; s = 1 if side == 0 else -1
    rect(min(x0, x0 + s * 16.5), PW / 2 - 20.16, max(x0, x0 + s * 16.5), PW / 2 + 20.16)
    rect(min(x0, x0 + s * 5.5), PW / 2 - 9.16, max(x0, x0 + s * 5.5), PW / 2 + 9.16)
    circ(x0 + s * 11, PW / 2, 9.15, -53 if side == 0 else 127, 53 if side == 0 else 233)
pitch_m = material('pitch', _img('pitch', img), rough=0.95)
bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); nu, nv = 21, 14
vs = [[bm.verts.new((-PL / 2 - M + (PL + 2 * M) * i / nu, -PW / 2 - M + (PW + 2 * M) * j / nv, 0)) for j in range(nv + 1)] for i in range(nu + 1)]
for i in range(nu):
    for j in range(nv):
        f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
        for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[uvl].uv = (a / nu, b / nv)
up(bm); pi = obj_from_bm('drape_pitch', bm, pitch_m); pi.parent = field; pi['keep_uv'] = 1
# goals
for s in (-1, 1):
    x = s * PL / 2
    for y in (-3.66, 3.66): ob = box('goal_post', x - 0.06, y - 0.06, 0, x + 0.06, y + 0.06, 2.44, fascia); ob.parent = field
    ob = box('goal_bar', x - 0.06, -3.72, 2.38, x + 0.06, 3.72, 2.5, fascia); ob.parent = field

out = os.path.join(ROOT, 'assets', 'landmarks', 'floschenstadion.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    Pd = os.path.join(B, 'preview')
    preview([(os.path.join(Pd, 'flo_a.png'), (40, 120, 30), (0, 0, 3), 30), (os.path.join(Pd, 'flo_top.png'), (15, 30, 220), (15, 50, 0), 24),
             (os.path.join(Pd, 'flo_b.png'), (-30, 30, 4), (0, 0, 4), 30)])
