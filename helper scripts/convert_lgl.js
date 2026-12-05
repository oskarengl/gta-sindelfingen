// Turns the downloaded LGL BW Open GeoData (raw/lgl/x) into compact game files in city/.
//   node "helper scripts/convert_lgl.js" [terrain] [buildings] [trees] [photos]   (no args = all)
// Data source: LGL, www.lgl-bw.de, dl-de/by-2-0
//
// Game frame (same as data.js): x = east, z = south, y = up, metres.
// Origin = UTM32 of (48.709 N, 9.003 E). y = height above HBASE (DHHN2016).
const fs = require('fs');
const path = require('path');
const earcut = require('earcut').default || require('earcut');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'raw', 'lgl', 'x');
const OUT = path.join(ROOT, 'city');
fs.mkdirSync(OUT, { recursive: true });

// ---------- UTM (GRS80 ≈ WGS84 here) ----------
function utm32(lat, lon) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, lon0 = 9 * Math.PI / 180;
  const n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
  const al = [0, n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
  const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180 - lon0;
  const e2 = 2 * Math.sqrt(n) / (1 + n);
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e2 * Math.atanh(e2 * Math.sin(phi)));
  const xi = Math.atan(t / Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let E = eta, N = xi;
  for (let j = 1; j <= 3; j++) { E += al[j] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); N += al[j] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
  return [500000 + k0 * A * E, k0 * A * N];
}
const [E0, N0] = utm32(48.709, 9.003);
// crop (UTM), whole metres
// 2026-12-05: widened from E 499200-501250 / N 5394050-5396150 (2 x 2 km) to the whole town inside the ring the user
// drew: Maichingen side / Gottlieb-Daimler-Strasse in the west, Viehweide and Breuningerland in the east, A81 in the south
const EMIN = 497600, EMAX = 503000, NMIN = 5393200, NMAX = 5397000;
// the old crop keeps the sharp aerial photo; the new outer ring gets a coarser one (GPU memory)
const CORE = { EMIN: 499200, EMAX: 501250, NMIN: 5394050, NMAX: 5396150 };
const W = EMAX - EMIN, H = NMAX - NMIN;           // 1 m grid: column i, row j (north → south)
const meta = fs.existsSync(path.join(OUT, 'meta.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'meta.json'))) : {};
Object.assign(meta, { E0, N0, EMIN, EMAX, NMIN, NMAX, W, H, source: 'Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0' });
const lx = (E) => E - E0, lz = (N) => N0 - N;

const want = new Set(process.argv.slice(2));
const all = want.size === 0;

// ---------- terrain (DGM1) ----------
function loadTerrain() {
  const f = path.join(OUT, 'terrain.bin');
  if (fs.existsSync(f) && !(all || want.has('terrain'))) {
    const b = fs.readFileSync(f); return new Uint16Array(b.buffer, b.byteOffset, W * H);
  }
  const grid = new Float32Array(W * H).fill(NaN);
  for (const file of fs.readdirSync(SRC).filter(n => /^dgm1_.*\.xyz$/.test(n))) {
    const txt = fs.readFileSync(path.join(SRC, file), 'utf8');
    let p = 0;
    while (p < txt.length) {
      let q = txt.indexOf('\n', p); if (q < 0) q = txt.length;
      const line = txt.slice(p, q); p = q + 1;
      const s1 = line.indexOf(' '), s2 = line.indexOf(' ', s1 + 1);
      if (s2 < 0) continue;
      const e = +line.slice(0, s1), n = +line.slice(s1 + 1, s2), h = +line.slice(s2 + 1);
      const i = Math.floor(e - EMIN), j = Math.floor(NMAX - n);
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      grid[j * W + i] = h;
    }
    console.log('dgm', file);
  }
  let missing = 0;
  for (let k = 0; k < grid.length; k++) if (isNaN(grid[k])) { missing++; grid[k] = k > 0 ? grid[k - 1] : 440; }
  const u = new Uint16Array(W * H);
  for (let k = 0; k < grid.length; k++) u[k] = Math.round((grid[k] - 380) * 100);
  // HBASE = ground height at the origin, so the old spawn area sits near y = 0
  const oi = Math.floor(E0 - EMIN), oj = Math.floor(NMAX - N0);
  meta.HBASE = Math.round(grid[oj * W + oi] * 10) / 10;
  fs.writeFileSync(f, Buffer.from(u.buffer));
  console.log('terrain', W, 'x', H, 'missing', missing, 'HBASE', meta.HBASE);
  return u;
}
const terr = loadTerrain();
const HBASE = meta.HBASE;
function groundH(e, n) { // bilinear, absolute metres
  const fx = Math.min(W - 1.001, Math.max(0, e - EMIN - 0.5)), fy = Math.min(H - 1.001, Math.max(0, NMAX - n - 0.5));
  const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
  const g = (a, b) => terr[b * W + a] / 100 + 380;
  return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - ty) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * ty;
}

// ---------- buildings (LoD2 CityGML) ----------
let footprints = null; // for tree masking
function buildings() {
  const wallPos = [], wallUV = [], wallBid = [], wallPid = [], wallPolys = [], roofPos = [], roofBid = [];
  const list = [];
  const seen = new Set();
  const files = fs.readdirSync(SRC).filter(n => /^LoD2_.*\.gml$/.test(n));
  const parse = (s) => s.trim().split(/\s+/).map(Number);
  for (const file of files) {
    const txt = fs.readFileSync(path.join(SRC, file), 'utf8');
    const bre = /<bldg:Building gml:id="([^"]+)">([\s\S]*?)<\/bldg:Building>/g;
    let m;
    while ((m = bre.exec(txt))) {
      const id = m[1], body = m[2];
      if (seen.has(id)) continue; seen.add(id);
      const surf = [];
      const sre = /<bldg:(WallSurface|RoofSurface|GroundSurface)\b[\s\S]*?<\/bldg:\1>/g;
      let s;
      while ((s = sre.exec(body))) {
        const pre = /<gml:Polygon\b[\s\S]*?<\/gml:Polygon>/g; let p;
        while ((p = pre.exec(s[0]))) {
          const rings = [];
          const rre = /<gml:posList[^>]*>([^<]*)<\/gml:posList>/g; let r;
          while ((r = rre.exec(p[0]))) {
            const v = parse(r[1]); const ring = [];
            for (let k = 0; k + 2 < v.length; k += 3) ring.push([v[k], v[k + 1], v[k + 2]]);
            if (ring.length > 3) ring.pop(); // closed ring repeats first point
            if (ring.length >= 3) rings.push(ring);
          }
          if (rings.length) surf.push({ type: s[1], rings });
        }
      }
      if (!surf.length) continue;
      // centre / crop test
      let ce = 0, cn = 0, c = 0, gmin = Infinity, top = -Infinity;
      for (const sf of surf) for (const pt of sf.rings[0]) { ce += pt[0]; cn += pt[1]; c++; top = Math.max(top, pt[2]); if (sf.type === 'GroundSurface') gmin = Math.min(gmin, pt[2]); }
      ce /= c; cn /= c;
      if (ce < EMIN + 5 || ce > EMAX - 5 || cn < NMIN + 5 || cn > NMAX - 5) continue;
      if (!isFinite(gmin)) gmin = groundH(ce, cn);
      const fn = (body.match(/<bldg:function>([^<]*)</) || [])[1] || '';
      const rt = (body.match(/<bldg:roofType>([^<]*)</) || [])[1] || '';
      const bid = list.length;
      const fp = [];
      for (const sf of surf) {
        if (sf.type === 'GroundSurface') { fp.push(sf.rings[0].map(pt => [Math.round(lx(pt[0]) * 10) / 10, Math.round(lz(pt[1]) * 10) / 10])); continue; }
        // Newell normal of the outer ring (UTM: x=E, y=N, z=up)
        const R = sf.rings[0]; let nx = 0, ny = 0, nz = 0;
        for (let k = 0; k < R.length; k++) { const a = R[k], b = R[(k + 1) % R.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ax + ay + az < 1e-9) continue;
        // project to 2D on the dominant plane, earcut with holes
        const flat = [], holes = [], pts = [];
        for (const ring of sf.rings) {
          if (pts.length) holes.push(pts.length);
          for (const pt of ring) { pts.push(pt); if (az >= ax && az >= ay) flat.push(pt[0], pt[1]); else if (ax >= ay) flat.push(pt[1], pt[2]); else flat.push(pt[0], pt[2]); }
        }
        const tri = earcut(flat, holes.length ? holes : null, 2);
        const isRoof = sf.type === 'RoofSurface';
        // wall texture axis: horizontal along the wall
        const hl = Math.hypot(nx, ny) || 1, tx = -ny / hl, ty = nx / hl;
        // (E,N,up) → game (x=E, y=up, z=-N) keeps handedness, so CityGML's outward winding stays outward.
        // earcut works in the projected 2D plane, whose orientation can be mirrored: fix each triangle to the Newell normal.
        const pid = wallPolys.length / 4;
        if (!isRoof) wallPolys.push(bid, Math.round(nx / hl * 1000) / 1000, Math.round(ny / hl * 1000) / 1000, 0);
        for (let k = 0; k < tri.length; k += 3) {
          const A = pts[tri[k]], B = pts[tri[k + 1]], C = pts[tri[k + 2]];
          const cx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), cy = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), cz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
          const order = cx * nx + cy * ny + cz * nz >= 0 ? [tri[k], tri[k + 1], tri[k + 2]] : [tri[k], tri[k + 2], tri[k + 1]];
          for (const idx of order) {
            const pt = pts[idx];
            const X = Math.round(lx(pt[0]) * 100) / 100, Y = Math.round((pt[2] - HBASE) * 100) / 100, Z = Math.round(lz(pt[1]) * 100) / 100;
            if (isRoof) { roofPos.push(X, Y, Z); roofBid.push(bid); }
            else { wallPos.push(X, Y, Z); wallUV.push(Math.round((pt[0] * tx + pt[1] * ty) * 100) / 100 % 10000, Math.round((pt[2] - gmin) * 100) / 100); wallBid.push(bid); wallPid.push(pid); }
          }
        }
      }
      list.push({ id, f: fn, r: rt, g: Math.round((gmin - HBASE) * 100) / 100, t: Math.round((top - HBASE) * 100) / 100, c: [Math.round(lx(ce) * 10) / 10, Math.round(lz(cn) * 10) / 10], fp });
    }
    console.log('lod2', file, 'buildings so far', list.length);
  }
  const f32 = (a) => Buffer.from(new Float32Array(a).buffer), u16 = (a) => Buffer.from(new Uint16Array(a).buffer);
  fs.writeFileSync(path.join(OUT, 'walls_pos.bin'), f32(wallPos));
  fs.writeFileSync(path.join(OUT, 'walls_uv.bin'), f32(wallUV));
  fs.writeFileSync(path.join(OUT, 'walls_bid.bin'), u16(wallBid));
  fs.writeFileSync(path.join(OUT, 'walls_pid.bin'), Buffer.from(new Uint32Array(wallPid).buffer));
  fs.writeFileSync(path.join(OUT, 'roofs_pos.bin'), f32(roofPos));
  fs.writeFileSync(path.join(OUT, 'roofs_bid.bin'), u16(roofBid));
  fs.writeFileSync(path.join(OUT, 'buildings.json'), JSON.stringify(list));
  meta.wallVerts = wallPos.length / 3; meta.roofVerts = roofPos.length / 3; meta.buildings = list.length;
  console.log('buildings', list.length, 'wall tris', wallPos.length / 9, 'roof tris', roofPos.length / 9);
  footprints = list;
}

