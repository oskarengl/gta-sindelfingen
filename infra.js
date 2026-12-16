// Street and rail furniture for city.html, from OpenStreetMap (CITY.rail with tags, CITY.infra from raw/osm_nodes.json,
// both written by helper scripts/convert_osm.js utm):
//   railway: ballast, sleepers, rails, overhead wire masts, bridges; rail signals (red while their block is occupied),
//            point motors, level crossings whose barriers close when a train comes; S-Bahn trains: back and forth
//            Maichingen Nord - Sindelfingen, and through trains on both tracks of the main line past Goldberg
//   roads:   traffic lights with a real cycle (two phases by road direction), pedestrian lights, zebra crossings and
//            signal crossings painted on the road, bus stop signs and shelters, the ZOB (bus station) with canopies and buses
// Built so it can be made functional later: lightState(x, z, h) tells a car what its light shows; trains are exposed
// with position/heading/length; barriers know whether they are closed.
import * as THREE from 'three';

// ---------------------------------------------------------------- geometry accumulator (vertex colours, flat normals)
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.parts = []; }
  // f() draws one object: its triangles as a part that can be cut out again when a car knocks it over (breakables.js)
  part(f) { const a = this.p.length / 3; f(); const q = { a, n: this.p.length / 3 - a }; this.parts.push(q); return q; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // box: centre (cx, cz), bottom y0, top y1, long axis (ux, uz) with half length hl, half width hw
  box(cx, cz, y0, y1, ux, uz, hl, hw, col, top = true) {
    const vx = -uz, vz = ux, P = [];
    for (const [a, b, y] of [[-1, -1, y0], [1, -1, y0], [1, 1, y0], [-1, 1, y0], [-1, -1, y1], [1, -1, y1], [1, 1, y1], [-1, 1, y1]]) P.push([cx + ux * hl * a + vx * hw * b, y, cz + uz * hl * a + vz * hw * b]);
    for (const [i, j, k, l] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) this.quad(P[l], P[k], P[j], P[i], col);   // wound outwards
    if (top) this.quad(P[7], P[6], P[5], P[4], col);
    this.quad(P[0], P[1], P[2], P[3], col);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere();
    for (const p of this.parts) { p.geo = g; p.mat = mat; }
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}
const col = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const VC = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const lenOf = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s; };
function dense(P, step) {
  const s = lenOf(P), L = s[s.length - 1], n = Math.max(1, Math.ceil(L / step)), o = [];
  for (let k = 0; k <= n; k++) { const t = L * k / n; let i = 1; while (i < P.length - 1 && s[i] < t) i++; const f = (t - s[i - 1]) / ((s[i] - s[i - 1]) || 1); o.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]); }
  return o;
}
function inPoly(x, z, P) { let ins = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) ins = !ins; } return ins; }
const toPts = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };

// segment grid for nearest-line lookups
function segGrid(lines, C = 25) {
  const G = new Map(), key = (a, b) => a * 100003 + b;
  lines.forEach((L, li) => { for (let i = 0; i < L.P.length - 1; i++) { const [ax, az] = L.P[i], [bx, bz] = L.P[i + 1];
    for (let gx = Math.floor(Math.min(ax, bx) / C); gx <= Math.floor(Math.max(ax, bx) / C); gx++) for (let gz = Math.floor(Math.min(az, bz) / C); gz <= Math.floor(Math.max(az, bz) / C); gz++) {
      const k = key(gx, gz); if (!G.has(k)) G.set(k, []); G.get(k).push([li, i]); } } });
  const near = (x, z, maxD = 15) => {
    let best = null;
    for (let gx = Math.floor((x - maxD) / C); gx <= Math.floor((x + maxD) / C); gx++) for (let gz = Math.floor((z - maxD) / C); gz <= Math.floor((z + maxD) / C); gz++)
      for (const [li, i] of G.get(key(gx, gz)) || []) {
        const L = lines[li], [ax, az] = L.P[i], [bx, bz] = L.P[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z);
        if (d <= maxD && (!best || d < best.d)) { const l = Math.sqrt(l2); best = { L, i, t, d, px, pz, ux: dx / l, uz: dz / l, side: Math.sign(dx * (z - az) - dz * (x - ax)) }; }
      }
    return best;
  };
  // does any line's band (half width w / 2 + pad) cover (x, z)?
  near.covers = (x, z, pad = 0.3) => {
    for (let gx = Math.floor((x - 8) / C); gx <= Math.floor((x + 8) / C); gx++) for (let gz = Math.floor((z - 8) / C); gz <= Math.floor((z + 8) / C); gz++) for (const [li, i] of G.get(key(gx, gz)) || []) {
      const L = lines[li], [ax, az] = L.P[i], [bx, bz] = L.P[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < (L.w || 6) / 2 + pad) return true;
    }
    return false;
  };
  return near;
}

