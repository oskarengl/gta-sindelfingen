"""Public art of Sindelfingen as low-poly GLB models (assets/art/<name>.glb).

Origin = centre of the base at ground level; Blender front = -Y (the game faces it with `rot` in publicArt()).
Run:  blender --background --factory-startup --python-exit-code 1 --python blender/art.py [-- only=name,name nopreview]
References: Wikimedia Commons categories of "Sculptures in Sindelfingen" (photos viewed only, never saved).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from lib import _solid
from mathutils import Vector, Matrix

B = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'assets', 'art')
PREV = os.path.join(B, 'preview')


# ---------------------------------------------------------------- helpers
def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def M(name, col, rough=0.7, metal=0.0):
    """Material whose hex colour is sRGB (as in the photos): converted to linear for the glTF base colour."""
    m = material(name, color=col, rough=rough, metal=metal)
    c = hexcol(col)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = [_lin(c[0]), _lin(c[1]), _lin(c[2]), 1.0]
    return m


def limb(name, p0, p1, r0, r1, mat, seg=8, caps=True):
    """Tapered round bar from p0 to p1 with a ball at each end (joint)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    L = d.length
    if L < 1e-5: return None
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=L)
    q = Vector((0, 0, 1)).rotation_difference(d)
    for v in bm.verts: v.co = q @ (v.co + Vector((0, 0, L / 2))) + p0
    if caps:
        for p, r in ((p0, r0), (p1, r1)):
            s = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2), radius=r)
            for v in s['verts']: v.co += p
    return obj_from_bm(name, bm, mat)


def blob(name, c, sc, mat, amp=0.25, seed=1.0, sub=2, rot=0.0, flat=0.0):
    """Lumpy ellipsoid (icosphere pushed by sine noise); flat > 0 cuts the bottom flat."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        n = (math.sin(3.1 * x + seed) * math.cos(2.7 * y + 0.4 * seed) + math.sin(4.3 * z + 1.7 * seed) * math.cos(3.3 * x - seed)
             + 0.6 * math.sin(7.0 * y + 2.0 * seed) * math.cos(6.1 * z + seed)) / 2.2
        k = 1 + amp * n
        v.co = Vector((x * k * sc[0], y * k * sc[1], z * k * sc[2]))
        if flat and v.co.z < -flat * sc[2]: v.co.z = -flat * sc[2]
    if rot:
        for v in bm.verts: v.co = Matrix.Rotation(rot, 3, 'Z') @ v.co
    for v in bm.verts: v.co += Vector(c)
    return obj_from_bm(name, bm, mat)


def tilted_box(name, c, size, rx=0.0, ry=0.0, rz=0.0, mat=None):
    """Box of size (sx, sy, sz) centred at c, rotated by Euler angles (radians, XYZ)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    R = Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')
    for v in bm.verts: v.co = R @ Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(c)
    return obj_from_bm(name, bm, mat)


