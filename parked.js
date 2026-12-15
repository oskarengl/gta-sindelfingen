// Parked cars along the streets (realism item 2, 2026-12-14). Street View shows cars parked along almost every street in
// Sindelfingen; the game had none outside the car dealer and the Tiefgarage.
//   data:      city/street_parking.json from helper scripts/parking.js (OSM parking:left/right/both = lane, street_side,
//              half_on_kerb, on_kerb, no ... + orientation). Untagged residential / living streets get a default (cars
//              along the kerb on both sides, in runs, fewer on the left).
//   placement: slots along each way, kept clear of junctions, crossings, traffic lights, bus stops, other roads,
//              buildings, walls, trees and posts (the city's collision grid), steep ground and bridges.
//   looks:     four procedural low-poly bodies (hatchback, saloon/estate, SUV, van) at real sizes, paint from the German
//              colour mix (mostly grey, black, white, silver), glass that is darker below and reflects the sky above,
//              wheels, lights, plates, a soft contact shadow. Near the camera one InstancedMesh per body, far away a
//              two-box stand-in, beyond the haze nothing.
//   game:      every car is two collision circles; take(x, z) lets the player steal the nearest one; laneRoom() tells AI
//              traffic how far from the centre line the parked cars start, so it steers past them.
import * as THREE from 'three';

const STYLES = {      // L length, W width, H roof height, c ground clearance, r wheel radius, wb wheelbase, belt (beltline), shape keys
  hatch:  { L: 4.10, W: 1.78, H: 1.47, c: 0.17, r: 0.33, wb: 2.62, belt: 0.95, hood: 0.95, tail: 0.22, ws: 0.85, rw: 0.30, roofEnd: 0.55 },
  saloon: { L: 4.72, W: 1.82, H: 1.44, c: 0.16, r: 0.34, wb: 2.85, belt: 0.92, hood: 1.15, tail: 0.95, ws: 0.80, rw: 0.30, roofEnd: 0.50, estate: true },
  suv:    { L: 4.55, W: 1.88, H: 1.66, c: 0.22, r: 0.38, wb: 2.70, belt: 1.08, hood: 1.05, tail: 0.28, ws: 0.75, rw: 0.22, roofEnd: 0.55 },
  van:    { L: 4.95, W: 1.92, H: 1.95, c: 0.20, r: 0.36, wb: 3.00, belt: 1.05, hood: 0.85, tail: 0.10, ws: 0.8, rw: 0.05, roofEnd: 0.15 },
};
const STYLE_KEYS = ['hatch', 'hatch', 'hatch', 'saloon', 'saloon', 'saloon', 'suv', 'suv', 'van'];
// German new-car colour shares (KBA, roughly): grey ~30 %, black ~25 %, white ~20 %, silver ~10 %, blue ~8 %, red ~5 %, other
const PAINTS = [
  ['#6e7378', 9], ['#55595e', 8], ['#8a8f94', 6], ['#3d4146', 6],       // greys
  ['#121315', 15], ['#1d1f22', 10], ['#2a2d31', 4],                                      // black
  ['#e9eaea', 7], ['#f4f4f1', 3],                                      // white
  ['#b5b9bc', 6], ['#a3a7aa', 4],                                       // silver
  ['#22385e', 5], ['#2f4f7a', 4], ['#1a2a44', 3], ['#4d6a8a', 2],                       // blues
  ['#8a1d1d', 4], ['#a52a22', 2], ['#5a1a22', 2],                                       // reds
  ['#3c4a3a', 2], ['#6b5a45', 1], ['#c9b48a', 1], ['#8c7f6a', 1],                       // green, brown, beige
];
const PAINT_SUM = PAINTS.reduce((s, p) => s + p[1], 0);