const TILE = (m, far = 700) => { m.userData.tile = 1; m.userData.far = far; return m; };   // static: city.html cuts it into tiles, not drawn beyond far metres
export function buildInfra(env) {
  const { scene, CITY, terrH } = env, I = CITY.infra || {};
  const root = new THREE.Group(); root.name = 'infra'; scene.add(root);
  const out = { root, trains: [], lights: [], barriers: [], brk: [], tick: () => {}, lightState: () => null, stats: {} };
  const t0 = performance.now();

  // ================================================================= railway
  const RL = [];                                                    // { P (dense 2 m), y (track base), main }
  for (const r of CITY.rail || []) {
    const P0 = r.pts || toPts(r.p); if (P0.length < 2) continue;
    const P = dense(P0, 2), n = P.length, y = new Float32Array(n);
    if (r.b) { const a = terrH(...P[0]), b = terrH(...P[n - 1]); for (let i = 0; i < n; i++) y[i] = Math.max(a + (b - a) * i / (n - 1), terrH(...P[i])); }
    else for (let i = 0; i < n; i++) y[i] = terrH(...P[i]);
    RL.push({ P, y, main: !r.s, b: !!r.b, s: lenOf(P) });
  }
  const railAt = segGrid(RL);
  const ballast = new Geo(), rails = new Geo(), deck = new Geo(), masts = new Geo();
  const BAL = col('#8a8378'), BAL2 = col('#6f6a62'), STEEL = col('#5b5550'), STEELTOP = col('#b9b6b0'), CON = col('#a19d95'), MAST = col('#6c7075');
  let nSleep = 0; for (const L of RL) nSleep += Math.ceil(L.s[L.s.length - 1] / 0.65) + 1;
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.16, 0.26), new THREE.MeshLambertMaterial({ color: 0x8d877e }), nSleep);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  let si = 0;
  const wireMat = new THREE.LineBasicMaterial({ color: 0x2a2a2a }), wires = [];
  for (const L of RL) {
    const { P, y } = L, n = P.length;
    const nrm = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, -dz / l, dx / l]; };
    for (let i = 0; i < n - 1; i++) {
      const [ux, uz, nx, nz] = nrm(i), [ux2, uz2, nx2, nz2] = nrm(i + 1), A = P[i], B = P[i + 1], ya = y[i], yb = y[i + 1];
      // ballast bed: flat top 3 m wide, sloping sides to 4.4 m
      const pt = (Q, o, yy, mx, mz) => [Q[0] + mx * o, yy, Q[1] + mz * o];
      ballast.quad(pt(A, -1.5, ya + 0.28, nx, nz), pt(A, 1.5, ya + 0.28, nx, nz), pt(B, 1.5, yb + 0.28, nx2, nz2), pt(B, -1.5, yb + 0.28, nx2, nz2), BAL);
      ballast.quad(pt(A, 1.5, ya + 0.28, nx, nz), pt(A, 2.3, ya - 0.05, nx, nz), pt(B, 2.3, yb - 0.05, nx2, nz2), pt(B, 1.5, yb + 0.28, nx2, nz2), BAL2);
      ballast.quad(pt(A, -2.3, ya - 0.05, nx, nz), pt(A, -1.5, ya + 0.28, nx, nz), pt(B, -1.5, yb + 0.28, nx2, nz2), pt(B, -2.3, yb - 0.05, nx2, nz2), BAL2);
      // rails: head + web as a strip with top and two sides
      for (const o of [-0.7175, 0.7175]) {
        const a0 = pt(A, o - 0.035, ya + 0.44, nx, nz), a1 = pt(A, o + 0.035, ya + 0.44, nx, nz), b0 = pt(B, o - 0.035, yb + 0.44, nx2, nz2), b1 = pt(B, o + 0.035, yb + 0.44, nx2, nz2);
        const a0l = pt(A, o - 0.035, ya + 0.3, nx, nz), a1l = pt(A, o + 0.035, ya + 0.3, nx, nz), b0l = pt(B, o - 0.035, yb + 0.3, nx2, nz2), b1l = pt(B, o + 0.035, yb + 0.3, nx2, nz2);
        rails.quad(a1, a0, b0, b1, STEELTOP); rails.quad(a0l, b0l, b0, a0, STEEL); rails.quad(a1, b1, b1l, a1l, STEEL);
      }
      // bridge: concrete slab + side walls under the ballast
      if (L.b) { const g = Math.min(terrH(...A), terrH(...B));
        if (ya - g > 0.8 || yb - g > 0.8) { deck.box((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, Math.min(ya, yb) - 0.9, Math.min(ya, yb) + 0.05, ux, uz, Math.hypot(B[0] - A[0], B[1] - A[1]) / 2 + 0.05, 2.6, CON);
          for (const sd of [-2.45, 2.45]) deck.box((A[0] + B[0]) / 2 + nx * sd, (A[1] + B[1]) / 2 + nz * sd, Math.min(ya, yb) + 0.05, Math.min(ya, yb) + 1.0, ux, uz, Math.hypot(B[0] - A[0], B[1] - A[1]) / 2 + 0.05, 0.12, CON); } }
    }
    // sleepers every 0.65 m
    const S = L.s, Ltot = S[S.length - 1];
    for (let t = 0.3, i = 1; t < Ltot; t += 0.65) {
      while (i < n - 1 && S[i] < t) i++;
      const f = (t - S[i - 1]) / ((S[i] - S[i - 1]) || 1), x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, z = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, yy = y[i - 1] + (y[i] - y[i - 1]) * f;
      const ang = Math.atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      e.set(0, ang + Math.PI / 2, 0); q.setFromEuler(e); m4.compose(v3.set(x, yy + 0.3, z), q, sc); if (si < nSleep) sleepers.setMatrixAt(si++, m4);
    }
    // overhead line on main tracks: masts every 55 m on one side, contact wire 5.6 m over the rail
    if (L.main) {
      const wp = [];
      for (let t = 0; t <= Ltot; t += 55) {
        let i = 1; while (i < n - 1 && S[i] < t) i++;
        const f = (t - S[i - 1]) / ((S[i] - S[i - 1]) || 1), x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, z = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, yy = y[i - 1] + (y[i] - y[i - 1]) * f;
        const [ux, uz, nx, nz] = nrm(i);
        masts.box(x + nx * 3.3, z + nz * 3.3, yy - 0.2, yy + 7.2, ux, uz, 0.14, 0.14, MAST);
        masts.box(x + nx * 1.6, z + nz * 1.6, yy + 6.6, yy + 6.75, nx, nz, 1.8, 0.05, MAST);
      }
      for (let i = 0; i < n; i += 2) wp.push(new THREE.Vector3(P[i][0], y[i] + 6.0, P[i][1]));
      if (wp.length > 1) wires.push(wp);
    }
  }
  sleepers.count = si; sleepers.castShadow = sleepers.receiveShadow = true;
  const railMat = VC(); railMat.polygonOffset = true; railMat.polygonOffsetFactor = -1;
  // static, city-wide: cut into tiles by city.html (userData.tile; sleepers hidden beyond 250 m: the ballast shows there)
  for (const g of [ballast, rails, deck, masts]) if (g.p.length) root.add(TILE(g.mesh(railMat), g === masts ? 700 : Infinity));   // track beds and decks show from far
  root.add(TILE(sleepers, 250));
  for (const wp of wires) root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wp), wireMat));
  out.stats.railKm = +(RL.reduce((a, L) => a + L.s[L.s.length - 1], 0) / 1000).toFixed(1);

  // ---------------------------------------------------------------- rail signals and point motors
  const sigG = new Geo(), BLACK = col('#1b1c1e'), GREY = col('#7a7e83'), WHITE = col('#e8e6e0'), YEL = col('#e2b623');
  const lampPos = [], sigs = [];
  for (const [x, z, dir, kind] of I.rsig || []) {
    const s = railAt(x, z, 12); if (!s) continue;
    const fwd = dir !== 'backward', ux = s.ux * (fwd ? 1 : -1), uz = s.uz * (fwd ? 1 : -1), nx = uz, nz = -ux;     // right of travel
    const yy = s.L.y[s.i], px = s.px + nx * 2.4, pz = s.pz + nz * 2.4;
    sigG.box(px, pz, yy, yy + 4.6, ux, uz, 0.09, 0.09, GREY);
    sigG.box(px - ux * 0.12, pz - uz * 0.12, yy + 4.0, yy + 5.3, ux, uz, 0.08, 0.32, BLACK);     // board facing oncoming trains
    sigG.box(px - ux * 0.12, pz - uz * 0.12, yy + 3.6, yy + 3.9, ux, uz, 0.05, 0.25, WHITE);       // number plate
    lampPos.push([px - ux * 0.21, yy + 4.95, pz - uz * 0.21, ux, uz]); sigs.push({ px: s.px, pz: s.pz, ux, uz, distant: /distant/.test(kind || ''), red: false });
  }
  for (const [x, z] of I.sw || []) { const s = railAt(x, z, 8); if (!s) continue; const yy = s.L.y[s.i]; sigG.box(s.px - s.uz * 1.9, s.pz + s.ux * 1.9, yy, yy + 0.4, s.ux, s.uz, 0.45, 0.25, YEL); }
  if (sigG.p.length) root.add(TILE(sigG.mesh(VC()), 500));
  if (lampPos.length) {
    const lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial(), lampPos.length);
    lampPos.forEach(([x, y, z, ux, uz], k) => { e.set(0, Math.atan2(-ux, -uz), 0); q.setFromEuler(e); m4.compose(v3.set(x, y, z), q, sc); lamps.setMatrixAt(k, m4); lamps.setColorAt(k, new THREE.Color(0x30ff60)); });
    root.add(lamps); out.sigLamps = lamps;
  }
  out.stats.railSignals = lampPos.length;

  // ---------------------------------------------------------------- trains
  // Line 1 (shuttle): the longest chain of main track, Maichingen Nord - Maichingen - tunnel - Sindelfingen, one track,
  // two trains back and forth. Lines 2+3 (through): the double-track Stuttgart - Boeblingen main line past Goldberg
  // station, one line per track: S-Bahns run right-hand, stop at Goldberg, leave the map at the end and come back after a
  // pause. Rail signals guard the block ahead on their track: red while a train is in it (and blink red now and then on
  // tracks without trains); distant signals show yellow instead.
  const key = ([x, z]) => Math.round(x) + ',' + Math.round(z);
  const mains = RL.filter((L) => L.main), adj = new Map();
  mains.forEach((L, k) => { for (const end of [0, 1]) { const kk = key(end ? L.P[L.P.length - 1] : L.P[0]); if (!adj.has(kk)) adj.set(kk, []); adj.get(kk).push([k, end]); } });
  const lenL = (k) => mains[k].s[mains[k].s.length - 1];
  // connected track systems: ways that share a point (an end on any vertex of another way)
  const comp = mains.map(() => -1); {
    const nb = mains.map(() => []);
    for (let a = 0; a < mains.length; a++) for (let b = a + 1; b < mains.length; b++) {
      const touch = (A, B) => [A.P[0], A.P[A.P.length - 1]].some((p) => B.P.some((q) => Math.abs(p[0] - q[0]) < 2.5 && Math.abs(p[1] - q[1]) < 2.5));
      if (touch(mains[a], mains[b]) || touch(mains[b], mains[a])) { nb[a].push(b); nb[b].push(a); }
    }
    let nc = 0; for (let i = 0; i < mains.length; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = nc; while (st.length) { const x = st.pop(); for (const y of nb[x]) if (comp[y] < 0) { comp[y] = nc; st.push(y); } } nc++; }
  }
  // greedy walk: from a dead end, keep taking the best-aligned continuation (small gaps first, tunnels up to 200 m)
  const walk = (pt0, allow) => {
    const near = (pt) => { const o = []; for (const [kk, arr] of adj) { const [a, b] = kk.split(',').map(Number); if (Math.hypot(a - pt[0], b - pt[1]) < 200) for (const e of arr) if (allow(e[0])) o.push(e); } return o; };
    const used = new Set(), path = []; let pt = pt0, len = 0;
    for (let step = 0; step < 200; step++) {
      let best = null, bs = -1e9;
      for (const [k, end] of near(pt)) { if (used.has(k)) continue; const L = mains[k], c0 = end ? L.P[L.P.length - 1] : L.P[0], c = end ? L.P[L.P.length - 2] : L.P[1];
        const gap = Math.hypot(c0[0] - pt[0], c0[1] - pt[1]);
        if (!path.length) { if (gap > 1) continue; best = [k, end]; break; }
        const [pk, pdir] = path[path.length - 1], PL = mains[pk].P, a = pdir ? PL[PL.length - 2] : PL[1], b = pdir ? PL[PL.length - 1] : PL[0];
        const d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]], d3 = [c[0] - c0[0], c[1] - c0[1]], cs = (u, w) => (u[0] * w[0] + u[1] * w[1]) / ((Math.hypot(...u) * Math.hypot(...w)) || 1);
        if (gap < 12 ? cs(d1, d2) < 0.7 : cs(d1, d2) < 0.93 || cs(d1, d3) < 0.9) continue;
        const sc2 = cs(d1, d3) - gap / 50 + lenL(k) / 5000; if (sc2 > bs) { bs = sc2; best = [k, end]; } }
      if (!best) break;
      const [k, end] = best, L = mains[k]; used.add(k); path.push([k, end ? 0 : 1]); len += lenL(k); pt = end ? L.P[0] : L.P[L.P.length - 1];
    }
    return { path, len };
  };
  const ends = [...adj.entries()].filter(([, a]) => a.length === 1).map(([kk]) => kk.split(',').map(Number));
  const longest = (allow) => { let b = { path: null, len: 0 }; for (const pt of ends) { const r = walk(pt, allow); if (r.len > b.len) b = r; } return b; };
  // S-Bahn unit: 3 cars, light grey with red front and doors (Stuttgart S-Bahn colours)
  const makeCar = (front, back) => {
    const g = new Geo(), BODY = col('#e9e9e6'), RED = col('#c8102e'), WIN = col('#22282e'), DARK = col('#3a3d40'), L2 = 11.1;
    g.box(0, 0, 0.45, 1.25, 0, 1, L2, 1.45, DARK);                                       // underframe
    g.box(0, 0, 1.25, 3.95, 0, 1, L2, 1.45, BODY);                                       // body
    g.box(0, 0, 2.15, 3.15, 0, 1, L2 + 0.01, 1.46, WIN);                                 // window band
    g.box(0, 0, 1.25, 1.55, 0, 1, L2 + 0.01, 1.47, RED);                                 // red stripe
    for (const dz of [-6.5, 0, 6.5]) g.box(0, dz, 1.3, 3.5, 0, 1, 0.7, 1.475, RED);     // doors
    for (const dz of [-8.2, 8.2]) g.box(0, dz, 0.05, 0.55, 0, 1, 1.3, 1.1, DARK);       // bogies
    if (front) { g.box(0, L2 - 0.35, 1.25, 3.95, 0, 1, 0.4, 1.46, RED); g.box(0, L2 + 0.02, 2.4, 3.3, 0, 1, 0.02, 1.2, WIN); }
    if (back) { g.box(0, -L2 + 0.35, 1.25, 3.95, 0, 1, 0.4, 1.46, RED); g.box(0, -L2 - 0.02, 2.4, 3.3, 0, 1, 0.02, 1.2, WIN); }
    g.box(0, 0, 3.95, 4.15, 0, 1, L2 - 0.3, 1.25, col('#bdbdb8'));                       // roof
    return g.mesh(VC());
  };
  const CARL = 22.8;
  const lines = []; out.lines = lines;
  const makeLine = (path, mode, name) => {
    const TP = [], TY = [];
    for (const [k, fwd] of path) { const L = mains[k]; const idx = [...Array(L.P.length).keys()]; if (!fwd) idx.reverse(); for (const i of idx) { if (TP.length && Math.hypot(TP[TP.length - 1][0] - L.P[i][0], TP[TP.length - 1][1] - L.P[i][1]) < 0.5) continue; TP.push(L.P[i]); TY.push(L.y[i]); } }
    const TS = lenOf(TP), TL = TS[TS.length - 1], TUN = [];
    for (let i = 1; i < TP.length; i++) if (TS[i] - TS[i - 1] > 12) TUN.push([TS[i - 1] - 3, TS[i] + 3]);       // gaps = tunnels: the train is hidden there
    const stops = [];
    for (const [x, z, nm] of I.station || []) { let bd = 1e9, bs = 0; for (let i = 0; i < TP.length; i++) { const d = Math.hypot(TP[i][0] - x, TP[i][1] - z); if (d < bd) { bd = d; bs = TS[i]; } } if (bd < 60) stops.push({ s: bs, name: nm }); }
    stops.sort((a, b) => a.s - b.s);
    const grid = new Map(); for (let i = 0; i < TP.length; i++) { const k = Math.floor(TP[i][0] / 20) + ',' + Math.floor(TP[i][1] / 20); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
    const Ln = { name, mode, TP, TY, TS, TL, TUN, stops, grid, trains: [], sigs: [],
      inTun: (s2) => TUN.some(([a, b]) => s2 > a && s2 < b),
      at: (s) => { s = Math.max(0, Math.min(TL, s)); let lo = 0, hi = TS.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TS[m] < s) lo = m; else hi = m; }
        const f = (s - TS[lo]) / ((TS[hi] - TS[lo]) || 1); return [TP[lo][0] + (TP[hi][0] - TP[lo][0]) * f, TY[lo] + (TY[hi] - TY[lo]) * f, TP[lo][1] + (TP[hi][1] - TP[lo][1]) * f]; },
      // nearest vertex of this line to (x, z) within maxD: { i, s, d }
      snap: (x, z, maxD) => { let b = null; for (let gx = Math.floor((x - maxD) / 20); gx <= Math.floor((x + maxD) / 20); gx++) for (let gz = Math.floor((z - maxD) / 20); gz <= Math.floor((z + maxD) / 20); gz++) for (const i of grid.get(gx + ',' + gz) || []) { const d = Math.hypot(TP[i][0] - x, TP[i][1] - z); if (d < maxD && (!b || d < b.d)) b = { i, s: TS[i], d }; } return b; } };
    lines.push(Ln); return Ln;
  };
  const mk = (Ln, s0, dir, vmax = 17) => { const T = { line: Ln, s: s0, dir, v: 0, wait: 0, cars: [], len: CARL * 3, x: 0, z: 0, h: 0, vmax, off: false };
    for (let k = 0; k < 3; k++) { const m = makeCar(k === 0, k === 2); root.add(m); T.cars.push(m); } out.trains.push(T); Ln.trains.push(T); return T; };
  const placeTrain = (T) => {
    const Ln = T.line;
    if (T.off) { for (const m of T.cars) m.visible = false; T.x = T.z = 1e9; return; }
    for (let k = 0; k < 3; k++) {
      const sF = T.s - T.dir * k * CARL, sB = sF - T.dir * (CARL - 0.6), A = Ln.at(sF), B = Ln.at(sB);
      const m = T.cars[k]; m.visible = !Ln.inTun((sF + sB) / 2) && Math.min(sF, sB) > -1 && Math.max(sF, sB) < Ln.TL + 1; m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.44, (A[2] + B[2]) / 2);
      m.rotation.set(0, Math.atan2(A[0] - B[0], A[2] - B[2]), 0);
      m.rotation.x = -Math.atan2(A[1] - B[1], Math.hypot(A[0] - B[0], A[2] - B[2])); m.rotation.order = 'YXZ';
    }
    const F = Ln.at(T.s), Bk = Ln.at(T.s - T.dir * T.len); T.x = (F[0] + Bk[0]) / 2; T.z = (F[2] + Bk[2]) / 2; T.h = Math.atan2(F[0] - Bk[0], F[2] - Bk[2]);
  };
  // line 1: the longest chain (unchanged route)
  const L1 = longest(() => true);
  const used1 = new Set((L1.path || []).map(([k]) => k));
  if (L1.path && L1.len > 400) { const Ln = makeLine(L1.path, 'shuttle', 'S60 Maichingen Nord - Sindelfingen'); mk(Ln, Ln.TL * 0.15, 1); mk(Ln, Ln.TL * 0.8, -1); }
  // lines 2+: every other track system with a station on it, one line per track (the longest chain in each)
  const served = new Set(lines.flatMap((Ln) => Ln.stops.map((st) => st.name)));
  const gb = []; for (const [x, z, nm] of I.station || []) if (!served.has(nm)) for (let k = 0; k < mains.length; k++) if (!used1.has(k) && mains[k].P.some((q) => Math.hypot(q[0] - x, q[1] - z) < 12)) gb.push({ c: comp[k], nm });
  const comps = [...new Set(gb.map((g) => g.c))].filter((c) => !mains.some((L, k) => comp[k] === c && used1.has(k)));
  const thr = [];
  for (const c of comps) { const r = longest((k) => comp[k] === c); if (r.path && r.len > 800) thr.push(makeLine(r.path, 'through', 'S1 ' + gb.find((g) => g.c === c).nm + ' track ' + (thr.length + 1))); }
  // right-hand running: on each track trains go the way that has the other track on their left
  thr.forEach((Ln, j) => {
    let dir = 1; const o = thr.find((x) => x !== Ln);
    if (o) { let side = 0; for (let f = 0.2; f < 0.85; f += 0.15) { const i = Math.floor(Ln.TP.length * f), a = Ln.TP[Math.max(0, i - 3)], b = Ln.TP[Math.min(Ln.TP.length - 1, i + 3)], ux = b[0] - a[0], uz = b[1] - a[1], q = o.snap(Ln.TP[i][0], Ln.TP[i][1], 15); if (!q) continue;
      const dx = o.TP[q.i][0] - Ln.TP[i][0], dz = o.TP[q.i][1] - Ln.TP[i][1]; side += dx * uz - dz * ux; }       // > 0: other track on the right of +
      dir = side > 0 ? -1 : 1; }
    Ln.dir = dir;
    mk(Ln, dir > 0 ? Ln.TL * (0.25 + j * 0.3) : Ln.TL * (0.75 - j * 0.3), dir, 20);
  });
  out.stats.trainLines = lines.map((Ln) => Ln.name + ' ' + Math.round(Ln.TL) + ' m, stops ' + Ln.stops.map((s) => s.name).join('/'));
  out.stats.trainLine = lines[0] ? Math.round(lines[0].TL) : 0; out.stats.stations = lines.flatMap((Ln) => Ln.stops.map((s) => s.name));
  out.trainTick = (dt) => {
    for (const T of out.trains) {
      const Ln = T.line;
      if (T.wait > 0) { T.wait -= dt;
        if (T.wait <= 0 && T.atEnd) {
          if (Ln.mode === 'shuttle') { T.dir = -T.dir; T.s += T.dir * T.len; }
          else { T.off = false; T.s = T.dir > 0 ? -2 : Ln.TL + 2; T.v = 12; T.lastStop = null; }     // a new train comes in from the edge of the map
          T.atEnd = false; }
        placeTrain(T); continue; }
      // next stop ahead: a station (stop with the train's middle at it) or the end of the line
      let target = Ln.mode === 'through' ? (T.dir > 0 ? Ln.TL + T.len : -T.len) : (T.dir > 0 ? Ln.TL : 0), isEnd = true;
      for (const st of Ln.stops) { const sm = st.s + T.dir * T.len / 2; if ((sm - T.s) * T.dir > -0.5 && Math.abs(sm - T.s) < Math.abs(target - T.s) && T.lastStop !== st) { target = sm; isEnd = false; } }
      const dist = Math.abs(target - T.s), vmax = Math.min(T.vmax, isEnd && Ln.mode === 'through' ? T.vmax : Math.sqrt(2 * 0.7 * dist));
      T.v = Math.min(vmax, T.v + 0.8 * dt);
      T.s += T.dir * T.v * dt;
      if (dist < 0.5 || (target - T.s) * T.dir < 0) { T.s = target; T.v = 0;
        if (isEnd) { T.atEnd = true; if (Ln.mode === 'through') { T.off = true; T.wait = 50 + Math.random() * 60; } else T.wait = 30; }
        else { T.wait = 22; T.lastStop = Ln.stops.find((st) => Math.abs(st.s + T.dir * T.len / 2 - target) < 1); } }
      placeTrain(T);
    }
    sigTick(dt);
  };
  for (const T of out.trains) placeTrain(T);

  // signals: each one is mapped to the line it stands on (if any) and guards the block up to the next signal ahead
  const RED = new THREE.Color(0xff2a1a), GREEN = new THREE.Color(0x30ff60), YELLOW = new THREE.Color(0xffb020);
  sigs.forEach((g, k) => {
    for (const Ln of lines) { const q = Ln.snap(g.px, g.pz, 1.8); if (!q) continue; const i = q.i, a = Ln.TP[Math.max(0, i - 2)], b = Ln.TP[Math.min(Ln.TP.length - 1, i + 2)];
      g.line = Ln; g.s = q.s; g.d = Math.sign((b[0] - a[0]) * g.ux + (b[1] - a[1]) * g.uz) || 1; Ln.sigs.push(g); break; }
    g.phase = (k * 37.7) % 120; g.period = 100 + (k * 13) % 60;
  });
  for (const Ln of lines) for (const g of Ln.sigs) {
    let e = g.d > 0 ? Ln.TL : 0;
    for (const h of Ln.sigs) if (h !== g && h.d === g.d && !h.distant && (h.s - g.s) * g.d > 30 && Math.abs(h.s - g.s) < Math.abs(e - g.s)) e = h.s;
    g.end = g.s + g.d * Math.min(1500, Math.abs(e - g.s)); }
  let sigT = 0, sigClock = 0;
  const sigTick = (dt) => {
    sigClock += dt; if ((sigT += dt) < 0.4 || !out.sigLamps) return; sigT = 0;
    const L = out.sigLamps; let changed = false; out.stats.sigRed = 0;
    sigs.forEach((g, k) => {
      let red;
      if (g.line) {                                                   // block occupied: any train's span overlaps [s, end]
        const a0 = Math.min(g.s, g.end), a1 = Math.max(g.s, g.end);
        red = g.line.trains.some((T) => { if (T.off) return false; const t0 = Math.min(T.s, T.s - T.dir * T.len), t1 = Math.max(T.s, T.s - T.dir * T.len); return t1 > a0 && t0 < a1; });
      } else red = ((sigClock + g.phase) % g.period) < g.period * 0.3;   // tracks without trains: red now and then (shunting, freight)
      if (red) out.stats.sigRed++;
      if (red !== g.red) { g.red = red; L.setColorAt(k, red ? (g.distant ? YELLOW : RED) : GREEN); changed = true; }
    });
    if (changed) L.instanceColor.needsUpdate = true;
  };

  // ---------------------------------------------------------------- level crossings: posts, St Andrew's crosses, barriers
  const lxG = new Geo(), boomGeo = (() => { const g = new Geo(); for (let k = 0; k < 8; k++) g.box(0.25 + k * 0.6 + 0.3, 0, -0.06, 0.06, 1, 0, 0.3, 0.05, col(k % 2 ? '#f4f2ee' : '#d01c1c')); const m = g.mesh(VC()); return m.geometry; })();
  const boomMat = VC();
  const roadLines = (CITY.roads || []).filter((r) => r.d && r.pts && r.pts.length > 1).map((r) => ({ P: r.pts, w: r.w || 6, r }));
  const roadAt = segGrid(roadLines);
  for (const [x, z] of I.lx || []) {
    const s = railAt(x, z, 10), rd = roadAt(x, z, 10); if (!s || !rd) continue;
    const yy = terrH(x, z), hw = rd.L.w / 2 + 1.0;
    for (const sd of [-1, 1]) {
      // on each side of the track, on the right-hand side of the road for traffic coming towards the track
      const bx = x + s.uz * -sd * 0 + rd.ux * sd * 0, ax = rd.ux * sd, az = rd.uz * sd;        // road direction away from the track
      const off = 4.0, px = x + ax * off - az * hw * sd, pz = z + az * off + ax * hw * sd;   // right side for traffic towards the track
      const lxA = lxG.p.length / 3;
      lxG.box(px, pz, yy, yy + 1.2, 1, 0, 0.12, 0.12, col('#e2e2e2'));
      lxG.box(px, pz, yy, yy + 2.6, 1, 0, 0.04, 0.04, col('#8a8a8a'));
      const nx = -az, nz = ax;                                                               // St Andrew's cross facing the traffic
      for (const s2 of [1, -1]) lxG.box(px + ax * 0.06, pz + az * 0.06, yy + 2.15 + 0.0, yy + 2.25, nx * 0.7 + 0 * s2, nz * 0.7, 0.55, 0.06, col('#cc2020'));
      const boom = new THREE.Mesh(boomGeo, boomMat); boom.position.set(px, yy + 1.0, pz);
      const ang = Math.atan2(-(az * sd) * 0 - nx * sd, nz * sd);
      // boom points across the road (towards the road centre)
      const dx = -(-az * hw * sd), dz = -(ax * hw * sd), a = Math.atan2(-dz, dx);
      boom.rotation.order = 'YZX'; boom.rotation.y = a; boom.rotation.z = Math.PI / 2 * 0.95; boom.castShadow = true;
      root.add(boom); out.barriers.push({ x, z, boom, closed: false, k: 0 });
      const lxP = { a: lxA, n: lxG.p.length / 3 - lxA }; lxG.parts.push(lxP); out.brk.push({ k: 'crossing', x: px, z: pz, y: yy, r: 0.15, parts: [lxP], onBreak: () => { boom.visible = false; } });
    }
  }
  if (lxG.p.length) root.add(TILE(lxG.mesh(VC()), 500));
  out.stats.levelCrossings = out.barriers.length / 2;

  // ================================================================= traffic lights
  const lightG = new Geo(), POLE = col('#5d6266'), HOUSE = col('#1e2124');
  const lampList = [];                                               // per lamp: x, y, z, facing angle, light index, which (0 red, 1 yellow, 2 green, 3 ped red, 4 ped green)
  // Oskar: lights stood in the middle of junctions. A light goes on the kerb or a traffic island: from its spot beside the
  // road it steps back against the traffic (bx, bz) and outwards (sx, sz) until no carriageway covers it
  const onKerb = (px, pz, bx, bz, sx, sz) => {
    for (let b = 0; b <= 16; b += 1) for (const o of [0, 0.8, 1.6]) { const x = px + bx * b + sx * o, z = pz + bz * b + sz * o; if (!roadAt.covers(x, z, 0.45)) return [x, z]; }
    return null;
  };
  const addLight = (px0, pz0, yy0, fx, fz, phase, ped, bx = 0, bz = 0, sx = 0, sz = 0) => {
    const k = onKerb(px0, pz0, bx, bz, sx, sz); if (!k) return;
    const [px, pz] = k, yy = k[0] === px0 && k[1] === pz0 ? yy0 : terrH(px, pz);
    if (env.inCut && env.inCut(px, pz)) return;                         // would stand down in an underpass cutting
    const li = out.lights.length; out.lights.push({ x: px, z: pz, fx, fz, phase, ped });
    const a = Math.atan2(fx, fz), l0 = lampList.length;
    if (!ped) {
      out.brk.push({ k: 'light', x: px, z: pz, y: yy, r: 0.1, l0, parts: [lightG.part(() => { lightG.box(px, pz, yy, yy + 3.3, 1, 0, 0.06, 0.06, POLE);
        lightG.box(px + fx * 0.12, pz + fz * 0.12, yy + 2.2, yy + 3.2, fz, -fx, 0.17, 0.11, HOUSE); })] });
      for (let k = 0; k < 3; k++) lampList.push([px + fx * 0.24, yy + 3.0 - k * 0.3, pz + fz * 0.24, a, li, k]);
    } else {
      out.brk.push({ k: 'pedLight', x: px, z: pz, y: yy, r: 0.1, l0, parts: [lightG.part(() => { lightG.box(px, pz, yy, yy + 2.5, 1, 0, 0.05, 0.05, POLE);
        lightG.box(px + fx * 0.1, pz + fz * 0.1, yy + 1.85, yy + 2.45, fz, -fx, 0.12, 0.09, HOUSE); })] });
      lampList.push([px + fx * 0.2, yy + 2.3, pz + fz * 0.2, a, li, 3], [px + fx * 0.2, yy + 2.0, pz + fz * 0.2, a, li, 4]);
    }
    { const o = out.brk[out.brk.length - 1]; o.l1 = lampList.length; o.onBreak = () => { out.lights[li].off = true; }; }   // a felled light rules nobody any more
  };
  const phaseOf = (ux, uz) => (Math.abs(ux) > Math.abs(uz) ? 0 : 1);   // roads running more east-west vs north-south
  for (const [x, z, dir] of I.lights || []) {
    const rd = roadAt(x, z, 12); if (!rd) continue;
    const hw = rd.L.w / 2 + 0.9, ph = phaseOf(rd.ux, rd.uz);
    const dirs = dir === 'forward' ? [1] : dir === 'backward' ? [-1] : [1, -1];
    for (const d of dirs) {
      const ux = rd.ux * d, uz = rd.uz * d, rx = uz, rz = -ux;                                // travel direction and its right
      const px = rd.px + rx * hw, pz = rd.pz + rz * hw;
      addLight(px, pz, terrH(px, pz), -ux, -uz, ph, false, -ux, -uz, rx, rz);
    }
  }
  // pedestrian lights at signal crossings (both kerbs) + road markings for all marked crossings
  const marks = new Geo(), WHITEM = col('#ecebe6');
  // each corner sits on the levelled road (+ the road decal), so a bar never dips under the asphalt or the pavement band
  const mark = (cx, cz, ux, uz, hl, hw) => { const vx = -uz, vz = ux; const p = (a, b) => { const x = cx + ux * hl * a + vx * hw * b, z = cz + uz * hl * a + vz * hw * b; return [x, terrH(x, z) + 0.17, z]; }; marks.quad(p(-1, -1), p(-1, 1), p(1, 1), p(1, -1), WHITEM); };
  let nz = 0, nsig = 0;
  for (const [x, z, kind] of I.cross || []) {
    if (kind === 'plain') continue;
    const rd = roadAt(x, z, 4); if (!rd) continue;
    const w = rd.L.w, ux = rd.ux, uz = rd.uz, nx = -uz, nzz = ux, y = terrH(rd.px, rd.pz) + 0.2;
    if (kind === 'zebra' || kind === 'marked') {                     // zebra: bars along the road, 0.5 m wide, 1 m apart
      for (let o = -w / 2 + 0.5; o <= w / 2 - 0.4; o += 1.0) mark(rd.px + nx * o, rd.pz + nzz * o, ux, uz, 1.5, 0.25);
      nz++;
    } else if (kind === 'signals') {                                 // pedestrian ford: two dashed lines across the road
      for (const s of [-2, 2]) for (let o = -w / 2 + 0.3; o <= w / 2 - 0.3; o += 1.0) mark(rd.px + ux * s + nx * o, rd.pz + uz * s + nzz * o, nx, nzz, 0.25, 0.12);
      const ph = 1 - phaseOf(ux, uz);                                // walkers cross while the cars on this road stand
      for (const sd of [-1, 1]) { const px = rd.px + nx * sd * (w / 2 + 0.8) + ux * 2.6, pz = rd.pz + nzz * sd * (w / 2 + 0.8) + uz * 2.6; addLight(px, pz, terrH(px, pz), -nx * sd, -nzz * sd, ph, true, ux, uz, nx * sd, nzz * sd); }
      nsig++;
    }
  }
  if (lightG.p.length) root.add(TILE(lightG.mesh(VC())));
  if (marks.p.length) { const mm = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); const mm2 = marks.mesh(mm); mm2.castShadow = false; mm2.renderOrder = 14; root.add(TILE(mm2, 400)); }   // drawn after all ground decals: never covered by paving
  let lampMesh = null;
  if (lampList.length) {
    lampMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial(), lampList.length);
    lampList.forEach(([x, y, z, a], k) => { e.set(0, a, 0); q.setFromEuler(e); m4.compose(v3.set(x, y, z), q, sc); lampMesh.setMatrixAt(k, m4); lampMesh.setColorAt(k, new THREE.Color(0x222222)); });
    root.add(lampMesh);
    for (const o of out.brk) if (o.l0 !== undefined) { o.inst = []; for (let k = o.l0; k < o.l1; k++) o.inst.push([lampMesh, k]); }
  }
  out.stats.lights = out.lights.filter((l) => !l.ped).length; out.stats.pedLights = out.lights.filter((l) => l.ped).length; out.stats.zebras = nz; out.stats.signalCrossings = nsig;
  // cycle: 50 s. Phase 0: green 0-20, yellow 20-23, red after; phase 1: red until 25, green 25-45, yellow 45-48
  const CYC = 50, stateAt = (ph, t) => { const c = ((t % CYC) + CYC) % CYC, o = ph ? 25 : 0, u = ((c - o) % CYC + CYC) % CYC; return u < 20 ? 2 : u < 23 ? 1 : 0; };
  out.lightState = (x, z, h) => {                                    // what the light ahead of a car shows: 'green' | 'yellow' | 'red' | null
    const fx = Math.sin(h), fz = Math.cos(h); let best = null, bd = 40;
    for (const L of out.lights) { if (L.ped || L.off) continue; const dx = L.x - x, dz = L.z - z, d = Math.hypot(dx, dz); if (d > bd || dx * fx + dz * fz < 0 || L.fx * fx + L.fz * fz > -0.6) continue; bd = d; best = L; }
    return best ? ['red', 'yellow', 'green'][stateAt(best.phase, out.time)] : null;
  };
  // the light a car is driving towards: { s: 0 red | 1 yellow | 2 green, d: metres ahead to its pole }, or null.
  // Only lights facing the car, ahead of it and beside its own road (within 9 m sideways) count.
  out.lightAhead = (x, z, h, range = 45) => {
    const fx = Math.sin(h), fz = Math.cos(h); let best = null, bd = range;
    for (const L of out.lights) { if (L.ped || L.off) continue; const dx = L.x - x, dz = L.z - z; if (Math.abs(dx) > range || Math.abs(dz) > range) continue;
      const al = dx * fx + dz * fz, lat = dx * fz - dz * fx; if (al < 0 || al > bd || Math.abs(lat) > 9 || L.fx * fx + L.fz * fz > -0.7) continue; bd = al; best = L; }
    return best ? { s: stateAt(best.phase, out.time), d: bd } : null;
  };
  const ON = [new THREE.Color(0xff2a1a), new THREE.Color(0xffb000), new THREE.Color(0x2cff5a), new THREE.Color(0xff2a1a), new THREE.Color(0x2cff5a)];
  const OFF = [new THREE.Color(0x2a0c0a), new THREE.Color(0x2a200a), new THREE.Color(0x0a2410), new THREE.Color(0x2a0c0a), new THREE.Color(0x0a2410)];
  let lastSt = -1;
  out.lightTick = (t) => {
    if (!lampMesh) return; const key2 = Math.floor(t * 2); if (key2 === lastSt) return; lastSt = key2;
    lampList.forEach(([, , , , li, w], k) => { const L = out.lights[li], s = stateAt(L.phase, t);
      const on = w < 3 ? s === w : w === 3 ? s !== 2 : s === 2; lampMesh.setColorAt(k, on ? ON[w] : OFF[w]); });
    lampMesh.instanceColor.needsUpdate = true;
  };

  // ================================================================= bus stops and the ZOB
  const stopG = new Geo(), glass = new Geo();
  const sign = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f2c500'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#0f7a3c'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill();
    g.fillStyle = '#f2c500'; g.font = 'bold 76px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 64, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const signs = [];
  const shelter = (x, z, ux, uz, yy, len = 4) => {                   // back wall towards the pavement, open to the road
    const nx = -uz, nz = ux; const F = col('#4b5258');
    for (const a of [-1, 1]) stopG.box(x + ux * a * len / 2 - nx * 0.6, z + uz * a * len / 2 - nz * 0.6, yy, yy + 2.4, ux, uz, 0.05, 0.05, F);
    stopG.box(x - nx * 0.1, z - nz * 0.1, yy + 2.4, yy + 2.55, ux, uz, len / 2 + 0.15, 0.85, col('#5a6268'));
    glass.box(x - nx * 0.65, z - nz * 0.65, yy + 0.15, yy + 2.3, ux, uz, len / 2, 0.02, col('#9fc4d6'));
    for (const a of [-1, 1]) glass.box(x + ux * a * len / 2 - nx * 0.15, z + uz * a * len / 2 - nz * 0.15, yy + 0.15, yy + 2.3, nx, nz, 0.5, 0.02, col('#9fc4d6'));
    stopG.box(x - nx * 0.45, z - nz * 0.45, yy + 0.45, yy + 0.5, ux, uz, len / 2 - 0.3, 0.2, col('#8b8f93'));
  };
  const ZP0 = (I.zob || []).filter((Z) => /ZOB/.test(Z.n)).map((Z) => toPts(Z.p));
  for (const [x, z, , sh] of I.stops || []) {
    if (ZP0.some((P) => inPoly(x, z, P))) continue;
    const rd = roadAt(x, z, 14); const yy = terrH(x, z);
    let ux = 1, uz = 0, nx = 0, nzz = 1;
    if (rd) { ux = rd.ux; uz = rd.uz; const sx = Math.sign((x - rd.px) * -uz + (z - rd.pz) * ux) || 1; nx = -uz * sx; nzz = ux * sx; }   // n: from road towards the stop
    out.brk.push({ k: 'sign', x, z, y: yy, r: 0.06, sign: signs.length, parts: [stopG.part(() => stopG.box(x, z, yy, yy + 2.6, 1, 0, 0.04, 0.04, col('#9aa0a5')))] });
    signs.push([x + nx * 0.0, yy + 2.65, z + nzz * 0.0, Math.atan2(ux, uz)]);
    if (sh) { const sx = x + nx * 1.0 + ux * 3, sz = z + nzz * 1.0 + uz * 3; let g2; const g1 = stopG.part(() => { g2 = glass.part(() => shelter(sx, sz, ux, uz, yy)); });
      const wx = sx + uz * 0.65, wz = sz - ux * 0.65; out.brk.push({ k: 'shelter', x: sx, z: sz, y: yy, dx: ux * 4, dz: uz * 4, parts: [g1, g2], seg: [wx - ux * 2, wz - uz * 2, wx + ux * 2, wz + uz * 2] }); }
  }
  // ZOB: each bay (bus stop node inside the bus station) gets a raised island with a long canopy; buses wait at some
  const zobBus = [], ZP = (I.zob || []).filter((Z) => /ZOB/.test(Z.n)).map((Z) => toPts(Z.p));
  const inZob = (x, z) => ZP.some((P) => inPoly(x, z, P));
  let nBay = 0;
  for (const [x, z] of I.stops || []) {
    if (!inZob(x, z)) continue;
    const rd = roadAt(x, z, 12); if (!rd) continue;
    const ux = rd.ux, uz = rd.uz, sx = Math.sign((x - rd.px) * -uz + (z - rd.pz) * ux) || 1, nx = -uz * sx, nzz = ux * sx;   // n: lane -> bay
    const yy = terrH(x, z), cx = x + nx * 0.6, cz = z + nzz * 0.6;
    stopG.box(cx, cz, yy - 0.2, yy + 0.18, ux, uz, 6, 1.4, col('#b9b3a8'));
    for (const t of [-4.5, 0, 4.5]) stopG.box(cx + ux * t + nx * 0.6, cz + uz * t + nzz * 0.6, yy + 0.18, yy + 3.3, ux, uz, 0.08, 0.08, col('#4b5258'));
    stopG.box(cx, cz, yy + 3.3, yy + 3.48, ux, uz, 5.6, 1.9, col('#d8dadb'));
    glass.box(cx + nx * 1.2, cz + nzz * 1.2, yy + 0.4, yy + 2.5, ux, uz, 3.5, 0.02, col('#9fc4d6'));
    stopG.box(cx + nx * 0.9, cz + nzz * 0.9, yy + 0.6, yy + 0.65, ux, uz, 2.5, 0.22, col('#8b8f93'));
    signs.push([cx + ux * 5 - nx * 0.9, yy + 2.8, cz + uz * 5 - nzz * 0.9, Math.atan2(ux, uz)]);
    if (nBay++ % 2 === 0) zobBus.push([rd.px - nx * 0.2, terrH(rd.px, rd.pz), rd.pz - nzz * 0.2, ux, uz]);
  }
  out.stats.zobBays = nBay; out.zob = ZP;
  // city buses (12 m, white with a blue skirt)
  for (const [x, y, z, ux, uz] of zobBus) {
    const g = new Geo(), W = col('#f1f1ee'), BL = col('#1f4e9c'), WIN = col('#23292e'), TY = col('#151515');
    g.box(0, 0, 0.35, 3.0, 0, 1, 6, 1.27, W); g.box(0, 0, 1.25, 2.6, 0, 1, 6.01, 1.28, WIN); g.box(0, 0, 0.35, 0.8, 0, 1, 6.02, 1.285, BL);
    g.box(0, 5.98, 1.0, 2.75, 0, 1, 0.02, 1.15, WIN); g.box(0, 0, 3.0, 3.25, 0, 1, 4, 1.0, col('#d7d7d3'));
    for (const dz of [-3.6, 4.1]) for (const s2 of [-1, 1]) g.box(s2 * 1.1, dz, 0, 0.95, 0, 1, 0.48, 0.15, TY);
    const m = g.mesh(VC()); m.position.set(x, y + 0.02, z); m.rotation.y = Math.atan2(ux, uz); root.add(m);
  }
  if (stopG.p.length) root.add(TILE(stopG.mesh(VC()), 500));
  if (glass.p.length) { const gm = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false }); const g2 = glass.mesh(gm); g2.castShadow = false; root.add(TILE(g2, 500)); }
  if (signs.length) {
    const sg = new THREE.InstancedMesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshLambertMaterial({ map: sign, side: THREE.DoubleSide }), signs.length);
    signs.forEach(([x, y, z, a], k) => { e.set(0, a, 0); q.setFromEuler(e); m4.compose(v3.set(x, y, z), q, sc); sg.setMatrixAt(k, m4); }); root.add(sg);
    for (const o of out.brk) if (o.sign !== undefined) o.inst = [[sg, o.sign]];
  }
  out.stats.busStops = (I.stops || []).length; out.stats.zobBuses = zobBus.length;

  // ================================================================= per frame
  out.time = 0;
  out.tick = (dt, t) => {
    out.time = t;
    out.trainTick && out.trainTick(dt);
    out.lightTick(t);
    for (const B of out.barriers) {                                  // barrier closes when a train is within 160 m
      let near2 = false; for (const T of out.trains) if (!T.off && Math.hypot(T.x - B.x, T.z - B.z) < 160 + T.len / 2) near2 = true;
      B.closed = near2; B.k += ((near2 ? 1 : 0) - B.k) * Math.min(1, dt * 0.8);
      B.boom.rotation.z = Math.PI / 2 * 0.95 * (1 - B.k);
    }
  };
  out.stats.ms = Math.round(performance.now() - t0);
  return out;
}
