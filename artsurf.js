// Surface materials for the public-art GLBs (assets/art): replaces the flat Lambert colours by PBR materials with
// procedural canvas textures + baked vertex-colour weathering. Everything is shared per (kind, colour), so the draw
// count stays the same as before. Usage: upgradeArt(THREE, root, env)  (called from publicArt() in city.html).
//
// kinds (picked from the Blender material name): bronze, patina, steel, paint, rust, stone, rough (sandstone/granite),
// wood, concrete, setts.  Per vertex we bake a cavity term (concave = dirt / verdigris, convex edges = polish).

const KIND = (n) => {
  if (/bronze/.test(n)) return 'bronze';
  if (/patina/.test(n)) return 'patina';
  if (/steel/.test(n)) return 'steel';
  if (/rust/.test(n)) return 'rust';
  if (/setts/.test(n)) return 'setts';
  if (/wood/.test(n)) return 'wood';
  if (/^(dorf_c|ns_c|ns_red|gb_red)/.test(n)) return 'paint';
  if (/^(met_|fl_rock|pu_sand|bsp_gran|gb_stone|dorf_block)/.test(n)) return 'rough';
  if (/^(ul_|sc_|mn_|hk_plate)/.test(n)) return 'concrete';
  return 'rough';
};
const PRESET = {  // rough, metal, envMapIntensity, tex scale (m per tile), bump scale
  bronze: { r: 0.5, m: 0.6, e: 0.7, s: 0.8, b: 1.6 },
  patina: { r: 0.7, m: 0.25, e: 0.5, s: 1.0, b: 1.2 },
  steel: { r: 0.32, m: 0.9, e: 1.2, s: 1.5, b: 0.35 },
  paint: { r: 0.45, m: 0.1, e: 0.5, s: 1.0, b: 0.5 },
  rust: { r: 0.85, m: 0.3, e: 0.3, s: 0.8, b: 1.6 },
  rough: { r: 0.95, m: 0.0, e: 0.15, s: 0.7, b: 2.0 },
  concrete: { r: 0.9, m: 0.0, e: 0.15, s: 1.1, b: 1.0 },
  wood: { r: 0.85, m: 0.0, e: 0.1, s: 1.0, b: 1.2 },
  setts: { r: 0.95, m: 0.0, e: 0.1, s: 1.0, b: 2.0 },
};