// ---------- trees (nDOM1 local maxima outside buildings) ----------
async function trees() {
  const { fromArrayBuffer } = await import('geotiff');
  if (!footprints) footprints = JSON.parse(fs.readFileSync(path.join(OUT, 'buildings.json')));
  const ndom = new Float32Array(W * H);
  for (const file of fs.readdirSync(SRC).filter(n => /^ndom1_.*\.tif$/.test(n))) {
    const b = fs.readFileSync(path.join(SRC, file));
    const tif = await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    const img = await tif.getImage();
    const [oe, on] = img.getOrigin(), [re] = img.getResolution();
    const w = img.getWidth(), h = img.getHeight();
    const [ras] = await img.readRasters();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = oe + (x + 0.5) * re, n = on - (y + 0.5) * re;
      const i = Math.floor(e - EMIN), j = Math.floor(NMAX - n);
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const v = ras[y * w + x]; ndom[j * W + i] = v > 0 && v < 80 ? v : 0;
    }
    console.log('ndom', file);
  }
  // building mask (footprints grown by 1.5 m)
  const mask = new Uint8Array(W * H);
  for (const b of footprints) for (const ring of b.fp) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let z = Math.floor(z0 - 2); z <= z1 + 2; z++) for (let x = Math.floor(x0 - 2); x <= x1 + 2; x++) {
      const px = x + 0.5, pz = z + 0.5;
      let inside = false;
      for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
        const [ax, az] = ring[k], [bx, bz] = ring[l];
        if ((az > pz) !== (bz > pz) && px < (bx - ax) * (pz - az) / (bz - az) + ax) inside = !inside;
      }
      let near = inside;
      if (!near) for (let k = 0, l = ring.length - 1; k < ring.length && !near; l = k++) {
        const [ax, az] = ring[k], [bx, bz] = ring[l];
        const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
        if (Math.hypot(px - ax - t * dx, pz - az - t * dz) < 1.5) near = true;
      }
      if (!near) continue;
      const i = Math.floor(x + E0 - EMIN), j = Math.floor(z - (N0 - NMAX));
      if (i >= 0 && j >= 0 && i < W && j < H) mask[j * W + i] = 1;
    }
  }
  const out = [];
  const R = 3;
  for (let j = R; j < H - R; j++) for (let i = R; i < W - R; i++) {
    const k = j * W + i, v = ndom[k];
    if (v < 4 || mask[k]) continue;
    let best = true, sum = 0, cnt = 0;
    for (let dj = -R; dj <= R && best; dj++) for (let di = -R; di <= R; di++) {
      const u = ndom[k + dj * W + di];
      if (u > v || (u === v && (dj < 0 || (dj === 0 && di < 0)))) { best = false; break; }
      if (Math.abs(di) <= 1 && Math.abs(dj) <= 1) { sum += u; cnt++; }
    }
    if (!best || sum / cnt < v * 0.6) continue; // poles and wires are thin
    // crown radius: walk outwards until height drops below 55 %
    let rad = 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let r = 1; while (r < 9 && ndom[k + dj * r * W + di * r] > v * 0.55 && !mask[k + dj * r * W + di * r]) r++;
      rad += r;
    }
    rad = Math.max(1.5, rad / 4);
    const e = EMIN + i + 0.5, n = NMAX - j - 0.5;
    out.push(Math.round(lx(e) * 10) / 10, Math.round((groundH(e, n) - HBASE) * 10) / 10, Math.round(lz(n) * 10) / 10, Math.round(v * 10) / 10, Math.round(rad * 10) / 10);
  }
  fs.writeFileSync(path.join(OUT, 'trees.bin'), Buffer.from(new Float32Array(out).buffer));
  meta.trees = out.length / 5;
  console.log('trees', out.length / 5);
}