// ---------------------------------------------------------------- geometry accumulator: position, colour, paint mask
class G {
  constructor() { this.p = []; this.c = []; this.m = []; }
  tri(a, b, c, col, pm = 0) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.c.push(col[0], col[1], col[2]); this.m.push(pm); } }
  quad(a, b, c, d, col, pm = 0) { this.tri(a, b, c, col, pm); this.tri(a, c, d, col, pm); }
  quadG(a, b, c, d, cb, ct, pm = 2) {   // vertical gradient: a, b bottom colour cb; c, d top colour ct
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (const col of [cb, cb, ct, cb, ct, ct]) { this.c.push(col[0], col[1], col[2]); this.m.push(pm); } }
  box(x0, y0, z0, x1, y1, z1, col, pm = 0) {
    const P = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
    this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), col, pm); this.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), col, pm);
    this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), col, pm); this.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), col, pm);
    this.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), col, pm); this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), col, pm);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('pm', new THREE.Float32BufferAttribute(this.m, 1));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const WHITE = [1, 1, 1], BLACK = lin('#151617'), TRIM = lin('#26282b'), TYRE = lin('#101011'), RIM = lin('#6f7479'), GLASS_LO = lin('#07090b'), GLASS_HI = lin('#1c232a'),
  HEAD = lin('#d9dde0'), TAIL = lin('#8e1414'), PLATE = lin('#e8e8e2'), GRILLE = lin('#1b1c1e');

