// Roof overhangs and chimneys for the LGL LoD2 roofs (realism item 5, 2026-12-14).
// LoD2 roofs stop exactly at the wall line; real houses in Sindelfingen have 30-60 cm eaves and gable verges with a
// fascia board, and most older houses a chimney near the ridge.
// roofEaves(pos, bid, opt) takes the roof triangles (flat xyz, 9 numbers each) and their building ids and returns new
// arrays with the overhang strips appended, so they get the roof's own type, colour and pattern downstream.
//   - only pitched faces (slope between ~15 and ~75 degrees) get overhangs, on their open edges: an edge that no other
//     roof triangle shares, whose outward direction does not climb (no strip up into a higher wall), at least 0.8 m long
//   - no strip where the overhang would reach into the roof of another building (row houses, attached garages)
//   - eaves: the face's own plane continued 0.42 m (horizontally) out; verges: 0.32 m; then a 0.16 m fascia down
// chimneyList(pos, bid, kinds, hash) returns [x, yBase, z, height, colourIndex] for about 55 % of houses.
export function roofEaves(pos, bid, opt = {}) {
  const EAVE = opt.eave ?? 0.42, VERGE = opt.verge ?? 0.32, FASCIA = opt.fascia ?? 0.16;
  const nT = bid.length / 3, q = (v) => Math.round(v * 20);
  // vertex ids from a numeric hash of the 5 cm grid position (a rare collision only costs one overhang), edge = id pair
  const ids = new Map(), keys = new Int32Array(bid.length);
  for (let v = 0; v < bid.length; v++) { const h = (q(pos[v * 3]) * 73856093) ^ (q(pos[v * 3 + 1]) * 19349663) ^ (q(pos[v * 3 + 2]) * 83492791); let id = ids.get(h); if (id === undefined) ids.set(h, (id = ids.size)); keys[v] = id; }
  const ek = (a, b) => (a < b ? a * 1048576 + b : b * 1048576 + a);
  const cnt = new Map();
  for (let t = 0; t < nT; t++) for (let e = 0; e < 3; e++) { const k = ek(keys[t * 3 + e], keys[t * 3 + (e + 1) % 3]); cnt.set(k, (cnt.get(k) || 0) + 1); }
  // xz grid of all roof triangles, for the "would it reach into a neighbour's roof" test
  const C = 4, grid = new Map(), cell = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  for (let t = 0; t < nT; t++) {
    const o = t * 9; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < 3; k++) { x0 = Math.min(x0, pos[o + k * 3]); x1 = Math.max(x1, pos[o + k * 3]); z0 = Math.min(z0, pos[o + k * 3 + 2]); z1 = Math.max(z1, pos[o + k * 3 + 2]); }
    for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++) for (let gz = Math.floor(z0 / C); gz <= Math.floor(z1 / C); gz++) { const k = gx * 100003 + gz; let L = grid.get(k); if (!L) grid.set(k, (L = [])); L.push(t); }
  }
  const inOther = (x, z, b) => {
    const L = grid.get(cell(x, z)); if (!L) return false;
    for (const t of L) { if (bid[t * 3] === b) continue; const o = t * 9;
      const ax = pos[o], az = pos[o + 2], bx = pos[o + 3], bz = pos[o + 5], cx = pos[o + 6], cz = pos[o + 8];
      const d1 = (x - bx) * (az - bz) - (ax - bx) * (z - bz), d2 = (x - cx) * (bz - cz) - (bx - cx) * (z - cz), d3 = (x - ax) * (cz - az) - (cx - ax) * (z - az);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true; }
    return false;
  };
  const add = [], addB = [], gut = [], ridge = []; let eaves = 0, verges = 0, skipped = 0;
  { const own = new Map();   // edge -> [triangle, third-vertex height] for the two faces of a shared edge
    for (let t = 0; t < nT; t++) for (let e = 0; e < 3; e++) { const k = ek(keys[t * 3 + e], keys[t * 3 + (e + 1) % 3]); if (cnt.get(k) !== 2) continue;
      const o = t * 9, ya = pos[o + e * 3 + 1], yb = pos[o + ((e + 1) % 3) * 3 + 1], yc = pos[o + ((e + 2) % 3) * 3 + 1];
      if (Math.abs(ya - yb) > 0.08 || yc > Math.min(ya, yb) - 0.4) continue;
      const L = own.get(k); if (!L) { own.set(k, [t, e]); continue; }
      if (bid[t * 3] !== bid[L[0] * 3]) continue;
      const o2 = L[0] * 9, e2 = L[1], ax = pos[o2 + e2 * 3], ay = pos[o2 + e2 * 3 + 1], az = pos[o2 + e2 * 3 + 2], bx = pos[o2 + ((e2 + 1) % 3) * 3], by = pos[o2 + ((e2 + 1) % 3) * 3 + 1], bz = pos[o2 + ((e2 + 1) % 3) * 3 + 2];
      if (Math.hypot(bx - ax, bz - az) > 0.8) ridge.push(ax, ay, az, bx, by, bz, bid[t * 3]); } }
  const tri = (a, b, c, B) => { add.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); addB.push(B, B, B); };
  for (let t = 0; t < nT; t++) {
    const o = t * 9, B = bid[t * 3];
    const P = [[pos[o], pos[o + 1], pos[o + 2]], [pos[o + 3], pos[o + 4], pos[o + 5]], [pos[o + 6], pos[o + 7], pos[o + 8]]];
    const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], wx = P[2][0] - P[0][0], wy = P[2][1] - P[0][1], wz = P[2][2] - P[0][2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny, nz) || 1e-9, cs = Math.abs(ny) / nl;
    if (cs > 0.94 || cs < 0.26) continue;                                    // flat or shallow (parapets, lean-tos) or near-vertical
    for (let e = 0; e < 3; e++) {
      if (cnt.get(ek(keys[t * 3 + e], keys[t * 3 + (e + 1) % 3])) !== 1) continue;
      const a = P[e], b = P[(e + 1) % 3], c = P[(e + 2) % 3];
      const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], el2 = ex * ex + ey * ey + ez * ez;
      if (el2 < 0.64) continue;
      const tx = c[0] - a[0], ty = c[1] - a[1], tz = c[2] - a[2], f = (tx * ex + ty * ey + tz * ez) / el2;
      let ox = -(tx - ex * f), oy = -(ty - ey * f), oz = -(tz - ez * f);    // in the face's plane, away from it
      const hl = Math.hypot(ox, oz); if (hl < 0.15) continue;
      const eave = Math.abs(ey) / Math.sqrt(el2) < 0.25;                   // a level edge: eave; a sloping one: verge
      const s = (eave ? EAVE : VERGE) / hl; ox *= s; oy *= s; oz *= s;
      if (oy > 0.05) { skipped++; continue; }                               // would climb: an edge against a higher wall
      const mx = (a[0] + b[0]) / 2 + ox * 1.4, mz = (a[2] + b[2]) / 2 + oz * 1.4;
      if (inOther(mx, mz, B) || inOther(a[0] + ox * 1.4 + ex * 0.1, a[2] + oz * 1.4 + ez * 0.1, B) || inOther(b[0] + ox * 1.4 - ex * 0.1, b[2] + oz * 1.4 - ez * 0.1, B)) { skipped++; continue; }
      const a2 = [a[0] + ox, a[1] + oy, a[2] + oz], b2 = [b[0] + ox, b[1] + oy, b[2] + oz];
      const a3 = [a2[0], a2[1] - FASCIA, a2[2]], b3 = [b2[0], b2[1] - FASCIA, b2[2]];
      tri(a, b, b2, B); tri(a, b2, a2, B); tri(a2, b2, b3, B); tri(a2, b3, a3, B);
      if (eave) { eaves++; gut.push(a3[0], a3[1], a3[2], b3[0], b3[1], b3[2], ox / EAVE * 0.06, oz / EAVE * 0.06); } else verges++;
    }
  }
  const P2 = new Float32Array(pos.length + add.length); P2.set(pos); P2.set(add, pos.length);
  const B2 = new bid.constructor(bid.length + addB.length); B2.set(bid); B2.set(addB, bid.length);
  return { pos: P2, bid: B2, gut, ridge, stats: { eaves, verges, skipped, ridges: ridge.length / 7, tris: add.length / 9 } };
}

