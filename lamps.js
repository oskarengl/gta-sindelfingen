// Street lamps along lit streets and paths (realism item 3, 2026-12-14). Street View: Sindelfingen's residential streets
// have slim grey poles about 6 m high whose top bends over into a small flat LED head, main roads have 9-10 m poles with a
// long straight arm and a flat head; footpaths have short post lamps. None of this was in the game.
//   data:      city/lamps.json from helper scripts/lamps.js (OSM ways with lit=yes etc.: 4450 ways)
//   placement: every 30-38 m along the way, on the pavement next to the kerb (one side on small streets, alternating on
//              wide ones), kept off other carriageways, buildings, walls, trees, posts (the city's collision grid)
//   drawing:   one InstancedMesh per type near the camera (refreshed as it moves), thin far stand-ins further out
//   signs:     give-way (DE:205) and stop (DE:206) signs at the 369 OSM nodes, on the right kerb of the approach,
//              facing the drivers who have to yield (approach = from the node towards its junction)
//   zones:     "Zone 30" signs (DE:274.1) at the 232 entrances of zone:maxspeed=DE:30 streets, on the right kerb a few
//              metres into the zone, facing the drivers who enter
//   names:     street-name signs at every junction of two named streets (white plate, black text, thin black border, the
//              German standard look), one post on a corner with a plate parallel to each street, text from one atlas
//   game:      each lamp and sign is a thin collision post
import * as THREE from 'three';

class G {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]); }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // a tube along a polyline of [x, y, z] points with radius r(i), n sides
  tube(P, R, col, n = 6) {
    const rings = P.map((p, i) => {
      const q = P[Math.min(i + 1, P.length - 1)], o = P[Math.max(i - 1, 0)];
      const t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], L = Math.hypot(...t) || 1; t[0] /= L; t[1] /= L; t[2] /= L;
      let u = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const a = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], la = Math.hypot(...a); a[0] /= la; a[1] /= la; a[2] /= la;
      const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
      const r = R(i);
      return Array.from({ length: n }, (_, k) => { const w = k / n * Math.PI * 2, cs = Math.cos(w) * r, sn = Math.sin(w) * r; return [p[0] + a[0] * cs + b[0] * sn, p[1] + a[1] * cs + b[1] * sn, p[2] + a[2] * cs + b[2] * sn]; });
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; this.quad(rings[i][k], rings[i][k1], rings[i + 1][k1], rings[i + 1][k], col); }
  }
  box(x0, y0, z0, x1, y1, z1, col, bottom) {
    const P = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
    this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), col); this.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), col);
    this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), col); this.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), col);
    this.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), col); this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), bottom || col);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const POLE = lin('#6e7378'), DARK = lin('#3d4247'), LENS = lin('#e8ecee'), BASE = lin('#4e5358');
// all lamps: local frame, pole at the origin, the road towards +x
function residential() {            // ~6 m grey pole, top bends over towards the road, small flat head
  const g = new G(), H = 5.9, P = [[0, 0, 0], [0, 0.6, 0], [0, H - 0.5, 0]];
  for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI / 2; P.push([0.42 * (1 - Math.cos(a)), H - 0.5 + 0.42 * Math.sin(a), 0]); }
  g.tube(P, (i) => (i < 2 ? 0.085 : 0.055 - 0.012 * i / P.length), POLE);
  g.box(0.3, H - 0.2, -0.15, 1.05, H - 0.05, 0.15, DARK, LENS);       // head, light underside
  g.box(-0.1, 0, -0.1, 0.1, 0.7, 0.1, BASE);                          // foot collar
  return g.geo();
}
function mainRoad() {               // ~9.5 m pole, straight arm 1.7 m over the road, flat LED head
  const g = new G(), H = 9.4;
  g.tube([[0, 0, 0], [0, 1, 0], [0, H, 0]], (i) => [0.12, 0.1, 0.065][i], POLE, 8);
  g.tube([[0, H - 0.3, 0], [0.5, H - 0.1, 0], [2.6, H + 0.02, 0]], () => 0.045, POLE);
  g.box(2.2, H - 0.16, -0.22, 3.4, H + 0.05, 0.22, DARK, LENS);
  g.box(-0.14, 0, -0.14, 0.14, 1.0, 0.14, BASE);
  return g.geo();
}
function pathLamp() {               // ~4 m post with a short cylinder lantern on top (footpaths, parks)
  const g = new G(), H = 3.9;
  g.tube([[0, 0, 0], [0, H, 0]], (i) => [0.07, 0.05][i], POLE);
  g.tube([[0, H, 0], [0, H + 0.45, 0]], () => 0.13, DARK, 8);
  g.tube([[0, H + 0.08, 0], [0, H + 0.3, 0]], () => 0.135, LENS, 8);
  return g.geo();
}
function farGeo() {                 // a thin pole for far away (scaled per lamp to its height)
  const g = new G(); g.tube([[0, 0, 0], [0, 1, 0]], (i) => [0.09, 0.06][i], POLE, 4); return g.geo();
}

