// Foliage for city.html: trees by type, bushes and hedges, grass and flowers where they really grow.
// Data from helper scripts/green.py: city/trees2.bin (x, gy, z, h, r, type, R, G, B), city/bushes.bin (x, z, h, hedge, R, G, B),
// city/veg.png (1 m class map, classes below) and city/vegcol.jpg (aerial photo colour at 2 m).
// veg classes: 0 none, 1 lawn, 2 meadow, 3 green crop, 4 stubble/bare field, 5 bush, 6 hedge, 7 flowerbed, 8 forest floor,
//              9 garden/allotment, 10 under a tree, 11 sports turf, 12 maize
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// fwd: the view direction on the ground (x, z) and the cosine of half the view angle plus a margin (-2 = no culling)
export const FOL = { time: { value: 0 }, cam: { value: new THREE.Vector3() }, fwd: { value: new THREE.Vector3(0, 0, -2) },
  see: { value: new THREE.Vector4(0, 0, 0, 0) }, trees: [], bushCells: [], lodT: 0 };
const NOISE = /* glsl */`
float fhash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fnoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fhash(i), fhash(i + vec3(1,0,0)), f.x), mix(fhash(i + vec3(0,1,0)), fhash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fhash(i + vec3(0,0,1)), fhash(i + vec3(1,0,1)), f.x), mix(fhash(i + vec3(0,1,1)), fhash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fhash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;
// paved ground (city/surf.png): 1 pavement slabs, 2 asphalt, 3 granite cobbles, 4 concrete pavers. Linear colours, detail fades to the mean with distance.
const SURF_GLSL = /* glsl */`
#define SURF_DEBUG ${typeof location !== 'undefined' && location.search.includes('surfdebug') ? '1.0' : '0.0'}
vec3 sLin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 surfColor(float sc, vec2 p, float dist, vec3 photo) {
  float fade = 1.0 - smoothstep(30.0, 140.0, dist);
  float n = fnoise(vec3(p * 0.9, 5.0)) * 0.6 + fnoise(vec3(p * 6.0, 7.0)) * 0.4;
  vec3 col; float joint = 0.0, shade = 1.0;
  if (sc < 1.5) {                                       // pavement: fine light asphalt (most Sindelfingen Gehwege), no slabs
    float g = fhash2(floor(p * 50.0)), m = fnoise(vec3(p * 0.35, 9.0));
    col = sLin(vec3(0.42, 0.42, 0.43)) * (0.88 + 0.22 * n) * (0.94 + 0.12 * g) * (0.95 + 0.1 * m);
  } else if (sc < 2.5) {                                // asphalt
    float g = fhash2(floor(p * 40.0));
    col = sLin(vec3(0.30, 0.31, 0.33)) * (0.85 + 0.3 * n) * (0.93 + 0.14 * g);
  } else if (sc < 3.5) {                                // granite setts: small stones ~ 10 cm
    vec2 q = p / 0.11; vec2 i = floor(q); float h = fhash2(i); vec2 f = fract(q);
    float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    joint = e < 0.12 ? 1.0 : 0.0;
    col = sLin(vec3(0.50, 0.49, 0.47)) * (0.78 + 0.4 * h) * (0.9 + 0.2 * n);
  } else {                                              // concrete pavers 20 x 10 cm in running bond, grey with a warm tint
    vec2 q = vec2(p.x / 0.2, p.y / 0.1); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
    vec2 i = floor(q), f = fract(q); float h = fhash2(i + 3.1);
    joint = (min(f.x, f.y) < 0.08 || max(f.x, f.y) > 0.95) ? 1.0 : 0.0;
    col = sLin(vec3(0.58, 0.56, 0.53)) * (0.85 + 0.28 * h) * (0.92 + 0.16 * n);
  }
  if (SURF_DEBUG > 0.5) return sc < 1.5 ? vec3(1.0, 1.0, 0.0) : sc < 2.5 ? vec3(0.0, 1.0, 1.0) : sc < 3.5 ? vec3(1.0, 0.5, 0.0) : vec3(1.0, 0.0, 1.0);
  col *= mix(1.0, 1.0 - 0.28 * joint, fade);
  col = mix(col * (0.9 + 0.1 * n), col, fade);
  return col;
}
`;
// small seeded random
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- geometry helpers (all non-indexed, attributes position/normal/color/leaf)
function finish(g, col, leaf) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', ...(g.userData.keepUV ? ['uv'] : [])].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count;
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => col[i % 3]), 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? 0.5 : 0.985)), 2));
  g.setAttribute('leaf', new THREE.BufferAttribute(new Float32Array(n).fill(leaf), 1));
  return g;
}
function trunkGeo(r0, r1, y0, y1, seg, col) {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, true); g.translate(0, (y0 + y1) / 2, 0);
  return finish(g, col, 0);
}
function branchGeo(from, to, r, col) {
  const d = new THREE.Vector3().subVectors(to, from), L = d.length();
  const g = new THREE.CylinderGeometry(r * 0.55, r, L, 4, 1, true); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(from.x, from.y, from.z);
  return finish(g, col, 0);
}
// a leafy clump: lumpy icosphere; normals bent towards the crown centre so the crown shades as one soft volume
function clump(R, c, center, detail, rnd, ao, tint, bend = 0.55) {
  const g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed(); g.deleteAttribute('uv'); const p = g.attributes.position, n = p.count;
  const nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const jit = Array.from({ length: 64 }, () => 0.82 + rnd() * 0.36);
  for (let v = 0; v < n; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
    const k = jit[(Math.round(x * 5) * 7 + Math.round(y * 5) * 13 + Math.round(z * 5) * 3 + 640) % 64];
    const px = c.x + x * R.x * k, py = c.y + y * R.y * k, pz = c.z + z * R.z * k; p.setXYZ(v, px, py, pz);
    const rx = px - center.x, ry = (py - center.y) * 1.4, rz = pz - center.z, rl = Math.hypot(rx, ry, rz) || 1;
    let nx = x * (1 - bend) + rx / rl * bend, ny = y * (1 - bend) + ry / rl * bend + 0.12, nz = z * (1 - bend) + rz / rl * bend; const nl = Math.hypot(nx, ny, nz);
    nor[v * 3] = nx / nl; nor[v * 3 + 1] = ny / nl; nor[v * 3 + 2] = nz / nl;
    const a = ao(px, py, pz);
    col[v * 3] = a * tint[0]; col[v * 3 + 1] = a * tint[1]; col[v * 3 + 2] = a * tint[2];
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // per-face planar uv into the tiling leaf pattern (no pole stretching); each face gets its own random offset
  const uv = new Float32Array(n * 2), sc = 1.6 / Math.max(R.x, R.y, R.z, 0.01);
  for (let t = 0; t < n; t += 3) {
    const ax = [], ay = [], az = [];
    for (let q = 0; q < 3; q++) { ax.push(p.getX(t + q)); ay.push(p.getY(t + q)); az.push(p.getZ(t + q)); }
    const ux = ax[1] - ax[0], uy = ay[1] - ay[0], uz = az[1] - az[0], vx = ax[2] - ax[0], vy = ay[2] - ay[0], vz = az[2] - az[0];
    const fx = Math.abs(uy * vz - uz * vy), fy = Math.abs(uz * vx - ux * vz), fz = Math.abs(ux * vy - uy * vx);
    const A = fy >= fx && fy >= fz ? [ax, az] : fx >= fz ? [az, ay] : [ax, ay];
    const U = A[0].map((x) => x * sc), V = A[1].map((y) => y * sc);
    const ou = rnd() * 0.5 - Math.min(...U), ov = rnd() * 0.5 - Math.min(...V);
    for (let q = 0; q < 3; q++) { uv[(t + q) * 2] = 0.845 + 0.11 * Math.min(1, U[q] + ou); uv[(t + q) * 2 + 1] = 0.02 + 0.96 * Math.min(1, V[q] + ov); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.keepUV = true;
  return finish(g, null, 1);
}
// leaf atlas: [0, 0.42] broadleaf clusters, [0.42, 0.84] needle sprays, the rest solid white (blobs, bark)
let ATLAS = null;
export function leafAtlas() {
  if (ATLAS) return ATLAS;
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), r = rng(5);
  g.fillStyle = '#fff'; g.fillRect(0.96 * W, 0, W, H);
  { const x0 = 0.84 * W, w = 0.12 * W; g.fillStyle = 'rgb(112,116,96)'; g.fillRect(x0, 0, w, H);
    g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip();
    for (let k = 0; k < 2600; k++) {
      const x = r() * w, y = r() * H, L = 8 + r() * 8, l = Math.round(90 + r() * 120);
      for (const dx of [-w, 0, w]) for (const dy of [-H, 0, H]) {
        g.save(); g.translate(x0 + x + dx, y + dy); g.rotate(r() * 6.28);
        g.fillStyle = `rgb(${Math.round(l * 0.92)},${l},${Math.round(l * 0.8)})`; g.beginPath(); g.ellipse(0, 0, L * 0.5, L * 0.24, 0, 0, 6.28); g.fill(); g.restore();
      }
    }
    g.restore(); }
  // broadleaf: a round cluster of small leaves on twigs
  const cl = (x0, w) => {
    const cx = x0 + w / 2, cy = H / 2, sp = [[0, 0, 0.2]];
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + r() * 0.5, d = 0.22 + r() * 0.1; sp.push([Math.cos(a) * d, Math.sin(a) * d, 0.1 + r() * 0.07]); }
    for (let k = 0; k < 4200; k++) {
      const S = sp[Math.floor(r() * sp.length)], a = r() * 6.28, dd = Math.pow(r(), 0.6) * S[2];
      const ox = S[0] + Math.cos(a) * dd, oy = S[1] + Math.sin(a) * dd, d = Math.hypot(ox, oy);
      if (d > 0.48) continue;
      const x = cx + ox * w, y = cy + oy * H;
      const L = 9 + r() * 9, l = Math.round(170 + r() * 85 - d * 60), yy = Math.round(l * (0.94 + r() * 0.08));
      g.save(); g.translate(x, y); g.rotate(r() * 6.28);
      g.fillStyle = `rgb(${Math.round(l * (0.86 + r() * 0.12))},${yy},${Math.round(l * 0.8)})`;
      g.beginPath(); g.ellipse(0, 0, L * 0.5, L * 0.24, 0, 0, 6.28); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L * 0.45, 0); g.lineTo(L * 0.45, 0); g.stroke();
      g.restore();
    }
  };
  cl(0, 0.42 * W);
  // needles: a drooping spray
  const x0 = 0.42 * W, w = 0.42 * W;
  for (let k = 0; k < 9; k++) {
    const bx = x0 + w * (0.5 + (k - 4) * 0.075 * (1 - 0.0) ), by = H * 0.03 + Math.abs(k - 4) * H * 0.05, ex = x0 + w * (0.5 + (k - 4) * 0.105), ey = H * (0.97 - Math.abs(k - 4) * 0.04);
    g.strokeStyle = 'rgb(150,140,110)'; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
    for (let t = 0; t < 1; t += 0.012) {
      const x = bx + (ex - bx) * t, y = by + (ey - by) * t, l = Math.round(140 + r() * 110);
      g.strokeStyle = `rgb(${Math.round(l * 0.9)},${l},${Math.round(l * 0.92)})`; g.lineWidth = 3;
      for (const sd of [-1, 1]) { const a = sd * (0.7 + r() * 0.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * 30 * (1 - t * 0.4), y + Math.cos(a) * 16); g.stroke(); }
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (ATLAS = t);
}
// leaf cards: randomly turned quads around a clump, so crowns get a leafy outline
function cards(R, c, center, count, size, rnd, ao, needle = false) {
  const pos = [], nor = [], col = [], uv = [], u0 = needle ? 0.42 : 0, u1 = needle ? 0.84 : 0.42;
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let k = 0; k < count; k++) {
    v.set(rnd() * 2 - 1, needle ? rnd() * 1.6 - 0.6 : rnd() * 1.8 - 0.9, rnd() * 2 - 1).normalize(); const dep = needle ? 0.9 : 0.55 + Math.pow(rnd(), 0.5) * 0.45;
    const p = new THREE.Vector3(c.x + v.x * R.x * dep, c.y + v.y * R.y * dep, c.z + v.z * R.z * dep);
    q.setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)); a.set(1, 0, 0).applyQuaternion(q); b.set(0, 1, 0).applyQuaternion(q);
    if (needle) { b.set(0, -1, 0); a.set(v.x, 0, v.z).normalize(); a.set(-a.z, 0, a.x); }
    const s = size * (0.8 + rnd() * 0.4), sy = needle ? s * 1.3 : s;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [x, y] of P) {
      const px = p.x + a.x * x * s * 0.5 + b.x * y * sy * 0.5, py = p.y + a.y * x * s * 0.5 + b.y * y * sy * 0.5, pz = p.z + a.z * x * s * 0.5 + b.z * y * sy * 0.5;
      pos.push(px, py, pz);
      const rx = px - center.x, ry = (py - center.y) * 1.3 + 0.3, rz = pz - center.z, rl = Math.hypot(rx, ry, rz) || 1;
      nor.push(rx / rl, ry / rl, rz / rl);
      const o = ao(px, py, pz) * 1.05; col.push(o, o, o);
      uv.push(u0 + (x + 1) / 2 * (u1 - u0), (y + 1) / 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.userData.keepUV = true;
  return finish(g, null, 1);
}
// built in units where crown radius = 1 and tree height = A, then y is divided by A (the instance scales by (r, h, r))
function normY(g, A) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let v = 0; v < p.count; v++) {
    p.setY(v, p.getY(v) / A);
    const nx = n.getX(v), ny = n.getY(v) * A, nz = n.getZ(v), l = Math.hypot(nx, ny, nz) || 1; n.setXYZ(v, nx / l, ny / l, nz / l);
  }
  return g;
}
const BARK = [0.13, 0.10, 0.075], BIRCH = [0.75, 0.73, 0.69];
// tree types: 0 broadleaf, 1 conifer, 2 columnar (poplar), 3 birch, 4 fruit tree. lod 0 near, 1 mid, 2 far
function treeGeo(type, A, lod, seed) {
  const rnd = rng(seed * 977 + type * 31 + lod * 7 + Math.round(A * 10)), parts = [];
  const tint = () => [0.95 + rnd() * 0.1, 0.95 + rnd() * 0.1, 0.93 + rnd() * 0.1];
  if (type === 1) {                                                        // conifer: whorls of drooping branch cards around a dark core
    const tiers = lod === 0 ? 10 : lod === 1 ? 6 : 0, top = A, base = A * 0.1;
    parts.push(trunkGeo(0.08, 0.03, 0, A * 0.95, lod === 2 ? 4 : 5, BARK));
    // core: a narrow dark cone so the gaps between branches are not see-through
    const core = new THREE.ConeGeometry(lod === 2 ? 1.0 : 0.42, A - base, lod === 2 ? 7 : 8, 1, true); core.translate(0, base + (A - base) / 2, 0);
    { const g = core.toNonIndexed(), n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) { const o = lod === 2 ? 0.55 + 0.35 * (g.attributes.position.getY(v) - base) / (A - base) : 0.25; col.set([o, o, o], v * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(finish(g, null, 1)); }
    const pos = [], nor = [], col = [], uv = [];
    for (let k = 0; k < tiers; k++) {
      const t0 = k / tiers, y = base + (top - base) * (t0 + 0.04), rad = Math.pow(1 - t0, 0.95) * (0.9 + rnd() * 0.15) + 0.08, nb = k > tiers - 3 ? 4 : 7;
      for (let bI = 0; bI < nb; bI++) {
        const a = bI / nb * Math.PI * 2 + k * 1.3 + rnd() * 0.4, ca = Math.cos(a), sa = Math.sin(a), w = rad * 0.75, droop = rad * (0.45 + rnd() * 0.2);
        const root = [0, y + rad * 0.15, 0], tip = [ca * rad, y - droop, sa * rad], side = [-sa * w * 0.5, 0, ca * w * 0.5];
        const tilt = 0.35 * w;                                       // sides hang a little lower than the stem
        const P = [[root[0] - side[0] * 0.3, root[1], root[2] - side[2] * 0.3, 0, 0], [root[0] + side[0] * 0.3, root[1], root[2] + side[2] * 0.3, 1, 0],
                   [tip[0] + side[0], tip[1] - tilt, tip[2] + side[2], 1, 1], [tip[0] - side[0], tip[1] - tilt, tip[2] - side[2], 0, 1]];
        for (const i of [0, 1, 2, 0, 2, 3]) {
          const [x, yy, z, u, v] = P[i]; pos.push(x, yy, z);
          const l = Math.hypot(ca, 1.1, sa); nor.push(ca / l, 1.1 / l, sa / l);
          const o = 0.62 + 0.4 * v + 0.15 * t0; col.push(o, o, o);
          uv.push(0.42 + (0.05 + 0.32 * u) * 1, 0.04 + 0.92 * v);
        }
      }
    }
    if (tiers) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.userData.keepUV = true; parts.push(finish(g, null, 1)); }
    return normY(mergeGeometries(parts), A);
  }
  // round crowns
  let cb, rx = 1, rz = 1, n = 6, cr = 0.55, bark = BARK, tr = 0.065;
  if (type === 0) { cb = A - Math.min(Math.max(2.1, A * 0.45), A * 0.8); }
  else if (type === 2) { cb = A * 0.12; n = 7; cr = 0.62; rx = rz = 1; }
  else if (type === 3) { cb = A * 0.35; n = 7; cr = 0.42; bark = BIRCH; tr = 0.05; }
  else { cb = A * 0.32; n = 6; cr = 0.5; tr = 0.08; }
  const ch = A - cb, center = new THREE.Vector3(0, cb + ch * 0.5, 0);
  const ao = (x, y, z) => { const up = (y - cb) / ch, rad = Math.hypot(x, z); return Math.min(1.08, 0.5 + 0.38 * up + 0.3 * rad); };
  const lowTrunk = lod === 2 ? 4 : 6;
  parts.push(trunkGeo(tr, tr * 0.6, 0, cb + ch * 0.45, lowTrunk, bark));
  if (lod === 0 && type !== 2) for (let b = 0; b < 3; b++) {                 // limbs into the crown
    const a = b / 3 * Math.PI * 2 + rnd(), y = cb + ch * (0.05 + rnd() * 0.15);
    parts.push(branchGeo(new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.cos(a) * 0.55, y + ch * 0.35, Math.sin(a) * 0.55), tr * 0.6, bark));
  }
  if (lod === 2) parts.push(clump(new THREE.Vector3(rx, ch * 0.52, rz), center, center, 0, rnd, ao, [1, 1, 1], 0.3));
  else {
    const cnt = lod === 0 ? n : 4, det = 1;
    if (lod === 1) parts.push(clump(new THREE.Vector3(rx * 0.7, ch * 0.4, rz * 0.7), center, center, 0, rnd, (x, y, z) => ao(x, y, z) * 0.6, tint(), 0.4));
    for (let k = 0; k < cnt; k++) {
      const a = k / cnt * Math.PI * 2 + rnd() * 0.8, up = (k % 2 ? 0.25 : -0.15) + (rnd() - 0.5) * 0.3;
      const rr = type === 2 ? 0.25 : 0.5 + rnd() * 0.12;
      let c = new THREE.Vector3(Math.cos(a) * rr * rx, center.y + up * ch * 0.6, Math.sin(a) * rr * rz);
      if (type === 2) c.y = cb + ch * (0.12 + 0.76 * (k + 0.5) / cnt);
      const R = type === 2 ? new THREE.Vector3(cr * 0.9, ch * 0.2, cr * 0.9) : new THREE.Vector3(cr, Math.min(cr * A * 0.33, ch * 0.42), cr);
      if (lod === 1) R.multiplyScalar(0.85);
      parts.push(clump(R.clone().multiplyScalar(lod === 0 ? 0.48 : 0.6), c, center, lod === 0 ? 1 : 0, rnd, (x, y, z) => ao(x, y, z) * (lod === 0 ? 0.78 : 0.74), tint()));
      parts.push(cards(R, c, center, lod === 0 ? 34 : 14, (lod === 0 ? 0.5 : 0.78) * (type === 3 ? 0.8 : 1), rnd, ao));
    }
    if (lod === 0 && type !== 2) { const R = new THREE.Vector3(cr * 0.9, ch * 0.3, cr * 0.9), c = new THREE.Vector3(0, A - ch * 0.28, 0); parts.push(clump(R.clone().multiplyScalar(0.52), c, center, 1, rnd, (x, y, z) => ao(x, y, z) * 0.78, tint())); parts.push(cards(R, c, center, 28, 0.48, rnd, ao)); }
  }
  return normY(mergeGeometries(parts), A);
}

// ---------------------------------------------------------------- materials
// see-through: leaves and trunks that lie between the camera and the player (FOL.see = player point, w = radius, 0 = off)
// are dissolved with a screen-door dither, so trees never block the view of the car or the road ahead.
const SEE_GLSL = `uniform vec4 uSee;
float seeKeep(vec3 p) {
  if (uSee.w <= 0.0) return 1.0;
  vec3 a = cameraPosition, b = uSee.xyz, ab = b - a; float L = length(ab); if (L < 0.01) return 1.0;
  float t = dot(p - a, ab) / (L * L); if (t > 0.97) return 1.0;
  float d = length(p - (a + ab * max(t, 0.0)));
  float R = uSee.w * mix(0.7, 1.0, clamp(t, 0.0, 1.0));
  return smoothstep(R * 0.55, R, d);
}
float seeBayer(vec2 f) { vec2 q = mod(floor(f), 4.0); float i = q.x + q.y * 4.0;
  return mod(i * 7.0 + floor(i / 4.0) * 3.0, 16.0) / 16.0 + 0.03; }`;
const SEE_DISCARD = 'if (seeKeep(vLP) < seeBayer(gl_FragCoord.xy)) discard;';
function leafMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: leafAtlas(), alphaTest: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    sh.uniforms.uTime = FOL.time; sh.uniforms.uSee = FOL.see;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float leaf;\nvarying float vLeaf;\nvarying vec3 vLP;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 ph = batchingMatrix[3].xz * 0.21;
          float sw = (sin(uTime * 1.1 + ph.x + ph.y) * 0.6 + sin(uTime * 2.3 + ph.x * 1.7 + transformed.y * 3.0) * 0.4) * transformed.y * transformed.y;
          transformed.x += sw * 0.025 * leaf; transformed.z += sw * 0.015 * leaf; }`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz = mix(color.xyz, vColor.xyz, leaf);\nvLeaf = leaf;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLP = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;\nvarying vec3 vLP;\n' + NOISE + SEE_GLSL)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + SEE_DISCARD)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float d = length(vLP - cameraPosition);
          float n1 = fnoise(vLP * 2.3), n2 = fnoise(vLP * 7.0 + 3.1);
          float leafy = mix(0.72 + 0.42 * n1 * (0.6 + 0.6 * n2), 0.78 + 0.36 * n1, smoothstep(40.0, 160.0, d));
          float bark = 0.85 + 0.3 * fnoise(vec3(vLP.x * 9.0, vLP.y * 1.5, vLP.z * 9.0));
          diffuseColor.rgb *= mix(bark, leafy, vLeaf); }`);
  };
  return m;
}

// ---------------------------------------------------------------- trees
let DEPTH = null;
function leafDepth() { return DEPTH || (DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafAtlas(), alphaTest: 0.5 })); }
const ASPECTS = [2.2, 3.2, 4.5, 6.5];
export function buildTrees(scene, data, terrH, onTree) {
  const N = data.length / 9, REG = 2000;
  // geometry table: [type][aspect][lod]
  const geos = [];
  for (let t = 0; t < 5; t++) { geos[t] = []; for (let a = 0; a < ASPECTS.length; a++) geos[t][a] = [0, 1, 2].map((l) => treeGeo(t, ASPECTS[a], l, a + 1)); }
  let maxV = 0; for (const t of geos) for (const a of t) for (const g of a) maxV += g.attributes.position.count;
  const regs = new Map();
  for (let i = 0; i < N; i++) { const k = Math.floor(data[i * 9] / REG) * 1000 + Math.floor(data[i * 9 + 2] / REG); if (!regs.has(k)) regs.set(k, []); regs.get(k).push(i); }
  const mat = leafMaterial(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), hsl = {};
  for (const ids of regs.values()) {
    const bm = new THREE.BatchedMesh(ids.length, maxV, 0, mat);
    const gid = geos.map((t) => t.map((a) => a.map((g) => bm.addGeometry(g))));
    bm.sortObjects = false; bm.castShadow = true; bm.receiveShadow = true; bm.customDepthMaterial = leafDepth();
    const info = { bm, ids, inst: new Int32Array(ids.length), gid, lod: new Int8Array(ids.length).fill(-1), sel: [] };
    ids.forEach((i, j) => {
      const o = i * 9, x = data[o], z = data[o + 2], h = data[o + 3], typ = data[o + 5];
      let r = Math.min(data[o + 4] * 0.9, h * 0.42); if (typ === 2) r = Math.min(r, h * 0.16); if (typ === 1) r = Math.min(r, h * 0.3);
      const A = h / r; let ai = 0; for (let a = 1; a < ASPECTS.length; a++) if (Math.abs(Math.log(A / ASPECTS[a])) < Math.abs(Math.log(A / ASPECTS[ai]))) ai = a;
      const gy = terrH(x, z), gg = gid[typ][ai];
      const id = bm.addInstance(gg[2]); info.inst[j] = id; info.sel[j] = gg;
      q.setFromAxisAngle(Y, ((i * 2654435761) % 6283) / 1000);
      m.compose(p.set(x, gy - 0.2, z), q, s.set(r, h + 0.2, r)); bm.setMatrixAt(id, m);
      // crown colour from the aerial photo (sunlit side), a bit livelier than the photo
      c.setRGB(data[o + 6] / 255, data[o + 7] / 255, data[o + 8] / 255, THREE.SRGBColorSpace); c.getHSL(hsl);
      if (typ === 1) c.setHSL(0.27 + (hsl.h - 0.3) * 0.2, Math.min(0.5, Math.max(0.3, hsl.s * 1.2)), Math.min(0.22, Math.max(0.12, hsl.l * 1.1)));
      else c.setHSL(hsl.h < 0.12 && hsl.s > 0.2 ? hsl.h : Math.min(0.3, Math.max(0.16, 0.2 + (hsl.h - 0.2) * 0.6)), Math.min(0.7, Math.max(0.38, hsl.s * 1.45)), Math.min(0.3, Math.max(0.12, hsl.l * 1.1)));
      if (typ === 3) c.offsetHSL(0.02, 0.0, 0.05);
      bm.setColorAt(id, c);
      onTree?.(i, bm, id, x, gy, z, h);
    });
    bm.computeBoundingSphere(); bm.computeBoundingBox?.();
    fastTreeCull(info);
    scene.add(bm); FOL.trees.push(info);
  }
  return FOL.trees;
}
// Fast culling (Oskar 2026-12-10, performance): three.js tests every tree of a batch against the view with a matrix
// read and a sphere transform, once for the view and once for the shadow map: 17 % of the frame. Trees only move when
// one is knocked over, so each tree's sphere (big enough for all its LODs) is kept in a flat array, updated in
// setMatrixAt, and tested against the frustum planes directly. The tree batches sit at the origin (world = local).
function fastTreeCull(info) {
  if (/[?&]noperf/.test(location.search)) return;
  const bm = info.bm, n = bm._instanceInfo.length, S = new Float32Array(n * 4), pos = new Float32Array(info.ids.length * 2);
  const m = new THREE.Matrix4(), sp = new THREE.Sphere(), rOf = new Map();
  const radius = (sel) => { if (!rOf.has(sel)) { let r = 0; for (const g of sel) r = Math.max(r, bm.getBoundingSphereAt(g, sp).center.length() + sp.radius); rOf.set(sel, r); } return rOf.get(sel); };
  const selOf = new Map(); info.ids.forEach((_, j) => selOf.set(info.inst[j], info.sel[j]));
  const put = (id) => { bm.getMatrixAt(id, m); const e = m.elements, sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    S[id * 4] = e[12]; S[id * 4 + 1] = e[13]; S[id * 4 + 2] = e[14]; S[id * 4 + 3] = radius(selOf.get(id)) * sc; };
  for (let j = 0; j < info.ids.length; j++) { put(info.inst[j]); pos[j * 2] = S[info.inst[j] * 4]; pos[j * 2 + 1] = S[info.inst[j] * 4 + 2]; }
  info.pos = pos;
  bm.setMatrixAt = function (id, mm) { THREE.BatchedMesh.prototype.setMatrixAt.call(this, id, mm); if (selOf.has(id)) put(id); return this; };
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  info.fastCull = bm.onBeforeRender = function (renderer, scene, camera, geometry) {
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm, renderer.coordinateSystem);
    const P = fr.planes, a0 = P[0].normal, a1 = P[1].normal, a2 = P[2].normal, a3 = P[3].normal, a4 = P[4].normal, a5 = P[5].normal;
    const c0 = P[0].constant, c1 = P[1].constant, c2 = P[2].constant, c3 = P[3].constant, c4 = P[4].constant, c5 = P[5].constant;
    const index = geometry.getIndex(), bpe = index === null ? 1 : index.array.BYTES_PER_ELEMENT;
    const inst = this._instanceInfo, gi = this._geometryInfo, starts = this._multiDrawStarts, counts = this._multiDrawCounts, ind = this._indirectTexture.image.data;
    let k = 0;
    for (let i = 0, l = inst.length; i < l; i++) {
      const I = inst[i]; if (!I.visible || !I.active) continue;
      const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = -S[i * 4 + 3];
      if (a0.x * x + a0.y * y + a0.z * z + c0 < r || a1.x * x + a1.y * y + a1.z * z + c1 < r || a2.x * x + a2.y * y + a2.z * z + c2 < r ||
          a3.x * x + a3.y * y + a3.z * z + c3 < r || a4.x * x + a4.y * y + a4.z * z + c4 < r || a5.x * x + a5.y * y + a5.z * z + c5 < r) continue;
      const G = gi[I.geometryIndex]; starts[k] = G.start * bpe; counts[k] = G.count; ind[k] = i; k++;
    }
    this._indirectTexture.needsUpdate = true; this._multiDrawCount = k; this._visibilityChanged = false;
  };
}
// near / mid / far geometry by distance (cheap: runs a few times a second)
export function treeLods(cam, near = 90, mid = 320) {
  const tmp = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const R of FOL.trees) {
    const bs = R.bm.boundingSphere; if (bs && bs.center.distanceTo(cam) - bs.radius > mid + 30) {
      if (R.allFar) continue; R.allFar = true;
    } else R.allFar = false;
    for (let j = 0; j < R.ids.length; j++) {
      const id = R.inst[j]; let d;
      if (R.pos) d = Math.hypot(R.pos[j * 2] - cam.x, R.pos[j * 2 + 1] - cam.z);      // cached positions (fastTreeCull)
      else { R.bm.getMatrixAt(id, tmp); v.setFromMatrixPosition(tmp); d = Math.hypot(v.x - cam.x, v.z - cam.z); }
      const l = d < near ? 0 : d < mid ? 1 : 2;
      if (l !== R.lod[j]) { R.lod[j] = l; R.bm.setGeometryIdAt(id, R.sel[j][l]); }
    }
  }
}

// ---------------------------------------------------------------- bushes and hedges
function bushGeo(lod, hedge, seed) {
  const rnd = rng(seed), parts = [], center = new THREE.Vector3(0, 0.5, 0);
  const ao = (x, y) => 0.55 + 0.5 * y;
  if (lod === 1) { parts.push(clump(new THREE.Vector3(0.8, 0.45, 0.8), center, center, 0, rnd, (x, y) => ao(x, y) * 0.7, [1, 1, 1], 0.3)); parts.push(cards(new THREE.Vector3(1, 0.55, 1), center, center, 8, 0.9, rnd, ao)); }
  else {
    const n = hedge ? 4 : 3;
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28 + rnd(), rr = hedge ? 0.35 : 0.4;
      const R = new THREE.Vector3(hedge ? 0.7 : 0.62, 0.42, hedge ? 0.7 : 0.62), c = new THREE.Vector3(Math.cos(a) * rr, 0.45 + (rnd() - 0.5) * 0.15, Math.sin(a) * rr);
      parts.push(clump(R.clone().multiplyScalar(0.58), c, center, 1, rnd, (x, y) => ao(x, y) * 0.5, [0.95 + rnd() * 0.1, 0.95 + rnd() * 0.1, 0.95 + rnd() * 0.1], 0.5));
      parts.push(cards(R, c, center, 13, 0.6, rnd, ao));
    }
  }
  return mergeGeometries(parts);
}
function bushMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: leafAtlas(), alphaTest: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSee = FOL.see;
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;\n' + NOISE + SEE_GLSL)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + SEE_DISCARD)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n1 = fnoise(vLP * 3.0), n2 = fnoise(vLP * 9.0); diffuseColor.rgb *= 0.74 + 0.4 * n1 * (0.6 + 0.6 * n2); }`);
  };
  return m;
}
export function buildBushes(scene, data, terrH, yOff = null) {   // yOff[i]: lift instance i (stacked hedge layers)
  const N = data.length / 7, CELL = 160, cells = new Map();
  for (let i = 0; i < N; i++) { const k = (Math.floor(data[i * 7] / CELL) + 500) * 1000 + Math.floor(data[i * 7 + 1] / CELL) + 500; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  const G = [[bushGeo(0, 0, 3), bushGeo(1, 0, 4)], [bushGeo(0, 1, 5), bushGeo(1, 1, 6)]];
  const mat = bushMaterial(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), hsl = {};
  for (const [k, ids] of cells) {
    const cell = { cx: (Math.floor(k / 1000) - 500 + 0.5) * CELL, cz: (k % 1000 - 500 + 0.5) * CELL, meshes: [] };
    for (const hedge of [0, 1]) {
      const sub = ids.filter((i) => (data[i * 7 + 3] >= 1 ? 1 : 0) === hedge); if (!sub.length) continue;
      const pair = G[hedge].map((g, l) => { const im = new THREE.InstancedMesh(g, mat, sub.length); im.castShadow = l === 0; im.customDepthMaterial = leafDepth(); im.receiveShadow = true; im.visible = false; return im; });
      sub.forEach((i, j) => {
        const o = i * 7, x = data[o], z = data[o + 1], h = Math.max(0.6, data[o + 2]), hf = data[o + 3], w = hf >= 2 ? hf - 2 : hedge ? 1.25 : 0.95 + ((i * 7919) % 100) / 250;   // hedge flag 2 + w: a placed hedge (city.html hedgeFoliage) with its own width
        q.setFromAxisAngle(Y, ((i * 2654435761) % 6283) / 1000);
        m.compose(p.set(x, terrH(x, z) - 0.15 + (yOff ? yOff[i] : 0), z), q, s.set(w, h + 0.15, w));
        c.setRGB(data[o + 4] / 255, data[o + 5] / 255, data[o + 6] / 255, THREE.SRGBColorSpace); c.getHSL(hsl);
        c.setHSL(Math.min(0.3, Math.max(0.17, 0.21 + (hsl.h - 0.22) * 0.5)), Math.min(0.65, Math.max(0.35, hsl.s * 1.4)), Math.min(0.26, Math.max(0.1, hsl.l * 1.05)));
        for (const im of pair) { im.setMatrixAt(j, m); im.setColorAt(j, c); }
      });
      for (const im of pair) { im.computeBoundingSphere(); scene.add(im); }
      cell.meshes.push(pair);
    }
    FOL.bushCells.push(cell);
  }
}
// ---------------------------------------------------------------- real hedges (city/hedges.bin, OSM hedges, cemeteries)
// Oskar 2026-12-10: "most of the hedges are not made as hedges, they look like bushes and trees". One instance = a trimmed
// piece about 2 m long: a leafy block with straight sides and a flat top, small sprigs sticking out; pieces join without a
// seam (the jitter is the same at both ends) and are sheared to the slope. Each piece can be flattened (breakables.js).
// pieces: [ax, az, bx, bz, height, width, r, g, b (sRGB 0..255), ya, yb]
function hedgeGeo(lod) {
  const rnd = rng(77), nx = lod ? 1 : 5, ny = lod ? 1 : 3, nz = lod ? 1 : 2, J = new Map();
  const g = new THREE.BoxGeometry(1, 1, 1, nx, ny, nz).toNonIndexed(), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2), N = g.attributes.normal;
  const jit = (x, y, z) => { const e = Math.abs(Math.abs(x) - 0.5) < 1e-3, k = (e ? 'e' : Math.round(x * 100)) + ',' + Math.round(y * 100) + ',' + Math.round(z * 100); if (!J.has(k)) J.set(k, [(rnd() - 0.5) * (e ? 0 : 0.05), (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.12]); return J.get(k); };
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), j = lod ? [0, 0, 0] : jit(x, y, z), top = y > 0.49;
    const nxx = N.getX(i), nyy = N.getY(i), nzz = N.getZ(i);
    uv[i * 2] = 0.845 + 0.11 * (Math.abs(nxx) > 0.5 ? z + 0.5 : x + 0.5); uv[i * 2 + 1] = 0.02 + 0.96 * (Math.abs(nyy) > 0.5 ? (z + 0.5) * 0.5 : (y + 0.5) * 0.8);
    const a = (0.42 + 0.42 * (y + 0.5)) * (nyy > 0.5 ? 1.12 : 1); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = a;
    const round = top && Math.abs(z) > 0.49 ? 0.9 : 1;                           // trimmed edge, slightly rounded
    p.setXYZ(i, x + j[0], y + 0.5 + (top ? j[1] - (round < 1 ? 0.04 : 0) : 0), z * round * 0.88 + j[2]);
    N.setXYZ(i, nxx * 0.8, nyy * 0.8 + 0.25, nzz * 0.8);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.keepUV = true;
  const parts = [finish(g, null, 1)];
  if (!lod) {                                                                  // sprigs on the sides and the top
    const pos = [], nor = [], c2 = [], uv2 = [];
    for (let k = 0; k < 30; k++) {
      const onTop = k % 3 === 0, sd = k % 2 ? 1 : -1, x = (k + rnd()) / 30 - 0.5, y = onTop ? 0.97 : 0.12 + rnd() * 0.82, z = onTop ? (rnd() - 0.5) * 0.8 : sd * 0.46;
      const a = rnd() * 6.28, ca = Math.cos(a), sa = Math.sin(a), s = 0.13 + rnd() * 0.05, tilt = (rnd() - 0.5) * 0.12;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const ru = (u * ca - v * sa) * s, rv = (u * sa + v * ca) * s;
        if (onTop) pos.push(x + ru, y + tilt * u + 0.02, z + rv * 1.9); else pos.push(x + ru, y + rv * 1.2, z + sd * (0.03 + tilt * u));
        nor.push(0, onTop ? 1 : 0.35, onTop ? 0 : sd * 0.94); const o = 0.5 + 0.45 * y; c2.push(o, o, o); uv2.push((u + 1) / 2 * 0.42, (v + 1) / 2);
      }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    q.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv2, 2)); q.userData.keepUV = true; parts.push(finish(q, null, 1));
  }
  return mergeGeometries(parts);
}
export function hedgeMatrix(m, H, hs = 1, ws = 1) {                         // hs, ws: flattened pieces are low and wide
  const dx = H[2] - H[0], dz = H[3] - H[1], l = Math.hypot(dx, dz) || 1, e = 1 + 0.04 / l, w = H[5] * ws, sink = 0.12;
  return m.set(dx * e, 0, -dz / l * w, (H[0] + H[2]) / 2, (H[10] - H[9]) * e, (H[4] + sink) * hs, 0, (H[9] + H[10]) / 2 - sink * hs, dz * e, 0, dx / l * w, (H[1] + H[3]) / 2, 0, 0, 0, 1);
}
export function buildHedges(scene, L) {                                     // returns per piece [[mesh, index], [mesh, index]] (both LODs)
  const CELL = 120, cells = new Map(), refs = new Array(L.length), G = [hedgeGeo(0), hedgeGeo(1)], mat = bushMaterial(), m = new THREE.Matrix4(), c = new THREE.Color(), hsl = {};
  L.forEach((H, i) => { const k = (Math.floor(H[0] / CELL) + 500) * 1000 + Math.floor(H[1] / CELL) + 500; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  for (const [k, ids] of cells) {
    const pair = G.map((g, l) => { const im = new THREE.InstancedMesh(g, mat, ids.length); im.castShadow = true; im.customDepthMaterial = leafDepth(); im.receiveShadow = true; im.visible = false; im.name = 'hedges'; return im; });
    ids.forEach((i, j) => {
      const H = L[i]; hedgeMatrix(m, H);
      c.setRGB(H[6] / 255, H[7] / 255, H[8] / 255, THREE.SRGBColorSpace); c.getHSL(hsl); const v = ((Math.round(H[0] * 3 + H[1] * 5) % 13) + 13) % 13 / 13;
      c.setHSL(0.235 + (hsl.h - 0.22) * 0.12 + v * 0.02, 0.4 + v * 0.08, Math.min(0.24, Math.max(0.13, hsl.l * 1.15)));
      for (const im of pair) { im.setMatrixAt(j, m); im.setColorAt(j, c); } refs[i] = [[pair[0], j], [pair[1], j]];
    });
    for (const im of pair) { im.computeBoundingSphere(); scene.add(im); }
    FOL.bushCells.push({ cx: (Math.floor(k / 1000) - 500 + 0.5) * CELL, cz: (k % 1000 - 500 + 0.5) * CELL, meshes: [pair], hedge: 1 });
  }
  return refs;
}
export function bushLods(cam, near = 70, far = 300) {
  for (const c of FOL.bushCells) {
    const d = Math.hypot(c.cx - cam.x, c.cz - cam.z) - 113;          // distance to the nearest corner, roughly
    const nr = c.hedge ? 45 : near, fr = c.hedge ? 600 : far;
    for (const [nearM, farM] of c.meshes) { nearM.visible = d < nr; farM.visible = d >= nr && d < fr; }
  }
}

// ---------------------------------------------------------------- grass and flowers: an instanced field that follows the camera
// class -> [height, density 0..1, width]
const GRASS_CLASSES = /* glsl */`
void grassClass(float c, out float h, out float dens, out float w, out vec3 tintc) {
  h = 0.0; dens = 0.0; w = 1.0; tintc = vec3(1.0);
  if (c < 0.5) return;
  else if (c < 1.5) { h = 0.17; dens = 1.0; }                  // lawn
  else if (c < 2.5) { h = 0.42; dens = 1.0; tintc = vec3(1.05, 1.0, 0.9); }   // meadow
  else if (c < 3.5) { h = 0.38; dens = 1.0; w = 0.8; }          // green crop
  else if (c < 4.5) { h = 0.13; dens = 0.75; w = 0.7; tintc = vec3(1.05, 0.98, 0.85); }   // stubble
  else if (c < 6.5) { h = 0.22; dens = 0.5; }                   // under bushes / hedges
  else if (c < 7.5) { h = 0.25; dens = 1.0; }                   // flowerbed
  else if (c < 8.5) { h = 0.3; dens = 0.07; tintc = vec3(0.75, 0.8, 0.6); }   // forest floor: litter, a few ferns
  else if (c < 9.5) { h = 0.3; dens = 0.75; }                   // gardens
  else if (c < 10.5) { h = 0.14; dens = 0.7; tintc = vec3(0.85, 0.9, 0.85); }   // under trees
  else if (c < 11.5) { h = 0.07; dens = 1.0; tintc = vec3(1.0, 1.08, 0.95); }   // sports turf
  else if (c < 12.5) { h = 1.9; dens = 0.85; w = 2.6; }         // maize
  // 13 water lilies: no grass (own field)
}`;
function grassGeo(blades, flower) {
  const pos = [], uv = [], nor = [];
  const r = rng(flower ? 99 : 42);
  for (let b = 0; b < blades; b++) {
    const a = r() * Math.PI, ox = (r() - 0.5) * 0.55, oz = (r() - 0.5) * 0.55, lean = (r() - 0.5) * 0.6, hs = 0.6 + r() * 0.5, w = 0.044 + r() * 0.026;
    const ca = Math.cos(a), sa = Math.sin(a), lx = Math.cos(a + 1.57) * lean, lz = Math.sin(a + 1.57) * lean;
    const P = (s, t) => [ox + ca * s * w * (1 - t * 0.85) + lx * t * t * hs, t * hs, oz + sa * s * w * (1 - t * 0.85) + lz * t * t * hs];
    const tri = (A, B, C, ta, tb, tc) => { pos.push(...A, ...B, ...C); uv.push(0, ta, 0, tb, 0, tc); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); };
    const p0 = P(-1, 0), p1 = P(1, 0), p2 = P(-1, 0.5), p3 = P(1, 0.5), p4 = P(0, 1);
    tri(p0, p1, p2, 0, 0, 0.5); tri(p1, p3, p2, 0, 0.5, 0.5); tri(p2, p3, p4, 0.5, 0.5, 1);
    if (flower && b < 3) {                                           // a small head on top of the first stems
      const [hx, hy, hz] = p4, s = 0.07, pet = 6;                     // a little star of petals facing up
      for (let k = 0; k < pet; k++) {
        const a0 = k / pet * 6.283, a1 = (k + 1) / pet * 6.283, am = (a0 + a1) / 2;
        const C0 = [hx, hy + 0.01, hz], P1 = [hx + Math.cos(a0) * s * 0.45, hy + 0.012, hz + Math.sin(a0) * s * 0.45], PM = [hx + Math.cos(am) * s, hy - 0.004, hz + Math.sin(am) * s], P2 = [hx + Math.cos(a1) * s * 0.45, hy + 0.012, hz + Math.sin(a1) * s * 0.45];
        pos.push(...C0, ...P1, ...PM, ...C0, ...PM, ...P2); for (let q = 0; q < 6; q++) { uv.push(q === 0 || q === 3 ? 2 : 1, 1); nor.push(0, 1, 0); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('bt', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
function lilyGeo() {                                                // two floating pads with a notch, one with a flower on it
  const pos = [], uv = [], nor = [], r = rng(13);
  for (let p = 0; p < 2; p++) {
    const cx = p ? 0.42 : -0.18, cz = p ? -0.22 : 0.15, R = p ? 0.24 : 0.34, a0 = r() * 6.28, seg = 11;
    for (let k = 1; k < seg; k++) {                                  // wedge 0 left out = the notch
      const a = a0 + k / seg * 6.283, b = a0 + (k + 1) / seg * 6.283, e = k === seg - 1 ? 0.75 : 1;
      pos.push(cx, 0.005, cz, cx + Math.cos(a) * R, 0, cz + Math.sin(a) * R, cx + Math.cos(b) * R * e, 0, cz + Math.sin(b) * R * e);
      for (let q = 0; q < 3; q++) { uv.push(0, 0); nor.push(0, 1, 0); }
    }
  }
  const hx = -0.18, hz = 0.15;
  for (let k = 0; k < 8; k++) {                                      // flower: a cup of pointed petals
    const a = k / 8 * 6.283, c = Math.cos(a), sn = Math.sin(a), w = 0.035;
    pos.push(hx - sn * w, 0.01, hz + c * w, hx + sn * w, 0.01, hz - c * w, hx + c * 0.09, 0.07, hz + sn * 0.09);
    for (let q = 0; q < 3; q++) { uv.push(1, 0); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('bt', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
export function buildGrass(scene, opts) {
  const { vegTex, colTex, hTex, rect } = opts;                     // rect = [X0, Z0, W, H] in metres
  // ring > 0: only beyond that distance (sparse wide blades); ring < 0: only inside it (dense near field)
  const make = (SP, R, blades, flower, lily = false, ring = 0) => {
    const n = Math.ceil(R * 2 / SP), base = lily ? lilyGeo() : grassGeo(blades, flower);
    const g = new THREE.InstancedBufferGeometry(); g.index = null;
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const off = new Float32Array(n * n * 2); let k = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { off[k++] = (i - n / 2) * SP; off[k++] = (j - n / 2) * SP; }
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2)); g.instanceCount = n * n;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
      Object.assign(sh.uniforms, { uVeg: { value: vegTex }, uCol: { value: colTex }, uH: { value: hTex }, uRect: { value: new THREE.Vector4(...rect) }, uTime: FOL.time, uCam: FOL.cam, uFwd: FOL.fwd });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform sampler2D uVeg, uCol, uH; uniform vec4 uRect; uniform float uTime; uniform vec3 uCam; uniform vec3 uFwd;
        attribute vec2 aOff; attribute vec2 bt; varying vec3 vGC; varying float vT; varying float vFl; varying float vCen;
        ${NOISE}${GRASS_CLASSES}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
          const float SP = ${SP.toFixed(3)}, R = ${R.toFixed(1)};
          vec2 cell = floor(uCam.xz / SP) * SP + aOff;
          vec2 idx = floor(cell / SP + 0.5);
          float h1 = fhash2(idx), h2 = fhash2(idx + 17.3), h3 = fhash2(idx + 41.9);
          vec2 wp = cell + (vec2(h1, h2) - 0.5) * SP;
          // early out (Oskar 2026-12-10, performance: the three layers are 1.7 M triangles a frame, each vertex with three
          // texture reads): blades behind or beside the view, outside the layer's ring or beyond its radius collapse to a
          // point before any texture is read
          vec2 dv0 = wp - uCam.xz; float d0 = length(dv0);
          bool gSkip = d0 > R || (d0 > 3.0 && dot(dv0, uFwd.xy) < uFwd.z * d0)${ring > 0 ? ` || d0 < ${ring}.0 - 3.0` : ring < 0 ? ` || d0 > ${-ring}.0` : ''};
          vec3 transformed = vec3(uCam.x, -1e4, uCam.z); vGC = vec3(0.0); vT = 0.0; vFl = 0.0; vCen = 0.0;
          if (!gSkip) {
          vec2 uvm = (wp - uRect.xy) / uRect.zw;
          vec2 uvj = (wp + (vec2(fhash2(idx + 5.1), fhash2(idx + 9.7)) - 0.5) * 1.3 - uRect.xy) / uRect.zw;   // dithered class edges
          float cls = floor(texture2D(uVeg, uvj).r * 255.0 + 0.5);
          float gh, dens, gw; vec3 tc; grassClass(cls, gh, dens, gw, tc);
          float d = length(wp - uCam.xz);
          float fade = ${ring < 0 ? '1.0' : '1.0 - smoothstep(R * 0.55, R * 0.98, d)'};
          float flowerChance = cls > 6.5 && cls < 7.5 ? 0.9 : cls > 1.5 && cls < 2.5 ? 0.12 : cls > 8.5 && cls < 9.5 ? 0.12 : cls < 1.5 ? 0.03 : 0.0;
          ${flower ? 'if (h3 > flowerChance) dens = 0.0; gh = max(gh, 0.22) * (cls < 1.5 ? 0.6 : 1.0);' : ''}
          ${lily ? 'dens = abs(cls - 13.0) < 0.5 ? 0.85 : 0.0; gh = 1.0; gw = 1.0;' : ''}
          float on = step(h3 * 0.999, dens) * step(0.001, gh) * step(0.001, dens);
          float hh = gh * (0.65 + 0.7 * h1) * fade * on;
          float ang = h2 * 6.2832; float ca = cos(ang), sa = sin(ang);
          vec3 lp = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
          lp.xz *= max(gw, 1.0) * (0.8 + 0.4 * h3); lp.y *= hh;
          ${ring > 0 ? `lp.xz *= 1.8; if (d < ${ring}.0 - h1 * 3.0) lp = vec3(0.0);` : ring < 0 ? `if (d > ${-ring}.0 - h1 * 3.0) lp = vec3(0.0);` : ''}
          ${lily ? 'lp = vec3(lp.x, position.y, lp.z) * on * fade * (0.8 + 0.5 * h1); if (bt.x > 0.5 && h1 > 0.3) lp = vec3(0.0);' : ''}
          float wind = (sin(uTime * 1.7 + wp.x * 0.35 + wp.y * 0.2) * 0.6 + sin(uTime * 3.1 + wp.x * 1.3) * 0.25) * bt.y * bt.y * hh * 0.35;
          lp.x += wind; lp.z += wind * 0.4;
          float gy = texture2D(uH, uvm).r - ${lily ? '-0.04' : '0.03'};
          transformed = vec3(wp.x, gy, wp.y) + lp;
          vec3 pc = texture2D(uCol, uvm).rgb;
          vec3 base = cls > 3.5 && cls < 4.5 ? vec3(0.32, 0.26, 0.12) : cls > 1.5 && cls < 3.5 ? vec3(0.17, 0.2, 0.06) : vec3(0.09, 0.17, 0.04);
          float lpc = dot(pc, vec3(0.3, 0.55, 0.15)), lb = dot(base, vec3(0.3, 0.55, 0.15));
          pc = mix(pc, base, 0.18); if (lpc < lb * 0.7) pc = mix(pc, base * 0.85, 0.5);
          pc = mix(vec3(dot(pc, vec3(0.3, 0.55, 0.15))), pc, 0.95);
          { float gn = pc.g - max(pc.r, pc.b) * 0.97;                   // photo not green here (path, shade, grey pixel): keep its brightness, take the grass hue
            pc = mix(base * clamp(dot(pc, vec3(0.3, 0.55, 0.15)) / lb, 0.75, 1.5), pc, smoothstep(-0.005, 0.03, gn)); }
          if (cls > 7.5 && cls < 8.5 || cls > 9.5 && cls < 10.5) pc = base * vec3(0.85, 0.9, 0.8);
          if (cls > 0.5 && cls < 2.5 || cls > 8.5 && cls < 9.5 || cls > 10.5 && cls < 11.5) {   // lawns: our own even green, the photo only shades it a little
            vec3 oc = base * (0.86 + 0.28 * fnoise(vec3(wp * 0.12, 4.0))) * clamp(lpc / lb, 0.85, 1.15);
            pc = mix(pc, oc, 0.85); }
          if (cls > 6.5 && cls < 7.5) pc = mix(pc, vec3(0.06, 0.14, 0.035), 0.5);
          ${lily ? 'pc = vec3(0.034, 0.062, 0.022) * (0.85 + 0.3 * h2);' : ''}
          vGC = pc * tc; vT = bt.y; vFl = min(bt.x, 1.0) * step(0.5, on); vCen = step(1.5, bt.x);
          vFl *= ${lily ? '1.0 + step(0.5, h2) * 3.0' : '1.0 + floor(h1 * 4.0)'};                                  // flower colour pick
          }
        `);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGC; varying float vT; varying float vFl; varying float vCen;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 g = vGC;
            vec3 c = g * (0.58 + 0.55 * vT);
            if (vFl > 0.5) { float k = vFl; c = k < 1.5 ? vec3(0.95, 0.94, 0.88) : k < 2.5 ? vec3(0.95, 0.78, 0.12) : k < 3.5 ? vec3(0.55, 0.32, 0.75) : vec3(0.85, 0.18, 0.2); c = mix(c, vec3(0.95, 0.75, 0.1), vCen * 0.8); }
            diffuseColor.rgb = c; }`);
    };
    m.customProgramCacheKey = () => `grass-${SP}-${R}-${flower}-${lily}-${ring}`;
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };
  // (water lilies are their own layer in city.html now, visible from far away: buildWater)
  return [make(0.34, 14, 24, false, false, -12), make(0.42, 40, 9, false, false, 12), make(0.9, 32, 4, true)];
}

// ---------------------------------------------------------------- ground detail on the aerial photo: crisper grass and fields up close
export function groundDetail(mat, vegTex, rect, surfTex) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    Object.assign(sh.uniforms, { uVeg: { value: vegTex }, uSurf: { value: surfTex }, uRect: { value: new THREE.Vector4(...rect) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uVeg; uniform sampler2D uSurf; uniform vec4 uRect; varying vec3 vGW;\n' + NOISE + SURF_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 wq = vGW.xz + (vec2(fnoise(vec3(vGW.xz * 0.9, 11.0)), fnoise(vec3(vGW.xz * 0.9, 17.0))) - 0.5) * 1.3;   // warped lookup: no 1 m staircase edges
        { float sc = floor(texture2D(uSurf, (wq - uRect.xy) / uRect.zw).r * 255.0 + 0.5);
          if (sc > 0.5) { float dd = length(vGW - cameraPosition); diffuseColor.rgb = surfColor(sc, vGW.xz, dd, diffuseColor.rgb); } }
        { float c = floor(texture2D(uVeg, (wq - uRect.xy) / uRect.zw).r * 255.0 + 0.5);
          float d = length(vGW - cameraPosition), f = 1.0 - smoothstep(25.0, 120.0, d);
          vec3 lawnC = vec3(0.075, 0.13, 0.035), soilC = vec3(0.11, 0.09, 0.05);
          if (c == 10.0 || c == 8.0 || c == 5.0 || c == 6.0) {          // the photo shows the crown from above here: paint shaded ground
            float n = fnoise(vec3(vGW.xz * 0.7, 2.0)) * 0.6 + fnoise(vec3(vGW.xz * 5.0, 3.0)) * 0.4;
            vec3 under = mix(lawnC * 1.05, soilC * 1.15, c == 8.0 ? 0.6 : 0.25 + 0.3 * n) * (0.85 + 0.4 * n);
            diffuseColor.rgb = mix(diffuseColor.rgb, under, 0.85);
          } else if (c > 0.5 && c != 4.0 && c != 12.0 && c != 13.0) {                // grass: lift photo shadows towards lawn colour
            float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
            if (l < 0.08) diffuseColor.rgb = mix(diffuseColor.rgb, lawnC, 0.65 * (1.0 - l / 0.08));
            if (c < 2.5 || c == 9.0 || c == 11.0) {                       // lawns near you: our own green under the blades, not the photo's mix of pale and dark patches
              float n = fnoise(vec3(vGW.xz * 0.12, 4.0)), g = 1.0 - smoothstep(40.0, 160.0, d);
              vec3 own = vec3(0.072, 0.136, 0.032) * (0.86 + 0.28 * n) * clamp(l / 0.12, 0.85, 1.15);
              diffuseColor.rgb = mix(diffuseColor.rgb, own, 0.8 * g);
            }
          }
          { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
            if (l < 0.045) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) , 0.5) * (0.045 / max(l, 0.006)) * mix(vec3(1.0), vec3(1.0, 0.97, 0.9), 0.5); }
          if (c > 0.5 && c != 5.0 && c != 6.0 && c != 13.0 && f > 0.0) {
            float n = fnoise(vec3(vGW.xz * 4.0, 0.0)) * 0.6 + fnoise(vec3(vGW.xz * 13.0, 1.0)) * 0.4;
            float k = c == 4.0 ? 0.86 + 0.28 * fnoise(vec3(vGW.x * 1.5, 0.0, vGW.z * 14.0)) : 0.8 + 0.4 * n;
            diffuseColor.rgb *= mix(1.0, k, f);
          } }`);
  };
  mat.needsUpdate = true;
}