// chimneys: on pitched house roofs between 50 and 320 m2 (roof area), near the ridge on one slope
export function chimneyList(pos, bid, kinds, hash) {
  const nT = bid.length / 3, top = new Map(), area = new Map();
  for (let t = 0; t < nT; t++) {
    const o = t * 9, B = bid[t * 3];
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2], wx = pos[o + 6] - pos[o], wy = pos[o + 7] - pos[o + 1], wz = pos[o + 8] - pos[o + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny, nz), cs = Math.abs(ny) / (nl || 1);
    const A = area.get(B) || [0, 0]; area.set(B, A); A[cs > 0.965 ? 0 : 1] += nl / 2;
    if (cs > 0.965 || cs < 0.35) continue;
    const my = Math.max(pos[o + 1], pos[o + 4], pos[o + 7]); const T = top.get(B); if (!T || my > T.y + 0.01) top.set(B, { y: my, t });
  }
  const out = [];
  for (const [B, T] of top) {
    const A = area.get(B); if ((kinds && kinds[B] && kinds[B] !== 'house') || A[1] < 50 || A[1] > 320 || A[0] > A[1] * 0.3) continue;
    if (hash(B * 3.1) > 0.7) continue;
    const o = T.t * 9, P = [0, 1, 2].map((k) => [pos[o + k * 3], pos[o + k * 3 + 1], pos[o + k * 3 + 2]]).sort((p, q2) => q2[1] - p[1]);
    // ridge edge: the two highest corners when level, else the highest corner alone
    const r0 = P[0], r1 = Math.abs(P[1][1] - P[0][1]) < 0.15 ? P[1] : P[0], low = P[2];
    const f = 0.25 + hash(B * 7.7) * 0.5, m = [r0[0] + (r1[0] - r0[0]) * f, r0[1] + (r1[1] - r0[1]) * f, r0[2] + (r1[2] - r0[2]) * f];
    let dx = low[0] - m[0], dz = low[2] - m[2]; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const run = Math.min(1.0, dl * 0.4), drop = (m[1] - low[1]) / dl * run;
    const hc = hash(B * 9.1); out.push([m[0] + dx * run, m[1] - drop - 0.3, m[2] + dz * run, drop + 0.3 + 0.8 + hash(B * 5.3) * 0.35, hc < 0.62 ? 1 : hc < 0.88 ? 2 : 0]);
  }
  return out;
}