// ---------- ground photos (DOP20) ----------
// TX x TY tiles of equal size in metres; each tile has its own resolution: 0.4 m/px where it touches the old core
// crop, 0.8 m/px in the outer ring
async function photos() {
  const sharp = require('sharp');
  sharp.cache(false);
  const dir = path.join(SRC, 'dop');
  const TX = 4, TY = 3, QW = W / TX, QH = H / TY, mpp = [];
  const pieces = [];
  for (const file of fs.readdirSync(dir).filter(n => /\.tif$/.test(n))) {
    const [, e, n] = file.match(/_(\d{3})_(\d{4})_/);
    const f = path.join(dir, file), md = await sharp(f, { limitInputPixels: false }).metadata();
    pieces.push({ file: f, e0: +e * 1000, n0: +n * 1000, res: 1000 / md.width });
  }
  for (let ty = 0; ty < TY; ty++) for (let tx = 0; tx < TX; tx++) {
    const e0 = EMIN + tx * QW, e1 = e0 + QW, n1 = NMAX - ty * QH, n0 = n1 - QH;
    const core = e1 > CORE.EMIN && e0 < CORE.EMAX && n1 > CORE.NMIN && n0 < CORE.NMAX, M = core ? 0.4 : 0.8;
    const tw = Math.round(QW / M), th = Math.round(QH / M), comps = [];
    for (const p of pieces) {
      const oe0 = Math.max(e0, p.e0), oe1 = Math.min(e1, p.e0 + 1000), on0 = Math.max(n0, p.n0), on1 = Math.min(n1, p.n0 + 1000);
      if (oe1 - oe0 < 0.5 || on1 - on0 < 0.5) continue;
      const left = Math.round((oe0 - p.e0) / p.res), top = Math.round((p.n0 + 1000 - on1) / p.res);
      const width = Math.max(1, Math.round((oe1 - oe0) / p.res)), height = Math.max(1, Math.round((on1 - on0) / p.res));
      const dl = Math.round((oe0 - e0) / M), dt = Math.round((n1 - on1) / M);
      const dw = Math.min(tw - dl, Math.round((oe1 - oe0) / M)), dh = Math.min(th - dt, Math.round((on1 - on0) / M));
      if (dw < 1 || dh < 1) continue;
      const buf = await sharp(p.file, { limitInputPixels: false }).extract({ left, top, width, height }).resize(dw, dh).removeAlpha().toBuffer();
      comps.push({ input: buf, left: dl, top: dt });
    }
    const name = `ground_${tx}_${ty}.jpg`;
    await sharp({ create: { width: tw, height: th, channels: 3, background: { r: 96, g: 104, b: 88 } }, limitInputPixels: false })
      .composite(comps).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(OUT, name));
    mpp.push(M);
    console.log('photo', name, tw, 'x', th, comps.length, 'pieces', M, 'm/px');
  }
  meta.photo = { TX, TY, QW, QH, mpp, MPP: mpp[0], tw: Math.round(QW / mpp[0]), th: Math.round(QH / mpp[0]) };
}

(async () => {
  if (all || want.has('buildings')) buildings();
  if (all || want.has('trees')) await trees();
  if (all || want.has('photos')) await photos();
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 1));
  console.log('done', meta);
})();
