// Front gardens (realism item 6, 2026-12-14): the soft round bushes that the surface model puts along street fronts
// become what Street View shows there: trimmed box hedges (thuja, privet, hornbeam) and now and then a low sandstone
// or rendered garden wall with the bushes kept behind it.
// buildFronts({ scene, bushes, roads, buildings, terrH, addCircle, hash, hedgeRow }) -> { bushes (the ones that stay), stats }
//   hedgeRow(points, h, w): city.html's hedge builder (rows of leaf clumps, Oskar's chosen hedge look)
//   bushes: Float32Array, 7 numbers each (x, z, h, hedgeFlag, r, g, b) as foliage.js buildBushes reads them
//   - a bush counts as a street-front bush when it stands 1.6-5 m behind the kerb of a drivable, non-service road
//   - per road side, those bushes sorted along the road form runs (gaps under 4.5 m); a run of 2+ bushes becomes one
//     hedge line at their median kerb distance (1 in 5 a low wall 0.9 m nearer the street, the bushes kept behind it)
//   - the line is cut where a path, drive or road crosses it and where it would run into a building
import * as THREE from 'three';
export function buildFronts({ scene, bushes, roads, buildings, kinds, barriers, terrH, addCircle, hash, hedgeRow }) {
  const N = bushes.length / 7, drv = roads.filter((r) => r.d && r.t !== 'service' && !r.tu && !r.b && r.pts && r.pts.length > 1);
  const C = 16, grid = new Map(), put = (g, x0, z0, x1, z1, v) => { for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++) for (let gz = Math.floor(z0 / C); gz <= Math.floor(z1 / C); gz++) { const k = gx * 100003 + gz; let L = g.get(k); if (!L) g.set(k, (L = [])); L.push(v); } };
  drv.forEach((r, ri) => { for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1]; put(grid, Math.min(ax, bx) - 8, Math.min(az, bz) - 8, Math.max(ax, bx) + 8, Math.max(az, bz) + 8, [ri, i]); } });
  // every road and path (drives, footways too), for cutting the hedge where something crosses it
  const allG = new Map(), all = roads.filter((r) => !r.tu && r.pts && r.pts.length > 1);
  all.forEach((r) => { const hw = r.d ? r.w / 2 + 0.4 : Math.max(1.0, (r.w || 2) / 2 + 0.3); for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1]; put(allG, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), [r, i, hw]); } });
  const bG = new Map(); for (const b of buildings) if (b.fp) for (const t of b.fp) put(bG, Math.min(t[0][0], t[1][0], t[2][0]), Math.min(t[0][1], t[1][1], t[2][1]), Math.max(t[0][0], t[1][0], t[2][0]), Math.max(t[0][1], t[1][1], t[2][1]), t);
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return [Math.hypot(ax + dx * t - x, az + dz * t - z), t]; };
  const blocked = (x, z, own) => {
    const k = Math.floor(x / C) * 100003 + Math.floor(z / C);
    for (const [r, i, hw] of allG.get(k) || []) { if (r === own) continue; const [d] = segD(x, z, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]); if (d < hw) return true; }
    for (const t of bG.get(k) || []) { const [a, b, c] = t, d1 = (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (z - b[1]), d2 = (x - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (z - c[1]), d3 = (x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1]);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true; }
    return false;
  };
  // street-front bushes: nearest road, side, position along it (s) and distance behind the kerb (e)
  const cand = new Map(), keep = new Uint8Array(N).fill(1);
  for (let i = 0; i < N; i++) {
    const o = i * 7, x = bushes[o], z = bushes[o + 1]; if (bushes[o + 3] >= 1) continue;   // OSM hedges stay as they are
    let best = null;
    for (const [ri, si] of grid.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) { const r = drv[ri], [ax, az] = r.pts[si], [bx, bz] = r.pts[si + 1], [d, t] = segD(x, z, ax, az, bx, bz);
      if (!best || d < best.d) best = { d, ri, si, t, side: Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax)) }; }
    if (!best) continue;
    const r = drv[best.ri], e = best.d - r.w / 2; if (e < 1.6 || e > 5) continue;
    let s = 0; for (let k = 0; k < best.si; k++) s += Math.hypot(r.pts[k + 1][0] - r.pts[k][0], r.pts[k + 1][1] - r.pts[k][1]);
    s += best.t * Math.hypot(r.pts[best.si + 1][0] - r.pts[best.si][0], r.pts[best.si + 1][1] - r.pts[best.si][1]);
    const key = best.ri * 2 + (best.side > 0 ? 1 : 0); let L = cand.get(key); if (!L) cand.set(key, (L = [])); L.push({ i, s, e, h: bushes[o + 2], c: [bushes[o + 4], bushes[o + 5], bushes[o + 6]] });
  }
  // point at arc length s along road r, offset d to its left (+) / right (-) side as the cross product above counts it
  const at = (r, s, d) => { let acc = 0; for (let k = 0; k < r.pts.length - 1; k++) { const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1], L = Math.hypot(bx - ax, bz - az);
      if (acc + L >= s || k === r.pts.length - 2) { const t = Math.max(0, Math.min(1, (s - acc) / (L || 1))), ux = (bx - ax) / (L || 1), uz = (bz - az) / (L || 1); return [ax + (bx - ax) * t - uz * d, az + (bz - az) * t + ux * d, ux, uz]; } acc += L; } };
  const pieces = [], walls = [];   // [x, z, yaw, len, h, w, r, g, b]
  let runs = 0, hedgeM = 0, wallM = 0, removed = 0; const occ = new Map();   // road side -> [s0, s1] already fronted
  for (const [key, L] of cand) {
    const r = drv[key >> 1], side = key & 1 ? 1 : -1; L.sort((a, b) => a.s - b.s);
    const groups = []; let g = [L[0]]; for (let k = 1; k < L.length; k++) { if (L[k].s - L[k - 1].s < 4.5) g.push(L[k]); else { groups.push(g); g = [L[k]]; } } groups.push(g);
    for (const G of groups) {
      if (G.length < 2 || G[G.length - 1].s - G[0].s < 2.2) continue;
      runs++; (occ.get(key) || occ.set(key, []).get(key)).push([G[0].s - 2, G[G.length - 1].s + 2]);
      const es = G.map((b) => b.e).sort((a, b) => a - b), e = Math.max((r.w >= 7 ? 3 : 2.5) + 0.45, es[es.length >> 1])   // behind the 2.5-3 m pavement city.html draws, hs = G.map((b) => b.h).sort((a, b) => a - b), hm = hs[hs.length >> 1];
      const s0 = G[0].s - 0.9, s1 = G[G.length - 1].s + 0.9, wall = hash(key * 3.3 + G[0].s) < 0.2;
      const d = side * (r.w / 2 + e - (wall ? 0.9 : 0)), h = wall ? 0.55 + hash(G[0].s) * 0.25 : Math.max(0.9, Math.min(1.35, hm * 0.7)), w = wall ? 0.3 : 0.65 + hash(G[0].s * 1.7) * 0.25;
      const col = wall ? (hash(key + 0.7) < 0.5 ? [196, 170, 128] : [214, 208, 196]) : [Math.min(...G.map((b) => b.c[0])), G[0].c[1], G[0].c[2]];
      // walk the line in steps of <= 1.6 m, open where blocked
      const n = Math.max(1, Math.ceil((s1 - s0) / 1.6)), step = (s1 - s0) / n;
      for (let k = 0; k < n; k++) {
        const a = at(r, s0 + k * step, d), b = at(r, s0 + (k + 1) * step, d), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (blocked(a[0], a[1], r) || blocked(b[0], b[1], r) || blocked(mx, mz, r)) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + (wall ? 0.02 : 0.25); if (len < 0.3) continue;
        if (wall) walls.push([mx, mz, Math.atan2(b[1] - a[1], b[0] - a[0]), len, h, w, ...col]); else { hedgeRow([[a[0], a[1]], [b[0], b[1]]], h, w); pieces.push(1); }   // hedges: the same leaf-clump rows as the OSM hedges
        for (let q = 0; q < len; q += 0.9) addCircle(a[0] + (b[0] - a[0]) * q / len, a[1] + (b[1] - a[1]) * q / len, w / 2 + 0.05);
        if (wall) wallM += len; else hedgeM += len;
      }
      if (!wall) for (const b of G) { keep[b.i] = 0; removed++; }   // the hedge replaces its bushes; a wall stands in front of them
    }
  }
  // garden fences (critic: "fences and gates missing, the biggest missing family"): in front of houses 3.5-12 m behind
  // the kerb of a drivable road, where no hedge, wall or OSM barrier fronts the plot: every plot gets a
  // wooden picket, steel-bar or welded-mesh fence about 1 m high at the back of the pavement, gates open at drives and
  // paths. Pushed into CITY.barriers, so buildBarriers draws them (posts, ground following, collisions).
  let fences = 0, fenceM = 0; const extra = [];
  if (kinds && barriers) {
    const oG = new Map(); for (const B of barriers) { const p = B.p; for (let i = 0; i + 3 < p.length; i += 2) put(oG, Math.min(p[i], p[i + 2]) - 3, Math.min(p[i + 1], p[i + 3]) - 3, Math.max(p[i], p[i + 2]) + 3, Math.max(p[i + 1], p[i + 3]) + 3, [p[i], p[i + 1], p[i + 2], p[i + 3]]); }
    const nearOld = (x, z) => { for (const [ax, az, bx, bz] of oG.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) if (segD(x, z, ax, az, bx, bz)[0] < 2.5) return true; return false; };
    const wG = new Map(); drv.forEach((r, ri) => { if (!/residential|living_street|unclassified|tertiary/.test(r.t)) return; for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1]; put(wG, Math.min(ax, bx) - 16, Math.min(az, bz) - 16, Math.max(ax, bx) + 16, Math.max(az, bz) + 16, [ri, i]); } });
    const cum = drv.map((r) => { const a = [0]; for (let k = 0; k < r.pts.length - 1; k++) a.push(a[k] + Math.hypot(r.pts[k + 1][0] - r.pts[k][0], r.pts[k + 1][1] - r.pts[k][1])); return a; });
    const plots = [];
    buildings.forEach((b, bi) => {
      if (kinds[bi] !== 'house' || !b.fp || !b.fp.length) return;
      const V = []; for (const t of b.fp) for (const v of t) V.push(v);
      // nearest suitable road to the footprint
      let best = null;
      for (const [x, z] of V) for (const [ri, si] of wG.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) { const r = drv[ri], [ax, az] = r.pts[si], [bx, bz] = r.pts[si + 1], [d] = segD(x, z, ax, az, bx, bz); if (!best || d - r.w / 2 < best.e) best = { e: d - r.w / 2, ri }; }
      if (!best || best.e < 4.2 || best.e > 12) return;
      const r = drv[best.ri]; let s0 = 1e9, s1 = -1e9, side = 0;
      for (const [x, z] of V) { let bd = 1e9, bs = 0, sd = 0; for (let k = 0; k < r.pts.length - 1; k++) { const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1], [d, t] = segD(x, z, ax, az, bx, bz); if (d < bd) { bd = d; bs = cum[best.ri][k] + t * (cum[best.ri][k + 1] - cum[best.ri][k]); sd = Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax)); } } s0 = Math.min(s0, bs); s1 = Math.max(s1, bs); side += sd; }
      if (s1 - s0 > 40 || !side) return;
      plots.push({ bi, ri: best.ri, key: best.ri * 2 + (side > 0 ? 1 : 0), s0: Math.max(0, s0 - 4), s1: Math.min(cum[best.ri][r.pts.length - 1], s1 + 4), e: best.e });
    });
    plots.sort((a, b) => a.key - b.key || a.s0 - b.s0);
    for (const P of plots) {
      const u = hash(P.bi * 2.31 + 0.4); if (u < 0.15) continue;   // open lawn
      const O = occ.get(P.key) || (occ.set(P.key, []), occ.get(P.key)); let s0 = P.s0, s1 = P.s1;
      for (const [a, b] of O) { if (a <= s0 && b >= s1) { s1 = s0; break; } if (a <= s0 && b > s0) s0 = b; else if (a < s1 && b >= s1) s1 = a; }
      if (s1 - s0 < 3) continue; O.push([s0, s1]);
      const r = drv[P.ri], side = P.key & 1 ? 1 : -1, d = side * (r.w / 2 + Math.min((r.w >= 7 ? 3 : 2.5) + 0.15, P.e - 1.6));   // at the back of the pavement
      const hedgeP = u > 0.85, m = u < 0.43 ? 'wood' : u < 0.7 ? 'metal' : '', plinth = m !== 'wood' && hash(P.bi * 5.7) < 0.55, h = m === 'wood' ? 0.95 : m === 'metal' ? 1.05 : 1.0;   // '' = welded mesh panels in buildBarriers
      const n = Math.max(1, Math.ceil((s1 - s0) / 1.2)), st = (s1 - s0) / n; let run = [];
      const flush = () => { if (run.length >= 2 && hedgeP) { const H = 0.95 + hash(P.bi * 4.1) * 0.3; hedgeRow(run, H, 0.75); for (const [x, z] of run) addCircle(x, z, 0.45); hedgeM += Math.hypot(run[run.length - 1][0] - run[0][0], run[run.length - 1][1] - run[0][1]); run = []; return; } if (run.length >= 2) { const L = Math.hypot(run[run.length - 1][0] - run[0][0], run[run.length - 1][1] - run[0][1]); if (L > 1.4) { barriers.push({ p: run.flat(), k: 'fence', m, h: h + (plinth ? 0.35 : 0), front: 1 }); fences++; fenceM += L;
          if (plinth) for (let k = 0; k < run.length - 1; k++) { const [ax, az] = run[k], [bx, bz] = run[k + 1]; walls.push([(ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax), Math.hypot(bx - ax, bz - az) + 0.03, 0.4, 0.26, ...(hash(P.bi) < 0.6 ? [222, 218, 208] : [190, 168, 130])]); } } } run = []; };
      for (let k = 0; k <= n; k++) { const a = at(r, s0 + k * st, d); if (blocked(a[0], a[1], r) || nearOld(a[0], a[1])) { flush(); continue; } run.push([Math.round(a[0] * 100) / 100, Math.round(a[1] * 100) / 100]); }
      flush();
      // planting behind the fence: 1-3 shrubs or a small conifer, 0.8-1.4 m back
      const ns = 1 + Math.floor(hash(P.bi * 7.3) * 3);
      for (let q = 0; q < ns; q++) { const sq = s0 + (q + 0.5) / ns * (s1 - s0) + (hash(P.bi + q) - 0.5) * 1.5, a = at(r, sq, d + side * (0.8 + hash(P.bi * 3 + q) * 0.6)); if (blocked(a[0], a[1], r)) continue;
        const con = hash(P.bi * 1.9 + q) < 0.3, hh = con ? 1.6 + hash(q + P.bi) * 1.0 : 0.7 + hash(q * 3 + P.bi) * 0.6;
        extra.push(a[0], a[1], hh, 0, con ? 46 : 70 + hash(q) * 25, con ? 70 : 96 + hash(q + 1) * 20, con ? 40 : 50); }
    }
  }
  // walls: unit boxes, plain render or sandstone
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const mk = (list, mat, name, tint) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach(([x, z, yaw, len, h, w, R, G, B], i) => { q.setFromAxisAngle(Y, -yaw); im.setMatrixAt(i, m4.compose(v.set(x, terrH(x, z) - 0.08, z), q, sc.set(len, h + 0.08, w)));
      tint(c, R, G, B, i); im.setColorAt(i, c); });
    im.castShadow = true; im.receiveShadow = true; im.name = name; im.computeBoundingSphere(); scene.add(im); return im;
  };
  const wallMesh = mk(walls, new THREE.MeshLambertMaterial(), 'front-walls', (c, R, G, B) => c.setRGB(R / 255, G / 255, B / 255, THREE.SRGBColorSpace));
  const out = []; for (let i = 0; i < N; i++) if (keep[i]) for (let k = 0; k < 7; k++) out.push(bushes[i * 7 + k]);
  for (const v of extra) out.push(v);
  return { bushes: new Float32Array(out), wallMesh, stats: { runs, hedgeM: Math.round(hedgeM), wallM: Math.round(wallM), removed, pieces: pieces.length, fences, fenceM: Math.round(fenceM) } };
}
