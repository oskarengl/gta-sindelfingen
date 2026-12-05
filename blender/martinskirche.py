"""Martinskirche Sindelfingen (consecrated 1083): Romanesque basilica of sandstone ashlar, three apses to the east,
campanile on the south side of the east end with two arcaded belfry storeys, a red clock and a low slate pyramid.
Plan and heights from the LGL LoD2 model (ref/martinskirche_lod2.obj); details from Commons photos (viewed, not saved).

Run: blender --background --factory-startup --python-exit-code 1 --python blender/martinskirche.py [-- nopreview]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

reset()
B = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- materials
sand = material('sandstone', tex_rubble('sandstone', ['#c4b596', '#b6a789', '#cdbfa1', '#ab9d82', '#c0af8f', '#a09480', '#b9ab90'], '#cfc5ae', metres=4), metres=4)
dress = material('dressed', tex_flat('dressed', '#cbc0a6', 0.05), metres=2)
roofm = material('roof_tiles', tex_tiles('roof_dark', '#5b4c45'), rough=0.8, metres=4)
slate = material('slate', tex_tiles('slate', '#4a5058', row=0.22, col=0.3), rough=0.6, metres=3)
glass = material('glass', color='#2f3a44', rough=0.15, metal=0.3)
louvre = material('louvre', color='#3a3029', rough=0.9)
wood = material('door', color='#4a3222', rough=0.8)
red = material('clock_face', color='#b5432c', rough=0.6)
blue = material('clock_ring', color='#2b4f9b', rough=0.5)
gold = material('gold', color='#e0bb52', rough=0.3, metal=0.9)

# ---------------------------------------------------------------- plan (Blender x east, y north, z up; origin LGL centre)
X0, X1 = -34.4, 1.0            # nave + aisles, west front to the start of the apses
NS, NN = -6.0, 2.0             # nave walls (ridge on the LoD2 at y = -2)
AS, AN = -9.8, 7.0             # outer aisle walls
AISLE_E, CLER, RIDGE = 9.4, 13.6, 17.2

nave = box('nave', X0, NS, 0, X1, NN, CLER, sand)
aisle_s = box('aisle_s', X0, AS, 0, X1, NS + 0.01, AISLE_E, sand)
aisle_n = box('aisle_n', X0, NN - 0.01, 0, X1, AN, AISLE_E, sand)
gable_fill('nave_gable', X0, X1, NS, NN, CLER, RIDGE - 0.15, sand)
gable_roof('nave_roof', X0, X1, NS, NN, CLER, RIDGE, roofm, over=0.5, end_over=0.25)
shed_roof('aisle_s_roof', X0, X1, AS, NS, AISLE_E, CLER - 2.6, roofm)
shed_roof('aisle_n_roof', X0, X1, AN, NN, AISLE_E, CLER - 2.6, roofm)

# three apses: main apse on the nave axis, small ones on the aisles
part_cyl('apse', X1 - 0.05, -2.0, 4.0, 0, CLER - 1.2, sand)
part_cone('apse_roof', X1 - 0.05, -2.0, 4.0, CLER - 1.2, CLER + 1.3, slate)
for y, r in ((-7.9, 1.75), (4.5, 2.2)):
    part_cyl('apse_side', X1 - 0.05, y, r, 0, AISLE_E - 2.2, sand)
    part_cone('apse_side_roof', X1 - 0.05, y, r, AISLE_E - 2.2, AISLE_E - 1.0, slate)

# north annex (sacristy) and plinth
box('annex', -7.4, AN - 0.05, 0, 0.4, 15.6, 8.4, sand)
gable_roof('annex_roof', -7.4, 0.4, AN, 15.6, 8.4, 11.4, roofm, axis='y', over=0.35, end_over=0.25)
gable_fill('annex_gable', -7.4, 0.4, AN, 15.6, 8.4, 11.3, sand, axis='y')
box('plinth', X0 - 0.12, AS - 0.12, 0, X1, AN + 0.12, 0.6, dress)

# ---------------------------------------------------------------- tower (south of the east end)
TX0, TX1, TY0, TY1, TTOP = -6.2, 1.2, -16.8, -8.7, 31.0
tower = box('tower', TX0, TY0, 0, TX1, TY1, TTOP, sand)
for z in (25.6, TTOP - 0.05):
    box('tower_ledge', TX0 - 0.18, TY0 - 0.18, z - 0.22, TX1 + 0.18, TY1 + 0.18, z, dress)
SP = 39.6   # steep slate spire (tower 42 m with the cross)
pyramid('spire', (TX0 + TX1) / 2, (TY0 + TY1) / 2, max(TX1 - TX0, TY1 - TY0) + 0.7, TTOP, SP, slate)
cx, cy = (TX0 + TX1) / 2, (TY0 + TY1) / 2
for (gx, gy, ax) in ((cx, TY0 - 0.2, 'x'), (cx, TY1 + 0.2, 'x'), (TX0 - 0.2, cy, 'y'), (TX1 + 0.2, cy, 'y')):   # small gables at the spire foot
    if ax == 'x': gable_roof('spire_gable', gx - 1.1, gx + 1.1, gy - 1.6, gy + 1.6, TTOP + 0.1, TTOP + 2.0, slate, axis='y', over=0.15, end_over=0.0); gable_fill('spire_gf', gx - 1.0, gx + 1.0, gy - 1.5, gy + 1.5, TTOP, TTOP + 1.8, sand, axis='y')
    else: gable_roof('spire_gable', gx - 1.6, gx + 1.6, gy - 1.1, gy + 1.1, TTOP + 0.1, TTOP + 2.0, slate, axis='x', over=0.15, end_over=0.0); gable_fill('spire_gf', gx - 1.5, gx + 1.5, gy - 1.0, gy + 1.0, TTOP, TTOP + 1.8, sand, axis='x')
sphere('ball', (cx, cy, SP + 0.3), 0.32, gold)
box('cross_v', cx - 0.05, cy - 0.05, SP + 0.5, cx + 0.05, cy + 0.05, SP + 2.2, gold)
box('cross_h', cx - 0.45, cy - 0.05, SP + 1.45, cx + 0.45, cy + 0.05, SP + 1.55, gold)

# ---------------------------------------------------------------- openings
walls = {
    'nave_S': Wall((X0, NS, 0), (1, 0, 0), (0, -1, 0)), 'nave_N': Wall((X1, NN, 0), (-1, 0, 0), (0, 1, 0)),
    'aisle_S': Wall((X0, AS, 0), (1, 0, 0), (0, -1, 0)), 'aisle_N': Wall((X1, AN, 0), (-1, 0, 0), (0, 1, 0)),
    'west': Wall((X0, AN, 0), (0, -1, 0), (-1, 0, 0)),
}
op = Openings(nave, glass, dress)
L = X1 - X0
for k in range(8):   # clerestory
    u = 2.2 + k * (L - 4.4) / 7
    op.add(walls['nave_S'], u, 11.2, arch_outline(0.8, 1.7)); op.add(walls['nave_N'], L - u, 11.2, arch_outline(0.8, 1.7))
op.add(walls['west'], AN - NN + 4.0, 9.8, arch_outline(1.0, 2.2))           # west gable window
op.apply('nave_op')
for nm, ob, wall in (('as', aisle_s, 'aisle_S'), ('an', aisle_n, 'aisle_N')):
    o = Openings(ob, glass, dress)
    for k in range(7):
        u = 2.4 + k * 4.4
        if nm == 'as' and u > L - 8.5: continue      # tower stands against the east end of the south aisle
        o.add(walls[wall], u if nm == 'as' else L - u, 2.6, arch_outline(1.3, 2.9))
    o.apply(nm + '_op')
sp = Openings(aisle_s, wood, dress); sp.add(walls['aisle_S'], 9.0, 0.6, arch_outline(1.9, 3.3), inset=0.6, surround=0.28); sp.apply('south_portal')
# west portal: recessed round-arched door in the nave front
wp = Openings(nave, wood, dress); wp.add(walls['west'], AN - NN + 4.0, 0.6, arch_outline(2.2, 3.8), inset=0.7, surround=0.35); wp.apply('west_portal')

# tower: belfry arcades (5 openings upper, 4 lower) on all faces, small slit windows below, clock
tw = {
    'S': Wall((TX0, TY0, 0), (1, 0, 0), (0, -1, 0)), 'N': Wall((TX1, TY1, 0), (-1, 0, 0), (0, 1, 0)),
    'E': Wall((TX1, TY0, 0), (0, 1, 0), (1, 0, 0)), 'W': Wall((TX0, TY1, 0), (0, -1, 0), (-1, 0, 0)),
}
to = Openings(tower, louvre, dress)
for f, w in tw.items():
    Lw = TX1 - TX0 if f in 'SN' else TY1 - TY0
    for n, z, h, wd in ((5, 27.1, 2.7, 0.7),):
        span = Lw - 1.8
        for k in range(n):
            to.add(w, 0.9 + span * (k + 0.5) / n, z, arch_outline(wd, h), inset=0.5, surround=0.1, proj=0.05)
    if f != 'N':
        for z in (8.0, 13.0, 18.0): to.add(w, Lw / 2, z, arch_outline(0.28, 1.0), inset=0.4, surround=0.08)
to.apply('tower_op')
for f, w in tw.items():
    if f == 'N': continue
    Lw = TX1 - TX0 if f in 'SN' else TY1 - TY0
    c = w.p(Lw / 2, 23.4, 0.06)
    cylinder_y('clock_ring', tuple(c), 1.15, 0.1, blue, axis=tuple(w.n))
    cylinder_y('clock_face', tuple(w.p(Lw / 2, 23.4, 0.12)), 1.0, 0.04, red, axis=tuple(w.n))
    for ang, ln in ((60, 0.75), (-30, 0.55)):
        a = math.radians(ang); d = w.u * math.cos(a) + Vector((0, 0, 1)) * math.sin(a)
        p0 = w.p(Lw / 2, 23.4, 0.16); p1 = p0 + d * ln
        bm = bmesh.new(); s = w.n.cross(d).normalized() * 0.05
        vs = [bm.verts.new(p) for p in (p0 - s, p1 - s, p1 + s, p0 + s)]; bm.faces.new(vs)
        obj_from_bm('clock_hand', bm, gold)

# pilaster strips (Lisenen) between the aisle windows and on the main apse
for k in range(8):
    x = X0 + 0.2 + k * 4.4
    if x < X1 - 0.5: box('lisene_n', x - 0.25, AN, 0.6, x + 0.25, AN + 0.12, AISLE_E - 0.1, dress)
    if x < TX0 - 0.3: box('lisene_s', x - 0.25, AS - 0.12, 0.6, x + 0.25, AS, AISLE_E - 0.1, dress)
for ang in (-60, -20, 20, 60):
    a = math.radians(ang); px, py = X1 - 0.05 + 4.0 * math.cos(a), -2.0 + 4.0 * math.sin(a)
    ob = box('apse_lisene', -0.22, -0.08, 0.6, 0.22, 0.08, CLER - 1.3, dress); ob.location = (px, py, 0); ob.rotation_euler = (0, 0, a + math.pi / 2)
part_cyl('apse_frieze', X1 - 0.05, -2.0, 4.14, CLER - 1.65, CLER - 1.25, dress)

# ---------------------------------------------------------------- export + preview
out = os.path.join(ROOT, 'assets', 'landmarks', 'martinskirche.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([
        (os.path.join(P, 'martin_se.png'), (42, -60, 16), (-12, -4, 15), 28),
        (os.path.join(P, 'martin_nw.png'), (-72, 40, 18), (-14, -2, 10), 32),
        (os.path.join(P, 'martin_sw.png'), (-60, -48, 6), (-14, -6, 12), 28),
    ])