def beam(name, p0, p1, w, h, mat, up=(0, 0, 1)):
    """Square-section beam between two points (w across, h along `up`)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized(); u = Vector(up)
    s = d.cross(u)
    if s.length < 1e-4: s = d.cross(Vector((0, 1, 0)))
    s.normalize(); t = s.cross(d).normalized()
    bm = bmesh.new()
    ring = lambda p: [bm.verts.new(p + s * a * w / 2 + t * b * h / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    r0, r1 = ring(p0), ring(p1)
    bm.faces.new(r0[::-1]); bm.faces.new(r1)
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    _solid(bm)
    return obj_from_bm(name, bm, mat)


def slab_poly(name, pts, z0, z1, mat):
    return prism(name, pts, z0, z1, mat)


def figure(name, J, mat, mat2=None, k=1.0, dress=None, seg=8):
    """Low-poly human from joint positions J. k scales limb thickness. dress=(waist_z, hem_z, r_waist, r_hem)."""
    n = lambda s: f'{name}_{s}'
    P = lambda key: J[key]
    limb(n('torso'), P('pelvis'), P('chest'), 0.15 * k, 0.17 * k, mat, seg)
    limb(n('neck'), P('chest'), P('neck'), 0.055 * k, 0.05 * k, mat, 8)
    limb(n('sh'), P('shL'), P('shR'), 0.06 * k, 0.06 * k, mat, 8)
    hc = Vector(P('head'))
    blob(n('head'), hc, (0.115 * k, 0.13 * k, 0.145 * k), mat, amp=0.04, sub=2)
    for s in 'LR':
        limb(n('uarm' + s), P('sh' + s), P('el' + s), 0.05 * k, 0.04 * k, mat, 8)
        limb(n('farm' + s), P('el' + s), P('ha' + s), 0.04 * k, 0.03 * k, mat, 8)
        limb(n('thigh' + s), P('hip' + s), P('kn' + s), 0.085 * k, 0.06 * k, mat, 8)
        limb(n('shin' + s), P('kn' + s), P('ft' + s), 0.055 * k, 0.04 * k, mat, 8)
        f = Vector(P('ft' + s))
        tilted_box(n('foot' + s), f + Vector((0, -0.07 * k, -0.03 * k)), (0.08 * k, 0.24 * k, 0.07 * k), mat=mat)
    if dress:
        wz, hz, rw, rh = dress
        c = Vector(P('pelvis'))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=10, radius1=rh * k, radius2=rw * k, depth=wz - hz)
        for v in bm.verts: v.co += Vector((c.x, c.y, (wz + hz) / 2))
        obj_from_bm(n('dress'), bm, mat2 or mat)


def pad(name, w, d, col, h=0.05, cx=0.0, cy=0.0, rough=0.97):
    """Flat ground pad under a work (cobbles, paving, gravel, lawn): hides smeared photo ground and sets the real surface."""
    m = M('pad_' + name, col, rough)
    slab_poly('pad_' + name, [(cx - w / 2, cy - d / 2), (cx + w / 2, cy - d / 2), (cx + w / 2, cy + d / 2), (cx - w / 2, cy + d / 2)], -0.04, h, m)


def finish(name, views, only, nopreview):
    out = os.path.join(OUT, name + '.glb')
    export_glb(out)
    if not nopreview:
        os.makedirs(PREV, exist_ok=True)
        preview([(os.path.join(PREV, f'art_{name}_{i}.png'), loc, look, 40) for i, (loc, look) in enumerate(views)], size=(700, 560))


# ---------------------------------------------------------------- works
def meteorit():
    """Adochi, "Meteorit" (1985), Marktplatz: a rounded, knotted grey limestone boulder with relief and small holes on a rough sandstone slab."""
    sand = M('met_sand', '#8f8b82', 0.98)
    stone = M('met_stone', '#6b737b', 0.9)
    dark = M('met_dark', '#4b4e52', 0.9)
    blob('slab', (0.0, 0.0, 0.3), (1.25, 0.95, 0.34), M('met_sand', '#a59d8e', 0.98), amp=0.1, seed=4.0, sub=2)
    box('slab_core', -0.95, -0.7, 0.0, 0.95, 0.7, 0.55, M('met_sand', '#a59d8e', 0.98))
    pass
    blob('rock', (0.0, 0.0, 1.2), (1.05, 0.75, 0.62), stone, amp=0.42, seed=2.0, sub=2, rot=0.35)
    blob('knot3', (0.1, -0.55, 1.00), (0.45, 0.35, 0.35), stone, amp=0.3, seed=9.0, sub=1)
    blob('knot4', (-0.2, 0.45, 0.85), (0.4, 0.3, 0.3), stone, amp=0.3, seed=11.0, sub=1)
    blob('knot', (-0.55, -0.15, 0.87), (0.4, 0.3, 0.3), stone, amp=0.25, seed=5.0, sub=1)
    blob('knot2', (0.55, 0.25, 0.95), (0.38, 0.3, 0.3), stone, amp=0.25, seed=7.0, sub=1)
    for i, (x, y, z) in enumerate([(-0.45, -0.52, 1.2), (0.0, -0.5, 1.3), (0.4, -0.58, 1.03), (-0.1, 0.1, 1.53), (0.3, 0.0, 1.45), (-0.75, 0.0, 1.05)]):
        blob(f'hole{i}', (x, y, z), (0.11, 0.11, 0.05), dark, amp=0.1, sub=1)
    return [((2.6, -3.2, 1.9), (0, 0, 0.7)), ((-3.2, 1.0, 1.6), (0, 0, 0.6))]


def brunnenszene():
    """Martin Kirstein, "Brunnenszene" (1989?), bronze: a woman with a jug and a boy reaching for it, on a patch of small granite setts, in front of the Altes Rathaus."""
    bronze = M('bs_bronze', '#363830', 0.55, 0.3)
    patina = M('bs_patina', '#3f5446', 0.6, 0.2)
    setts = M('bs_setts', '#8a8f93', 0.95)
    pass
    slab_poly('setts', [(-1.15, -0.5), (1.15, -0.55), (1.2, 0.45), (-1.1, 0.5)], 0.05, 0.08, setts)
    W = dict(pelvis=(-0.55, 0, 0.95), chest=(-0.55, 0.0, 1.38), neck=(-0.55, 0.0, 1.52), head=(-0.55, 0.0, 1.66),
             shL=(-0.72, 0, 1.46), shR=(-0.38, 0, 1.46), elL=(-0.78, 0, 1.14), haL=(-0.8, 0.0, 0.85),
             elR=(-0.30, -0.03, 1.15), haR=(-0.05, -0.1, 0.92),
             hipL=(-0.62, 0, 0.95), hipR=(-0.48, 0, 0.95), knL=(-0.63, 0, 0.5), knR=(-0.47, 0, 0.5), ftL=(-0.64, 0, 0.06), ftR=(-0.46, 0, 0.06))
    figure('woman', W, bronze, patina, 1.0, dress=(1.37, 0.46, 0.17, 0.2))
    blob('jug', (-0.05, -0.12, 0.84), (0.1, 0.1, 0.12), bronze, amp=0.05, sub=1)
    Bz = dict(pelvis=(0.45, -0.02, 0.62), chest=(0.45, -0.08, 0.92), neck=(0.45, -0.1, 1.02), head=(0.45, -0.1, 1.13),
              shL=(0.55, -0.05, 0.99), shR=(0.34, -0.1, 0.99), elL=(0.62, 0.02, 0.76), haL=(0.64, 0.05, 0.58),
              elR=(0.2, -0.16, 0.99), haR=(0.0, -0.13, 0.9),
              hipL=(0.5, 0, 0.62), hipR=(0.4, 0, 0.62), knL=(0.55, 0.0, 0.33), knR=(0.37, 0.03, 0.33), ftL=(0.6, 0.06, 0.04), ftR=(0.33, 0.1, 0.04))
    figure('boy', Bz, bronze, patina, 0.78)
    return [((1.5, -3.0, 1.3), (0, 0, 0.9)), ((-3.2, -1.2, 1.4), (0, 0, 0.9))]


def harlekin():
    """Matschinsky-Denninghoff, "Harlekin" (1972), Rathausplatz: a tangle of bright steel tubes with a few hollow boxes, on a grey plate."""
    steel = M('hk_steel', '#9fa6ad', 0.4, 0.8)
    plate = M('hk_plate', '#8e9092', 0.85)
    pass
    slab_poly('plate', [(-1.5, -1.3), (1.5, -1.3), (1.5, 1.3), (-1.5, 1.3)], 0.05, 0.16, plate)
    # a tube path snaking up (x, y, z) with boxes clamped on
    path = [(-0.6, -0.3, 0.1), (-0.7, 0.3, 1.0), (-0.1, 0.5, 1.9), (0.5, 0.1, 2.5), (0.3, -0.5, 3.1), (-0.3, -0.4, 3.7), (-0.5, 0.2, 4.2)]
    for i in range(len(path) - 1): limb(f'tube{i}', path[i], path[i + 1], 0.19, 0.19, steel, 16)
    path2 = [(0.7, 0.5, 0.1), (0.9, -0.2, 1.1), (0.3, -0.5, 1.7), (-0.4, -0.3, 2.3), (-0.8, 0.3, 3.0), (-0.5, 0.7, 3.6)]
    for i in range(len(path2) - 1): limb(f'tubeb{i}', path2[i], path2[i + 1], 0.18, 0.18, steel, 16)
    path3 = [(0.2, 0.8, 0.1), (0.2, 0.2, 1.4), (0.8, 0.0, 2.2), (1.0, -0.4, 3.0), (0.5, -0.7, 3.5)]
    for i in range(len(path3) - 1): limb(f'tubec{i}', path3[i], path3[i + 1], 0.17, 0.17, steel, 16)
    green = M('hk_bench', '#a6e03a', 0.7)
    for k, (bx, by, rz) in enumerate(((-2.8, -0.8, 0.2), (-4.9, 0.6, -0.3))):
        tilted_box(f'bench{k}a', (bx - 0.4, by, 0.3), (0.85, 0.75, 0.45), 0, 0.45, rz, green)
        tilted_box(f'bench{k}b', (bx + 0.4, by, 0.3), (0.85, 0.75, 0.45), 0, -0.45, rz, green)
    tilted_box('b1', (0.0, 0.1, 1.5), (0.8, 0.7, 1.3), 0.2, 0.3, 0.4, steel)
    tilted_box('b2', (0.0, -0.1, 2.9), (0.75, 0.65, 1.1), 0.3, -0.4, 0.8, steel)
    tilted_box('b3', (-0.2, 0.3, 3.5), (0.45, 0.35, 0.7), -0.3, 0.3, 0.2, steel)
    tilted_box('b4', (0.7, -0.1, 2.4), (0.4, 0.3, 0.7), 0.2, 0.6, 0.0, steel)
    return [((4.5, -7.0, 3.0), (0, 0, 2.0)), ((-6.5, -2.0, 3.0), (0, 0, 2.0))]


def speakers_corner():
    """"Speakers Corner" (1993), Rathausplatz: a flat round granite disc, one half light grey and one half black, with a stout granite stump on the line between them."""
    light = M('sc_light', '#a7aaab', 0.6)
    black = M('sc_black', '#35383b', 0.45)
    pil = M('sc_pil', '#9d9f9c', 0.7)
    pass
    R, RY, H = 2.6, 1.65, 0.28
    for name, mat, a0 in (('disc_l', light, 90), ('disc_d', black, -90)):
        bm = bmesh.new()
        c = bm.verts.new((0, 0, 0)); c2 = bm.verts.new((0, 0, H))
        pts = [(R * math.cos(math.radians(a0 + 180 * i / 14)), RY * math.sin(math.radians(a0 + 180 * i / 14))) for i in range(15)]
        lo = [bm.verts.new((x, y, 0)) for x, y in pts]; hi = [bm.verts.new((x, y, H)) for x, y in pts]
        bm.faces.new(hi + [c2])
        bm.faces.new([c] + lo[::-1])
        for i in range(14): bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
        bm.faces.new((lo[14], c, c2, hi[14])); bm.faces.new((c, lo[0], hi[0], c2))
        _solid(bm); obj_from_bm(name, bm, mat)
    bmc = bmesh.new(); bmesh.ops.create_cone(bmc, cap_ends=True, segments=20, radius1=0.5, radius2=0.5, depth=1.0)
    for v in bmc.verts: v.co += Vector((0.0, 1.2, H + 0.5))
    obj_from_bm('stump', bmc, M('sc_light', '#a7aaab', 0.6))
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=28, radius=1.0)
    for v in bm.verts: v.co.x *= R + 0.12; v.co.y *= RY + 0.12
    ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, vec=(0, 0, 0.1), verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)])
    for v in bm.verts: v.co.z -= 0.1
    _solid(bm); obj_from_bm('step', bm, M('sc_step', '#6a6d70', 0.7))
    return [((0, -6.5, 3.0), (0, 0, 0.5)), ((5.0, 3.0, 3.0), (0, 0, 0.5))]


def cuborama():
    """Mary Vieira, "Cuborama" (Boeblinger Strasse): weathered grey timber beams forming tilted square frames that rest on their corners."""
    wood = M('cb_wood', '#76695b', 0.95)
    S, W = 2.6, 0.36
    def frame(name, c, ax_u, ax_v, tw):
        u, v = Vector(ax_u).normalized(), Vector(ax_v).normalized()
        c = Vector(c); h = S / 2
        pts = [c + u * -h + v * -h, c + u * h + v * -h, c + u * h + v * h, c + u * -h + v * h]
        n = u.cross(v)
        for i in range(4): beam(f'{name}{i}', pts[i], pts[(i + 1) % 4], W, W, wood, up=n)
    pass
    s2 = math.sqrt(0.5)
    frame('fa', (-0.9, 0.0, 1.55), (s2, 0, s2), (s2, 0, -s2), 0)      # diamond in the XZ plane
    frame('fb', (0.9, 0.0, 1.55), (s2, 0, s2), (s2, 0, -s2), 0)
    return [((6.0, -6.0, 3.0), (0, 0, 1.3)), ((-4.0, -6.5, 2.6), (0, 0, 1.3))]


def dorf():
    """Ulrich Kittel, "Dorf" (1991), Wolboldstrasse: hollowed square timbers painted yellow, orange, brown and blue-green, bent into an open zigzag bench-like line on small blocks."""
    yel = M('dorf_yellow', '#e2b72c', 0.9)
    rus = M('dorf_rust', '#a9532e', 0.9)
    slate = M('dorf_slate', '#4b5661', 0.9)
    teal = M('dorf_teal', '#2f6f67', 0.9)
    block = M('dorf_block', '#bdbab2', 0.95)
    W, Hb, Z0 = 0.46, 0.44, 0.26
    def baulk(nm, p0, p1, side, top, edge=None):
        (x0, y0), (x1, y1) = p0, p1
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        tilted_box(nm, (cx, cy, Z0 + Hb / 2 - 0.03), (L + W, W, Hb - 0.06), 0, 0, a, side)
        tilted_box(nm + '_top', (cx, cy, Z0 + Hb - 0.03), (L + W, W, 0.06), 0, 0, a, top)
        if edge:
            nx, ny = -math.sin(a), math.cos(a)
            tilted_box(nm + '_edge', (cx + nx * W * 0.45, cy + ny * W * 0.45, Z0 + Hb / 2), (L + W, W * 0.12, Hb), 0, 0, a, edge)
        for t in (0.1, 0.5, 0.9):
            tilted_box(f'{nm}_blk{int(t * 100)}', (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Z0 / 2), (0.34, 0.42, Z0), 0, 0, a, block)
    baulk('dA', (-2.6, -0.5), (-0.3, 0.9), yel, rus, teal)
    baulk('dB', (-0.3, 0.9), (2.3, 0.9), yel, rus)
    baulk('dC', (2.3, 0.9), (2.9, -1.9), slate, slate, teal)
    tilted_box('dA_up', (-2.75, -0.6, Z0 + 0.65), (0.46, 0.34, 1.25), 0.25, 0, math.atan2(1.4, 2.3), yel)
    tilted_box('dA_up_e', (-2.9, -0.5, Z0 + 0.65), (0.1, 0.34, 1.25), 0.25, 0, math.atan2(1.4, 2.3), teal)
    return [((0, -6.5, 3.0), (0, 0.8, 0.4)), ((6.0, 4.5, 3.5), (0, 0.5, 0.4))]


def martin():
    """Fritz Nuss, "Martin teilt seinen Mantel" (1983), Martinskirche: two gaunt bronze figures on a bronze plate on stone steps. Martin (left, caped) holds the cloak, the beggar (right) reaches for it."""
    bronze = M('mn_bronze', '#33352f', 0.55, 0.35)
    plate = M('mn_plate', '#454a44', 0.7, 0.2)
    base = M('mn_base', '#303437', 0.8)
    pass
    slab_poly('base', [(-1.3, -0.3), (0.4, -0.3), (0.4, 0.45), (-1.3, 0.45)], 0.05, 0.28, base)
    slab_poly('plate', [(-1.45, -0.85), (1.45, -0.85), (1.45, 0.4), (-1.45, 0.4)], 0, 0.12, plate)
    Mj = dict(pelvis=(-0.6, 0.0, 1.05), chest=(-0.6, 0.0, 1.65), neck=(-0.6, 0.0, 1.82), head=(-0.6, -0.04, 1.97),
              shL=(-0.8, 0, 1.76), shR=(-0.4, 0, 1.76), elL=(-0.9, -0.05, 1.45), haL=(-0.72, -0.2, 1.2),
              elR=(-0.35, -0.1, 1.45), haR=(-0.15, -0.3, 1.3),
              hipL=(-0.68, 0, 1.05), hipR=(-0.52, 0, 1.05), knL=(-0.7, -0.03, 0.55), knR=(-0.5, 0.0, 0.55), ftL=(-0.72, 0.0, 0.3), ftR=(-0.45, -0.25, 0.12))
    figure('martin', Mj, bronze, None, 1.25, dress=(1.62, 0.7, 0.22, 0.28))
    limb('cloak', (-0.38, -0.2, 1.5), (-0.33, -0.28, 0.95), 0.11, 0.08, bronze, 7)
    Bj = dict(pelvis=(0.55, -0.1, 1.0), chest=(0.5, -0.1, 1.55), neck=(0.5, -0.08, 1.72), head=(0.5, -0.05, 1.86),
              shL=(0.34, -0.1, 1.64), shR=(0.7, -0.1, 1.64), elL=(0.1, -0.22, 1.55), haL=(-0.08, -0.3, 1.45),
              elR=(1.0, -0.1, 1.35), haR=(0.72, -0.1, 1.02),
              hipL=(0.5, -0.1, 1.0), hipR=(0.62, -0.1, 1.0), knL=(0.45, -0.18, 0.55), knR=(0.7, -0.05, 0.55), ftL=(0.35, -0.3, 0.12), ftR=(0.78, 0.0, 0.12))
    figure('beggar', Bj, bronze, None, 1.0, dress=(1.0, 0.7, 0.14, 0.2))
    return [((1.5, -5.0, 2.0), (0, 0, 1.1)), ((-4.5, 2.0, 2.2), (0, 0, 1.1))]


def grosser_bug():
    """Christoph Freimann, "Grosser Bug" (1984/85), Stadthallenpark: rust-red painted steel plates and bars piled and leaning, on a patch of stone paving."""
    red = M('gb_red', '#d4533f', 0.6, 0.2)
    stone = M('gb_stone', '#9a9788', 0.95)
    pass
    tilted_box('wall', (-2.0, 0.6, 1.0), (2.8, 0.1, 1.9), 0, 0.0, 0.25, red)           # big upright plate at the back left
    tilted_box('lean1', (0.2, 0.3, 1.35), (2.7, 1.3, 0.1), 0.0, -0.45, 0.2, red)       # sloping plate
    tilted_box('lean2', (1.6, -0.2, 1.1), (2.0, 0.9, 0.1), 0.2, 0.55, -0.4, red)
    beam('bar1', (-1.0, -0.8, 0.1), (1.8, 0.6, 1.1), 0.06, 0.15, red)
    beam('bar2', (-0.5, 0.9, 0.3), (2.4, -1.0, 0.6), 0.06, 0.15, red)
    beam('bar3', (-2.6, -0.9, 0.2), (0.0, 0.0, 1.6), 0.06, 0.15, red)
    beam('bar4', (0.2, -1.2, 0.2), (1.2, 0.8, 1.7), 0.06, 0.15, red)
    beam('bar5', (-1.6, 0.2, 0.2), (-0.6, -0.6, 2.2), 0.06, 0.15, red)
    beam('bar6', (0.8, 0.9, 0.2), (2.6, -0.3, 1.9), 0.06, 0.15, red)
    tilted_box('plate3', (-0.2, -0.5, 0.45), (1.6, 0.8, 0.08), 0.3, 0.1, 0.0, red)
    tilted_box('plate4', (1.0, 0.1, 0.9), (1.4, 1.1, 0.07), 0.25, 0.7, 0.3, red)
    tilted_box('plate5', (-1.2, -0.2, 0.7), (1.2, 0.9, 0.07), -0.3, -0.5, 0.2, red)
    return [((0.0, -8.0, 2.8), (0, 0, 0.9)), ((7.5, 4.5, 3.0), (0, 0, 0.9))]


def ballspieler():
    """Herbert Gebauer, "Ballspieler" (Dronfieldpark): three bronze players in a human tower, the top one catching the ball; a second ball lies on the granite plinth."""
    bronze = M('bsp_bronze', '#5b6c58', 0.5, 0.3)
    gran = M('bsp_gran', '#8e8f90', 0.9)
    pass
    slab_poly('plinth', [(-1.1, -0.8), (1.1, -0.8), (1.1, 0.8), (-1.1, 0.8)], 0.05, 0.22, gran)
    z0 = 0.22
    A = dict(pelvis=(-0.35, 0.0, z0 + 0.95), chest=(-0.33, 0.0, z0 + 1.45), neck=(-0.32, 0.0, z0 + 1.6), head=(-0.3, 0.0, z0 + 1.74),
             shL=(-0.45, 0, z0 + 1.52), shR=(-0.2, 0, z0 + 1.52), elL=(-0.62, 0.0, z0 + 1.95), haL=(-0.62, 0.0, z0 + 2.4),
             elR=(-0.12, 0, z0 + 1.9), haR=(0.08, 0.0, z0 + 2.3),
             hipL=(-0.4, 0, z0 + 0.95), hipR=(-0.28, 0, z0 + 0.95), knL=(-0.38, 0.0, z0 + 0.5), knR=(-0.15, -0.25, z0 + 0.75), ftL=(-0.4, 0, z0 + 0.04), ftR=(-0.05, -0.1, z0 + 0.55))
    figure('pa', A, bronze, None, 1.25)
    Bq = dict(pelvis=(0.5, 0.1, z0 + 0.95), chest=(0.5, 0.1, z0 + 1.45), neck=(0.5, 0.1, z0 + 1.6), head=(0.5, 0.1, z0 + 1.74),
              shL=(0.38, 0.1, z0 + 1.52), shR=(0.62, 0.1, z0 + 1.52), elL=(0.2, 0.1, z0 + 1.95), haL=(0.05, 0.1, z0 + 2.35),
              elR=(0.72, 0.1, z0 + 1.95), haR=(0.7, 0.1, z0 + 2.4),
              hipL=(0.43, 0.1, z0 + 0.95), hipR=(0.58, 0.1, z0 + 0.95), knL=(0.38, 0.05, z0 + 0.5), knR=(0.62, 0.1, z0 + 0.5), ftL=(0.3, 0.1, z0 + 0.04), ftR=(0.65, 0.1, z0 + 0.04))
    figure('pb', Bq, bronze, None, 1.25)
    top0 = z0 + 1.5
    T = dict(pelvis=(-0.05, 0.05, top0 + 0.95), chest=(-0.05, 0.05, top0 + 1.45), neck=(-0.05, 0.05, top0 + 1.6), head=(-0.05, 0.05, top0 + 1.74),
             shL=(-0.18, 0.05, top0 + 1.52), shR=(0.08, 0.05, top0 + 1.52), elL=(-0.3, 0.05, top0 + 1.85), haL=(-0.35, 0.05, top0 + 2.2),
             elR=(0.08, 0.05, top0 + 2.0), haR=(0.05, 0.05, top0 + 2.45),
             hipL=(-0.1, 0.05, top0 + 0.95), hipR=(0.04, 0.05, top0 + 0.95), knL=(-0.2, -0.05, top0 + 0.5), knR=(0.28, 0.12, top0 + 0.6), ftL=(-0.24, 0.05, top0 + 0.05), ftR=(0.4, 0.1, top0 + 0.12))
    figure('pc', T, bronze, None, 1.25)
    blob('ball_top', (0.05, 0.05, top0 + 2.62), (0.17, 0.17, 0.17), bronze, amp=0.0, sub=3)
    blob('ball_low', (-0.5, -0.4, z0 + 0.2), (0.2, 0.2, 0.2), bronze, amp=0.0, sub=3)
    return [((0.0, -9.0, 3.0), (0, 0, 2.6)), ((6.5, 4.0, 3.5), (0, 0, 2.6))]


def ullmann():
    """Denkmal fuer die Familie Ullmann (at the Domo): two concrete slabs, one light and one dark, on a dark base, with a narrow gap."""
    light = M('ul_light', '#b2aea4', 0.9)
    dark = M('ul_dark', '#44484b', 0.8)
    edge = M('ul_edge', '#9c9c96', 0.9)
    base = M('ul_base', '#38393b', 0.85)
    pad('ul', 7, 5, '#8b8a85', cy=0.0)
    for hx in (-3.5, 3.5):
        blob(f'hedge{hx}', (hx, 0.2, 0.5), (0.62, 0.62, 0.55), M('ul_hedge', '#35602e', 0.95), amp=0.12, seed=hx, sub=2, flat=0.9)
    slab_poly('base', [(-2.8, -1.4), (2.8, -1.4), (2.8, 1.4), (-2.8, 1.4)], 0, 0.1, M('ul_base', '#7c7c78', 0.9))
    box('gold', -0.2, -1.4, 0.1, 0.25, 1.4, 0.115, M('ul_gold', '#c9a23a', 0.4, 0.6))
    box('sl', -2.05, -0.3, 0.1, -0.2, 0.3, 1.9, light)
    box('sl_e', -2.05, 0.3, 0.1, -1.9, 0.4, 2.0, edge)
    box('sd', 0.25, -0.25, 0.1, 2.1, 0.25, 2.0, dark)
    box('sd_e', 2.1, -0.25, 0.1, 2.25, 0.3, 2.1, edge)
    return [((0.0, -6.0, 2.0), (0, 0, 1.1)), ((5.0, 4.0, 2.4), (0, 0, 1.1))]


def flamingo():
    """Erich Glauer, "Flamingo und Pelikan" (Klostersee): two bronze-green birds on a boulder. Origin at the water line, the boulder is mostly dry."""
    br = M('fl_bronze', '#3e6b5c', 0.55, 0.35)
    rock = M('fl_rock', '#6b675d', 0.95)
    slab_poly('slab', [(-0.8, -0.6), (0.75, -0.62), (0.8, 0.6), (-0.75, 0.62)], -0.4, 0.12, rock)
    T = 0.12
    # pelican in front: upright pear-shaped body, neck curling up, long beak resting down the chest
    blob('pe_body', (0.0, -0.1, T + 0.45), (0.3, 0.27, 0.46), br, amp=0.04, sub=2)
    blob('pe_wing', (-0.1, -0.1, T + 0.5), (0.22, 0.3, 0.36), br, amp=0.04, sub=1)
    limb('pe_neck', (-0.08, -0.1, T + 0.8), (0.0, -0.1, T + 1.08), 0.11, 0.08, br, 8)
    blob('pe_head', (0.05, -0.1, T + 1.12), (0.12, 0.09, 0.1), br, amp=0.0, sub=1)
    limb('pe_beak', (0.12, -0.1, T + 1.08), (0.3, -0.1, T + 0.5), 0.07, 0.03, br, 6)
    # flamingo behind: thin legs, small body with two raised fanned wings, very long neck, hooked beak
    for k, dy in enumerate((0.1, 0.22)):
        limb(f'fl_leg{k}', (-0.15 + 0.06 * k, dy, T), (-0.12, 0.16, T + 1.25), 0.035, 0.03, br, 6)
    blob('fl_body', (-0.08, 0.16, T + 1.35), (0.24, 0.15, 0.17), br, amp=0.03, sub=1)
    for k, dy in enumerate((0.03, 0.29)):
        blob(f'fl_wing{k}', (-0.25, -0.12 + 0.56 * k, T + 1.6), (0.3, 0.16, 0.3), br, amp=0.15, seed=float(k), sub=1)
    limb('fl_neck0', (0.08, 0.16, T + 1.4), (0.12, 0.16, T + 2.0), 0.065, 0.055, br, 8)
    limb('fl_neck1', (0.12, 0.16, T + 2.0), (0.1, 0.16, T + 2.55), 0.055, 0.05, br, 8)
    blob('fl_head', (0.13, 0.16, T + 2.6), (0.1, 0.07, 0.07), br, amp=0.0, sub=1)
    limb('fl_beak', (0.2, 0.16, T + 2.6), (0.33, 0.16, T + 2.5), 0.05, 0.02, br, 5)
    return [((4.0, -5.0, 2.5), (0, 0, 1.4)), ((-4.0, 4.0, 2.5), (0, 0, 1.4))]


def neun_stelen():
    """Linde Wallner, "Neun Stelen fuer neun Musen" (Bauerngarten, Stiftstrasse 2): nine painted ceramic columns of different heights, pale with blue streaks and broken red tops, on a rusty steel plate in the gravel."""
    rust = M('ns_rust', '#5a3018', 0.9)
    cols = ['#e3e0d6', '#b9cfd0', '#ddd8cc', '#a6c3c6', '#e8e4da']
    red = M('ns_red', '#a81c1c', 0.8)
    pad('ns', 3.6, 3.6, '#8c877b')
    box('plate', -1.05, -0.95, 0.0, 1.05, 0.95, 0.07, rust)
    for fx in [-2.2 + 0.35 * k for k in range(13)]:
        box(f'fence{fx}', fx, 1.9, 0.0, fx + 0.2, 1.95, 0.9, M('ns_fence', '#7a6244', 0.9))
    spots = [(-0.55, -0.45, 1.95), (-0.2, -0.55, 1.5), (-0.5, -0.05, 1.7),
             (0.15, -0.35, 1.9), (0.45, -0.5, 1.3), (0.3, 0.05, 2.1),
             (-0.35, 0.45, 1.45), (0.25, 0.5, 2.0), (0.55, 0.4, 1.65)]
    blue = M('ns_blue', '#4f93a6', 0.8)
    for i, (x, y, h) in enumerate(spots):
        m = M(f'ns_c{i % 5}', cols[i % 5], 0.85)
        w, z0, tw = 0.23, 0.07, 0.03
        box(f'st{i}', x - w / 2, y - w / 2, z0, x + w / 2, y + w / 2, z0 + h - 0.3, m)
        box(f'red{i}', x - w / 2 + tw, y - w / 2 + tw, z0 + h - 0.3, x + w / 2 - tw, y + w / 2 - tw, z0 + h - 0.02, red)
        for k, (ax, ay, bx, by) in enumerate(((-1, -1, 1, -1 + 2 * tw / w), (-1, 1 - 2 * tw / w, 1, 1), (-1, -1, -1 + 2 * tw / w, 1), (1 - 2 * tw / w, -1, 1, 1))):
            top = z0 + h - 0.3 + (0.12, 0.3, 0.22, 0.05)[(i + k) % 4] + 0.04
            box(f'rim{i}_{k}', x + ax * w / 2, y + ay * w / 2, z0 + h - 0.3, x + bx * w / 2, y + by * w / 2, top, m)
        box(f'blue{i}', x - w / 2 - 0.005, y - w / 2 + 0.05, z0 + 0.2 + 0.2 * (i % 3), x - w / 2 + 0.01, y - w / 2 + 0.11, z0 + h * 0.75, blue)
        box(f'blue2{i}', x - w / 2 + 0.04, y - w / 2 - 0.005, z0 + 0.1 + 0.15 * (i % 2), x + 0.02, y - w / 2 + 0.01, z0 + h * 0.6, blue)
    return [((2.6, -3.4, 2.0), (0, 0, 1.2)), ((-3.4, 2.4, 1.8), (0, 0, 1.2))]


def putti():
    """Two sandstone putti with a sheaf of wheat (Calwer Strasse 36 pavilion): a standing boy in drapery pats a kneeling child, on a stone plinth with a setts border."""
    sand = M('pu_sand', '#c4ad78', 0.95)
    setts = M('pu_setts', '#8c8f8a', 0.95)
    pass
    slab_poly('border', [(-0.95, -0.7), (0.95, -0.7), (0.95, 0.7), (-0.95, 0.7)], 0.05, 0.08, setts)
    box('plinth', -0.6, -0.45, 0.04, 0.6, 0.45, 0.2, M('pu_plinth', '#8d8b84', 0.95))
    z0 = 0.2
    A = dict(pelvis=(0.2, 0.0, z0 + 0.5), chest=(0.2, 0.0, z0 + 0.8), neck=(0.2, 0.0, z0 + 0.9), head=(0.18, -0.02, z0 + 1.0),
             shL=(0.08, 0, z0 + 0.84), shR=(0.32, 0, z0 + 0.84), elL=(-0.08, -0.05, z0 + 0.8), haL=(-0.22, -0.08, z0 + 0.72),
             elR=(0.4, 0.02, z0 + 0.62), haR=(0.44, 0.05, z0 + 0.42),
             hipL=(0.14, 0, z0 + 0.5), hipR=(0.27, 0, z0 + 0.5), knL=(0.12, -0.04, z0 + 0.26), knR=(0.3, 0.0, z0 + 0.26), ftL=(0.12, -0.02, z0 + 0.03), ftR=(0.3, 0.0, z0 + 0.03))
    figure('boy', A, sand, None, 1.35)
    Bq = dict(pelvis=(-0.3, 0.05, z0 + 0.25), chest=(-0.3, -0.08, z0 + 0.5), neck=(-0.3, -0.1, z0 + 0.6), head=(-0.28, -0.12, z0 + 0.7),
              shL=(-0.4, -0.08, z0 + 0.55), shR=(-0.2, -0.08, z0 + 0.55), elL=(-0.46, -0.2, z0 + 0.38), haL=(-0.3, -0.28, z0 + 0.38),
              elR=(-0.12, -0.2, z0 + 0.38), haR=(-0.2, -0.28, z0 + 0.4),
              hipL=(-0.35, 0.05, z0 + 0.25), hipR=(-0.25, 0.05, z0 + 0.25), knL=(-0.4, -0.2, z0 + 0.12), knR=(-0.22, -0.18, z0 + 0.12), ftL=(-0.45, 0.1, z0 + 0.03), ftR=(-0.15, 0.1, z0 + 0.03))
    figure('kid', Bq, sand, None, 1.2)
    blob('sheaf', (-0.24, -0.32, z0 + 0.42), (0.24, 0.12, 0.12), M('pu_sheaf', '#b59a5c', 0.95), amp=0.25, sub=1)
    return [((1.8, -2.8, 1.5), (0, 0, 0.8)), ((-2.5, 1.8, 1.3), (0, 0, 0.7))]


WORKS = dict(neun_stelen=neun_stelen, putti=putti, meteorit=meteorit, brunnenszene=brunnenszene, harlekin=harlekin, speakers_corner=speakers_corner, cuborama=cuborama,
             dorf=dorf, martin=martin, grosser_bug=grosser_bug, ballspieler=ballspieler, ullmann=ullmann, flamingo=flamingo)

if __name__ == '__main__':
    only = [a[5:].split(',') for a in sys.argv if a.startswith('only=')]
    only = only[0] if only else list(WORKS)
    for name in only:
        reset()
        views = WORKS[name]()
        finish(name, views, only, 'nopreview' in sys.argv)