// one car body, length along +z (front at +z), ground at y = 0, centred
function carGeo(S) {
  const g = new G(), hw = S.W / 2, zr = -S.L / 2, zf = S.L / 2, yb = S.c, ych = 0.11;
  // lower body: side profile = top line y(z) from the rear to the front (bumper, boot/tail, belt, bonnet, nose)
  const top = [[zr, S.belt - 0.18], [zr + 0.08, S.belt - 0.02], [zr + S.tail, S.belt], [zf - S.hood, S.belt], [zf - 0.12, S.belt - 0.12], [zf, S.belt - 0.25]];
  const nose = 0.06;          // the nose and tail are drawn slightly narrower (rounded corners in plan)
  const X = (z, side) => side * (hw - ((z <= zr + 0.01 || z >= zf - 0.01) ? nose : 0));
  for (let i = 0; i < top.length - 1; i++) {
    const [z0, t0] = top[i], [z1, t1] = top[i + 1];
    for (const s of [-1, 1]) {
      const a = [X(z0, s), yb, z0], b = [X(z1, s), yb, z1], c = [X(z1, s), t1 - ych, z1], d = [X(z0, s), t0 - ych, z0];
      if (s > 0) g.quad(a, b, c, d, WHITE, 1); else g.quad(b, a, d, c, WHITE, 1);
      const e = [X(z0, s) - s * ych, t0, z0], f = [X(z1, s) - s * ych, t1, z1];        // chamfer to the top
      if (s > 0) g.quad(d, c, f, e, WHITE, 1); else g.quad(c, d, e, f, WHITE, 1);
    }
    g.quad([X(z0, -1) + ych, t0, z0], [X(z0, 1) - ych, t0, z0], [X(z1, 1) - ych, t1, z1], [X(z1, -1) + ych, t1, z1], WHITE, 1);   // top
  }
  g.quad([-hw, yb, zr], [hw, yb, zr], [hw, yb, zf], [-hw, yb, zf], BLACK);              // underside
  // end caps (painted), with bumpers, lights and plates on top of them
  const cap = (z, t, dir) => { const xs = hw - nose; const a = [-xs, yb, z], b = [xs, yb, z], c = [xs, t - ych, z], d = [-xs, t - ych, z], e = [xs - ych, t, z], f = [-xs + ych, t, z];
    if (dir > 0) { g.quad(a, b, c, d, WHITE, 1); g.quad(d, c, e, f, WHITE, 1); } else { g.quad(b, a, d, c, WHITE, 1); g.quad(c, d, f, e, WHITE, 1); } };
  cap(zf, top[top.length - 1][1], 1); cap(zr, top[0][1], -1);
  const zfo = zf + 0.012, zro = zr - 0.012, bumpTop = yb + 0.28;
  g.quad([-hw + 0.08, yb, zfo], [hw - 0.08, yb, zfo], [hw - 0.08, bumpTop - 0.12, zfo], [-hw + 0.08, bumpTop - 0.12, zfo], TRIM);          // front lower bumper
  g.quad([hw - 0.08, yb, zro], [-hw + 0.08, yb, zro], [-hw + 0.08, bumpTop - 0.14, zro], [hw - 0.08, bumpTop - 0.14, zro], TRIM);
  const hy = top[top.length - 1][1] - 0.2;
  for (const s of [-1, 1]) {
    const x0 = s * (hw - 0.14), x1 = s * (hw - 0.48), q = s > 0 ? [x1, x0] : [x0, x1];
    g.quad([q[0], hy - 0.09, zfo], [q[1], hy - 0.09, zfo], [q[1], hy + 0.03, zfo], [q[0], hy + 0.03, zfo], HEAD);                 // headlights
    const ty = top[0][1] - 0.2; const r = s > 0 ? [x0, x1] : [x1, x0];
    g.quad([r[0], ty - 0.1, zro], [r[1], ty - 0.1, zro], [r[1], ty + 0.05, zro], [r[0], ty + 0.05, zro], TAIL);                    // tail lights
  }
  g.quad([-0.38, hy - 0.2, zfo], [0.38, hy - 0.2, zfo], [0.38, hy - 0.05, zfo], [-0.38, hy - 0.05, zfo], GRILLE);
  g.quad([-0.26, bumpTop - 0.1, zfo + 0.002], [0.26, bumpTop - 0.1, zfo + 0.002], [0.26, bumpTop + 0.01, zfo + 0.002], [-0.26, bumpTop + 0.01, zfo + 0.002], PLATE);
  g.quad([0.26, bumpTop - 0.06, zro - 0.002], [-0.26, bumpTop - 0.06, zro - 0.002], [-0.26, bumpTop + 0.05, zro - 0.002], [0.26, bumpTop + 0.05, zro - 0.002], PLATE);
  // greenhouse: windscreen, roof, rear window, side windows (glass darker below, sky-lit above), roof painted
  const yB = S.belt, yR = S.H, wb = hw - 0.07, wt = hw - 0.2;
  const zA = zf - S.hood, zB = zA - S.ws, zD = zr + S.tail, zC = zD + (S.estate ? 0.12 : S.roofEnd) + (S.rw);
  const zCr = S.estate ? zD + 0.1 : zC;
  const pb = 0.1, pt = 0.08;                                                                                // pillar widths at the bottom and top
  g.quadG([wb - pb, yB, zA], [-wb + pb, yB, zA], [-wt + pt, yR, zB], [wt - pt, yR, zB], GLASS_LO, GLASS_HI);  // windscreen
  for (const s of [-1, 1]) { const A = [[s * wb, yB, zA], [s * (wb - pb), yB, zA], [s * (wt - pt), yR, zB], [s * wt, yR, zB]]; if (s > 0) g.quad(A[0], A[1], A[2], A[3], WHITE, 1); else g.quad(A[1], A[0], A[3], A[2], WHITE, 1); }   // A pillars
  g.quad([-wt, yR, zB], [-wt, yR, zCr], [wt, yR, zCr], [wt, yR, zB], WHITE, 1);                             // roof
  g.quadG([-wb + pb, yB, zD], [wb - pb, yB, zD], [wt - pt, yR - 0.02, zCr], [-wt + pt, yR - 0.02, zCr], GLASS_LO, GLASS_HI);    // rear window / tailgate
  for (const s of [-1, 1]) { const C = [[s * wb, yB, zD], [s * (wb - pb), yB, zD], [s * (wt - pt), yR - 0.02, zCr], [s * wt, yR - 0.02, zCr]]; if (s > 0) g.quad(C[1], C[0], C[3], C[2], WHITE, 1); else g.quad(C[0], C[1], C[2], C[3], WHITE, 1); }   // C / D pillars
  for (const s of [-1, 1]) {
    const pts = [[s * wb, yB, zD], [s * wb, yB, zA], [s * wt, yR, zB], [s * wt, yR, zCr]];
    if (s > 0) g.quadG(pts[1], pts[0], pts[3], pts[2], GLASS_LO, GLASS_HI); else g.quadG(pts[0], pts[1], pts[2], pts[3], GLASS_LO, GLASS_HI);
    // B pillar and a dark sill strip under the windows
    const zm = (zA + zD) / 2 + 0.15, k = 0.002 * s;
    const pb = [[s * wb + k, yB, zm - 0.05], [s * wb + k, yB, zm + 0.05], [s * wt + k, yR, zm + 0.05 - (zA - zB) * 0.25], [s * wt + k, yR, zm - 0.05 - (zA - zB) * 0.25]];
    if (s > 0) g.quad(pb[1], pb[0], pb[3], pb[2], TRIM); else g.quad(pb[0], pb[1], pb[2], pb[3], TRIM);
    const mx = s * (hw + 0.1), mz = zA - 0.05;                                                              // mirrors
    g.box(Math.min(s * (hw - 0.02), mx), yB + 0.02, mz - 0.1, Math.max(s * (hw - 0.02), mx), yB + 0.15, mz + 0.04, WHITE, 1);
    // side cladding / sill
    const xs = s * (hw + 0.004);
    const sl = [[xs, yb, zr + 0.25], [xs, yb, zf - 0.25], [xs, yb + 0.09, zf - 0.25], [xs, yb + 0.09, zr + 0.25]];
    if (s > 0) g.quad(sl[0], sl[1], sl[2], sl[3], TRIM); else g.quad(sl[1], sl[0], sl[3], sl[2], TRIM);
  }
  // wheels: tyre cylinder + rim disc, slightly inside the body line
  for (const cz of [S.wb / 2, -S.wb / 2]) for (const s of [-1, 1]) {
    const N = 12, x0 = s * (hw - 0.22), x1 = s * (hw + 0.015), cy = S.r;   // the tyre's outer face just outside the body line, so it shows in front of the dark arch
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
      const p = (x, a) => [x, cy + Math.sin(a) * S.r, cz + Math.cos(a) * S.r];
      if (s > 0) g.quad(p(x0, a0), p(x0, a1), p(x1, a1), p(x1, a0), TYRE); else g.quad(p(x1, a0), p(x1, a1), p(x0, a1), p(x0, a0), TYRE);
      const q = (a) => [x1 + s * 0.002, cy + Math.sin(a) * S.r * 0.55, cz + Math.cos(a) * S.r * 0.55];
      if (s > 0) g.tri([x1 + 0.002, cy, cz], q(a1), q(a0), RIM); else g.tri([x1 - 0.002, cy, cz], q(a0), q(a1), RIM);
      const t = (a) => [x1, cy + Math.sin(a) * S.r, cz + Math.cos(a) * S.r];
      if (s > 0) g.quad(q(a0), q(a1), t(a1), t(a0), TYRE); else g.quad(q(a1), q(a0), t(a0), t(a1), TYRE);
    }
    // dark wheel arch above the tyre
    // a round arch cut-out: dark half disc around the tyre (radius 1.22 r), down to the sill
    const xa = s * (hw + 0.003), R = S.r * 1.22, M = 10;
    for (let k = 0; k < M; k++) {
      const a0 = k / M * Math.PI, a1 = (k + 1) / M * Math.PI;
      const p0 = [xa, cy + Math.sin(a0) * R, cz + Math.cos(a0) * R], p1 = [xa, cy + Math.sin(a1) * R, cz + Math.cos(a1) * R], c0 = [xa, yb, cz + Math.cos(a0) * R], c1 = [xa, yb, cz + Math.cos(a1) * R];
      if (s > 0) g.quad(c0, c1, p1, p0, BLACK); else g.quad(c1, c0, p0, p1, BLACK);
    }
  }
  return g.geo();
}
function farGeo() {   // two boxes, painted body + dark cabin; scaled per instance to the style's size
  const g = new G();
  g.box(-0.5, 0.12, -0.5, 0.5, 0.62, 0.5, WHITE, 1);
  g.box(-0.43, 0.62, -0.3, 0.43, 1.0, 0.28, GLASS_LO);
  g.box(-0.42, 0.99, -0.29, 0.42, 1.0, 0.27, WHITE, 1);
  return g.geo();
}
function carMaterial(envMap) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, envMap, envMapIntensity: 0.7, clearcoat: 0.7, clearcoatRoughness: 0.12, side: THREE.DoubleSide });   // the bodies are not wound consistently: both sides, normals flipped per face by three
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float pm;\nvarying float vPm;')
      .replace('#include <color_vertex>', `vPm = pm;
#if defined( USE_COLOR_ALPHA )
  vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
  vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
  vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor.xyz = mix(vColor.xyz, vColor.xyz * instanceColor.xyz, step(0.5, pm) * step(pm, 1.5));
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPm;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat gls = step(1.5, vPm), pnt = step(0.5, vPm) * (1.0 - gls);\nroughnessFactor = mix(mix(0.78, 0.3, pnt), 0.06, gls);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.04, 0.3, pnt) * (1.0 - gls);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= pnt;   // lacquer on the paint only')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n// glass: Fresnel sky reflection, strong at grazing angles (side windows seen along the street)\nif (gls > 0.5) { float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0); reflectedLight.indirectSpecular *= 1.0 + 2.5 * fr; }');
  };
  m.customProgramCacheKey = () => 'parkedcar3';
  return m;
}
function shadowTex() {
  const N = 64, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(N / 2, N / 2, 4, N / 2, N / 2, N / 2); gr.addColorStop(0, 'rgba(0,0,0,0.8)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- placement
export function buildParked(env) {
  const { scene, CITY, data, terrH, collide, addCircle, circles, envMap, camera } = env;
  const t0 = performance.now();
  let seed = 1234567; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const vnoise = (s) => { const i = Math.floor(s), f = s - i, h = (k) => { let x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; const u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
  // keep-clear points: junctions (vertices shared by 2+ drivable ways with 3+ arms, or way ends that touch another way),
  // crossings, traffic lights, bus stops
  const CELL = 16, grid = new Map(), key = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
  const addPt = (x, z, r) => { const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, r]); };
  const deg = new Map(), vk = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
  const drv = CITY.roads.filter((r) => r.d);
  for (const r of drv) r.pts.forEach(([x, z], i) => { const k = vk(x, z); const d = deg.get(k) || { x, z, n: 0 }; d.n += (i === 0 || i === r.pts.length - 1) ? 1 : 2; deg.set(k, d); });
  for (const d of deg.values()) if (d.n >= 3) addPt(d.x, d.z, 8.5);
  const I = CITY.infra || {};
  for (const c of I.cross || []) addPt(c[0], c[1], 6);
  for (const l of I.lights || []) addPt(l[0], l[1], 8);
  for (const s of I.stops || []) addPt(s[0], s[1], 15);
  const nearPt = (x, z) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz, r] of grid.get((cx + a) + ',' + (cz + b)) || []) if ((px - x) ** 2 + (pz - z) ** 2 < r * r) return true; return false; };
  // other carriageways: a parked car must not stand on another road (junction mouths, slip roads, parallel service roads)
  const RC = 24, rgrid = new Map();
  drv.forEach((r, ri) => { for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / RC)); const seen = new Set();
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, kk = Math.floor(x / RC) + ',' + Math.floor(z / RC); if (seen.has(kk)) continue; seen.add(kk); if (!rgrid.has(kk)) rgrid.set(kk, []); rgrid.get(kk).push([ax, az, bx, bz, r.w / 2, r]); } } });
  const onOtherRoad = (x, z, own) => { const cx = Math.floor(x / RC), cz = Math.floor(z / RC);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [ax, az, bx, bz, hw, r] of rgrid.get((cx + a) + ',' + (cz + b)) || []) {
      if (r.n && own.n === r.n && r.t === own.t) continue;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < hw + 0.6) return true; }
    return false; };

  const cars = { x: [], z: [], y: [], h: [], s: [], col: [], circ: [], gone: [], off: [], k: [] };
  const OFF = { lane: (w) => w / 2 - 1.0, half_on_kerb: (w) => w / 2 - 0.1, on_kerb: (w) => w / 2 + 1.0, street_side: (w) => w / 2 + 1.2, shoulder: (w) => w / 2 + 0.9, yes: (w) => w / 2 - 1.0, '': (w) => w / 2 - 1.0 };
  const stats = { ways: 0, tagged: 0, cars: 0, skipped: {} }, skip = (k) => { stats.skipped[k] = (stats.skipped[k] || 0) + 1; };
  for (const W of data) {
    if (W.b) continue;
    const P = []; for (let i = 0; i < W.p.length; i += 2) P.push([W.p[i], W.p[i + 1]]);
    if (P.length < 2) continue; stats.ways++;
    const own = { n: W.n, t: W.t };
    for (const [side, kind0, ori0] of [[1, W.R, W.Ro], [-1, W.L, W.Lo]]) {
      let kind = kind0, occ, ori = ori0;
      if (kind === 'parallel' || kind === 'diagonal' || kind === 'perpendicular') { ori = ori || kind; kind = 'lane'; }   // parking:left=diagonal style tagging
      if (kind === 'separate') kind = 'street_side';      // mapped as its own parking area, in Sindelfingen almost always bays along the street
      if (kind) { stats.tagged++; if (!(kind in OFF)) continue; occ = 0.95; }   // OSM says cars park here: in town nearly every slot is taken
      else if (W.t === 'residential' || W.t === 'living_street' || W.t === 'unclassified') { if (W.w < 5) continue; occ = side > 0 ? 0.46 : 0.18; if (W.o) occ = 0.42; }   // untagged: mostly one side (narrow lanes are not filled on both)
      else if (W.t === 'tertiary') occ = side > 0 ? 0.3 : 0.2;          // collector streets: Street View shows cars along many of them
      else continue;
      const perp = ori === 'perpendicular', diag = ori === 'diagonal';
      const slot = perp ? 2.6 : diag ? 3.1 : 5.9, off = (OFF[kind] || OFF[''])(W.w) + (perp ? 1.6 : diag ? 1.1 : 0);
      let next = rnd() * 3 + 2, run = rnd() * 100;
      for (let i = 0; i < P.length - 1; i++) {
        const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side;      // (-uz, ux) is the right-hand side
        let s = next;
        for (; s < L - 1.5; s += slot + (perp || diag ? rnd() * 0.4 : rnd() < 0.12 ? 2 + rnd() * 6 : rnd() * 1.4)) {   // uneven gaps, now and then a long one   // uneven gaps between cars
          run += slot / 22;
          if (vnoise(run) > occ * 1.2 || rnd() > (kind ? 0.9 : 0.85)) { skip('gap'); continue; }       // runs of cars with gaps (driveways)
          const lo = off + (rnd() - 0.5) * 0.3, x = ax + ux * s + nx * lo, z = az + uz * s + nz * lo;
          const hx = perp ? nx : diag ? (ux + nx) * 0.7071 : ux, hz = perp ? nz : diag ? (uz + nz) * 0.7071 : uz;
          const half = (perp || diag) ? 2.2 : 2.3, fx = x + hx * half, fz = z + hz * half, rx = x - hx * half, rz = z - hz * half;
          if (nearPt(x, z)) { skip('junction'); continue; }
          if (collide(x, z, 1.0).hit || collide(fx, fz, 0.9).hit || collide(rx, rz, 0.9).hit) { skip('collide'); continue; }
          if (onOtherRoad(fx, fz, own) || onOtherRoad(rx, rz, own)) { skip('otherRoad'); continue; }
          const yf = terrH(fx, fz), yr = terrH(rx, rz), yc = terrH(x, z);
          if (Math.abs(yf - yr) > 0.9 || Math.abs(yc - (yf + yr) / 2) > 0.25) { skip('slope'); continue; }
          // flip some cars to face the other way (parked against the traffic, two-way streets)
          const flip = !W.o && !perp && rnd() < 0.15 ? Math.PI : (perp && rnd() < 0.5 ? Math.PI : 0);
          const h = Math.atan2(hx, hz) + flip + (rnd() - 0.5) * 0.07;
          let pi = 0; for (let t = 0; t < 3; t++) { let r = rnd() * PAINT_SUM; pi = 0; while ((r -= PAINTS[pi][1]) > 0) pi++; if (pi !== cars.col[cars.col.length - 1]) break; }
          cars.x.push(x); cars.z.push(z); cars.y.push((Math.max(yf, yr) + yc) / 2); cars.h.push(h); cars.off.push(off - (perp ? 1.6 : diag ? 1.1 : 0));
          cars.s.push(STYLE_KEYS[Math.floor(rnd() * STYLE_KEYS.length)]); cars.k.push(0.95 + rnd() * 0.09); cars.col.push(pi); cars.gone.push(false);   // k: models vary in size
          const ids = []; for (const o of [-1.2, 1.2]) { ids.push(circles.length); addCircle(x + hx * o, z + hz * o, 0.95); } cars.circ.push(ids);
          stats.cars++;
        }
        next = Math.max(0.5, s - L);
      }
    }
  }
  // ---------------------------------------------------------------- meshes: near (detailed, per style) and far (boxes)
  const mat = carMaterial(envMap), N = stats.cars, styleNames = Object.keys(STYLES);
  const near = {}, NEAR_CAP = 1400;
  for (const k of styleNames) { const im = new THREE.InstancedMesh(carGeo(STYLES[k]), mat, NEAR_CAP); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.name = 'parked-' + k; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); near[k] = im; }
  const far = new THREE.InstancedMesh(farGeo(), mat, Math.max(1, N)); far.count = 0; far.receiveShadow = true; far.frustumCulled = false; far.name = 'parked-far'; scene.add(far);
  const shM = new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, toneMapped: false });
  const shG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadow = new THREE.InstancedMesh(shG, shM, NEAR_CAP * styleNames.length); shadow.count = 0; shadow.frustumCulled = false; shadow.renderOrder = 2; shadow.name = 'parked-shadow'; scene.add(shadow);
  const colors = PAINTS.map(([h]) => new THREE.Color(h)), CJ = new THREE.Color(), tint = (i) => CJ.copy(colors[cars.col[i]]).multiplyScalar(0.88 + 0.2 * ((i * 0.6180339) % 1));   // a little lightness variation per car (age, dirt)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), YA = new THREE.Vector3(0, 1, 0);
  // the far stand-ins: written once (they never change), only their visibility (count) follows the camera
  const farOrder = new Int32Array(N);
  const st = { last: null, NEAR: 170, FAR: 1500 };
  function refresh(force) {
    const cx = camera.position.x, cz = camera.position.z;
    if (!force && st.last && Math.hypot(cx - st.last[0], cz - st.last[1]) < 12) return;
    st.last = [cx, cz];
    const cnt = {}; for (const k of styleNames) cnt[k] = 0; let fc = 0, sc = 0;
    for (let i = 0; i < N; i++) {
      if (cars.gone[i]) continue;
      const d2 = (cars.x[i] - cx) ** 2 + (cars.z[i] - cz) ** 2; if (d2 > st.FAR * st.FAR) continue;
      const S = STYLES[cars.s[i]];
      Q.setFromAxisAngle(YA, cars.h[i]); V.set(cars.x[i], cars.y[i], cars.z[i]);
      if (d2 < st.NEAR * st.NEAR && cnt[cars.s[i]] < NEAR_CAP) {
        const im = near[cars.s[i]], j = cnt[cars.s[i]]++;
        const k = cars.k[i]; M.compose(V, Q, SC.set(k, k, k)); im.setMatrixAt(j, M); im.setColorAt(j, tint(i));
        M.compose(V.set(cars.x[i], cars.y[i] + 0.03, cars.z[i]), Q, SC.set((S.W + 0.55) * k, 1, (S.L + 0.6) * k)); shadow.setMatrixAt(sc++, M);
      } else {
        M.compose(V, Q, SC.set(S.W * cars.k[i], S.H * cars.k[i], S.L * cars.k[i])); far.setMatrixAt(fc, M); far.setColorAt(fc, tint(i).multiplyScalar(0.72)); fc++;
      }
    }
    for (const k of styleNames) { const im = near[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    far.count = fc; far.instanceMatrix.needsUpdate = true; if (far.instanceColor) far.instanceColor.needsUpdate = true;
    shadow.count = sc; shadow.instanceMatrix.needsUpdate = true;
  }
  // AI: distance from a road's centre line to the inner edge of the cars parked on the right of (x, z) heading (dx, dz)
  const PC = 10, pgrid = new Map();
  for (let i = 0; i < N; i++) { const k = Math.floor(cars.x[i] / PC) + ',' + Math.floor(cars.z[i] / PC); if (!pgrid.has(k)) pgrid.set(k, []); pgrid.get(k).push(i); }
  function laneRoom(x, z, dx, dz) {
    let room = Infinity; const cx = Math.floor(x / PC), cz = Math.floor(z / PC);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of pgrid.get((cx + a) + ',' + (cz + b)) || []) {
      if (cars.gone[i]) continue; const px = cars.x[i] - x, pz = cars.z[i] - z, along = px * dx + pz * dz, across = -px * dz + pz * dx;   // + = right
      if (Math.abs(along) < 9 && across > 0.5) room = Math.min(room, across - 1.0);
    }
    return room;
  }
  function take(x, z, r = 4) {
    let best = -1, bd = r * r;
    for (let i = 0; i < N; i++) { if (cars.gone[i]) continue; const d = (cars.x[i] - x) ** 2 + (cars.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best < 0) return null;
    cars.gone[best] = true; for (const id of cars.circ[best]) circles[id][2] = 0; refresh(true);
    return { x: cars.x[best], z: cars.z[best], h: cars.h[best], style: cars.s[best], color: '#' + colors[cars.col[best]].getHexString(THREE.SRGBColorSpace) };
  }
  function meshFor(style, color) {    // a single (non-instanced) car of this body and paint, for a stolen car
    const m = carMaterial(envMap).clone(); m.onBeforeCompile = carMaterial(envMap).onBeforeCompile; m.customProgramCacheKey = () => 'parkedcar3s';
    const geo = carGeo(STYLES[style]), c = new THREE.Color(color), col = geo.attributes.color, pm = geo.attributes.pm;
    for (let i = 0; i < col.count; i++) if (pm.getX(i) > 0.5 && pm.getX(i) < 1.5) col.setXYZ(i, c.r, c.g, c.b);
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
  }
  refresh(true);
  stats.ms = Math.round(performance.now() - t0);
  return { stats, cars, refresh, laneRoom, take, meshFor, STYLES, near, far, st };
}