export function buildLamps(env) {
  const { scene, CITY, data, terrH, collide, addCircle, camera } = env;
  const t0 = performance.now();
  let seed = 7654321; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // other carriageways (a lamp never stands on a road) and junction centres
  const drv = CITY.roads.filter((r) => r.d);
  const RC = 24, rgrid = new Map();
  drv.forEach((r) => { for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / RC)), seen = new Set();
    for (let k = 0; k <= n; k++) { const kk = Math.floor((ax + (bx - ax) * k / n) / RC) + ',' + Math.floor((az + (bz - az) * k / n) / RC); if (seen.has(kk)) continue; seen.add(kk); if (!rgrid.has(kk)) rgrid.set(kk, []); rgrid.get(kk).push([ax, az, bx, bz, r.w / 2]); } } });
  const onRoad = (x, z, pad) => { const cx = Math.floor(x / RC), cz = Math.floor(z / RC);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [ax, az, bx, bz, hw] of rgrid.get((cx + a) + ',' + (cz + b)) || []) {
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < hw + pad) return true; }
    return false; };
  const LC = 12, lgrid = new Map(), lk = (x, z) => Math.floor(x / LC) + ',' + Math.floor(z / LC);
  const tooClose = (x, z, d) => { const cx = Math.floor(x / LC), cz = Math.floor(z / LC);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz] of lgrid.get((cx + a) + ',' + (cz + b)) || []) if ((px - x) ** 2 + (pz - z) ** 2 < d * d) return true; return false; };

  const L = { x: [], z: [], y: [], h: [], k: [] };      // k: 0 residential, 1 main road, 2 path
  const stats = { ways: 0, lamps: 0, skipped: {} }, skip = (s) => { stats.skipped[s] = (stats.skipped[s] || 0) + 1; };
  const MAIN = new Set(['primary', 'secondary', 'primary_link', 'secondary_link']), PATH = new Set(['footway', 'path', 'cycleway', 'pedestrian']);
  const prio = (W) => (MAIN.has(W.t) ? 0 : PATH.has(W.t) ? 2 : 1);   // main roads first, paths last: path lamps never take a road lamp's spot
  [...data.ways].sort((a, b) => prio(a) - prio(b)).forEach((W, wi) => {
    if (W.b) return;
    const P = []; for (let i = 0; i < W.p.length; i += 2) P.push([W.p[i], W.p[i + 1]]);
    if (P.length < 2) return; stats.ways++;
    const kind = MAIN.has(W.t) ? 1 : PATH.has(W.t) ? 2 : 0;
    const step = kind === 1 ? 31 : kind === 2 ? 28 : 28;
    const off = kind === 2 ? 1.0 : W.w / 2 + 0.55;
    const alt = kind === 1 && W.w >= 9;                 // wide roads: sides alternate
    let side = (wi % 2) ? 1 : -1, s = step * (0.3 + rnd() * 0.6), n = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], Ls = Math.hypot(bx - ax, bz - az); if (Ls < 0.1) continue;
      const ux = (bx - ax) / Ls, uz = (bz - az) / Ls;
      for (; s < Ls; s += step) {
        const sd = alt ? (n % 2 ? side : -side) : side; n++;
        const nx = -uz * sd, nz = ux * sd;
        let ok = false, x = 0, z = 0;
        for (const ds of [0, 2.5, -2.5, 5, -5]) {       // slide a little along the kerb if the spot is taken
          const ss = s + ds; if (ss < 0 || ss > Ls) continue;
          x = ax + ux * ss + nx * off; z = az + uz * ss + nz * off;
          if (onRoad(x, z, kind === 2 ? 0.6 : 0.25)) { skip('road'); continue; }
          if (collide(x, z, 0.35).hit) { skip('collide'); continue; }
          if (tooClose(x, z, kind === 1 ? 18 : kind === 2 ? 22 : 15)) { skip('near'); continue; }
          ok = true; break;
        }
        if (!ok) continue;
        L.x.push(x); L.z.push(z); L.y.push(terrH(x, z)); L.h.push(Math.atan2(-nz, -nx) * 0 + Math.atan2(nz, -nx)); L.k.push(kind);   // local +x points at the road
        const key = lk(x, z); if (!lgrid.has(key)) lgrid.set(key, []); lgrid.get(key).push([x, z]);
        addCircle(x, z, 0.14); stats.lamps++;
      }
      s -= Ls;
    }
  });
  // ---------------------------------------------------------------- drawing
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
  const N = L.x.length, CAP = 2500;
  const near = [residential(), mainRoad(), pathLamp()].map((g, k) => { const m = new THREE.InstancedMesh(g, mat, CAP); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.name = 'lamps-' + k; scene.add(m); return m; });
  const far = new THREE.InstancedMesh(farGeo(), mat, Math.max(1, N)); far.count = 0; far.frustumCulled = false; far.name = 'lamps-far'; scene.add(far);
  const HEIGHT = [6.2, 9.5, 4.3];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), YA = new THREE.Vector3(0, 1, 0);
  const st = { last: null, NEAR: 230, FAR: 900 };
  function refresh(force) {
    const cx = camera.position.x, cz = camera.position.z;
    if (!force && st.last && Math.hypot(cx - st.last[0], cz - st.last[1]) < 15) return;
    st.last = [cx, cz];
    const cnt = [0, 0, 0]; let fc = 0;
    for (let i = 0; i < N; i++) {
      const d2 = (L.x[i] - cx) ** 2 + (L.z[i] - cz) ** 2; if (d2 > st.FAR * st.FAR) continue;
      V.set(L.x[i], L.y[i], L.z[i]);
      if (d2 < st.NEAR * st.NEAR && cnt[L.k[i]] < CAP) { Q.setFromAxisAngle(YA, L.h[i]); M.compose(V, Q, SC.set(1, 1, 1)); near[L.k[i]].setMatrixAt(cnt[L.k[i]]++, M); }
      else { Q.identity(); M.compose(V, Q, SC.set(1, HEIGHT[L.k[i]], 1)); far.setMatrixAt(fc++, M); }
    }
    near.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; });
    far.count = fc; far.instanceMatrix.needsUpdate = true;
  }
  refresh(true);
  stats.signs = buildSigns(data.signs || []);
  stats.names = buildNameSigns();
  stats.zones = buildZones(data.zones || []);
  stats.ms = Math.round(performance.now() - t0);
  return { stats, L, refresh, near, far, st };

  // ---------------------------------------------------------------- Zone 30 signs
  function buildZones(list) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 176; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 176); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 170);
    g.fillStyle = '#111'; g.font = 'bold 30px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ZONE', 64, 32);
    g.beginPath(); g.arc(64, 108, 46, 0, Math.PI * 2); g.fillStyle = '#c8102e'; g.fill(); g.beginPath(); g.arc(64, 108, 35, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = '#111'; g.font = 'bold 38px Arial, sans-serif'; g.fillText('30', 64, 110);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const n = Math.max(1, list.length), front = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.85), new THREE.MeshLambertMaterial({ map: tx }), n);
    const back = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.85), new THREE.MeshLambertMaterial({ color: '#8a8f93' }), n);
    const post = new G(); post.tube([[0, 0, 0], [0, 2.6, 0]], () => 0.03, POLE, 6); const postM = new THREE.InstancedMesh(post.geo(), mat, n);
    const q = new THREE.Quaternion(), qb = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    let k = 0;
    for (const [x0, z0, dx, dz, w] of list) {
      const rx = -dz, rz = dx;                                   // right-hand side of a driver entering the zone
      let x = 0, z = 0, ok = false;
      for (const into of [7, 10, 4, 13]) { x = x0 + dx * into + rx * (w / 2 + 0.7); z = z0 + dz * into + rz * (w / 2 + 0.7); if (!onRoad(x, z, 0.2) && !collide(x, z, 0.25).hit) { ok = true; break; } }
      if (!ok) continue;
      const y = terrH(x, z), h = Math.atan2(-dx, -dz);          // faces the drivers coming in
      q.setFromAxisAngle(Y, h); qb.setFromAxisAngle(Y, h + Math.PI);
      m4.compose(v.set(x, y, z), q, one); postM.setMatrixAt(k, m4);
      m4.compose(v.set(x - dx * 0.04, y + 2.15, z - dz * 0.04), q, one); front.setMatrixAt(k, m4);
      m4.compose(v.set(x - dx * 0.035, y + 2.15, z - dz * 0.035), qb, one); back.setMatrixAt(k, m4);
      addCircle(x, z, 0.07); k++;
    }
    for (const m of [front, back, postM]) { m.count = k; m.name = 'zone-signs'; m.computeBoundingSphere(); scene.add(m); }
    return k;
  }

  // ---------------------------------------------------------------- street-name signs
  function buildNameSigns() {
    const vk = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2), J = new Map();
    for (const r of drv) { if (!r.n || !r.pts || r.pts.length < 2 || r.tu) continue;
      r.pts.forEach(([x, z], i) => { const k = vk(x, z); let j = J.get(k); if (!j) J.set(k, j = { x, z, n: 0, arms: [] }); const end = i === 0 || i === r.pts.length - 1; j.n += end ? 1 : 2;
        for (const o of [i - 1, i + 1]) if (o >= 0 && o < r.pts.length) { const dx = r.pts[o][0] - x, dz = r.pts[o][1] - z, l = Math.hypot(dx, dz) || 1; j.arms.push({ n: r.n, w: r.w, dx: dx / l, dz: dz / l }); } }); }
    // also unnamed drivable roads count for the junction degree
    for (const r of drv) { if (r.n || !r.pts) continue; r.pts.forEach(([x, z], i) => { const j = J.get(vk(x, z)); if (j) j.n += (i === 0 || i === r.pts.length - 1) ? 1 : 2; }); }
    const names = [], nameIdx = new Map(), posts = [];
    const idx = (n) => { if (!nameIdx.has(n)) { nameIdx.set(n, names.length); names.push(n); } return nameIdx.get(n); };
    const placed = []; const nearPost = (x, z) => placed.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 30 * 30);
    for (const j of J.values()) {
      if (j.n < 3) continue;
      const a1 = j.arms[0], a2 = j.arms.find((a) => a.n !== a1.n); if (!a2) continue;
      if (nearPost(j.x, j.z)) continue;                    // one sign per junction cluster (dual carriageways, offsets)
      let spot = null;
      for (const [s1, s2] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {   // the four corners between the two streets
        const x = j.x + a1.dx * s1 * (a2.w / 2 + 1.1) + a2.dx * s2 * (a1.w / 2 + 1.1), z = j.z + a1.dz * s1 * (a2.w / 2 + 1.1) + a2.dz * s2 * (a1.w / 2 + 1.1);
        if (!onRoad(x, z, 0.3) && !collide(x, z, 0.3).hit) { spot = [x, z]; break; } }
      if (!spot) continue;
      placed.push(spot); addCircle(spot[0], spot[1], 0.07);
      posts.push([spot[0], terrH(spot[0], spot[1]), spot[1], [[idx(a1.n), a1.dx, a1.dz], [idx(a2.n), a2.dx, a2.dz]]]);
    }
    // atlas: 8 x 64 labels of 256 x 32 px (a 2048 px square), each plate a 4.4 : 1 white sign with black text and border
    const COLS = 8, ROWS = 64, LW = 256, LH = 32, cv = document.createElement('canvas'); cv.width = COLS * LW; cv.height = ROWS * LH;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    names.slice(0, COLS * ROWS).forEach((n, i) => { const x = (i % COLS) * LW, y = Math.floor(i / COLS) * LH;
      g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, LW - 6, LH - 6);
      g.fillStyle = '#111'; let fs = 21; g.font = `bold ${fs}px "DIN Alternate", "Arial Narrow", Arial, sans-serif`;
      while (g.measureText(n).width > LW - 20 && fs > 9) { fs--; g.font = `bold ${fs}px "Arial Narrow", Arial, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + LW / 2, y + LH / 2 + 1); });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const nPlates = posts.length * 4, geo = new THREE.PlaneGeometry(1.0, 0.23);
    const uvOff = new THREE.InstancedBufferAttribute(new Float32Array(nPlates * 2), 2); geo.setAttribute('uvOff', uvOff);
    const pm = new THREE.MeshLambertMaterial({ map: tex });
    pm.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uvOff;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv * vec2(${1 / COLS}, ${1 / ROWS}) + uvOff;`); };
    pm.customProgramCacheKey = () => 'namesign1';
    const plates = new THREE.InstancedMesh(geo, pm, Math.max(1, nPlates)), post = new G(); post.tube([[0, 0, 0], [0, 2.85, 0]], () => 0.035, POLE, 6);
    const postM = new THREE.InstancedMesh(post.geo(), mat, Math.max(1, posts.length));
    const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    let pc = 0;
    posts.forEach(([x, y, z, pl], k) => {
      m4.compose(v.set(x, y, z), q.identity(), one); postM.setMatrixAt(k, m4);
      pl.forEach(([ni, dx, dz], h) => {
        const py = y + (h ? 2.38 : 2.66), cx = x + dx * 0.5, cz = z + dz * 0.5;   // plate runs along its street, half of it beside the post
        for (const flip of [0, Math.PI]) {                                       // readable from both sides
          const a = Math.atan2(-dz, dx) + flip;                                  // plane normal across the street
          q.setFromAxisAngle(Y, a); const nx = Math.sin(a) * 0.012, nz = Math.cos(a) * 0.012;
          m4.compose(v.set(cx + nx, py, cz + nz), q, one); plates.setMatrixAt(pc, m4);
          const i = Math.min(ni, COLS * ROWS - 1); uvOff.setXY(pc, (i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS); pc++;
        }
      });
    });
    plates.count = pc; postM.count = posts.length; uvOff.needsUpdate = true;
    for (const m of [plates, postM]) { m.name = 'name-signs'; m.computeBoundingSphere(); scene.add(m); }
    return { posts: posts.length, names: names.length };
  }

  // ---------------------------------------------------------------- give-way and stop signs
  function buildSigns(list) {
    const deg = new Map(), vk = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
    for (const r of drv) r.pts.forEach(([x, z], i) => { const k = vk(x, z); const d = deg.get(k) || { x, z, n: 0, w: 0, rs: [] }; d.n += (i === 0 || i === r.pts.length - 1) ? 1 : 2; d.rs.push(r); deg.set(k, d); });
    const near = (x, z) => {     // nearest drivable segment: road, point index, projection
      let best = null; const cx = Math.floor(x / RC), cz = Math.floor(z / RC);
      for (const r of drv) { if (!r.pts || r.pts.length < 2) continue;
        const P = r.pts; if (Math.abs(P[0][0] - x) > 3000) continue;
        for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
          if (d < 15 && (!best || d < best.d)) best = { r, i, t, d }; } }
      return best; };
    const out = [], lines = [];
    for (const [x, z, type] of list) {
      const b = near(x, z); if (!b) continue;
      const P = b.r.pts;
      // walk both ways along the road to the first junction; the closer one is where the sign's traffic is heading
      let J = null, bestD = 60, JW = 0, JB = null;
      for (const dir of [1, -1]) { let dist = 0, px = x, pz = z;
        for (let k = dir > 0 ? b.i + 1 : b.i; k >= 0 && k < P.length; k += dir) { dist += Math.hypot(P[k][0] - px, P[k][1] - pz); px = P[k][0]; pz = P[k][1];
          if (dist > bestD) break; const d = deg.get(vk(px, pz)); if (d && d.n >= 3) { J = [px, pz]; bestD = dist; JW = Math.max(0, ...d.rs.filter((q) => q !== b.r).map((q) => q.w)); JB = b.r; break; } } }
      let ax, az;
      if (J) { ax = J[0] - x; az = J[1] - z; } else { const [p0, p1] = [P[b.i], P[b.i + 1]]; ax = p1[0] - p0[0]; az = p1[1] - p0[1]; }
      const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
      const rx = -az, rz = ax, off = b.r.w / 2 + 0.7;          // right-hand kerb of the approach
      let sx = x + rx * off, sz = z + rz * off;
      for (const back of [0, 2, 4, -2]) { const tx = sx - ax * back, tz = sz - az * back; if (!onRoad(tx, tz, 0.2) && !collide(tx, tz, 0.25).hit) { sx = tx; sz = tz; break; } }
      out.push([sx, terrH(sx, sz), sz, Math.atan2(-ax, -az), type]);   // the plate faces back down the approach
      // the wait line (Z.341, broken, 0.5 m dashes) or stop line (Z.294, solid) across the approach's own half, at the edge of the crossing road
      if (J && JW && bestD > JW / 2 + 1) { const lx = J[0] - ax * (JW / 2 + 0.9), lz = J[1] - az * (JW / 2 + 0.9); lines.push([lx, lz, ax, az, JB.o ? JB.w : JB.w / 2, JB.o ? -JB.w / 2 : 0, type]); }
      addCircle(sx, sz, 0.08);
    }
    // meshes: grey post, plate front (canvas texture), plate back (grey)
    const tex = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const giveWayT = (c1, c2) => tex((g) => { const tri = (s, col) => { g.beginPath(); g.moveTo(64 - 60 * s, 12 + 6 * (1 - s)); g.lineTo(64 + 60 * s, 12 + 6 * (1 - s)); g.lineTo(64, 12 + 104 * s + 6 * (1 - s)); g.closePath(); g.fillStyle = col; g.fill(); };
      g.lineJoin = 'round'; tri(1, c1); tri(0.66, c2); });
    const stopT = (c1, c2, text) => tex((g) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); } g.closePath(); g.fillStyle = c1; g.fill();
      g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); } g.closePath(); g.fillStyle = c2; g.fill();
      if (text) { g.fillStyle = '#fff'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 66); } });
    const post = new G(); post.tube([[0, 0, 0], [0, 2.75, 0]], () => 0.03, POLE, 6);
    const postM = new THREE.InstancedMesh(post.geo(), mat, Math.max(1, out.length)), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const plate = (map, w, h) => new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.5 }), Math.max(1, out.length));
    const fronts = [plate(giveWayT('#c8102e', '#ffffff'), 1.0, 1.0), plate(stopT('#ffffff', '#c8102e', true), 0.85, 0.85)];
    const backs = [plate(giveWayT('#8a8f93', '#8a8f93'), 1.0, 1.0), plate(stopT('#8a8f93', '#8a8f93', false), 0.85, 0.85)];   // plain metal backs
    const cnt = [0, 0]; let pc = 0;
    for (const [x, y, z, h, type] of out) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h);
      m4.compose(v.set(x, y, z), q, one); postM.setMatrixAt(pc, m4);
      const fx = Math.sin(h), fz = Math.cos(h), py = y + (type ? 2.35 : 2.4);
      m4.compose(v.set(x + fx * 0.04, py, z + fz * 0.04), q, one); fronts[type].setMatrixAt(cnt[type]++, m4);
      const qb = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
      m4.compose(v.set(x + fx * 0.035, py, z + fz * 0.035), qb, one); backs[type].setMatrixAt(cnt[type] - 1, m4); pc++;
    }
    postM.count = pc; fronts.forEach((f, k) => { f.count = cnt[k]; backs[k].count = cnt[k]; }); [postM, ...backs, ...fronts].forEach((m) => { m.name = 'signs'; m.computeBoundingSphere(); scene.add(m); });
    // road paint: quads draped on the ground (they never sit on a bridge deck: give-way nodes are at junctions)
    const lp = [], quad = (cx, cz, ux, uz, hu, hv, y0) => { const vx = -uz, vz = ux, P = [[-hu, -hv], [hu, hv], [hu, -hv], [-hu, -hv], [-hu, hv], [hu, hv]];   // counter-clockwise seen from above
      for (const [a, c] of P) { const x = cx + ux * a + vx * c, z = cz + uz * a + vz * c; lp.push(x, terrH(x, z) + y0, z); } };
    for (const [x, z, ax, az, w, o0, type] of lines) {
      const rx = -az, rz = ax, a = o0 + 0.15, b = o0 + w - 0.15;                   // across the lane(s), right of the centre line
      if (type) quad(x + rx * (a + b) / 2, z + rz * (a + b) / 2, rx, rz, (b - a) / 2, 0.25, 0.18);
      else {
        for (let o = a; o + 0.5 <= b; o += 0.75) quad(x + rx * (o + 0.25), z + rz * (o + 0.25), rx, rz, 0.25, 0.25, 0.18);
        // Z.342 give-way triangle in the lane, 4-10 m before the line: an outlined triangle, base towards the junction
        const m = (a + b) / 2, cx = x + rx * m - ax * 4.5, cz = z + rz * m - az * 4.5, hb = Math.min(0.6, (b - a) / 2 - 0.3);
        if (hb > 0.4) { const B1 = [cx + rx * hb + ax * 1.5, cz + rz * hb + az * 1.5], B2 = [cx - rx * hb + ax * 1.5, cz - rz * hb + az * 1.5], T = [cx - ax * 1.5, cz - az * 1.5];
          for (const [p1, p2] of [[B1, B2], [B2, T], [T, B1]]) { const mx = (p1[0] + p2[0]) / 2, mz = (p1[1] + p2[1]) / 2, dx = p2[0] - p1[0], dz = p2[1] - p1[1], L = Math.hypot(dx, dz);
            quad(mx, mz, dx / L, dz / L, L / 2 + 0.08, 0.1, 0.18); } }
      }
    }
    if (lp.length) { const gq = new THREE.BufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); gq.setAttribute('normal', new THREE.Float32BufferAttribute(lp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      const pm = new THREE.Mesh(gq, new THREE.MeshLambertMaterial({ color: '#ecebe4', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
      pm.renderOrder = 14; pm.name = 'wait-lines'; pm.receiveShadow = true; scene.add(pm); }
    return { giveWay: cnt[0], stop: cnt[1], lines: lines.length };
  }
}