// ---- tiny seeded RNG + value noise
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hash3(x, y, z) { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (x, y, z, o = 4) => { let a = 0, f = 1, k = 0.5, t = 0; for (let i = 0; i < o; i++) { a += k * vnoise(x * f, y * f, z * f); t += k; k *= 0.5; f *= 2; } return a / t; };

// ---- canvas textures (256², tileable via wrap noise); one grey/colour map + one bump map per kind
const TEX = {};
function makeTex(THREE, kind) {
  if (TEX[kind]) return TEX[kind];
  const N = 256, R = rng(kind.length * 977 + kind.charCodeAt(0));
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const cm = mk(), cb = mk(), gm = cm.getContext('2d'), gb = cb.getContext('2d');
  const im = gm.createImageData(N, N), ib = gb.createImageData(N, N);
  // tileable noise: sample 3D noise on a torus
  const tor = (x, y, f, o = 4) => { const a = x / N * 6.2832, b = y / N * 6.2832, r = f / 6.2832; return fbm(Math.cos(a) * r + 20, Math.sin(a) * r + 20, Math.cos(b) * r + Math.sin(b) * r * 0.5 + 40, o); };
  const scr = [];  // scratches / chips: list of lines
  const nsc = kind === 'steel' ? 70 : kind === 'paint' ? 40 : kind === 'bronze' ? 25 : 0;
  for (let i = 0; i < nsc; i++) scr.push([R() * N, R() * N, (R() - 0.5) * (kind === 'steel' ? 120 : 40), (R() - 0.5) * 12]);
  const line = new Float32Array(N * N);
  for (const [x, y, dx, dy] of scr) { const L = Math.hypot(dx, dy) | 0; for (let t = 0; t <= L; t++) { const px = ((x + dx * t / L) | 0 + N) % N, py = ((y + dy * t / L) | 0 + N) % N; line[((py + N) % N) * N + ((px + N) % N)] = 1; } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, n1 = tor(x, y, 6), n2 = tor(x, y, 24, 3), n3 = tor(x, y, 90, 2), sc = line[y * N + x];
    let v = 0.5, h = 0.5;  // v = brightness multiplier (0..1 -> 0.5 neutral), h = height
    switch (kind) {
      case 'rough': { const g = R(); v = 0.55 + 0.3 * n1 + 0.25 * (n2 - 0.5) + (g < 0.04 ? -0.18 : 0) + (g > 0.97 ? 0.15 : 0); h = 0.3 * n1 + 0.5 * n3 + 0.2 * g; break; }       // sandstone / granite grain
      case 'concrete': { v = 0.62 + 0.28 * (n1 - 0.5) + 0.18 * (n2 - 0.5) + (R() < 0.01 ? -0.25 : 0); h = 0.5 * n2 + 0.5 * n3 + (R() < 0.01 ? -0.4 : 0); break; }  // stains + air pockets
      case 'setts': { const cx = (x % 32) / 32, cy = (y % 32) / 32, ed = Math.min(cx, 1 - cx, cy, 1 - cy), j = hash3(x >> 5, y >> 5, 3); v = (ed < 0.07 ? 0.22 : 0.62 + 0.3 * (j - 0.5) + 0.2 * (n2 - 0.5)); h = ed < 0.07 ? 0 : 0.6 + 0.3 * n3; break; }
      case 'bronze': { v = 0.62 + 0.5 * (n1 - 0.5) + 0.3 * (n3 - 0.5) + sc * 0.25; h = 0.5 + 0.2 * n3 - sc * 0.2; break; }
      case 'patina': { v = 0.55 + 0.45 * (n1 - 0.5) + 0.25 * (n2 - 0.5); h = 0.4 * n2 + 0.6 * n3; break; }
      case 'steel': { const br = 0.5 + 0.5 * Math.sin(y * 0.9 + n1 * 8); v = 0.7 + 0.1 * (br - 0.5) + 0.2 * (n1 - 0.5) + sc * 0.28; h = 0.5 + 0.1 * br - sc * 0.4; break; } // brushed + scratches
      case 'paint': { const chip = n2 > 0.74 && n3 > 0.56 ? 1 : 0; v = chip ? 0.55 : 0.8 + 0.2 * (n1 - 0.5) - sc * 0.3; h = chip ? 0.2 : 0.6 + 0.1 * n3; break; }         // chipped paint
      case 'rust': { v = 0.5 + 0.5 * (n1 - 0.5) + 0.3 * (n2 - 0.5) + (n3 > 0.7 ? 0.2 : 0); h = 0.3 * n1 + 0.5 * n2 + 0.2 * R(); break; }
      case 'wood': { const gr = Math.sin((y * 0.35 + n1 * 22 + n2 * 4)) * 0.5 + 0.5; v = 0.55 + 0.25 * gr + 0.15 * (n3 - 0.5) + (R() < 0.003 ? -0.3 : 0); h = 0.4 + 0.5 * gr * 0.3 + 0.2 * n3; break; }
    }
    v = Math.max(0, Math.min(1, v)); h = Math.max(0, Math.min(1, h));
    // albedo map: grey-level modulation; rust / patina / wood carry some hue
    let r = v, g = v, b = v;
    if (kind === 'rust') { r = v * 1.15; g = v * 0.85; b = v * 0.7; } else if (kind === 'patina') { r = v * 0.85; g = v * 1.1; b = v; } else if (kind === 'wood') { r = v * 1.08; g = v * 0.97; b = v * 0.85; }
    im.data[i] = Math.min(255, r * 255 * 1.35); im.data[i + 1] = Math.min(255, g * 255 * 1.35); im.data[i + 2] = Math.min(255, b * 255 * 1.35); im.data[i + 3] = 255;
    ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = h * 255; ib.data[i + 3] = 255;
  }
  gm.putImageData(im, 0, 0); gb.putImageData(ib, 0, 0);
  const t = (c, srgb) => { const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  return (TEX[kind] = { map: t(cm, true), bump: t(cb, false) });
}

const MATS = {};
function getMat(THREE, name, base, env) {
  const kind = KIND(name), key = kind + base.getHex();
  if (MATS[key]) return MATS[key];
  const P = PRESET[kind], T = makeTex(THREE, kind);
  base = base.clone(); if (kind === 'bronze') base.multiplyScalar(0.5).lerp(new THREE.Color(0x4a3016), 0.55); else if (kind === 'patina') base.multiplyScalar(0.8);   // GLB colours were lightened for the old Lambert look
  const m = new THREE.MeshStandardMaterial({ color: base, vertexColors: true, map: T.map, bumpMap: T.bump, bumpScale: P.b, roughness: P.r, metalness: P.m, envMap: env || null, envMapIntensity: P.e });
  m.userData.kind = kind;
  return (MATS[key] = m);
}

// ---- per-mesh geometry work: box-projected UVs (metres / tile scale), cavity + noise vertex colours
function prepGeometry(THREE, geo, kind) {
  const P = PRESET[kind], pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  // cavity: compare each vertex with the mean of its position-welded neighbours along the normal
  const key = (i) => Math.round(pos.getX(i) * 400) + ',' + Math.round(pos.getY(i) * 400) + ',' + Math.round(pos.getZ(i) * 400);
  const weld = new Map(); for (let i = 0; i < n; i++) { const k = key(i); (weld.get(k) || weld.set(k, []).get(k)).push(i); }
  const nb = Array.from({ length: n }, () => new Set()), idx = geo.index ? geo.index.array : null, T = idx ? idx.length : n;
  const id = (t) => idx ? idx[t] : t;
  for (let t = 0; t < T; t += 3) { const a = id(t), b = id(t + 1), c = id(t + 2); nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  // merge neighbour sets across welded duplicates
  const wsets = new Map(); for (const [k, list] of weld) { const s = new Set(); for (const i of list) for (const j of nb[i]) s.add(j); wsets.set(k, s); }
  const cav = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = wsets.get(key(i)); if (!s || !s.size) continue;
    let ax = 0, ay = 0, az = 0; for (const j of s) { ax += pos.getX(j); ay += pos.getY(j); az += pos.getZ(j); }
    ax = ax / s.size - pos.getX(i); ay = ay / s.size - pos.getY(i); az = az / s.size - pos.getZ(i);
    cav[i] = ax * nor.getX(i) + ay * nor.getY(i) + az * nor.getZ(i);   // > 0: neighbours lie in front of us -> concave
  }
  // normalise cavity by its spread
  let sd = 0; for (let i = 0; i < n; i++) sd += cav[i] * cav[i]; sd = Math.sqrt(sd / n) || 1;
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i)), S = P.s;
    if (ny >= nx && ny >= nz) { uv[i * 2] = x / S; uv[i * 2 + 1] = z / S; } else if (nx >= nz) { uv[i * 2] = z / S; uv[i * 2 + 1] = y / S; } else { uv[i * 2] = x / S; uv[i * 2 + 1] = y / S; }
    const k = Math.max(-1.5, Math.min(1.5, cav[i] / sd)), cc = Math.max(0, k), cx = Math.max(0, -k);   // cc concave, cx convex
    const lo = Math.max(0, 1 - y / 0.7), big = fbm(x * 1.7, y * 1.7, z * 1.7, 3), lo2 = fbm(x * 9, y * 9, z * 9, 2);
    let r = 1, g = 1, b = 1;
    switch (kind) {
      case 'bronze': { const d = 1 - 0.55 * cc; const v = (1.25 - 0.3 * cc + 0.55 * cx) * (0.85 + 0.3 * big); r = v; g = v; b = v; r *= d; g *= d + 0.05 * cc; b *= d;
        // verdigris in the crevices and where rain runs off
        const ver = Math.min(1, cc * 1.2 + 1.2 * Math.max(0, big - 0.5)); r = r * (1 - 0.6 * ver) + 0.15 * ver; g = g * (1 - 0.3 * ver) + 0.6 * ver; b = b * (1 - 0.3 * ver) + 0.45 * ver; break; }
      case 'patina': { const v = 0.85 + 0.35 * cx - 0.3 * cc; r = v * 0.9; g = v; b = v * 0.95; break; }
      case 'steel': { const v = 1.0 + 0.3 * cx - 0.3 * cc - 0.2 * lo * lo2; r = v; g = v; b = v * 1.03; break; }
      case 'paint': { const v = 1.0 - 0.35 * cc + 0.1 * cx - 0.25 * lo * lo2; r = v; g = v; b = v; break; }
      case 'rust': { const v = 1.0 - 0.35 * cc + 0.15 * big; r = v * 1.05; g = v; b = v * 0.9; break; }
      default: { const v = (1.0 - 0.35 * cc + 0.15 * cx) * (0.85 + 0.3 * big) * (1 - 0.3 * lo * lo2); const dirt = 0.15 * Math.min(1, cc + lo); r = v * (1 - dirt * 0.3); g = v * (1 - dirt * 0.4); b = v * (1 - dirt * 0.7); }  // algae-ish grime at the bottom and in corners
    }
    c.setRGB(r, g, b); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

export function upgradeArt(THREE, root, env) {
  const done = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material, name = old.name || '', kind = KIND(name), base = old.color ? old.color.clone() : new THREE.Color(0x888888);
    if (!done.has(o.geometry)) { done.add(o.geometry); if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); prepGeometry(THREE, o.geometry, kind); }
    o.material = getMat(THREE, name, base, env);
  });
}