// roof windows (skylights): on about 30 % of pitched house roofs, 1-2 dark glass panes with a frame lying in the
// largest pitched face, 4 cm above it. Returns [x, y, z, nx, ny, nz, ux, uy, uz] per window (centre, face normal, up-slope)
export function roofWindows(pos, bid, kinds, hash) {
  const nT = bid.length / 3, best = new Map();
  for (let t = 0; t < nT; t++) {
    const o = t * 9, B = bid[t * 3];
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2], wx = pos[o + 6] - pos[o], wy = pos[o + 7] - pos[o + 1], wz = pos[o + 8] - pos[o + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny, nz), cs = Math.abs(ny) / (nl || 1);
    if (cs > 0.94 || cs < 0.4 || nl / 2 < 14) continue;
    const b = best.get(B); if (!b || nl > b.a) best.set(B, { a: nl, t, n: [nx / nl * Math.sign(ny), ny / nl * Math.sign(ny), nz / nl * Math.sign(ny)] });
  }
  const out = [];
  for (const [B, b] of best) {
    if ((kinds && kinds[B] && kinds[B] !== 'house') || hash(B * 4.7) > 0.45) continue;
    const o = b.t * 9, P = [0, 1, 2].map((k) => [pos[o + k * 3], pos[o + k * 3 + 1], pos[o + k * 3 + 2]]), n = b.n;
    const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3, (P[0][2] + P[1][2] + P[2][2]) / 3];
    let up = [-n[0] * n[1], 1 - n[1] * n[1], -n[2] * n[1]]; const ul = Math.hypot(...up) || 1; up = up.map((v) => v / ul);   // up the slope, in the face
    const side = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]];
    const two = hash(B * 6.1) < 0.4 ? [-0.9, 0.9] : [0];
    for (const k of two) out.push([c[0] + side[0] * k + n[0] * 0.04, c[1] + side[1] * k + n[1] * 0.04, c[2] + side[2] * k + n[2] * 0.04, ...n, ...up]);
  }
  return out;
}
