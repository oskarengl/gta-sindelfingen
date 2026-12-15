// Shop and restaurant storefronts (ground floor only) for city.html.
//
// A storefront is a set of wall panels laid over the LoD2 wall near a corner, each drawn procedurally on a canvas (+ a
// second canvas for the lit parts, used as emissive map so glazing and signs glow), plus a few 3D bits: corner sign
// box, lantern, cornice, pilasters, pavement tables/chairs, A-frame menu board.
//
//   storefront(env, spec)  env = { THREE, scene, terrH, addCircle }
//   spec.corner  [x, z]     world corner where the two shop walls meet
//   spec.walls   [{ t:[tx,tz] (unit, along the wall away from the corner), n:[nx,nz] (outward unit), len, draw(g, w, h, emis) }]
//   draw works in metres, y up from the panel bottom; `emis` is true when drawing the lit-only canvas (black = unlit).
//
// Everything stays in this file so city.html needs only an import and one call (buildShops).

const TEXT = (g, s, x, y, size, col, o = {}) => {              // text on a y-up metre canvas
  g.save(); g.scale(1, -1); g.font = `${o.weight || 'bold'} ${size}px ${o.font || 'Arial, Helvetica, sans-serif'}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  g.fillStyle = col; if (o.stroke) { g.lineWidth = o.sw || size * 0.08; g.strokeStyle = o.stroke; g.strokeText(s, x, -y); }
  if (o.sx) { g.translate(x, -y); g.scale(o.sx, 1); g.fillText(s, 0, 0); } else g.fillText(s, x, -y); g.restore();
};
const R = (g, x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(x0, y0, x1 - x0, y1 - y0); };

function canvasTex(THREE, wm, hm, ppm, draw) {
  const W = Math.max(8, Math.round(wm * ppm)), H = Math.max(8, Math.round(hm * ppm));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.setTransform(ppm, 0, 0, -ppm, 0, H); g.lineJoin = 'round'; draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function storefront(env, spec) {
  const { THREE, scene, terrH } = env, grp = new THREE.Group(); scene.add(grp);
  const [cx, cz] = spec.corner, ppm = spec.ppm || 56, hgt = spec.height || 4.1, drop = 0.35;     // panel reaches `drop` m below the pavement
  for (const w of spec.walls) {
    const [tx, tz] = w.t, [nx, nz] = w.n, mx = cx + tx * w.len / 2 + nx * 0.16, mz = cz + tz * w.len / 2 + nz * 0.16;
    const gy = Math.min(terrH(cx + nx * 1.2, cz + nz * 1.2), terrH(cx + tx * w.len + nx * 1.2, cz + tz * w.len + nz * 1.2), terrH(mx + nx, mz + nz)) - drop;
    const h = hgt + drop, map = canvasTex(THREE, w.len, h, ppm, (g) => w.draw(g, w.len, h, false, drop)), em = canvasTex(THREE, w.len, h, ppm, (g) => { R(g, 0, 0, w.len, h, '#000'); w.draw(g, w.len, h, true, drop); });
    const mat = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: em, emissiveIntensity: spec.glow ?? 0.85 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w.len, h), mat); m.position.set(mx, gy + h / 2, mz); m.rotation.y = Math.atan2(nx, nz);
    // PlaneGeometry local +x maps to (nz, -nx), seen from outside: draw() x runs that way (east wall: northwards = towards the corner)
    m.receiveShadow = true; grp.add(m); w.gy = gy + drop;
  }
  return grp;
}

// ---------------------------------------------------------------------------------------------------------- Evren Kebap
// Ziegelstraße 15 (LGL DEBW_001000spC4G), 3-storey grey rough-plaster corner house on the NE corner (-55, -67.6).
// Refs (viewed only, never saved): Google Maps photos 03/2026 from two sides. Real layout: the entrance is a glazed
// recess at the corner; the blue corner pillar (part of the building) carries a vertical "EVREN-KEBAP" board with a
// rotating 3D doner on top; one face has the name window ("Frische Pizza, Nudeln, Salat", blue lower panel "Alle
// Gerichte auch zum Mitnehmen"), above it a blue frieze with food pictures; black chairs and white tables on the
// other face. Food pictures: Wikimedia Commons (assets/shops/CREDITS.txt); chair: Quaternius CC0.
const _doners = [];
export function shopsTick(t) { for (const d of _doners) d.rotation.y = t * 0.0006; }   // t in ms

const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

export async function buildShops(env) {
  const { THREE, scene, terrH, addCircle, GLTFLoader } = env, GND = env.ground || terrH;   // GND: on top of the pavement decal (chairs sank into it)
  const IM = Object.fromEntries(await Promise.all(['pizza', 'doner_plate', 'doner_plate2', 'doner_sandwich'].map(async (k) => [k, await loadImg(`assets/shops/${k}.jpg`)])));
  // corner C = NE corner of the building; the long wall runs south (east face), the short one west (north face)
  const C = [-55, -67.6], ex = [0.354, 0.935], ne = [0.935, -0.354], wx = [-0.935, 0.354], nn = [-0.354, -0.935];
  const BLUE = '#2456bc', NAVY = '#17368a', GLASS_FR = '#0b1535';
  const photo = (g, im, x0, y0, x1, y1, emis) => {                         // picture, cover-fitted, in a white frame
    R(g, x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, emis ? '#fff7e0' : '#f4f1e6');
    if (!im) { R(g, x0, y0, x1, y1, '#b9772e'); return; }
    const w = x1 - x0, h = y1 - y0, k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k;
    g.save(); g.translate(x0, y1); g.scale(1, -1); g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, w, h); g.restore();
  };
  const stall = (g, x0, x1, ground) => { R(g, x0, 0, x1, ground + 0.62, NAVY); R(g, x0, ground + 0.6, x1, ground + 0.66, '#7d8fc0'); };
  const win = (g, x0, y0, x1, y1, emis, kind) => {
    R(g, x0 - 0.07, y0 - 0.07, x1 + 0.07, y1 + 0.07, GLASS_FR);
    const gr = g.createLinearGradient(0, y1, 0, y0);
    if (emis) { gr.addColorStop(0, '#9c8658'); gr.addColorStop(0.5, '#8a7548'); gr.addColorStop(1, '#5e4c2c'); } else { gr.addColorStop(0, '#6b6a58'); gr.addColorStop(0.5, '#5a5545'); gr.addColorStop(1, '#2b2a25'); }
    R(g, x0, y0, x1, y1, gr); const w = x1 - x0;
    R(g, x0, y1 - 0.18, x1, y1, emis ? '#3a2d18' : '#1c1a15');
    if (kind === 'salad') { const cols = ['#4a9a3a', '#d03a2a', '#e0b030', '#7ab648', '#c24a3a', '#e8d9a0']; for (let i = 0; i < 6; i++) R(g, x0 + 0.2 + i * (w - 0.4) / 6, y0 + 0.28, x0 + 0.2 + (i + 0.9) * (w - 0.4) / 6, y0 + 0.62, emis ? cols[i] : '#2a3a20'); R(g, x0 + 0.1, y0 + 0.2, x1 - 0.1, y0 + 0.3, emis ? '#d8d8d0' : '#3a3a38'); }
    R(g, x0, y0, x1, y0 + 0.2, emis ? '#7a5a30' : '#2d2418');
    g.fillStyle = emis ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(x0 + w * 0.15, y1); g.lineTo(x0 + w * 0.42, y1); g.lineTo(x0 + w * 0.12, y0); g.lineTo(x0, y0); g.lineTo(x0, y1 * 0.95); g.fill();
  };
  // frieze with food pictures, a label under each
  const frieze = (g, x0, x1, fy0, fy1, emis, pics) => {
    R(g, x0, fy0, x1, fy1, emis ? '#0a1230' : '#1d4396'); R(g, x0, fy0 - 0.06, x1, fy0, emis ? '#000' : '#f1ece0');
    const n = pics.length, pw = (x1 - x0) / n;
    pics.forEach((p, i) => { const a = x0 + i * pw + 0.18, b = x0 + (i + 1) * pw - 0.18;
      photo(g, IM[p[0]], a, fy0 + 0.3, b, fy1 - 0.08, emis);
      TEXT(g, p[1], (a + b) / 2, fy0 + 0.15, 0.17, emis ? '#fff1c0' : '#f4efd8', { weight: '800' }); });
  };
  const E_LEN = 12.0, N_LEN = 5.6, gnd = 0.35;
  const east = { t: ex, n: ne, len: E_LEN, draw: (g, w, h, emis) => {
    // local +x runs north; the corner is at x = w. Two glazed windows (salad bar) and, nearest the corner, the name window.
    R(g, 0, 0, w, h, emis ? '#000' : NAVY); stall(g, 0, w, gnd);
    for (const x of [0, 3.85, 7.6]) if (!emis) { R(g, x, gnd, x + 0.35, h, BLUE); R(g, x + 0.04, gnd, x + 0.07, h, '#3a66c8'); }
    win(g, 0.45, gnd + 0.6, 3.85, gnd + 2.68, emis, 'salad'); win(g, 4.2, gnd + 0.6, 7.6, gnd + 2.68, emis, 'salad');
    win(g, 7.95, gnd + 0.6, 11.4, gnd + 2.68, emis, 'plain');
    R(g, 8.1, gnd + 1.62, 11.25, gnd + 2.5, emis ? '#0a1230' : '#12275c');
    TEXT(g, 'EVREN-KEBAP', 9.67, gnd + 2.18, 0.4, emis ? '#fff0b0' : '#efe2a0', { stroke: emis ? '#b88200' : '#0a1230', sw: 0.03, font: 'Georgia, serif' });
    TEXT(g, 'Frische Pizza, Nudeln, Salat', 9.67, gnd + 1.82, 0.15, emis ? '#ffe9a0' : '#e8dca0', { weight: '600' });
    R(g, 8.0, gnd + 0.05, 11.4, gnd + 0.6, emis ? '#000' : '#1d48a6');
    TEXT(g, 'Alle Gerichte auch zum Mitnehmen', 9.7, gnd + 0.33, 0.17, '#ffffff', { weight: 'italic bold' });
    frieze(g, 0.1, 11.4, gnd + 2.78, h - 0.03, emis, [['pizza', 'PIZZA'], ['doner_plate', 'DÖNER'], ['doner_sandwich', 'DÜRÜM'], ['pizza', 'PIZZA'], ['doner_plate2', 'TELLER'], ['doner_sandwich', 'DÖNER']]);
    R(g, 11.4, gnd, w, h, emis ? '#000' : BLUE);
  } };
  const north = { t: wx, n: nn, len: N_LEN, draw: (g, w, h, emis) => {
    // local +x runs west, corner at x = 0: the glazed entrance recess at the corner, then a window with posters
    R(g, 0, 0, w, h, emis ? '#000' : NAVY); stall(g, 0, w, gnd);
    for (const x of [0, 2.9, 5.25]) if (!emis) { R(g, x, gnd, x + 0.35, h, BLUE); R(g, x + 0.04, gnd, x + 0.07, h, '#3a66c8'); }
    R(g, 0.45, gnd + 0.05, 2.7, gnd + 2.68, emis ? '#000' : GLASS_FR);
    const gr = g.createLinearGradient(0, gnd + 2.6, 0, gnd + 0.1); if (emis) { gr.addColorStop(0, '#c9ad72'); gr.addColorStop(1, '#8a6a38'); } else { gr.addColorStop(0, '#5a5543'); gr.addColorStop(1, '#2b261c'); }
    R(g, 0.6, gnd + 0.1, 2.55, gnd + 2.6, gr); R(g, 0.6, gnd + 0.1, 2.55, gnd + 0.7, emis ? '#4a3a20' : '#2a2a28'); R(g, 1.55, gnd + 0.1, 1.6, gnd + 2.6, emis ? '#000' : GLASS_FR);
    if (!emis) { R(g, 1.45, gnd + 0.9, 1.5, gnd + 1.5, '#c9ccd0'); R(g, 1.65, gnd + 0.9, 1.7, gnd + 1.5, '#c9ccd0'); }
    win(g, 3.3, gnd + 0.6, 5.2, gnd + 2.68, emis, 'salad');
    R(g, 4.2, gnd + 0.95, 4.95, gnd + 1.95, emis ? '#fff1c0' : '#d9cfa5'); if (!emis) for (let k = 0; k < 8; k++) R(g, 4.28, gnd + 1.82 - k * 0.11, 4.85 - (k % 3) * 0.1, gnd + 1.85 - k * 0.11, '#6a2a1a');
    frieze(g, 0.1, 5.5, gnd + 2.78, h - 0.03, emis, [['doner_plate', 'DÖNER'], ['pizza', 'PIZZA'], ['doner_sandwich', 'DÜRÜM']]);
  } };
  const grp = storefront(env, { corner: C, walls: [east, north], height: 4.1 });
  const rot = Math.atan2(ne[0], ne[1]), gy0 = Math.min(east.gy, north.gy);
  const M = (col, o = {}) => new THREE.MeshLambertMaterial({ color: col, ...o });
  const shade = (o) => o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  // --- corner pillar: part of the building (flush with both walls, overlapping the corner), vertical sign boards on both faces, doner on top
  {
    const tex = (emis) => canvasTex(THREE, 0.62, 3.3, 96, (g) => {
      R(g, 0, 0, 0.62, 3.3, emis ? '#000' : BLUE); if (!emis) { R(g, 0, 0, 0.04, 3.3, '#13338a'); R(g, 0.58, 0, 0.62, 3.3, '#13338a'); }
      g.save(); g.translate(0.31, 2.0); g.rotate(-Math.PI / 2); TEXT(g, 'EVREN-KEBAP', 0, 0, 0.3, emis ? '#fff6c8' : '#ffffff', { stroke: emis ? '#d9a000' : '#0e2a78', sw: 0.02 }); g.restore();
      g.save(); g.translate(0.31, 0.62); g.rotate(-Math.PI / 2); TEXT(g, 'Pizza · Döner', 0, 0, 0.1, emis ? '#ffd870' : '#ffe9a0', { weight: '600' }); g.restore();
    });
    const face = new THREE.MeshLambertMaterial({ map: tex(false), emissive: 0xffffff, emissiveMap: tex(true), emissiveIntensity: 0.7 });
    const pil = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.75, 0.7), M(BLUE));
    const fe = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.3), face), fn = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.3), face);
    fe.position.set(0, -0.2, 0.352); fn.position.set(-0.352, -0.2, 0); fn.rotation.y = -Math.PI / 2; pil.add(body, fe, fn);
    pil.rotation.y = rot; pil.position.set(C[0] + ne[0] * 0.2 + nn[0] * 0.2, gy0 + 0.35 + 1.875, C[1] + ne[1] * 0.2 + nn[1] * 0.2); shade(pil); grp.add(pil);
    // rotating doner (lathe, striped meat texture) on a spit rod above the pillar
    const dt = canvasTex(THREE, 1, 1, 128, (g) => { R(g, 0, 0, 1, 1, '#c26a2c'); for (let y = 0; y < 1; y += 0.04) R(g, 0, y, 1, y + 0.02, y % 0.08 < 0.04 ? '#d9803a' : '#a9561f'); for (let k = 0; k < 400; k++) R(g, Math.random(), Math.random(), Math.random() + 0.02, Math.random() + 0.01, `rgba(${60 + Math.random() * 60},${30 + Math.random() * 30},10,0.25)`); });
    const prof = []; for (let k = 0; k <= 14; k++) { const u = k / 14; prof.push(new THREE.Vector2(0.1 + 0.16 * Math.pow(u, 0.7) * (1 + 0.05 * Math.sin(u * 40)), u * 0.9)); }
    const doner = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), new THREE.MeshLambertMaterial({ map: dt, emissive: 0x6a3410, emissiveIntensity: 0.5 }));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 0.05, 20), M('#c07a3a')); top.position.y = 0.9; doner.add(top);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 6), M('#aaa')); rod.position.y = 0.45; doner.add(rod);
    const dg = new THREE.Group(); dg.add(doner); dg.scale.setScalar(1.35); dg.position.set(C[0] + ne[0] * 0.2 + nn[0] * 0.2, gy0 + 0.35 + 3.75 + 0.06, C[1] + ne[1] * 0.2 + nn[1] * 0.2);   // centred on the pillar and standing on its cap (it hung off one corner)
    { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 20), M('#c9ccd0')); cap.position.set(dg.position.x, gy0 + 0.35 + 3.75 + 0.03, dg.position.z); grp.add(cap); } shade(dg); grp.add(dg); (doner.userData.noBatch = true, _doners.push(doner));
  }
  // cornice over the shop front
  {
    const e = new THREE.Mesh(new THREE.BoxGeometry(E_LEN, 0.1, 0.34), M(NAVY)); e.position.set(C[0] + ex[0] * (E_LEN / 2) + ne[0] * 0.22, (east.gy ?? gy0) + 4.1 + 0.05, C[1] + ex[1] * (E_LEN / 2) + ne[1] * 0.22);   // on top of the frieze (it ran through the pictures) e.rotation.y = rot; grp.add(e);
    const n = new THREE.Mesh(new THREE.BoxGeometry(N_LEN, 0.1, 0.34), M(NAVY)); n.position.set(C[0] + wx[0] * (N_LEN / 2) + nn[0] * 0.22, (north.gy ?? gy0) + 4.1 + 0.05, C[1] + wx[1] * (N_LEN / 2) + nn[1] * 0.22); n.rotation.y = rot + Math.PI / 2; grp.add(n);
  }
  // --- terrace on the north face: white tables with the downloaded chair model (black), A-frame menu board by the entrance
  const tabMat = M('#e9e9e4'), legMat = M('#3a3c40'), chairBlack = M('#1a1b1d');
  const tableAt = (u, d) => {                                           // u along the north wall away from the corner, d out from the wall
    const p = [C[0] + wx[0] * u + nn[0] * d, C[1] + wx[1] * u + nn[1] * d], t = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 20), tabMat); top.position.y = 0.74; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.74, 8), legMat); leg.position.y = 0.37; const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14), legMat); foot.position.y = 0.01; t.add(top, leg, foot);
    shade(t); t.position.set(p[0], GND(p[0], p[1]), p[1]); scene.add(t); if (env.circles) addProp(env, t, 'table'); else addCircle(p[0], p[1], 0.5); return p;
  };
  const tables = [[1.8, 2.3], [3.9, 2.3], [6.0, 2.3], [2.9, 4.3]].map(([u, d]) => tableAt(u, d));
  new GLTFLoader().load('assets/shops/chair.glb', (gl) => {
    const proto = gl.scene; proto.traverse((m) => { if (m.isMesh) { m.material = chairBlack; m.castShadow = true; } });
    const bb = new THREE.Box3().setFromObject(proto), k = 0.88 / (bb.max.y - bb.min.y); proto.scale.setScalar(k); proto.position.y = -bb.min.y * k;
    const wrap = new THREE.Group(); wrap.add(proto);
    tables.forEach((p, ti) => { for (let c = 0; c < 2; c++) { const ch = wrap.clone(true), a = (c ? Math.PI : 0) + ti * 0.6; ch.position.set(p[0] + Math.sin(a) * 0.62, GND(p[0] + Math.sin(a) * 0.62, p[1] + Math.cos(a) * 0.62), p[1] + Math.cos(a) * 0.62); ch.rotation.y = a + Math.PI; scene.add(ch); if (env.circles) addProp(env, ch, 'chair'); } });
  }, undefined, (e) => console.warn('chair model failed', e));
  {
    const bd = new THREE.Group(), tex = canvasTex(THREE, 0.6, 0.95, 90, (g) => { R(g, 0, 0, 0.6, 0.95, '#1a2a1c'); R(g, 0.02, 0.02, 0.58, 0.93, '#2d4a30'); TEXT(g, 'Heute', 0.3, 0.84, 0.1, '#f4efd8'); for (let k = 0; k < 7; k++) R(g, 0.08, 0.7 - k * 0.09, 0.52 - (k % 3) * 0.08, 0.725 - k * 0.09, 'rgba(244,239,216,0.85)'); });
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    for (const sg of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.95), mat); pl.position.set(0, 0.48, sg * 0.12); pl.rotation.x = sg * -0.18; if (sg < 0) pl.rotation.y = Math.PI; bd.add(pl); }
    const p = [C[0] + wx[0] * 1.2 + nn[0] * 1.3, C[1] + wx[1] * 1.2 + nn[1] * 1.3]; bd.position.set(p[0], GND(p[0], p[1]), p[1]); bd.rotation.y = Math.atan2(nn[0], nn[1]); shade(bd); grp.add(bd);
  }
  return grp;
}

// ---------------------------------------------------------------------------------------------------------- generic shops
// addShop(env, spec): finds the street-facing LoD2 wall nearest to `at` (world x,z from Google Maps / OSM), lays a ground-floor
// panel on it (pilasters, glazing with a warm interior glow, fascia with the sign) and optional awning / tables.
//   spec = { name, at:[x,z], len (m), h (storey height of the shop front, default 3.9), frame, fascia, text, sub, fontFamily,
//            signH (fascia height), glass (interior tint [top,mid,bottom]), glow, door (0..1 position), bays, awning (colour),
//            tables (count), stallriser (colour), lower (colour of the base panel), extra(g, w, h, emis) }
const _wallCache = new Map();
function pickWall(env, x, z) {
  const { LGL, CITY } = env;
  const inside = (poly, px, pz) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > pz) !== (zj > pz) && px < (xj - xi) * (pz - zi) / (zj - zi + 1e-9) + xi) r = !r; } return r; };
  let bi = LGL.list.findIndex((b) => b.fp && b.fp.some((R) => inside(R, x, z)));
  if (bi < 0) { let bd = 25; LGL.list.forEach((b, i) => { if (!b.fp) return; for (const R of b.fp) for (let k = 0; k < R.length; k++) { const [ax, az] = R[k], [bx, bz] = R[(k + 1) % R.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; bi = i; } } }); }
  if (bi < 0) return null;
  const b = LGL.list[bi], roads = CITY.roads.filter((r) => !['track'].includes(r.t) && r.pts.some(([px, pz]) => Math.abs(px - x) < 90 && Math.abs(pz - z) < 90));
  const roadDist = (mx, mz, nx, nz) => { let bd = 1e9; for (const r of roads) for (let k = 0; k < r.pts.length - 1; k++) { const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((mx - ax) * dx + (mz - az) * dz) / L2)), qx = ax + dx * t - mx, qz = az + dz * t - mz, e = qx * nx + qz * nz, d = Math.hypot(qx, qz); if (e > 0.3 && e > d * 0.5 && d < bd) bd = d; } return bd; };
  let best = null;
  for (const R of b.fp) {
    let A = 0; for (let i = 0, j = R.length - 1; i < R.length; j = i++) A += (R[j][0] - R[i][0]) * (R[j][1] + R[i][1]);
    for (let i = 0; i < R.length; i++) {
      const [ax, az] = R[i], [bx, bz] = R[(i + 1) % R.length], L = Math.hypot(bx - ax, bz - az); if (L < 3) continue;
      let nx = (bz - az) / L, nz = -(bx - ax) / L; if (A < 0) { nx = -nx; nz = -nz; }
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, rd = roadDist(mx, mz, nx, nz); if (rd > 45) continue;
      // distance of the point to this segment, and how well the wall faces the street
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (L * L))), dd = Math.hypot(ax + dx * t - x, az + dz * t - z), sc = dd * 2 + rd * 0.3 - Math.min(L, 14) * 0.2;
      if (!best || sc < best.sc) best = { sc, ax, az, bx, bz, nx, nz, L, t };
    }
  }
  if (!best) return null;
  { const mx = (best.ax + best.bx) / 2 + best.nx * 1.5, mz = (best.az + best.bz) / 2 + best.nz * 1.5; if (b.fp.some((R) => inside(R, mx, mz))) { best.nx = -best.nx; best.nz = -best.nz; } }
  best.bi = bi; best.id = b.id; return best;
}

export function addShop(env, spec) {
  const { THREE, terrH, addCircle } = env, wl = pickWall(env, spec.at[0], spec.at[1]);
  if (!wl) { console.warn('shop: no wall for', spec.name); return null; }
  const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx;                    // t = draw +x direction (storefront plane convention)
  // is the wall direction a->b the same as t? then start at a, else at b
  const same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
  const along = (px, pz) => (px - s0[0]) * tx + (pz - s0[1]) * tz;
  const len = Math.min(spec.len || 8, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, along(spec.at[0], spec.at[1]) - len / 2));
  const corner = [s0[0] + tx * u0, s0[1] + tz * u0], h = spec.h || 3.9, gnd = 0.35;
  const C = Object.assign({ frame: '#2a2d31', fascia: '#202428', text: '#f4efe2', sub: '#d8c9a0', glass: ['#8a8068', '#6c6350', '#3a3427'], glow: 0.8, stall: '#2a2d31', pil: 4.5 }, spec);
  const R_ = (g, x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
  const bays = Math.max(1, Math.round(len / (spec.bayW || 3.4))), bw = len / bays, door = spec.door ?? 0.5;
  const draw = (g, w, hh, emis) => {
    R_(g, 0, 0, w, hh, emis ? '#000' : C.frame);
    const sy = spec.signH || 0.85, wy0 = gnd + 0.55, wy1 = hh - sy - 0.12;
    for (let i = 0; i < bays; i++) {
      const x0 = i * bw + 0.14, x1 = (i + 1) * bw - 0.14, isDoor = Math.abs((i + 0.5) / bays - door) < 0.5 / bays;
      if (!emis) R_(g, x0 - 0.06, wy0 - 0.06, x1 + 0.06, wy1 + 0.06, spec.glassFrame || '#14171a');
      const gr = g.createLinearGradient(0, wy1, 0, wy0); const col = emis ? C.glass : ['#7d8286', '#5d6468', '#262a2d'];
      gr.addColorStop(0, col[0]); gr.addColorStop(0.5, col[1]); gr.addColorStop(1, col[2]); R_(g, x0, wy0, x1, wy1, gr);
      if (emis) { for (let k = 0; k < 3; k++) R_(g, x0 + 0.25 + k * (x1 - x0) * 0.3, wy1 - 0.3, x0 + 0.5 + k * (x1 - x0) * 0.3, wy1 - 0.2, C.lamp || '#fff2c4'); }
      else { g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(x0 + (x1 - x0) * 0.15, wy1); g.lineTo(x0 + (x1 - x0) * 0.42, wy1); g.lineTo(x0 + (x1 - x0) * 0.12, wy0); g.lineTo(x0, wy0); g.lineTo(x0, wy1 * 0.9); g.fill(); }
      if (isDoor) { R_(g, x0 + (x1 - x0) * 0.2, wy0 - 0.5, x1 - (x1 - x0) * 0.2, wy1, emis ? C.glass[1] : '#3d4144'); if (!emis) { R_(g, x0 + (x1 - x0) * 0.5 - 0.02, wy0 - 0.5, x0 + (x1 - x0) * 0.5 + 0.02, wy1, '#14171a'); R_(g, x0 + (x1 - x0) * 0.44, wy0 + 0.4, x0 + (x1 - x0) * 0.46, wy0 + 1.1, '#c9ccd0'); } }
    }
    if (!emis) { R_(g, 0, 0, w, gnd + 0.5, C.stall); for (let i = 0; i <= bays; i++) R_(g, Math.max(0, i * bw - 0.08), gnd, Math.min(w, i * bw + 0.08), hh - sy - 0.05, C.pil2 || C.frame); }
    // fascia
    R_(g, 0, hh - sy, w, hh, emis ? '#000' : C.fascia); if (!emis) { R_(g, 0, hh - sy, w, hh - sy + 0.04, C.trim || '#8a8f94'); }
    if (spec.signBoard) { const sb = spec.signBoard, bx0 = w * (0.5 - sb.w / 2 / len * 1), bx1 = w * (0.5 + sb.w / 2 / len); R_(g, bx0, hh - sy + 0.08, bx1, hh - 0.06, emis ? (sb.lit || sb.col) : sb.col); }
    const fs = spec.fontSize || sy * 0.62;
    g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${spec.weight || 'bold'} ${fs}px ${C.fontFamily || 'Arial, Helvetica, sans-serif'}`;
    let tw = g.measureText(spec.sign || spec.name).width; if (tw > w * 0.92) { g.font = g.font.replace(/[\d.]+px/, (fs * w * 0.92 / tw) + 'px'); }
    g.fillStyle = emis ? (spec.textLit || C.text) : C.text; g.fillText(spec.sign || spec.name, w / 2 + (spec.signDx || 0), -(hh - sy / 2 - (spec.sub ? 0.08 : 0)));
    if (spec.sub) { g.font = `600 ${sy * 0.2}px Arial, sans-serif`; g.fillStyle = emis ? C.sub : C.sub; g.fillText(spec.sub, w / 2, -(hh - sy + 0.17)); }
    g.restore();
    if (spec.extra) spec.extra(g, w, hh, emis, { gnd, wy0, wy1, bays, bw });
  };
  const grp = storefront(env, { corner, walls: [{ t: [tx, tz], n: [nx, nz], len, draw }], height: h - 0.35, glow: C.glow });
  const gy0 = grp.children[0] ? grp.children[0].position.y - (h) / 2 : terrH(corner[0], corner[1]);
  const at = (u, d) => [corner[0] + tx * u + nx * d, corner[1] + tz * u + nz * d];
  const M = (c) => new THREE.MeshLambertMaterial({ color: c });
  if (spec.awning) {                                          // slanted striped awning over the glazing
    const aw = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.05, spec.awningD || 1.5), spec.awningSolid ? new THREE.MeshLambertMaterial({ color: spec.awning }) : new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 4, 1, 40, (g) => { for (let i = 0; i < 8; i++) R(g, i * 0.5, 0, i * 0.5 + 0.5, 1, i % 2 ? '#f4f1e6' : spec.awning); }) }));
    const p = at(len / 2, (spec.awningD || 1.5) / 2); aw.position.set(p[0], terrH(p[0], p[1]) + (spec.awningY ?? 3.0), p[1]); aw.rotation.y = Math.atan2(nx, nz); aw.rotation.z = 0; aw.castShadow = true; grp.add(aw);
  }
  const rows = spec.rows || 1, n = spec.tables || 0;
  for (let q = 0; q < n * rows; q++) {
    const i = q % n, row = Math.floor(q / n);
    const tw = spec.terraceW || len, p = at(len / 2 + ((i + 0.5) / n - 0.5) * tw + (row % 2 ? tw / n / 2 : 0), 1.9 + row * (spec.rowGap || 2.3)), t = new THREE.Group();
    if (spec.umbrella && (i + row) % 2 === 0) {                        // white parasol over the table
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), M('#9a9a96')); pole.position.y = 1.15;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(spec.umbrellaR || 1.25, 0.4, 10, 1, true), new THREE.MeshLambertMaterial({ color: spec.umbrella, side: THREE.DoubleSide })); cone.position.y = 2.25; t.add(pole, cone);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 18), M(spec.tableCol || '#d9d6cc')); top.position.y = 0.74; const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.74, 8), M('#2e3033')); lg.position.y = 0.37; t.add(top, lg);
    for (const s of [-1, 1]) { const ch = new THREE.Group(), c = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), M(spec.chairCol || '#2a2c2f')); c.position.y = 0.45; const bk = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.04), M(spec.chairCol || '#2a2c2f')); bk.position.set(0, 0.7, s * 0.2); ch.add(c, bk);
      for (const lx of [-0.17, 0.17]) for (const lz of [-0.17, 0.17]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.43, 0.03), M('#2e3033')); lg.position.set(lx, 0.215, lz); ch.add(lg); } ch.position.set(0, 0, s * 0.6); t.add(ch); }
    t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); t.position.set(p[0], terrH(p[0], p[1]), p[1]); t.rotation.y = Math.atan2(tx, tz); grp.add(t); addCircle(p[0], p[1], 0.5);
  }
  console.log('shop', spec.name, wl.id, 'wall len', wl.L.toFixed(1), 'a', wl.ax.toFixed(1), wl.az.toFixed(1), 'b', wl.bx.toFixed(1), wl.bz.toFixed(1));
  return grp;
}


// ---------------------------------------------------------------------------------------------------------- Funzel
// Altstadtlokal "Funzel" (Untere Vorstadt 12, on Wettbachplatz). The building itself is hand-restyled in city.html (white
// upper floor, green shutters, red tile pent roof over a dark wooden pub front), so this only adds what the Maps photos
// (05/2026, viewed only) show in front: dark carved "FUNZEL" board with a round Würzburger plaque, hanging lantern, two
// A-frame chalkboards and rows of long dark beer-garden tables with benches along the front.
const CUSTOM = {
  funzel(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, wl = pickWall(env, spec.at[0], spec.at[1]);
    if (!wl) return null;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, grp = new THREE.Group(); scene.add(grp);
    const same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const L = wl.L, at = (u, d) => [s0[0] + tx * u + nx * d, s0[1] + tz * u + nz * d];
    const M = (c) => new THREE.MeshLambertMaterial({ color: c });
    // sign board on the wall at 1/4 of the front: dark board, cream letters + round plaque
    const su = Math.min(L - 2, Math.max(2, spec.signU ?? L * 0.3)), sp = at(su, 0.12), gy = terrH(sp[0], sp[1]);
    const tex = canvasTex(THREE, 3.4, 0.9, 120, (g) => {
      R(g, 0, 0, 3.4, 0.9, '#2a1a12'); R(g, 0.04, 0.04, 3.36, 0.86, '#3a261a'); R(g, 0.1, 0.1, 3.3, 0.8, '#2a1a12');
      g.save(); g.scale(1, -1); g.fillStyle = '#e9dcb8'; g.font = 'bold 0.56px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(spec.title || 'FUNZEL', 2.0, -0.45); g.restore();
      g.fillStyle = '#f3efe4'; g.beginPath(); g.arc(0.5, 0.45, 0.32, 0, 7); g.fill(); g.strokeStyle = '#c9a63a'; g.lineWidth = 0.05; g.stroke();
      g.save(); g.scale(1, -1); g.fillStyle = '#243a6a'; g.font = 'bold 0.1px Arial'; g.textAlign = 'center'; g.fillText((spec.plq || ['Würzburger', 'Hofbräu'])[0], 0.5, -0.42); g.fillStyle = '#c9a63a'; g.fillText((spec.plq || ['Würzburger', 'Hofbräu'])[1], 0.5, -0.3); g.restore();
    });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.9), new THREE.MeshLambertMaterial({ map: tex })); sg.position.set(sp[0], gy + 3.55, sp[1]); sg.rotation.y = Math.atan2(nx, nz); grp.add(sg);
    // hanging lantern at the corner of the sign
    const lp = at(su - 1.9, 0.55), lan = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.28), new THREE.MeshLambertMaterial({ color: '#ffe2a0', emissive: 0xffc060, emissiveIntensity: 0.9 })), cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 4), M('#1c1c1c')); cap.position.y = 0.28; cap.rotation.y = Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.6), M('#1c1c1c')); arm.position.set(0, 0.42, -0.3); lan.add(box, cap, arm); lan.position.set(lp[0], terrH(lp[0], lp[1]) + 3.0, lp[1]); lan.rotation.y = Math.atan2(nx, nz); grp.add(lan);
    // two A-frame chalkboards by the corner
    for (let k = 0; k < 2; k++) {
      const p = at(su + 2.2 + k * 0.9, 1.3), t = canvasTex(THREE, 0.7, 1, 90, (g) => { R(g, 0, 0, 0.7, 1, '#e0a050'); R(g, 0.05, 0.08, 0.65, 0.95, '#1d2a22'); g.fillStyle = 'rgba(240,240,230,0.8)'; for (let i = 0; i < 7; i++) g.fillRect(0.12, 0.8 - i * 0.1, 0.25 + ((i * 37) % 30) / 100, 0.025); });
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); bd.position.set(p[0], terrH(p[0], p[1]) + 0.55, p[1]); bd.rotation.y = Math.atan2(nx, nz) + (k ? 0.3 : -0.25); bd.rotation.x = -0.12; grp.add(bd);
    }
    // long dark beer-garden tables with benches: two columns along the front, perpendicular to the wall
    const WD = '#33241a', n = Math.max(3, Math.floor((L - 2) / 2.2));
    for (let i = 0; i < n; i++) for (const d0 of [1.6, 5.4]) {
      const p = at(1.6 + i * 2.2, d0), t = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 2.0), M(WD)); top.position.y = 0.78; t.add(top);
      for (const sx of [-0.28, 0.28]) for (const sz of [-0.8, 0.8]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), M('#241810')); lg.position.set(sx, 0.38, sz); t.add(lg); }
      for (const sx of [-0.62, 0.62]) { const bn = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 2.0), M(WD)); bn.position.set(sx, 0.46, 0); t.add(bn); for (const sz of [-0.8, 0.8]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), M('#241810')); lg.position.set(sx, 0.22, sz); t.add(lg); } }
      t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); t.position.set(p[0], terrH(p[0], p[1]), p[1]); t.rotation.y = Math.atan2(nx, nz); grp.add(t); addCircle(p[0], p[1], 0.9);
    }
    console.log('custom shop', spec.name, wl.id, 'wall', L.toFixed(1));
    return grp;
  },
  // Gustaggio Pizzathek, Mercedesstraße 3 (Maps photo 06/2022, viewed only): modern grey-clad block, floor-to-ceiling glass,
  // small gold "GUSTAGGIO" sign on the anthracite band, long terrace with black parasols, light-grey tables, wood-slat
  // chairs and olive trees in pots along the pavement edge.
  gustaggio(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { name: 'Gustaggio', sign: 'GUSTAGGIO', sub: '', at: spec.at, len: spec.len, h: 3.9, fascia: '#2b2e31', text: '#d9b466', textLit: '#ffd98a', frame: '#26292c', glassFrame: '#1f2225', pil2: '#26292c', glass: ['#f1c98e', '#c99a62', '#6a4a2c'], glow: 0.8, signH: 0.55, bayW: 4.6, door: 0.5, weight: '600', fontFamily: 'Arial, sans-serif', fontSize: 0.2, tables: 7, rows: 2, rowGap: 2.0, terraceW: spec.len + 4, umbrella: '#25272a', umbrellaR: 1.5, tableCol: '#a9adb0', chairCol: '#b9824a' });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const M = (c) => new THREE.MeshLambertMaterial({ color: c });
    for (let i = 0; i < 6; i++) {                                    // olive trees in black pots at the pavement edge
      const u = u0 - 1 + (i + 0.5) * (len + 2) / 6, x = s0[0] + tx * u + nx * 4.6, z = s0[1] + tz * u + nz * 4.6, y = terrH(x, z), t = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 10), M('#1e2022')); pot.position.y = 0.25;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.3, 6), M('#4a3a2c')); trunk.position.y = 1.1;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), M('#6f7f4e')); crown.position.y = 2.0; crown.scale.y = 0.8;
      t.add(pot, trunk, crown); t.position.set(x, y, z); grp.add(t);
    }
    return grp;
  },
  // Wirtshaus Zum Erdinger (Wettbachstraße 1, Wettbachplatz; Maps photos 08/2024, viewed only): blue-timbered half-timbered
  // house (the timbering comes from city.html fw()), hanging ERDINGER sign, wide terrace on the square: round wooden tables
  // with blue cloths, wood-slat folding chairs, white/blue ERDINGER parasols (some yellow), olive trees in terracotta pots.
  erdinger(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, wl = pickWall(env, spec.at[0], spec.at[1]);
    if (!wl) return null;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, grp = new THREE.Group(); scene.add(grp); const T = spec.terr || {};
    const same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz], L = wl.L;
    const at = (u, d) => [s0[0] + tx * u + nx * d, s0[1] + tz * u + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const checker = T.checker ? canvasTex(THREE, 1, 1, 48, (g) => { R(g, 0, 0, 1, 1, '#f4f1ea'); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) R(g, i / 6, j / 6, (i + 1) / 6, (j + 1) / 6, T.checker); }) : null;
    const para = (col) => canvasTex(THREE, 4, 0.5, 64, (g) => { R(g, 0, 0, 4, 0.5, col); g.save(); g.scale(1, -1); g.fillStyle = col === '#f3f1e8' ? '#2a4f9a' : '#243a6a'; g.font = 'bold 0.2px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ERDINGER', 1.0, -0.25); g.fillText('ERDINGER', 3.0, -0.25); g.restore(); });
    const cols = T.paraCols || ['#f3f1e8', '#f3f1e8', '#e8c43a'], n = Math.max(3, Math.round(L / 2.6)), rowsN = T.rows ?? 3;
    let q = 0;
    for (let row = 0; row < rowsN; row++) for (let i = 0; i < n; i++, q++) {
      const u = L * (i + 0.5 + (row % 2 ? 0.35 : 0)) / (n + 0.3), p = at(u, 2.0 + row * 2.6 + ((i * 7 + row * 3) % 5) * 0.12), t = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), M(T.top || '#b97d44')); top.position.y = 0.74;
      const cloth = new THREE.Mesh(checker ? new THREE.BoxGeometry(0.85, 0.012, 0.85) : new THREE.CylinderGeometry(0.3, 0.3, 0.012, 14), checker ? new THREE.MeshLambertMaterial({ map: checker }) : M(T.cloth || '#2a4f9a')); cloth.position.y = 0.765;
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.74, 8), M('#2e3033')); lg.position.y = 0.37; t.add(top, cloth, lg);
      for (const a of [0.4, 2.3, 4.2]) { const c = new THREE.Group(), seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.4), M(T.chair || '#c28a54')), bk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.03), M(T.back || '#c8935c'));
        seat.position.y = 0.45; bk.position.set(0, 0.7, 0.2); bk.rotation.x = -0.12; c.add(seat, bk); for (const lx of [-0.18, 0.18]) for (const lz of [-0.17, 0.17]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.435, 0.03), M('#6b4a2c')); lg.position.set(lx, 0.2175, lz); c.add(lg); } c.position.set(Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78); c.rotation.y = a + Math.PI; t.add(c); }
      if (q % 2 === 0) { const col = cols[q % cols.length], pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), M('#8a8a86')); pole.position.y = 1.2;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.5, 12, 1, true), new THREE.MeshLambertMaterial({ map: T.plainPara ? null : para(col), color: T.plainPara ? col : 0xffffff, side: THREE.DoubleSide })); cone.position.y = 2.45; t.add(pole, cone); }
      t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.5);
    }
    for (let i = 0; i < (T.pots ?? 4); i++) {                                    // olive trees in terracotta pots along the front
      const p = at(1.5 + i * (L - 3) / 3, 1.0), t = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 10), M('#b86a58')), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.0, 6), M('#4a3a2c')), cr = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), M('#7a8c5a'));
      pot.position.y = 0.25; tr.position.y = 0.85; cr.position.y = 1.6; cr.scale.y = 0.85; t.add(pot, tr, cr); t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t);
    }
    if (T.noSign) return grp;
    // entrance: dark-blue wooden double door with a glazed top, light stone step and a lantern, at the middle of the terrace wall
    { const ud = L * 0.5, p = at(ud, 0.07), y0 = terrH(p[0], p[1]), ry = Math.atan2(nx, nz);
      const tex = canvasTex(THREE, 1.5, 2.4, 60, (g) => { R(g, 0, 0, 1.5, 2.4, '#e9e5da'); R(g, 0.1, 0.1, 1.4, 2.4, '#1f3358'); for (const x0 of [0.18, 0.82]) { R(g, x0, 1.3, x0 + 0.5, 2.2, '#a9c3d6'); R(g, x0, 0.2, x0 + 0.5, 1.15, '#16284a'); } R(g, 0.74, 0.1, 0.76, 2.4, '#e9e5da'); });
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), new THREE.MeshLambertMaterial({ map: tex })); door.position.set(p[0], y0 + 1.2, p[1]); door.rotation.y = ry; grp.add(door);
      const sp = at(ud, 0.35), step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.7), M('#b9ad96')); step.position.set(sp[0], y0 + 0.06, sp[1]); step.rotation.y = ry; grp.add(step);
      for (const du of [-1.0, 1.0]) { const lp = at(ud + du, 0.2), lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), new THREE.MeshBasicMaterial({ color: '#ffe6a0' })); lamp.position.set(lp[0], y0 + 2.5, lp[1]); grp.add(lamp); } }
    const sp = at(L * 0.62, 0.45), sg = canvasTex(THREE, 0.7, 0.5, 120, (g) => { R(g, 0, 0, 0.7, 0.5, '#f3f1e8'); R(g, 0.03, 0.03, 0.67, 0.47, '#2a4f9a'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.1px Arial'; g.textAlign = 'center'; g.fillText('ERDINGER', 0.35, -0.28); g.restore(); });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshLambertMaterial({ map: sg, side: THREE.DoubleSide })); sm.position.set(sp[0], terrH(sp[0], sp[1]) + 3.3, sp[1]); sm.rotation.y = Math.atan2(nx, nz) + 1.2; grp.add(sm);
    return grp;
  },
  // Come Sempre, Lange Straße 1 (Maps photo 07/2022, viewed only): red-brick and sandstone corner house; long grey-white retractable
  // awning over a big terrace with charcoal parasols, red-white checked cloths, grey wicker chairs and topiary in terracotta pots.
  comesempre(env, spec) {
    const { THREE, terrH } = env, grp = CUSTOM.erdinger(env, { ...spec, terr: { checker: '#d23a3a', paraCols: ['#3a3d41', '#3a3d41', '#3a3d41'], plainPara: true, chair: '#8d9094', back: '#8d9094', top: '#33363a', rows: 2, pots: 5, noSign: true } });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz], L = wl.L;
    const u = L / 2, p = [s0[0] + tx * u + nx * 1.2, s0[1] + tz * u + nz * 1.2];
    const aw = new THREE.Mesh(new THREE.BoxGeometry(L - 1, 0.05, 2.6), new THREE.MeshLambertMaterial({ color: '#e9e8e2' }));
    aw.position.set(p[0], terrH(p[0], p[1]) + (spec.awningY ?? 3.0), p[1]); aw.rotation.y = Math.atan2(nx, nz); aw.rotation.z = 0.0; aw.rotation.x = 0.0; grp.add(aw);
    const sgn = canvasTex(THREE, 2.4, 0.4, 100, (g) => { R(g, 0, 0, 2.4, 0.4, '#efe9d8'); g.save(); g.scale(1, -1); g.fillStyle = '#2a2d30'; g.font = 'bold 0.2px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ristorante & Pizzeria', 1.2, -0.2); g.restore(); });
    const sp = [s0[0] + tx * L * 0.5 + nx * 0.12, s0[1] + tz * L * 0.5 + nz * 0.12], sm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.4), new THREE.MeshLambertMaterial({ map: sgn })); sm.position.set(sp[0], terrH(sp[0], sp[1]) + 3.5, sp[1]); sm.rotation.y = Math.atan2(nx, nz); grp.add(sm);
    return grp;
  },
  // Paulaner Bräuhaus, Mercedesstraße 9 (Maps photos, viewed only): Bavarian beer hall (copper brewing kettle inside); outside a round
  // "Biergarten" sign on a blue-white striped pole and a beer garden of long dark tables with benches.
  paulaner(env, spec) {
    const { THREE, terrH } = env, grp = CUSTOM.funzel(env, { ...spec, title: 'Paulaner', plq: ['Paulaner', 'Biergarten'] });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const p = [s0[0] + tx * (wl.L - 1.0) + nx * 0.5, s0[1] + tz * (wl.L - 1.0) + nz * 0.5], y = terrH(p[0], p[1]);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 10), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1, 1, 32, (g) => { for (let i = 0; i < 8; i++) R(g, 0, i / 8, 1, (i + 1) / 8, i % 2 ? '#f3f1e8' : '#2a6fb8'); }) })); pole.position.set(p[0], y + 2.3, p[1]);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1, 1, 96, (g) => { R(g, 0, 0, 1, 1, '#f3f1e8'); g.strokeStyle = '#2a6fb8'; g.lineWidth = 0.08; g.beginPath(); g.arc(0.5, 0.5, 0.4, 0, 7); g.stroke(); g.save(); g.scale(1, -1); g.fillStyle = '#1f6a3a'; g.font = 'bold 0.15px Arial'; g.textAlign = 'center'; g.fillText('Biergarten', 0.5, -0.47); g.restore(); }) })); disc.position.set(p[0] + nx * 0.2, y + 4.2, p[1] + nz * 0.2); disc.rotation.x = Math.PI / 2; disc.rotation.z = -Math.atan2(nx, nz); disc.rotation.order = 'YXZ'; disc.rotation.y = Math.atan2(nx, nz);
    grp.add(pole, disc); return grp;
  },
  // Bei Schwejk, Zimmerstraße 49 (Maps photo 06/2017, viewed only): warm yellow walls, terrace in the evening with big cream parasols lit
  // violet, dark wicker chairs, light-green glass-top tables, geraniums in large pots, climbing plants.
  schwejk(env, spec) {
    return CUSTOM.erdinger(env, { ...spec, terr: { paraCols: ['#efe3c0', '#efe3c0', '#d9cfae'], plainPara: true, chair: '#2c2520', back: '#2c2520', top: '#c4dccb', cloth: '#b9d8c4', rows: 2, pots: 5, noSign: true } });
  },
  // Eiscafé Venedig (since 1955), Ziegelstraße 16 (Maps photo, viewed only): cream corner house, blue script "Eiscafe Venedig" on a cream board,
  // yellow scalloped awning, glass shop front with white roller blinds and an ice-cream strip, giant ice-cream cone sculpture by the door,
  // grey bench seats, pink petunia baskets on the side wall, small tables on the pavement.
  venedig(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { name: 'Eiscafe Venedig', sign: 'Eiscafe Venedig', sub: '', at: spec.at, len: 9, h: 3.6, fascia: '#f1ead8', text: '#1f8fe0', textLit: '#6fc0ff', frame: '#efe6d0', glassFrame: '#cfc6b0', pil2: '#efe6d0', glass: ['#fbf6ea', '#e6dcc4', '#9a8f78'], glow: 0.7, signH: 0.75, bayW: 4.5, door: 0.2, weight: 'italic bold', fontFamily: '"Brush Script MT", "Segoe Script", cursive', fontSize: 0.5, awning: '#f2c230', awningSolid: true, awningY: 2.5, tables: 2, rows: 1, tableCol: '#3a3a3c', chairCol: '#232426' });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(9, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c });
    // giant ice-cream cone sculpture left of the door
    { const p = at(0.4, 0.7), g = new THREE.Group(), cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 10), M('#d9a455')); cone.rotation.x = Math.PI; cone.position.y = 0.55;
      [['#ff9a3c', 0.22, 1.0], ['#f6e07a', 0.2, 1.28], ['#f08cb0', 0.17, 1.52]].forEach(([c, r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), M(c)); b.position.y = y - 0.1; g.add(b); });
      g.add(cone); g.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g); addCircle(p[0], p[1], 0.3); }
    // two grey bench seats under the window
    for (const u of [2.6, 4.2]) { const p = at(u, 0.5), b = new THREE.Group(), seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.4), M('#8c9096')), back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.04), M('#8c9096')); seat.position.y = 0.45; back.position.set(0, 0.7, -0.18); b.add(seat, back); for (const x of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.35), M('#5b5f64')); l.position.set(x, 0.22, 0); b.add(l); }
      b.position.set(p[0], terrH(p[0], p[1]), p[1]); b.rotation.y = Math.atan2(nx, nz); grp.add(b); }
    // pink petunia baskets on the side wall
    for (const u of [len + 0.4, len + 1.4]) { const p = at(u, 0.25), b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), M('#c24a9a')); b.scale.set(1.3, 0.7, 0.8); b.position.set(p[0], terrH(p[0], p[1]) + 2.2, p[1]); grp.add(b); }
    return grp;
  },
  // Ōsaka Ramen & Sushi, Untere Torgasse 5/1 (Maps photos 04/2025 + 11/2026, viewed only): narrow grey-plaster front, projecting pale sage
  // sign box with red "ŌSAKA Ramen & Sushi" and a red kanji roundel, left glass window with dark frame and shelves, right a dark-brown
  // wood door with glass, brick-paved lane; two A-frame chalkboards and black wicker chairs with a small table.
  osaka(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { name: 'Osaka', sign: 'ŌSAKA', sub: 'Ramen & Sushi', at: spec.at, len: 6, h: 3.6, fascia: '#c9dcc8', text: '#c5283a', textLit: '#e03a4c', sub_: '#c5283a', frame: '#3a2418', glassFrame: '#2b1a10', pil2: '#d9d9d4', glass: ['#e8c88e', '#a8884e', '#4a3a20'], glow: 0.8, signH: 1.0, bayW: 3.0, door: 0.75, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.36, signDx: 0.1, tables: 0, rows: 1 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(6, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c });
    // red kanji roundel (大阪) on the left of the sign box
    { const p = at(0.65, 0.2), r = new THREE.Mesh(new THREE.CircleGeometry(0.32, 28), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1, 1, 128, (g) => { g.beginPath(); g.arc(0.5, 0.5, 0.5, 0, 7); g.fillStyle = '#c5283a'; g.fill(); g.beginPath(); g.arc(0.5, 0.5, 0.42, 0, 7); g.strokeStyle = '#f4ece0'; g.lineWidth = 0.025; g.stroke(); g.save(); g.scale(1, -1); g.fillStyle = '#f4ece0'; g.font = 'bold 0.34px "Yu Gothic", "MS Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('大阪', 0.5, -0.5); g.restore(); }) }));
      r.position.set(p[0], terrH(p[0], p[1]) + 2.93, p[1]); r.rotation.y = Math.atan2(nx, nz); grp.add(r); }
    // A-frame chalkboards
    for (const u of [len + 0.4, len + 1.3]) { const p = at(u, 0.7), b = new THREE.Group();
      for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.03), M('#1d1d1f')); f.position.set(0, 0.5, sd * 0.2); f.rotation.x = -sd * 0.18; b.add(f); }
      const pnl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.8), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 0.46, 0.8, 120, (g) => { R(g, 0, 0, 0.46, 0.8, '#26262a'); R(g, 0.04, 0.5, 0.42, 0.74, '#c5283a'); R(g, 0.06, 0.2, 0.4, 0.44, '#e9b34a'); }) })); pnl.position.set(0, 0.5, 0.235); pnl.rotation.x = -0.18; b.add(pnl);
      b.position.set(p[0], terrH(p[0], p[1]), p[1]); b.rotation.y = Math.atan2(nx, nz); grp.add(b); addCircle(p[0], p[1], 0.4); }
    // small table with two black wicker chairs by the window
    { const p = at(1.5, 1.3), t = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 14), M('#9aa0a4')), lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), M('#2a2c2f')); top.position.y = 0.73; lg.position.y = 0.36; t.add(top, lg);
      for (const a of [-0.6, 0.6]) { const c = new THREE.Group(), seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), M('#1c1d1f')), bk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.05), M('#232426')); seat.position.y = 0.45; bk.position.set(0, 0.7, 0.2); c.add(seat, bk); c.position.set(Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7 - 0.15); c.rotation.y = a + Math.PI; t.add(c); }
      t.position.set(p[0], terrH(p[0], p[1]), p[1]); t.rotation.y = Math.atan2(nx, nz); grp.add(t); addCircle(p[0], p[1], 0.6); }
    return grp;
  },
  // Mikel Coffee, Mercedesstraße 11/1 (Maps photo 04/2026, viewed only): navy sign band with the round red "THE COFFEE COMPANY" emblem left of the
  // lettering, dark soffit, glass front; a teal feather flag ("JOIN THE COFFEE COMMUNITY", cup picture) on a pole by the entrance.
  mikel(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Mikel Coffee', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c });
    { const p = at(len * 0.5 - 2.1, 0.2), r = new THREE.Mesh(new THREE.CircleGeometry(0.24, 28), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1, 1, 128, (g) => { g.beginPath(); g.arc(0.5, 0.5, 0.5, 0, 7); g.fillStyle = '#f4efe6'; g.fill(); g.beginPath(); g.arc(0.5, 0.5, 0.44, 0, 7); g.fillStyle = '#d8262e'; g.fill(); g.beginPath(); g.arc(0.5, 0.52, 0.2, 0, 7); g.fillStyle = '#f4efe6'; g.fill(); g.beginPath(); g.arc(0.5, 0.52, 0.12, 0, 7); g.fillStyle = '#2a2220'; g.fill(); }) }));
      r.position.set(p[0], terrH(p[0], p[1]) + 2.36, p[1]); r.rotation.y = Math.atan2(nx, nz); grp.add(r); }
    { const p = at(len + 0.2, 1.6), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.0, 6), M('#2a2c30')); pole.position.set(p[0], terrH(p[0], p[1]) + 1.5, p[1]);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.9), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, map: canvasTex(THREE, 0.55, 1.9, 120, (g) => {
        g.clearRect(0, 0, 0.55, 1.9); g.beginPath(); g.moveTo(0.02, 0); g.bezierCurveTo(0.6, 0.1, 0.6, 1.2, 0.05, 1.9); g.lineTo(0.02, 1.9); g.closePath(); g.fillStyle = '#28a9c8'; g.fill();
        g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(0.25, 1.15, 0.13, 0, 7); g.fill(); g.fillStyle = '#d8262e'; g.fillRect(0.17, 1.02, 0.16, 0.2);
        g.save(); g.scale(1, -1); g.fillStyle = '#ffffff'; g.font = 'bold 0.075px Arial'; g.textAlign = 'center'; g.fillText('JOIN THE', 0.27, -1.68); g.fillText('COFFEE', 0.27, -1.6); g.fillText('COMMUNITY', 0.27, -1.52); g.restore(); }) }));
      flag.position.set(p[0] + tx * 0.28, terrH(p[0], p[1]) + 2.0, p[1] + tz * 0.28); flag.rotation.y = Math.atan2(nx, nz) + 0.12; grp.add(pole, flag); }
    return grp;
  },
  // Kovas Burger & Cevapcici, Bahnhofstraße 44 (Maps photo 07/2026, viewed only): pale grey plaster block, floor-to-ceiling glass in dark grey frames with
  // a transom row and "NEU" stickers, two-leaf glass door up five granite steps with a steel railing, yellow "KOVAS streetfood" board above,
  // tall orange "CEVAPE & BURGER" banners either side, wooden bench tables on black steel frames and a green A-frame menu board.
  kovas(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { name: 'Kovas', sign: 'KOVAS', sub: 'Cevape. Burger. Chicken.', at: spec.at, len: spec.len, h: 3.6, fascia: '#f0c43a', text: '#2b2320', textLit: '#2b2320', sub_: '#2b2320', frame: '#4a4e56', glassFrame: '#3c4047', pil2: '#a9acb0', glass: ['#9fb3c8', '#6f88a4', '#34475c'], glow: 0.25, signH: 0.95, bayW: 2.3, door: 0.5, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.42, tables: 0, rows: 1 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    { const w0 = at(len / 2, 0), y0 = terrH(w0[0], w0[1]); for (let i = 0; i < 2; i++) { const p = at(len / 2, 0.55 + i * 0.4), top = y0 + 0.2 - i * 0.1, st = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.4), M('#b9bbbd')); st.position.set(p[0], top - 0.45, p[1]); st.rotation.y = ry; grp.add(st); } }
    const banner = (u, cols) => { const p = at(u, 0.14), b = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.0), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 0.75, 2.0, 100, (g) => { R(g, 0, 0, 0.75, 2.0, cols[0]); R(g, 0.03, 0.03, 0.72, 0.5, cols[1]); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.12px Arial'; g.textAlign = 'center'; g.fillText('CEVAPE', 0.375, -1.85); g.fillText('& BURGER', 0.375, -1.7); g.restore(); R(g, 0.1, 0.6, 0.65, 1.1, '#8a4a22'); }) })); b.position.set(p[0], terrH(p[0], p[1]) + 1.9, p[1]); b.rotation.y = ry; grp.add(b); };
    banner(len - 0.6, ['#e8821e', '#d8651a']); banner(0.6, ['#2a2622', '#e8821e']);
    for (const u of [len * 0.2, len * 0.85]) { const p = at(u, 3.2), g2 = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.7), M('#b5702f')), bn = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.3), M('#b5702f')), bn2 = bn.clone(); top.position.y = 0.75; bn.position.set(0, 0.45, 0.65); bn2.position.set(0, 0.45, -0.65);
      for (const x of [-0.85, 0.85]) { for (const z of [-0.55, 0.55]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), M('#1c1d1f')); l.position.set(x, 0.37, z); g2.add(l); } const cb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.2), M('#1c1d1f')); cb.position.set(x, 0.72, 0); g2.add(cb); const lo = cb.clone(); lo.position.y = 0.42; g2.add(lo); }
      g2.add(top, bn, bn2); g2.position.set(p[0], terrH(p[0], p[1]), p[1]); g2.rotation.y = ry + Math.PI / 2 * 0; grp.add(g2); addCircle(p[0], p[1], 1.0); }
    { const p = at(len / 2 + 2.3, 1.6), ab = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvasTex(THREE, 0.7, 1.0, 100, (g) => { R(g, 0, 0, 0.7, 1.0, '#1f8a5a'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.1px Arial'; g.textAlign = 'center'; g.fillText('TÄGLICH', 0.35, -0.55); g.fillText('11:30–20:30', 0.35, -0.42); g.restore(); R(g, 0.2, 0.1, 0.5, 0.3, '#e9b34a'); }) }));
      ab.position.set(p[0], terrH(p[0], p[1]) + 0.55, p[1]); ab.rotation.y = ry; grp.add(ab); }
    return grp;
  },
  // Ciao Giulia, Untere Vorstadt 19 (Maps photo 05/2025, viewed only): grey corner house, navy sign boards with cream lettering,
  // glass corner front, white planters with red mandevilla either side of the door, a small table with a yellow parasol and grey chairs.
  ciao(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { ...spec, name: 'Ciao Giulia', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const plant = (u, d) => { const p = at(u, d), t = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.5, 12), M('#f2f1ec')), bush = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), M('#3f7a3a'));
      pot.position.y = 0.25; bush.position.y = 0.72; bush.scale.y = 1.2; t.add(pot, bush);
      for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), M('#d42a35')), a = i * 2.4; f.position.set(Math.sin(a) * 0.24, 0.55 + (i % 4) * 0.13, Math.cos(a) * 0.24); t.add(f); }
      t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.25); };
    plant(0.15, 0.4); plant(len - 0.15, 0.4); plant(len * 0.5 + 0.9, 0.35);
    { const p = at(len * 0.5 + 0.3, 2.2), t = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 14), M('#3a3d41')), lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), M('#2c2e31')), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), M('#8a8a86')), cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.35, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#e8c43a', side: THREE.DoubleSide }));
      top.position.y = 0.74; lg.position.y = 0.37; pole.position.y = 1.15; cone.position.y = 2.3; t.add(top, lg, pole, cone);
      for (const a of [0.9, 4.0]) { const c = new THREE.Group(), seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), M('#8d9094')), bk = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.04), M('#8d9094')); seat.position.y = 0.45; bk.position.set(0, 0.68, 0.2); c.add(seat, bk); c.position.set(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62); c.rotation.y = a + Math.PI; t.add(c); }
      t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.6); }
    return grp;
  },
  // Parkrestaurant Stadthalle, Schillerstraße 23 (Maps photos 12/2017, viewed only): entrance of the Stadthalle on the park side; dark vertical-board
  // cladding, glass doors, a curved white fabric canopy with teal "Park Restaurant" letters, ivy climbing the wall, large planters.
  parkrest(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { ...spec, custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    // vertical-board cladding either side of the entrance (upper floor band)
    const clad = canvasTex(THREE, 1, 1, 128, (g) => { R(g, 0, 0, 1, 1, '#2a2420'); for (let i = 0; i < 24; i++) R(g, i / 24, 0, (i + 0.08) / 24, 1, '#171310'); });
    for (const [u, w] of [[-1.6, 1.6], [len, 1.6]]) { const p = at(u + w / 2, 0.06), m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.6), new THREE.MeshLambertMaterial({ map: clad })); m.position.set(p[0], terrH(p[0], p[1]) + 1.8, p[1]); m.rotation.y = ry; grp.add(m); }
    // curved canopy over the doors (barrel awning, axis pointing out of the wall)
    { const p = at(len * 0.3 - 0.3, 0.65), cn = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.3, 16, 1, true, Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: '#f3f1ea', side: THREE.DoubleSide }));
      cn.rotation.order = 'YXZ'; cn.rotation.y = ry; cn.rotation.x = Math.PI / 2; cn.scale.x = 1; cn.position.set(p[0], terrH(p[0], p[1]) + 2.05, p[1]); grp.add(cn); }
    // ivy on the right-hand wall
    for (let i = 0; i < 6; i++) { const p = at(len + 0.3 + (i % 2) * 0.5, 0.2), b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 5), M(i % 3 ? '#3f6b30' : '#557a36')); b.scale.set(1, 1.4, 0.6); b.position.set(p[0], terrH(p[0], p[1]) + 0.6 + i * 0.45, p[1]); grp.add(b); }
    for (const u of [0.4, len - 0.4]) { const p = at(u, 0.8), t = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.7, 10), M('#2c2f33')), bush = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), M('#46703a')); pot.position.y = 0.35; bush.position.y = 0.95; t.add(pot, bush); t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.3); }
    return grp;
  },
  // Wiesengarten, Sommerhofenpark 3 (Maps photos 2020-2026, viewed only): park kiosk with a big chestnut-shaded beer garden: gravel floor, long
  // orange-brown plank tables with fixed benches, wooden folding chairs, white Benediktiner parasols, a beer barrel, round wooden sign.
  wiesengarten(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, grp = new THREE.Group(); scene.add(grp);
    const O = spec.at, ang = spec.ang ?? -0.785, ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux, M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const at = (u, v) => [O[0] + ux * u + vx * v, O[1] + uz * u + vz * v], ry = Math.atan2(ux, uz);
    
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
      const p = at(-6 + i * 4.0 + (row % 2) * 1.0, -3.4 + row * 3.4), t = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.75), M('#b5632a')); top.position.y = 0.76; t.add(top);
      for (const sx of [-0.9, 0.9]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.7), M('#4a3f35')); lg.position.set(sx, 0.38, 0); t.add(lg); }
      for (const sz of [-0.6, 0.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.26), M('#a8602c')); b.position.set(0, 0.46, sz); t.add(b); }
      if ((row + i) % 2 === 0) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), M('#8a8a86')), cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.45, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#f1efe8', side: THREE.DoubleSide })); pole.position.set(0, 1.25, 0); cone.position.set(0, 2.5, 0); t.add(pole, cone); }
      t.rotation.y = ry - Math.PI / 2; t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.9);
    }
    { const p = at(8.4, -4.5), b = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.8, 12), M('#6a4326')); b.position.set(p[0], terrH(p[0], p[1]) + 0.4, p[1]); grp.add(b); addCircle(p[0], p[1], 0.4); }
    return grp;
  },
  // Action, Vaihinger Str. 11-15 (Maps photo 04/2019, viewed only): white fascia with the big blue italic ACTION letters (white double stripe), blue-framed
  // double glass door and windows with ACTION stickers, granite pillar on the right, white-blue teardrop flag banner on the pavement.
  action(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { ...spec, name: 'Action', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    { const p = at(len + 0.35, 0.18), pil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.35), M('#7c7268')); pil.position.set(p[0], terrH(p[0], p[1]) + 1.8, p[1]); pil.rotation.y = ry; grp.add(pil); }
    { const p = at(len + 1.2, 1.3), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 6), M('#2a2c30')); pole.position.set(p[0], terrH(p[0], p[1]) + 1.3, p[1]);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.2), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, map: canvasTex(THREE, 0.7, 2.2, 100, (g) => { g.clearRect(0, 0, 0.7, 2.2); g.beginPath(); g.moveTo(0.04, 0); g.bezierCurveTo(0.9, 0.3, 0.8, 1.6, 0.1, 2.2); g.lineTo(0.04, 2.2); g.closePath(); g.fillStyle = '#f4f4f2'; g.fill(); g.save(); g.translate(0.36, 1.1); g.rotate(Math.PI / 2); g.scale(1, -1); g.fillStyle = '#1d3fa6'; g.font = 'italic bold 0.2px Arial'; g.textAlign = 'center'; g.fillText('ACTION', 0, 0.07); g.restore(); }) }));
      fl.position.set(p[0] + tx * 0.34, terrH(p[0], p[1]) + 1.4, p[1] + tz * 0.34); fl.rotation.y = ry + 0.3; grp.add(pole, fl); addCircle(p[0], p[1], 0.3); }
    return grp;
  },
  // Apotheke am Marktplatz, Marktplatz 4 (Maps photos 2021-2023, viewed only): cream fascia with red block letters APOTHEKE and grey script "am Marktplatz",
  // dark slate-stone ground floor with a large white-framed shop window, recessed glass door, red-white pharmacy "A" projecting from the corner.
  apotheke(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Apotheke am Marktplatz', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const stone = canvasTex(THREE, 3, 1, 64, (g) => { R(g, 0, 0, 3, 1, '#4b4b4d'); for (let r = 0; r < 8; r++) for (let c = 0; c < 14; c++) { const x = c * 0.23 + (r % 2) * 0.11, y = r * 0.125; R(g, x, y, x + 0.2, y + 0.1, ['#58585a', '#434345', '#515153', '#3b3b3d'][(r * 3 + c * 5) % 4]); } });
    { const p = at(len / 2, 0.16), m = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.15), new THREE.MeshLambertMaterial({ map: stone })); m.position.set(p[0], terrH(p[0], p[1]) + 0.55, p[1]); m.rotation.y = ry; grp.add(m); }
    // projecting red pharmacy A (double sided plate on a bracket)
    { const p = at(0.1, 0.78), g = new THREE.Group(), plate = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, map: canvasTex(THREE, 1, 1, 128, (c) => { c.clearRect(0, 0, 1, 1); c.beginPath(); c.arc(0.5, 0.5, 0.46, 0, 7); c.fillStyle = '#f4f2ec'; c.fill(); c.beginPath(); c.arc(0.5, 0.5, 0.4, 0, 7); c.fillStyle = '#d3202a'; c.fill(); c.save(); c.scale(1, -1); c.fillStyle = '#f4f2ec'; c.font = 'bold 0.55px Arial'; c.textAlign = 'center'; c.fillText('A', 0.5, -0.3); c.restore(); }) })), arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), M('#2a2a2c'));
      plate.position.set(0, 0, 0); arm.position.set(0.375, 0.5, 0); g.add(plate, arm); g.position.set(p[0], terrH(p[0], p[1]) + 3.2, p[1]); g.rotation.y = ry + Math.PI / 2; grp.add(g); }
    return grp;
  },
  // Kreissparkasse Böblingen, Marktplatz (Maps photos 2018/2022, viewed only): light-grey sign band with red lettering, big red
  // Sparkasse "S" disc projecting from the corner, red entrance panel in a dark glass front, flat grey canopy slab, green terrace chairs.
  sparkasse(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { ...spec, name: 'Kreissparkasse Böblingen', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    // flat grey canopy slab
    { const p = at(len / 2, 0.9), m = new THREE.Mesh(new THREE.BoxGeometry(len - 0.6, 0.14, 1.8), M('#8d9195')); m.position.set(p[0], terrH(p[0], p[1]) + 3.15, p[1]); m.rotation.y = ry + Math.PI / 2 * 0; grp.add(m); }
    // red entrance panel
    { const p = at(len * 0.72, 0.2), m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1.4, 2.1, 80, (g) => { R(g, 0, 0, 1.4, 2.1, '#d6101c'); g.beginPath(); g.arc(0.7, 1.5, 0.3, 0, 7); g.fillStyle = '#fff'; g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#d6101c'; g.font = 'bold 0.5px Arial'; g.textAlign = 'center'; g.fillText('S', 0.7, -1.32); g.restore(); }) })); m.position.set(p[0], terrH(p[0], p[1]) + 1.05, p[1]); m.rotation.y = ry; grp.add(m); }
    // projecting red S disc
    { const p = at(0.1, 0.8), g = new THREE.Group(), plate = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, map: canvasTex(THREE, 1, 1, 128, (c) => { c.clearRect(0, 0, 1, 1); c.beginPath(); c.arc(0.5, 0.5, 0.48, 0, 7); c.fillStyle = '#d6101c'; c.fill(); c.save(); c.scale(1, -1); c.fillStyle = '#fff'; c.font = 'bold 0.7px Arial'; c.textAlign = 'center'; c.fillText('S', 0.5, -0.28); c.restore(); }) }));
      g.add(plate); g.position.set(p[0], terrH(p[0], p[1]) + 4.0, p[1]); g.rotation.y = ry + Math.PI / 2; grp.add(g); }
    // green terrace chairs + small tables
    for (const u of [1.8, 3.4]) { const p = at(u, 2.2), t = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 14), M('#e8e6df')), lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), M('#4a4c4e')); top.position.y = 0.74; lg.position.y = 0.36; t.add(top, lg);
      for (const a of [0.8, 3.9]) { const c = new THREE.Group(), seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), M('#3f8a4a')), bk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.04), M('#3f8a4a')); seat.position.y = 0.45; bk.position.set(0, 0.68, 0.2); c.add(seat, bk); c.position.set(Math.sin(a) * 0.65, 0, Math.cos(a) * 0.65); c.rotation.y = a + Math.PI; t.add(c); }
      t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.5); }
    // tall blue-glass stair bay above the entrance (Maps 2017/2022) with a dark slanted canopy under it and red wall lettering band
    { const p = at(len * 0.72, 0.25), m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.4, 0.3), new THREE.MeshLambertMaterial({ color: '#7fa9c6', transparent: true, opacity: 0.8 })); m.position.set(p[0], terrH(p[0], p[1]) + 6.3, p[1]); m.rotation.y = ry; grp.add(m);
      const q = at(len * 0.72, 0.9), c = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.3), M('#3c3a3b')); c.position.set(q[0], terrH(q[0], q[1]) + 3.55, q[1]); c.rotation.y = ry; c.rotation.x = -0.15; grp.add(c); }
    return grp;
  },
  // Sonnen-Apotheke (Maps photo 06/2022, viewed only): glass shop front under a dark overhanging slab on white pillars, slanted pink-red italic
  // "Sonnen-Apotheke" letters along the slab edge, red cube "A" pharmacy sign at the corner, small red-white A plate over the door, steel railing at the front.
  sonnenapo(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Sonnen-Apotheke', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    // dark overhanging slab
    { const p = at(len / 2, 1.3), m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 2.6), M('#2b2a2a')); m.position.set(p[0], terrH(p[0], p[1]) + 3.5, p[1]); m.rotation.y = ry; grp.add(m); }
    // white pillars
    for (const u of [0.3, len * 0.5, len - 0.3]) { const p = at(u, 2.3), m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 0.3), M('#eeeeea')); m.position.set(p[0], terrH(p[0], p[1]) + 1.7, p[1]); m.rotation.y = ry; grp.add(m); }
    // lettering on the slab edge
    { const p = at(len / 2, 2.62), m = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.6, 0.34), new THREE.MeshLambertMaterial({ transparent: true, map: canvasTex(THREE, 6, 0.34, 100, (g) => { g.clearRect(0, 0, 6, 0.34); g.save(); g.scale(1, -1); g.fillStyle = '#ff6a9a'; g.font = 'italic bold 0.46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Sonnen-Apotheke', 3, -0.17); g.restore(); }) })); m.position.set(p[0], terrH(p[0], p[1]) + 3.5, p[1]); m.rotation.y = ry; grp.add(m); }
    // red cube A sign at the corner
    { const p = at(-0.2, 2.2), g = new THREE.Group(), cube = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1, 1, 128, (c) => { R(c, 0, 0, 1, 1, '#f6f4ee'); c.save(); c.scale(1, -1); c.fillStyle = '#d3202a'; c.font = 'bold 0.8px Arial'; c.textAlign = 'center'; c.fillText('A', 0.5, -0.2); c.restore(); }) }));
      g.add(cube); g.position.set(p[0], terrH(p[0], p[1]) + 4.6, p[1]); g.rotation.y = ry + 0.6; grp.add(g); }
    // steel railing along the front
    { const p = at(len / 2, 3.0), m = new THREE.Mesh(new THREE.BoxGeometry(len - 1.4, 0.05, 0.05), M('#9aa0a6')); m.position.set(p[0], terrH(p[0], p[1]) + 1.0, p[1]); m.rotation.y = ry; grp.add(m);
      for (let i = 0; i <= 6; i++) { const q = at(0.7 + i * (len - 1.4) / 6, 3.0), r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.04), M('#9aa0a6')); r.position.set(q[0], terrH(q[0], q[1]) + 0.5, q[1]); grp.add(r); } }
    return grp;
  },
  // Staufer-Apotheke, corner house (Maps photo 06/2019, viewed only): one-storey flat-roof pavilion with a white fascia, green block letters
  // "STAUFER - APOTHEKE" and a green Wuerttemberg lion, green pilasters, white-framed glass, steel railing, red cube "A" at the corner.
  staufer(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Staufer Apotheke', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 2.4;
    { const p = at(len / 2, D / 2 + 0.1), m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, D + 0.2), M('#efeeea')); m.position.set(p[0], terrH(p[0], p[1]) + 3.55, p[1]); m.rotation.y = ry; grp.add(m); }
    // fascia with lettering + lion
    { const p = at(len / 2, D + 0.22), m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.8), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 9, 0.8, 90, (g) => { R(g, 0, 0, 9, 0.8, '#f4f3ee'); g.save(); g.scale(1, -1); g.fillStyle = '#0f7a3a'; g.font = 'bold 0.5px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STAUFER - APOTHEKE', 4.0, -0.4); g.fillStyle = '#0f7a3a'; g.beginPath(); g.moveTo(8.0, -0.68); g.lineTo(8.5, -0.68); g.lineTo(8.5, -0.38); g.quadraticCurveTo(8.25, -0.12, 8.0, -0.38); g.closePath(); g.fill(); g.fillStyle = '#f4f3ee'; g.font = 'bold 0.3px Arial'; g.fillText('S', 8.25, -0.45); g.restore(); }) })); m.position.set(p[0], terrH(p[0], p[1]) + 3.55, p[1]); m.rotation.y = ry; grp.add(m); }
    // green pilasters
    for (const u of [0.2, len * 0.34, len * 0.66, len - 0.2]) { const p = at(u, D), m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.4, 0.2), M('#0f6a35')); m.position.set(p[0], terrH(p[0], p[1]) + 1.7, p[1]); m.rotation.y = ry; grp.add(m); }
    // railing
    { const p = at(len / 2, D + 0.7), m = new THREE.Mesh(new THREE.BoxGeometry(len - 1.2, 0.05, 0.05), M('#8a9096')); m.position.set(p[0], terrH(p[0], p[1]) + 1.0, p[1]); m.rotation.y = ry; grp.add(m);
      for (let i = 0; i <= 6; i++) { const q = at(0.6 + i * (len - 1.2) / 6, D + 0.7), r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.04), M('#8a9096')); r.position.set(q[0], terrH(q[0], q[1]) + 0.5, q[1]); grp.add(r); } }
    // red cube A on a bracket at the right end
    { const p = at(len - 0.4, 1.9), g = new THREE.Group(), cube = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 1, 1, 128, (c) => { R(c, 0, 0, 1, 1, '#f6f4ee'); c.save(); c.scale(1, -1); c.fillStyle = '#d3202a'; c.font = 'bold 0.8px Arial'; c.textAlign = 'center'; c.fillText('A', 0.5, -0.2); c.restore(); }) }));
      g.add(cube); g.position.set(p[0], terrH(p[0], p[1]) + 4.9, p[1]); g.rotation.y = ry + 0.6; grp.add(g); }
    return grp;
  },
  // Rotbuehl-Apotheke, Kalkofenstrasse (Maps photos 10/2024, viewed only): aluminium-framed glass double door with a green cross, big shop window,
  // dark-grey sign band with a lit white "ROTBUEHL-APOTHEKE" panel (blue letters, red A logo), green glass canopy, A-frame sandwich board.
  rotbuehl(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Rotbuehl-Apotheke', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    // lit sign panel
    { const p = at(len * 0.62, 0.16), m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.7), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 3.4, 0.7, 100, (g) => { R(g, 0, 0, 3.4, 0.7, '#f6f8fb'); g.save(); g.scale(1, -1); g.fillStyle = '#d3202a'; g.font = 'bold 0.56px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A', 0.28, -0.36); g.fillStyle = '#1f4aa0'; g.font = 'bold 0.27px Arial'; g.fillText('ROTBÜHL-APOTHEKE', 1.95, -0.36); g.restore(); }) })); m.position.set(p[0], terrH(p[0], p[1]) + 3.0, p[1]); m.rotation.y = ry; grp.add(m); }
    // green glass canopy above, with thin steel posts
    { const p = at(len / 2, 0.8), m = new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.06, 1.6), new THREE.MeshLambertMaterial({ color: '#5a9a7a', transparent: true, opacity: 0.75 })); m.position.set(p[0], terrH(p[0], p[1]) + 3.55, p[1]); m.rotation.y = ry; grp.add(m);
      for (const u of [0.2, len - 0.2]) { const q = at(u, 1.5), r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.5, 0.05), M('#9aa0a6')); r.position.set(q[0], terrH(q[0], q[1]) + 1.75, q[1]); grp.add(r); } }
    // green pharmacy cross by the door
    { const p = at(len * 0.3, 0.2), g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.06), M('#18a050')), b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.06), M('#18a050')); g.add(a, b); g.position.set(p[0], terrH(p[0], p[1]) + 2.5, p[1]); g.rotation.y = ry; grp.add(g); }
    // A-frame sandwich board
    { const p = at(len * 0.85, 1.0), g = new THREE.Group(), pl = M('#d9dcdf');
      for (const sgn of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.03), pl); b.position.set(0, 0.45, sgn * 0.12); b.rotation.x = -sgn * 0.2; g.add(b); }
      g.position.set(p[0], terrH(p[0], p[1]), p[1]); g.rotation.y = ry; grp.add(g); }
    return grp;
  },
  // Ami Friseursalon: cream plaster over the dark ground-floor cladding of the corner house (Street View 09/2023), white window reveals, flower box.
  ami(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Ami Friseursalon', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const at = (u, d) => [s0[0] + tx * u + nx * d, s0[1] + tz * u + nz * d], ry = Math.atan2(nx, nz);
    const p = at(wl.L / 2, 0.05), m = new THREE.Mesh(new THREE.PlaneGeometry(wl.L - 0.1, 3.3), new THREE.MeshLambertMaterial({ color: '#d9cfba' }));
    m.position.set(p[0], terrH(p[0], p[1]) + 1.65, p[1]); m.rotation.y = ry; grp.add(m);
    return grp;
  },
  // Mode Klein, Marktplatz-Fussgaengerzone (Maps photo 07/2021, viewed only): grey concrete pillars, glass door at the left, big shop windows with mannequins,
  // white sign boards "MODE klein" (red square) with "Fachgeschaeft fuer Damen- und Herrenmode" above door and window, a "MAENNERMODE" board, grey stone plinth.
  modeklein(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Mode Klein', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const board = (u, w, l1, l2) => { const p = at(u, 0.2), m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.6), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, w, 0.6, 100, (g) => { R(g, 0, 0, w, 0.6, '#f4f2ee'); g.strokeStyle = '#2a2a2a'; g.lineWidth = 0.02; g.strokeRect(0.02, 0.02, w - 0.04, 0.56); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.fillStyle = '#2a2a2a'; if (l2) { g.font = '0.3px Arial'; g.textAlign = 'center'; g.fillText('MODE', w * 0.3, -0.27); g.fillStyle = '#d3202a'; g.fillText('klein', w * 0.75, -0.27); g.fillStyle = '#2a2a2a'; g.font = '0.09px Arial'; g.fillText(l2, w / 2, -0.52); } else { g.font = '0.19px Arial'; g.textAlign = 'center'; g.fillText(l1, w / 2, -0.3); } g.restore(); if (l2) R(g, w * 0.5 - 0.02, 0.2, w * 0.5 + 0.18, 0.4, '#d3202a'); }) })); m.position.set(p[0], terrH(p[0], p[1]) + 3.1, p[1]); m.rotation.y = ry; grp.add(m); };
    board(len * 0.2, 2.6, '', 'FACHGESCHÄFT FÜR DAMEN- UND HERRENMODE'); board(len * 0.58, 2.6, '', 'FACHGESCHÄFT FÜR DAMEN- UND HERRENMODE'); board(len * 0.88, 1.6, 'MÄNNERMODE', '');
    // grey concrete pillars at both ends and between door and window
    for (const u of [-0.15, len * 0.4, len + 0.15]) { const p = at(u, 0.15), m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, 0.4), M('#a8a9a6')); m.position.set(p[0], terrH(p[0], p[1]) + 1.7, p[1]); m.rotation.y = ry; grp.add(m); }
    // stone plinth
    { const p = at(len / 2, 0.14), m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.6), M('#6b6c6e')); m.position.set(p[0], terrH(p[0], p[1]) + 0.3, p[1]); m.rotation.y = ry; grp.add(m); }
    // mannequins behind the glass (simple figures)
    for (const [u, c] of [[len * 0.5, '#d9a9b0'], [len * 0.63, '#6b8aa8'], [len * 0.74, '#b34a3a'], [len * 0.86, '#3a5a3a']]) { const p = at(u, 0.5), g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.9, 8), M(c)), head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), M('#ebe8e2')), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.75, 6), M('#33353a'));
      leg.position.y = 0.38; body.position.y = 1.2; head.position.y = 1.78; g.add(leg, body, head); g.position.set(p[0], terrH(p[0], p[1]) + 0.1, p[1]); grp.add(g); }
    return grp;
  },
  // Ingrids Glueckswelt, Maichingen (Maps photo 10/2023, viewed only): white plaster house, grey-blue steel canopy on two posts over a sliding glass door,
  // purple oval "Ingrids" logos on the wall and on the glass, pink A-frame chalkboards, white planters with plants, lavender-bread banner at the right.
  ingrids(env, spec) {
    const { THREE, scene, terrH } = env, grp = new THREE.Group(); scene.add(grp);
    // absolute frame on the building's south wall (the street-facing logic picks the back wall here): wall line z0, facing +z, u runs along +x
    const z0 = spec.z0, x0 = spec.at[0], len = spec.len, th = spec.th || 0, tx = Math.cos(th), tz = Math.sin(th), nx = -tz, nz = tx;
    const at = (u, d) => [x0 + tx * (u - len / 2) + nx * d, z0 + tz * (u - len / 2) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    // glass sliding door + side window, dark grey-blue frames
    { const p = at(len * 0.45, 0.1), w = 2.4, h = 2.5, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, w, h, 80, (g) => { R(g, 0, 0, w, h, '#4c5864'); R(g, 0.08, 0.08, w / 2 - 0.04, h - 0.08, '#c9a898'); R(g, w / 2 + 0.04, 0.08, w - 0.08, h - 0.08, '#c9a898'); R(g, 0.08, 0.08, w - 0.08, 0.5, '#e8c4b0'); }) })); m.position.set(p[0], terrH(p[0], p[1]) + h / 2, p[1]); grp.add(m); }
    { const p = at(len * 0.45 - 2.6, 0.1), w = 2.4, h = 2.5, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, w, h, 80, (g) => { R(g, 0, 0, w, h, '#4c5864'); R(g, 0.08, 0.5, w - 0.08, h - 0.08, '#d8b8a4'); }) })); m.position.set(p[0], terrH(p[0], p[1]) + h / 2, p[1]); grp.add(m); }
    const logo = (w, h, big) => canvasTex(THREE, w, h, 120, (g) => { g.clearRect(0, 0, w, h); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.48, h * 0.46, 0, 0, 7); g.fillStyle = '#8a2a9a'; g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'italic bold ' + (h * 0.42) + 'px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ingrids', w / 2, -h / 2); g.restore(); });
    // steel canopy on two posts (grey-blue)
    { const p = at(len * 0.45, 1.0), m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 2.0), M('#4c5864')); m.position.set(p[0], terrH(p[0], p[1]) + 3.0, p[1]); m.rotation.y = ry; grp.add(m);
      for (const u of [len * 0.45 - 1.7, len * 0.45 + 1.7]) { const q = at(u, 1.9), r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.0, 0.1), M('#4c5864')); r.position.set(q[0], terrH(q[0], q[1]) + 1.5, q[1]); grp.add(r); } }
    // wall logo (left) and door logo
    { const p = at(len * 0.06, 0.6), m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), new THREE.MeshLambertMaterial({ map: logo(1.5, 0.8), transparent: true })); m.position.set(p[0], terrH(p[0], p[1]) + 3.5, p[1]); m.rotation.y = ry; grp.add(m); }
    { const p = at(len * 0.45, 0.3), m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.6), new THREE.MeshLambertMaterial({ map: logo(1.1, 0.6), transparent: true })); m.position.set(p[0], terrH(p[0], p[1]) + 1.7, p[1]); m.rotation.y = ry; grp.add(m); }
    // pink chalkboards
    for (const u of [len * 0.28, len * 0.34]) { const p = at(u, 1.0), g = new THREE.Group(); for (const sg of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.85, 0.03), M(sg < 0 ? '#e8509a' : '#2a2c2e')); b.position.set(0, 0.42, sg * 0.14); b.rotation.x = -sg * 0.2; g.add(b); } g.position.set(p[0], terrH(p[0], p[1]), p[1]); g.rotation.y = ry; grp.add(g); }
    // white planters with plants
    for (const u of [len * 0.2, len * 0.72]) { const p = at(u, 0.9), g = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.55, 10), M('#f4f2ee')), pl = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), M('#4a8a3a')); pot.position.y = 0.28; pl.position.y = 0.9; pl.scale.y = 1.4; g.add(pot, pl); g.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g); }
    // lavender-bread banner
    { const p = at(len * 0.92, 0.2), m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.2), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 0.8, 2.2, 60, (g) => { R(g, 0, 0, 0.8, 2.2, '#c8b4d8'); R(g, 0, 0, 0.8, 0.9, '#b4784a'); for (let i = 0; i < 6; i++) R(g, 0.1 + i * 0.1, 1.0, 0.15 + i * 0.1, 2.2, '#7a5aa8'); }) })); m.position.set(p[0], terrH(p[0], p[1]) + 1.3, p[1]); m.rotation.y = ry; grp.add(m); }
    return grp;
  },
  // Kasa Bar & Restaurant (ex "Bierstadel"), Maichingen (Maps photo 04/2022, viewed only): white plaster house with an orange corner pier, long dark-grey
  // canopy over the ground floor carrying a green neon script sign, round Schoerhofer logo, glass door with white curtained windows, satellite dish above.
  kasa(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Kasa Bar & Restaurant', custom: undefined, sign: ' ', fascia: '#efede6', text: '#efede6', frame: '#e9e7df', glassFrame: '#e9e7df', glass: ['#f3efe3', '#d8d2c0', '#8d8670'] });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.4), M('#e8a665')), 0.2, 0.12, 1.7);          // orange corner pier
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), M('#e9e7df')), len / 2, 0.11, 0.45);                                       // white plinth panels
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.3, 1.1), M('#34363a')), len / 2, 0.6, 3.0);                                // dark canopy
    const sg = canvasTex(THREE, 3.6, 0.55, 100, (g) => { R(g, 0, 0, 3.6, 0.55, '#2c2e31'); g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic bold 0.4px "Brush Script MT", "Segoe Script", cursive'; g.shadowColor = '#46ff9a'; g.shadowBlur = 0.06; g.fillStyle = '#7dffb0'; g.fillText('Kasa Bar', 1.8, -0.28); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.55), new THREE.MeshLambertMaterial({ map: sg, emissive: 0x206040, emissiveMap: sg })), len * 0.62, 1.16, 3.1);
    const dsc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 18), M('#f4f1e6')); dsc.rotation.x = Math.PI / 2; put(dsc, len * 0.3, 0.2, 3.85);       // round brewery logo
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 0.9), M('#c9ccd0')); dish.scale.z = 0.5; dish.rotation.x = Math.PI / 2; put(dish, len * 0.22, 0.3, 5.0);   // satellite dish
    return grp;
  },
  // Vereins-Gaststaette GSV Maichingen, Sportanlage Allmend (Maps photos 2017/2020, viewed only): low whitewashed clubhouse, warm wood door in a glass entrance,
  // big white oval "Restaurant" sign (green-gold cutlery + GSV crest) above a row of beer plaques (Dinkel, Sanwald, Erdinger, Koenig Ludwig), dark-green concrete
  // steps with a steel handrail, green planter wall.
  gsv(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Vereins-Gaststaette GSV Maichingen', custom: undefined, sign: ' ', fascia: '#ece9df', text: '#2a3a2a', frame: '#2d4a32', glassFrame: '#2d4a32', glass: ['#e8c88a', '#b8935a', '#5c4630'] });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    // oval sign board with crest, cutlery and the beer plaque row
    const sg = canvasTex(THREE, 3.0, 1.5, 100, (g) => {
      g.save(); g.beginPath(); g.ellipse(1.5, 1.0, 1.45, 0.5, 0, 0, 7); g.fillStyle = '#f6f4ec'; g.fill(); g.lineWidth = 0.04; g.strokeStyle = '#2d4a32'; g.stroke(); g.restore();
      R(g, 0.15, 0.7, 0.4, 1.3, '#2d7a3e'); R(g, 0.62, 0.65, 0.68, 1.4, '#e0b030');
      g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.fillStyle = '#2a2a28'; g.font = 'italic 0.3px Georgia, serif'; g.fillText('Restaurant', 0.8, -1.07); g.font = '0.09px Arial'; g.fillText('SPORTANLAGE ALLMEND', 0.8, -0.78); g.restore();
      R(g, 0.1, 0.05, 2.9, 0.45, '#f6f4ec');
      [['#c9c4b8', 0.2], ['#1f5fae', 0.85], ['#e6e0d0', 1.5], ['#c8202a', 2.15]].forEach(([c, x]) => R(g, x, 0.1, x + 0.55, 0.4, c));
    });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), new THREE.MeshLambertMaterial({ map: sg, transparent: true, alphaTest: 0.1 }));
    put(sm, len * 0.28, 1.0, 2.6);
    for (const dx of [-1.2, 1.2]) put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.08), M('#2d4a32')), len * 0.28 + dx, 0.95, 1.0);
    // dark green concrete steps + handrail
    put(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 1.2), M('#3a5a3e')), len * 0.62, 0.8, 0.15);
    put(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.04), M('#9aa0a4')), len * 0.62, 1.35, 0.95);
    // planter wall in front of the sign
    put(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 0.4), M('#2e6a38')), len * 0.28, 1.6, 0.3);
    return grp;
  },
  // Sangam Indisches Restaurant, Sindelfingen (Street View 02/2026 side view, viewed only): the entrance sits in a small porch with whitewashed rough-stone pillars and
  // knee-high stone walls, a white-painted timber pergola roof, pots of pink and red flowers, hanging bunting and an orange awning; wine-red sign band with gold lettering.
  sangam(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { ...spec, name: 'Sangam - Indisches Restaurant', custom: undefined });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const stone = canvasTex(THREE, 1, 1, 64, (g) => { R(g, 0, 0, 1, 1, '#e9e4d6'); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { R(g, j / 3 + (i % 2) * 0.12, i / 4 + 0.02, (j + 1) / 3 + (i % 2) * 0.12 - 0.03, (i + 1) / 4 - 0.01, i % 3 ? '#d8d2c0' : '#cfc8b4'); } });
    const sm = new THREE.MeshLambertMaterial({ map: stone });
    const pu = len * 0.5, pw = 3.6;
    for (const du of [-pw / 2, pw / 2]) put(new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.5, 0.55), sm), pu + du, 1.8, 1.75);                  // stone pillars
    for (const du of [-pw / 4, pw / 4]) put(new THREE.Mesh(new THREE.BoxGeometry(pw / 2 - 0.55, 0.9, 0.4), sm), pu + du, 1.8, 0.45);        // knee walls (door gap in the middle)
    put(new THREE.Mesh(new THREE.BoxGeometry(pw + 0.8, 0.12, 2.0), M('#f2f0ea')), pu, 0.95, 3.55);                                         // pergola roof
    for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 2.0), M('#f7f5ef')), pu - pw / 2 + i * pw / 5, 0.95, 3.4);  // beams
    for (const [du, c] of [[-1.5, '#d84a8c'], [-0.9, '#c8282e'], [1.0, '#e0507a'], [1.6, '#d8302c']]) { const p = at(pu + du, 1.2), b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), M(c)); b.position.set(p[0], terrH(p[0], p[1]) + 0.95, p[1]); grp.add(b); }
    return grp;
  },
  // Indian Palace, Maichingen-side house (Maps photo 07/2025, viewed only): cream plaster house with a dark mansard-style roof, glass entrance door up three stone steps,
  // yellow-lit sign board "Indian Palace" (gold script on yellow) above the door, small yellow "Biergarten" board at the left, two round yellow globe lamps on posts,
  // trimmed green hedge with a low stone wall along the front, a cigarette vending machine, an Gruenguerten parasol.
  indianpalace(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = addShop(env, { ...spec, name: 'Indian Palace', custom: undefined, sign: ' ', fascia: '#efe6cf', text: '#e8b020', frame: '#f2efe6', glassFrame: '#f2efe6', glass: ['#ffd89a', '#d9a560', '#6a4a28'], glow: 0.9, door: 0.5, signH: 0.05, trim: '#efe6cf', pil2: '#efe6cf' });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const board = (w, h, txt, bg, fg, font) => new THREE.MeshLambertMaterial({ map: canvasTex(THREE, w, h, 100, (g) => { R(g, 0, 0, w, h, bg); g.save(); g.scale(1, -1); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, -h / 2); g.restore(); }), emissive: 0x6a5410, emissiveIntensity: 0.5 });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), board(1.5, 0.5, 'Indian Palace', '#f2c230', '#fff1b0', 'italic bold 0.2px Georgia, serif')), len * 0.55, 0.14, 3.1);
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), board(1.0, 0.3, 'Biergarten', '#f2c230', '#6a4a10', 'bold 0.16px Arial')), len * 0.2, 0.14, 2.6);
    // hedge with low stone wall along the front, gap at the steps
    for (const [u, w] of [[len * 0.18, len * 0.34], [len * 0.84, len * 0.3]]) { put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, 0.5), M('#a8a498')), u, 1.6, 0.22); put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, 0.7), M('#2f5a2a')), u, 1.6, 0.72); }
    // three stone steps
    for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.5), M('#9d9a90')), len * 0.55, 0.5 + (2 - i) * 0.45, 0.08 + i * 0.16);
    // yellow globe lamps on posts
    for (const u of [len * 0.38, len * 0.74]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), M('#3a3c3f')), u, 1.4, 0.8); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: '#ffd24a', emissive: 0xc08a10 })); put(gl, u, 1.4, 1.75); }
    // vending machine
    { const m = put(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.4), M('#d8d4dc')), len * 0.08, 1.9, 0.8); }
    return grp;
  },
  // Calwer Carree, Calwer Str. 4 (Maps photo 09/2017, viewed only): white concrete shopping-centre front, a broad concrete stair with steel-and-glass railing rising to the
  // upper entrance, black "CALWER CARREE" board, red-white Kaufland logo tile, white "ROSSMANN" board with red lettering, pharmacy red "A" blade sign, tall dark glazing.
  calwer(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Kaufland Calwer Carree', custom: undefined, sign: ' ', fascia: '#e8e6e0', text: '#222', frame: '#3a3d42', glassFrame: '#3a3d42', glass: ['#b8c8d4', '#8a9ca8', '#3a4650'], glow: 0.6, signH: 0.05 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (w, h, f) => new THREE.MeshLambertMaterial({ map: canvasTex(THREE, w, h, 100, f) });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), tex(2.6, 0.5, (g) => { R(g, 0, 0, 2.6, 0.5, '#26282b'); g.save(); g.scale(1, -1); g.fillStyle = '#f2f0ea'; g.font = '0.26px "Century Gothic", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CALWER CARRÉE', 1.3, -0.26); g.restore(); })), len * 0.3, 0.12, 4.6);
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), tex(1.0, 1.0, (g) => { R(g, 0, 0, 1, 1, '#fff'); R(g, 0.1, 0.38, 0.9, 0.9, '#d8101c'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.4px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K', 0.5, -0.64); g.fillStyle = '#d8101c'; g.font = 'bold 0.12px Arial'; g.fillText('Kaufland', 0.5, -0.22); g.restore(); })), len * 0.1, 0.12, 5.5);
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), tex(2.6, 0.7, (g) => { R(g, 0, 0, 2.6, 0.7, '#f4f2ee'); g.save(); g.scale(1, -1); g.fillStyle = '#c8102e'; g.font = 'bold 0.4px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ROSSMANN', 1.3, -0.36); g.restore(); })), len * 0.78, 0.5, 4.3);
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.2), tex(0.5, 1.2, (g) => { R(g, 0, 0, 0.5, 1.2, '#f4f2ee'); g.save(); g.scale(1, -1); g.fillStyle = '#d8101c'; g.font = 'bold 0.6px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A', 0.25, -0.6); g.restore(); })), len * 0.97, 0.5, 3.0);
    // concrete stair with railing
    for (let i = 0; i < 8; i++) put(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.4), M('#dedcd4')), len * 0.25 + 1.6, 0.4 + (7 - i) * 0.4, 0.09 + i * 0.18);
    put(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 0.06), M('#8a9096')), len * 0.25 + 1.6, 2.2, 1.1);
    return grp;
  },
  // Tennis Bistro / "Simply Melis", Rudolf-Harbig-Strasse (Maps photo + video 2021, viewed only): long white vertical-board clubhouse with a grey gable roof,
  // a black square sign board "SIMPLY MELIS" (gold logo) at the corner, a small dark door plaque, white-framed windows, a gravel lane along the front, graffiti tag on the siding.
  tennis(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Tennis Bistro', custom: undefined, sign: ' ', fascia: '#eceae4', text: '#222', frame: '#f2f0ea', glassFrame: '#f2f0ea', glass: ['#dfe6ea', '#a9b6bd', '#4a5a64'], glow: 0.5, signH: 0.05, door: 0.7 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (w, h, f) => new THREE.MeshLambertMaterial({ map: canvasTex(THREE, w, h, 100, f) });
    // white vertical-board cladding over the whole ground floor, so the tennis hall reads white
    const board = (w, h) => tex(w, h, (g) => { R(g, 0, 0, w, h, '#efede7'); for (let x = 0; x < w; x += 0.18) R(g, x, 0, x + 0.012, h, '#cfcdc6'); });
    // upper floor full width (centre u = L/2 - u0), ground floor beside the glass shop front
    put(new THREE.Mesh(new THREE.PlaneGeometry(wl.L - 0.4, 4.2), board(wl.L - 0.4, 4.2)), wl.L / 2 - u0, 0.5, 5.5);
    if (u0 > 0.8) put(new THREE.Mesh(new THREE.PlaneGeometry(u0 - 0.1, 3.4), board(u0 - 0.1, 3.4)), -u0 / 2 + 0.05, 0.5, 1.7);
    const rest = wl.L - u0 - len - 0.2; if (rest > 0.8) put(new THREE.Mesh(new THREE.PlaneGeometry(rest, 3.4), board(rest, 3.4)), len + 0.1 + rest / 2, 0.5, 1.7);
    // black sign board with the gold crest and name
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), tex(0.9, 1.1, (g) => { R(g, 0, 0, 0.9, 1.1, '#17181a'); g.fillStyle = '#c9a050'; g.beginPath(); g.arc(0.45, 0.78, 0.17, 0, 7); g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#e8dcc0'; g.font = 'bold 0.15px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SIMPLY', 0.45, -0.5); g.fillText('MELIS', 0.45, -0.34); g.font = '0.05px Arial'; g.fillText('BISTRO & BAR', 0.45, -0.18); g.restore(); })), len * 0.12, 0.6, 2.5);
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), M('#17181a')), len * 0.62, 0.6, 1.8);                                            // door plaque
    // gravel lane strip along the front
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 1.4), M('#b8b2a2')), len / 2, 0.9, 0.02);
    return grp;
  },
  // Roehm Buch und Buero, Marktplatz 9 (Maps photo 08/2025, viewed only; no Street View in the pedestrian zone): 1970s block with grey-beige tile piers,
  // glass entrance with a pale canopy, grey "roehm" lettering on a white-grey plate, round porthole window above the door, big glass shop windows.
  roehm(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Roehm Buch und Buero', custom: undefined, sign: ' ', fascia: '#cdc6b6', frame: '#5d6064', glassFrame: '#5d6064', glass: ['#dfe6ea', '#b3bec6', '#6a7480'], glow: 0.6, bayW: 3.2, door: 0.5, signH: 0.05 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tile = canvasTex(THREE, 1.2, 1.2, 40, (g) => { R(g, 0, 0, 1.2, 1.2, '#c9c1b0'); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) R(g, i * 0.2 + 0.01, j * 0.2 + 0.01, i * 0.2 + 0.19, j * 0.2 + 0.19, (i + j) % 3 ? '#cfc8b8' : '#bdb5a4'); });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 1.3), new THREE.MeshLambertMaterial({ map: tile })), 0.3, 1.0, 1.8);              // left tile pier
    put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 1.3), new THREE.MeshLambertMaterial({ map: tile })), len - 0.3, 1.0, 1.8);       // right tile pier
    const sg = canvasTex(THREE, 1.9, 0.6, 100, (g) => { R(g, 0, 0, 1.9, 0.6, '#b9bcbf'); R(g, 0.04, 0.04, 1.86, 0.56, '#d4d6d8'); g.save(); g.scale(1, -1); g.fillStyle = '#7d8084'; g.font = 'bold 0.4px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('r\u00f6hm', 0.95, -0.3); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshLambertMaterial({ map: sg })), len * 0.5, 1.65, 3.45);       // roehm plate
    const ph = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 20), M('#e9ecee')); ph.rotation.x = Math.PI / 2; put(ph, len * 0.5, 1.62, 4.35);   // round porthole window
    const ph2 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20), M('#5a6874')); ph2.rotation.x = Math.PI / 2; put(ph2, len * 0.5, 1.63, 4.35);
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.5, 0.06, 1.2), new THREE.MeshLambertMaterial({ color: '#d8e0e4', transparent: true, opacity: 0.6 })), len * 0.5, 1.5, 3.1);   // glass canopy
    return grp;
  },
  // Roland Firnrohr Uhren-Schmuck, Untere Vorstadt 2 (Maps photos 06/2022 + 06/2024, viewed only): ochre stucco corner house with brown shutters, two big
  // display windows in dark-brown timber frames over a tan stone plinth, cream-yellow striped retractable awnings with a green valance (gold "Firnrohr"),
  // gold script "Firnrohr" between "UHREN" and "UHREN-SCHMUCK" on the band above, big flower tub, red-white mushroom street lamp.
  firnrohr(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Uhren-Schmuck Firnrohr', custom: undefined, sign: ' ', fascia: '#d5ab88', frame: '#4a3022', glassFrame: '#4a3022', glass: ['#e6e0cf', '#b9ae92', '#6f6650'], glow: 0.7, bayW: 3.6, door: 0.4, signH: 0.05, weight: 'bold' });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    // tan stone plinth under the windows
    put(new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.7, 0.4), M('#b79a74')), len / 2, 0.7, 0.35);
    // striped awning (cream / yellow), sloping out and down
    const st = canvasTex(THREE, 1.2, 1, 40, (g) => { for (let i = 0; i < 12; i++) R(g, i * 0.1, 0, i * 0.1 + 0.1, 1, i % 2 ? '#e9c64a' : '#f1e6c4'); });
    const aw = put(new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.05, 1.5), new THREE.MeshLambertMaterial({ map: st })), len / 2, 1.8, 3.15); aw.rotation.x = 0.0; aw.rotateX(-0.22);
    // green valance with gold script
    const vg = canvasTex(THREE, 3, 0.35, 90, (g) => { R(g, 0, 0, 3, 0.35, '#2e6a3c'); g.save(); g.scale(1, -1); g.fillStyle = '#d9b44a'; g.font = 'italic bold 0.24px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Firnrohr', 1.5, -0.18); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 0.6, 0.35), new THREE.MeshLambertMaterial({ map: vg, side: THREE.DoubleSide })), len / 2, 2.55, 2.85);
    // gold lettering band above the awning
    const gb = canvasTex(THREE, 6, 0.7, 100, (g) => { R(g, 0, 0, 6, 0.7, '#e3d6c6'); g.save(); g.scale(1, -1); g.fillStyle = '#d2a52c'; g.textBaseline = 'middle'; g.font = 'bold 0.22px Arial'; g.textAlign = 'left'; g.fillText('UHREN', 0.1, -0.35); g.textAlign = 'right'; g.fillText('UHREN-SCHMUCK', 5.9, -0.35); g.textAlign = 'center'; g.font = 'italic bold 0.46px "Brush Script MT", "Segoe Script", cursive'; g.fillText('Firnrohr', 3.0, -0.36); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 0.4, 0.55), new THREE.MeshLambertMaterial({ map: gb })), len / 2, 1.05, 3.5);
    // flower tub + mushroom street lamp
    { const p = at(len * 0.18, 3.0), g = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.7, 12), M('#222326')), fl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), M('#c85aa0')); pot.position.y = 0.35; fl.position.y = 0.95; fl.scale.y = 0.7; g.add(pot, fl); g.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g); }
    { const p = at(len + 0.8, 3.4), g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4, 8), M('#8a2a2a')), hat = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 6, 0, Math.PI * 2, 0, 1.4), M('#c9453a')); pole.position.y = 2; hat.position.y = 4.0; g.add(pole, hat); g.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g); }
    return grp;
  },
  // Metzgerei Mornhinweg, Ziegelstrasse 12 (Maps photos 09/2019 + 08/2026, viewed only): cream plaster house, dark-framed glass front reached by concrete steps
  // with steel handrails, a glass canopy hung on steel rods, tall red-on-white vertical lettering "METZGEREI" / "SNACK ATTACK" / "MORNHINWEG", A-frame boards.
  mornhinweg(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Metzgerei Mornhinweg', custom: undefined, sign: ' ', fascia: '#e9e3d4', frame: '#2a2a2c', glassFrame: '#2a2a2c', glass: ['#efe3c8', '#c7b48a', '#6b5a3e'], glow: 0.8, bayW: 2.6, door: 0.6, signH: 0.05 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const vert = (txt, col) => canvasTex(THREE, 0.5, 2.2, 90, (g) => { R(g, 0, 0, 0.5, 2.2, '#f1eee6'); g.save(); g.scale(1, -1); g.fillStyle = col; g.font = 'bold 0.2px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < txt.length; i++) g.fillText(txt[i], 0.25, -(2.1 - (i + 0.5) * (2.0 / txt.length))); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), new THREE.MeshLambertMaterial({ map: vert('METZGEREI', '#c8202a') })), len * 0.9, 1.2, 2.3);
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), new THREE.MeshLambertMaterial({ map: vert('SNACK ATTACK', '#c8202a') })), len * 0.42, 1.2, 2.3);
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), new THREE.MeshLambertMaterial({ map: vert('MORNHINWEG', '#c8202a') })), len * 0.05, 1.2, 5.0);
    const cn = put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.85, 0.05, 1.5), new THREE.MeshLambertMaterial({ color: '#8fa7a2', transparent: true, opacity: 0.55 })), len * 0.5, 1.6, 3.4); cn.rotateX(-0.12);
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.85, 0.06, 0.06), M('#9aa0a4')), len * 0.5, 2.3, 3.25);
    for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.5, 0.15, 0.4), M('#a8a59d')), len * 0.55, 2.15 + i * 0.35, 0.07 + i * 0.15);     // concrete steps
    for (const u of [len * 0.28, len * 0.82]) put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 1.0), M('#b7bcc0')), u, 2.5, 0.65);   // steel handrails
    { const p = at(len * 0.25, 3.0), b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.4), M('#e8e6e0')); b.position.set(p[0], terrH(p[0], p[1]) + 0.45, p[1]); b.rotation.y = ry; grp.add(b); }   // A-frame board
    return grp;
  },
  // Irene Georgii, Marktplatz 15 (Maps photo 02/2021, viewed only): white plaster facade with two tall dark-steel-framed windows (transom grid) over low
  // white plinths, long navy sign plate with italic white script "Irene Georgii", cobbled forecourt.
  georgii(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Irene Georgii', custom: undefined, sign: ' ', fascia: '#f1efe8', frame: '#3d4a5a', glassFrame: '#3d4a5a', glass: ['#e8e4d8', '#b9b09a', '#6d6454'], glow: 0.7, bayW: 2.4, door: 0.5, signH: 0.05 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sg = canvasTex(THREE, 3.4, 0.7, 100, (g) => { R(g, 0, 0, 3.4, 0.7, '#35404f'); g.save(); g.scale(1, -1); g.fillStyle = '#f2f0ea'; g.font = 'italic 0.42px "Brush Script MT", "Segoe Script", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Irene Georgii', 1.7, -0.36); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len * 0.62, 0.7 * len * 0.62 / 3.4), new THREE.MeshLambertMaterial({ map: sg })), len * 0.5, 1.0, 4.2);
    for (const u of [len * 0.28, len * 0.72]) put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.3, 0.55, 0.3), M('#e9e6dd')), u, 0.55, 0.3);   // white window plinths
    return grp;
  },
  // Schuhhaus Koch, Stiftstrasse 2 (Chorherrenhaus; Street View 07/2023 + Maps photo 10/2026, viewed only): a narrow dark doorway in the long white and dark-oak
  // half-timbered house, with a clothes rail and a wooden bench outside, small oak-framed display window beside it, cobbled lane.
  koch(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const u0 = Math.max(0.2, Math.min(wl.L - 6, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - 3));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.5), M('#1e1812')), 1.5, 0.45, 1.05);          // dark recessed doorway
    put(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.6), M('#3b2a1c')), 1.5, 0.5, 2.2);            // oak lintel
    put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.1), M('#7f93a0')), 3.4, 0.4, 1.4);             // small display window
    put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.08), M('#3b2a1c')), 3.4, 0.36, 1.4);           // oak window frame
    put(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.1), M('#c8a24a')), 1.5, 0.9, 2.45);           // brass bar for the sign
    put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.4), M('#5a4630')), 5.0, 0.95, 0.45);          // wooden bench seat
    put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.04), M('#5a4630')), 5.0, 0.75, 0.7);
    { const p = at(2.5, 1.4), rail = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.04), M('#2a2a2a')); rail.position.set(p[0], terrH(p[0], p[1]) + 1.6, p[1]); rail.rotation.y = ry + Math.PI / 2; grp.add(rail);
      for (const [dx, col] of [[-0.45, '#c8d4e0'], [-0.15, '#9aa89a'], [0.15, '#d8c4b0'], [0.45, '#7a8aa8']]) { const q = at(2.5 + dx, 1.4), c = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.35), M(col)); c.position.set(q[0], terrH(q[0], q[1]) + 1.15, q[1]); c.rotation.y = ry; grp.add(c); } }
    return grp;
  },
  // Sanitaetshaus Baechle, Planiestrasse 6 (Maps photos 04/2020 + 06/2022, viewed only): long glass front in dark steel frames, continuous cyan-blue fascia with
  // white "baechle SANITAETSHAUS" logo and "Sindelfingen Boeblingen Herrenberg", blue sign boards over each window bay, blue projecting blade sign at the left.
  baechle(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Baechle', custom: undefined, sign: 'bächle', sub: '', fascia: '#1c8ddb', text: '#ffffff', textLit: '#ffffff', frame: '#23282d', glassFrame: '#23282d', pil2: '#23282d', glass: ['#dfe9ee', '#a9b8c0', '#56646c'], glow: 0.8, signH: 0.95, bayW: 2.2, door: 0.7, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.36, tables: 0 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const bd = canvasTex(THREE, 1.6, 0.42, 100, (g) => { R(g, 0, 0, 1.6, 0.42, '#1c8ddb'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('bächle', 0.8, -0.21); g.restore(); });
    for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.39), new THREE.MeshLambertMaterial({ map: bd })), 1.3 + i * 2.4, 1.15, 1.95);      // blue boards over the bays
    put(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.7), M('#1c8ddb')), 0.1, 1.5, 3.1);                                                              // blade sign
    for (const u of [0.0, len]) put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.5, 0.3), M('#2d3236')), u, 1.0, 1.25);                      // dark piers
    return grp;
  },
  // Optiker Mezger, Planiestrasse 14 (Maps photos 06/2022, viewed only): white corner house, bright green portal around the display windows with green
  // cabinets below, white sign board "OPTIKER MEZGER" with a green circle logo, black wood-slat bay above carrying a big green spectacles sculpture, house number 14.
  mezger(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Optiker Mezger', custom: undefined, sign: ' ', fascia: '#eeeeea', frame: '#27a844', glassFrame: '#27a844', pil2: '#27a844', glass: ['#f3efe6', '#c9bfa8', '#7a705c'], glow: 0.8, signH: 0.05, bayW: 2.4, door: 0.6, tables: 0 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sg = canvasTex(THREE, 3.6, 0.9, 100, (g) => { R(g, 0, 0, 3.6, 0.9, '#f4f4f0'); g.fillStyle = '#27a844'; g.beginPath(); g.arc(0.5, 0.45, 0.3, 0, 7); g.fill(); g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(0.5, 0.45, 0.2, 0, 7); g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#2a2a2a'; g.font = 'bold 0.27px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('OPTIKER MEZGER', 2.2, -0.45); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshLambertMaterial({ map: sg })), len * 0.5, 1.5, 3.0);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.6), M('#27a844')), len * 0.12, 1.3, 1.4);                    // green portal pier
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.8, 0.9, 0.5), M('#27a844')), len * 0.5, 1.2, 0.45);               // green cabinets under the windows
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.8, 1.1, 0.7), M('#1b1b1b')), len * 0.5, 1.35, 3.95);               // black slat bay above
    for (let i = 0; i < 14; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.06), M('#3a3a3a')), len * 0.1 + i * len * 0.8 / 13, 1.72, 3.95);   // wood slats
    for (const dx of [-0.55, 0.55]) { const r = put(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 18), M('#27a844')), len * 0.5 + dx * 1.1, 1.4, 5.1); }   // spectacles
    const hn = canvasTex(THREE, 0.4, 0.4, 64, (g) => { R(g, 0, 0, 0.4, 0.4, '#27a844'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.25px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('14', 0.2, -0.2); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshLambertMaterial({ map: hn })), len * 0.92, 1.6, 2.1);
    return grp;
  },
  // Vereinigte Volksbanken, Hauptstelle (Mercedesstr. 3; Maps photos 03/2018, viewed only): the dark block with coloured window panels (restyled in city.html) gets its
  // ground-floor bank front: glazed hall under a white sign band with the blue "Volksbank" lettering and the white-on-blue V logo, plus a tall logo plate higher up the corner.
  volksbank(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Volksbank', custom: undefined, sign: 'Volksbank', sub: '', fascia: '#f4f4f2', text: '#0a5ab4', textLit: '#1f6fd0', frame: '#2a2e33', glassFrame: '#2a2e33', pil2: '#2a2e33', glass: ['#dfe6ea', '#a9b4ba', '#5c666c'], glow: 0.6, signH: 0.9, bayW: 3.0, door: 0.5, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.62, tables: 0 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const logo = canvasTex(THREE, 1, 1, 128, (g) => { R(g, 0, 0, 1, 1, '#0a5ab4'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0.18, -0.78); g.lineTo(0.5, -0.2); g.lineTo(0.82, -0.78); g.lineTo(0.68, -0.78); g.lineTo(0.5, -0.46); g.lineTo(0.32, -0.78); g.closePath(); g.fill(); g.fillStyle = '#f08a00'; g.fillRect(0.12, -0.9, 0.76, -0.06); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshLambertMaterial({ map: logo })), len * 0.04, 1.4, 4.9);        // logo plate on the second floor
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshLambertMaterial({ map: logo })), len * 0.06, 1.3, 3.1);        // logo beside the sign band
    return grp;
  },
  // Hotel Faessle, Marktplatz (Maps photos 2025/2026, viewed only): white rendered house with slate-grey window surrounds, black stone plinth with dark slate cladding,
  // dark double entrance door under a small canopy at the left, big grey metal script "Faessle" on the wall, two dark-framed lattice windows with pink/green flower boxes,
  // black lantern lamps, a pale orange timber post at the left edge.
  faessle(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.5, 0.2), M('#f1efe8')), len * 0.5, 1.0, 1.75);                                           // white rendered ground-floor skin
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.22), M('#b9bfc6')), len * 0.5, 1.0, 3.4);                                         // slate-grey band under the first floor
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.8, 0.3), M('#2b2d31')), len * 0.5, 1.1, 0.4);                                           // black slate plinth
    put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.3), M('#2a1a16')), 1.5, 1.2, 1.2);                                                  // dark double door
    put(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.9), M('#1d1d1f')), 1.5, 1.5, 2.55);                                                // little canopy
    put(new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), M('#c9884a')), 0.35, 1.3, 1.45);                                              // orange timber post
    const sg = canvasTex(THREE, 3.0, 0.8, 100, (g) => { g.clearRect(0, 0, 3, 0.8); g.save(); g.scale(1, -1); g.fillStyle = '#5f6366'; g.font = 'italic bold 0.62px "Brush Script MT", "Segoe Script", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Fässle', 1.5, -0.4); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.8), new THREE.MeshLambertMaterial({ map: sg, transparent: true })), len * 0.42, 1.35, 3.1);
    for (const u of [len * 0.5, len * 0.7]) {
      put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 0.14), M('#3a2620')), u, 1.25, 1.55);                                              // dark window frames
      put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.05), M('#8fa0ab')), u, 1.35, 1.55);                                             // glass
      put(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.28), M('#34261f')), u, 1.4, 0.9);                                                // flower box
      for (const dx of [-0.45, -0.15, 0.15, 0.45]) put(new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), M(dx > 0 ? '#c75a9a' : '#4f9a3c')), u + dx, 1.4, 1.1);   // flowers / trailing greens
    }
    for (const u of [len * 0.4, len * 0.9]) put(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.2), M('#161616')), u, 1.4, 2.5);        // black wall lanterns
    return grp;
  },
  // Hotel Knote, Vaihinger Strasse 14 (Maps photos 06/2022, viewed only): the white block with red bands (restyled in city.html) gets its ground floor: glazed lobby and
  // restaurant windows, a tall white "HOTEL Knote" blade sign (vertical black letters, red crest) at the street corner, a round-topped "Elia Restaurant Hotel Knote" plate
  // above the entrance, a small blue-white Deutscher Ring sign, and a yellow spoil chute hanging down the wall (construction in 2022).
  knote(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Hotel Knote', custom: undefined, sign: ' ', fascia: '#f3f2ee', frame: '#2b2e33', glassFrame: '#2b2e33', pil2: '#2b2e33', glass: ['#e3ebee', '#a8b4ba', '#5c666c'], glow: 0.7, signH: 0.05, bayW: 2.6, door: 0.35, tables: 0 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const vert = canvasTex(THREE, 0.5, 3.0, 100, (g) => { R(g, 0, 0, 0.5, 3.0, '#3c3f45'); R(g, 0.03, 0.03, 0.47, 2.97, '#f6f4ee'); g.save(); g.scale(1, -1); g.fillStyle = '#1f1f22'; g.font = 'bold 0.3px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      'HOTEL'.split('').forEach((c, i) => g.fillText(c, 0.25, -(0.35 + i * 0.36))); g.fillStyle = '#b3262e'; g.font = 'italic 0.24px Georgia'; g.fillText('Knote', 0.25, -2.55); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.0), new THREE.MeshLambertMaterial({ map: vert, side: THREE.DoubleSide })), 0.9, 1.7, 4.6);   // tall HOTEL Knote board
    const plate = canvasTex(THREE, 2.2, 0.9, 100, (g) => { R(g, 0, 0, 2.2, 0.9, '#efece4'); g.strokeStyle = '#6b6258'; g.lineWidth = 0.03; g.strokeRect(0.05, 0.05, 2.1, 0.8); g.save(); g.scale(1, -1); g.fillStyle = '#3a342e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic bold 0.3px Georgia'; g.fillText('Elia', 0.45, -0.34); g.font = 'bold 0.11px Arial'; g.fillText('RESTAURANT', 0.45, -0.66); g.font = 'bold 0.17px Arial'; g.fillStyle = '#b3262e'; g.fillText('HOTEL Knote', 1.5, -0.45); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshLambertMaterial({ map: plate })), len * 0.38, 1.25, 3.05);
    const dr = canvasTex(THREE, 0.7, 0.3, 64, (g) => { R(g, 0, 0, 0.7, 0.3, '#f4f4f6'); R(g, 0.02, 0.02, 0.2, 0.26, '#1c4ea0'); g.save(); g.scale(1, -1); g.fillStyle = '#1c4ea0'; g.font = 'bold 0.09px Arial'; g.fillText('Deutscher Ring', 0.25, -0.17); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), new THREE.MeshLambertMaterial({ map: dr })), len * 0.62, 1.25, 2.6);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 0.3), M('#f2cc1f')), len * 0.2, 1.3, 2.3);                              // yellow spoil chute
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.7, 0.14, 1.1), M('#2b2e33')), len * 0.5, 1.4, 3.4);                      // flat canopy over the lobby
    return grp;
  },
  // Appartis Hotel am Stadtpark (Maps photos 08/2020, viewed only): pale grey rendered house with red tile roofs; the entrance sits in a small glazed white-framed porch
  // with a sloping glass roof, blue "HOTEL / AM STADTPARK" letters on the wall above and to the right of it, small white-framed windows, low white wall and hedge in front.
  appartis(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const gl = new THREE.MeshLambertMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.55 });
    put(new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 1.6), gl), 1.8, 2.2, 1.25);                                            // glazed porch
    for (const du of [-1.2, 1.2]) put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), M('#f2f2ee')), 1.8 + du, 3.0, 1.25);       // white posts
    put(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.7), M('#f2f2ee')), 1.8, 2.2, 2.55); // porch roof edge
    put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.06), M('#e8eef0')), 1.8, 3.02, 1.0);                                   // door
    const sg = canvasTex(THREE, 2.2, 1.0, 100, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#2a4f9a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold italic 0.5px Arial'; g.fillText('HOTEL', 1.1, -0.35); g.font = 'bold 0.2px Arial'; g.fillText('AM STADTPARK', 1.1, -0.8); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), new THREE.MeshLambertMaterial({ map: sg, transparent: true })), 5.6, 1.3, 3.55);
    for (const u of [0.9, 4.0, 6.6]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.12), M('#f6f6f2')), u, 1.3, 1.6); put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.05, 0.05), M('#5c6e7a')), u, 1.4, 1.6); }
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.55, 0.3), M('#e9e9e4')), len * 0.5, 2.6, 0.28);                                 // low white wall
    return grp;
  },
  // Stuttgart Marriott Hotel Sindelfingen (Maps photos 11/2025): dark brown glazed ground floor, red Marriott sign above the entrance,
  // flat grey canopy, revolving-door glass entrance, red flag banner.
  marriott(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const u0 = Math.max(0.2, Math.min(wl.L - 6.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - 3));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.18, 2.4), M('#4a4440')), 3.0, 1.4, 3.1);                                       // canopy
    for (const u of [0.2, 5.8]) put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.12), M('#2b2522')), u, 2.5, 1.55);           // canopy posts
    put(new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.9), new THREE.MeshLambertMaterial({ color: '#9fb8c4', transparent: true, opacity: 0.5 })), 3.0, 0.7, 1.3); // glass entrance
    const sg = canvasTex(THREE, 4.0, 0.8, 110, (g) => { R(g, 0, 0, 4, 0.8, '#2a201c'); g.save(); g.scale(1, -1); g.fillStyle = '#d4202c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold italic 0.5px Georgia'; g.fillText('Marriott', 2.0, -0.4); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.8), new THREE.MeshLambertMaterial({ map: sg })), 3.0, 0.25, 3.5);            // sign
    put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.5, 0.15), M('#c1272d')), 6.9, 0.3, 5.5);                                         // red banner/fin
    return grp;
  },
  // BW-Bank (Baden-Württembergische Bank), Marktplatz 17 (Maps photos 06/2022, 12/2020, 11/2021): glazed ground-floor arcade behind round white
  // pillars under a pale slab, deep navy fascia with white "BW BANK" and a thin green stripe, green door frames and an ATM niche at the right end.
  bwbank(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 1.9), M('#dcdcd6')), len * 0.5, 1.45, 3.55);                                 // soffit slab
    const bg = canvasTex(THREE, len, 0.9, 80, (g) => { R(g, 0, 0, len, 0.9, '#1c3562'); R(g, 0, 0, len, 0.07, '#2a9a4a'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.5px Arial'; g.fillText('BW\u2261BANK', len * 0.45, -0.5); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), new THREE.MeshLambertMaterial({ map: bg })), len * 0.5, 2.43, 3.95);   // navy band on the slab edge
    for (let u = 1.2; u < len - 2; u += 3.4) put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.55, 12), M('#f0f0ec')), u, 2.2, 1.77);   // round pillars
    for (const du of [-2.6, -1.4]) put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.5, 0.2), M('#35a04a')), len + du, 0.3, 1.25);        // green door frames
    put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.1), M('#2c3f66')), len - 0.8, 0.3, 1.4);                                      // ATM niche
    return grp;
  },
  // Polizeirevier Sindelfingen, Gartenstraße 4 (Maps photos 01/2018, 06/2022, Street View 09/2023): sandstone portal with a round arch and a brown double
  // door above a flight of stone steps, low sandstone fence wall with white iron railings between stone piers, blue "POLIZEI" street plate.
  polizei(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const st = '#c9ad78', cx = len * 0.4;
    for (const du of [-1.35, 1.35]) put(new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.2, 0.55), M(st)), cx + du, 1.3, 2.4);                  // portal jambs
    put(new THREE.Mesh(new THREE.CircleGeometry(1.5, 20, 0, Math.PI), M(st)), cx, 1.55, 3.15);                                          // sandstone arch ring
    put(new THREE.Mesh(new THREE.CircleGeometry(0.95, 20, 0, Math.PI), M('#2a2f35')), cx, 1.62, 3.15);                                 // dark fanlight
    put(new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.12), M('#5a3a26')), cx, 1.1, 1.9);                                           // brown double door
    put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.5, 0.14), M('#2f1e14')), cx, 1.12, 1.9);                                         // door split
    for (let i = 0; i < 5; i++) put(new THREE.Mesh(new THREE.BoxGeometry(3.4 + i * 0.3, 0.2, 0.55), M('#b8a888')), cx, 1.7 + i * 0.5, 0.1 + i * 0.2);   // stone steps
    const FL = Math.min(21, wl.L - 0.4), fu = (f) => f - u0;                                                                          // fence runs the whole facade
    const rail = canvasTex(THREE, FL, 0.6, 40, (g) => { g.fillStyle = '#f1f1ec'; g.fillRect(0, 0, FL, 0.05); g.fillRect(0, 0.54, FL, 0.05); for (let x = 0.1; x < FL; x += 0.16) g.fillRect(x, 0, 0.035, 0.6); });
    const rm = new THREE.MeshLambertMaterial({ map: rail, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    put(new THREE.Mesh(new THREE.BoxGeometry(FL, 0.5, 0.45), M('#b79a62')), FL * 0.5 - u0 + 0.2, 7.4, 0.25);                             // sandstone fence wall
    put(new THREE.Mesh(new THREE.PlaneGeometry(FL, 0.6), rm), FL * 0.5 - u0 + 0.2, 7.4, 0.8);                                                   // white iron railing
    for (let k = 0; k <= 5; k++) put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), M('#b79a62')), -u0 + 0.2 + k * FL / 5, 7.4, 0.7);  // stone piers
    const pg = canvasTex(THREE, 0.9, 0.45, 100, (g) => { R(g, 0, 0, 0.9, 0.45, '#1b4fa0'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.19px Arial'; g.fillText('POLIZEI', 0.45, -0.23); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshLambertMaterial({ map: pg })), len * 0.2, 7.3, 2.0);        // blue sign
    return grp;
  },
  // Balkan Baeckerei Ideal (Maps photos 08/2025, 04/2026): corner house whose ground floor is clad in dark blue-grey marble slabs; black fascia band with
  // big white block letters "BALKAN BAECKEREI IDEAL"; warm-lit bread window, small stepped door at the left, a square window and a cream roller shutter
  // at the right, small cellar grilles at the foot.
  balkan(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const slab = canvasTex(THREE, len, 3.0, 60, (g) => { R(g, 0, 0, len, 3.0, '#4b545c'); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${150 + (i * 37) % 60},${160 + (i * 53) % 50},${170 + (i * 29) % 50},0.10)`; g.fillRect((i * 1.37) % len, (i * 0.83) % 3.0, 0.6 + (i % 5) * 0.2, 0.05 + (i % 3) * 0.04); } g.fillStyle = '#2b3036'; for (let x = 0; x < len; x += 1.1) g.fillRect(x, 0, 0.02, 3.0); for (let y = 0.8; y < 3.0; y += 0.8) g.fillRect(0, y, len, 0.02); });
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.0, 0.14), new THREE.MeshLambertMaterial({ map: slab })), len * 0.5, 0.2, 1.5);                                // marble cladding
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 0.95, 0.4), M('#141618')), len * 0.5, 0.35, 3.45);                                                    // black band
    const tg = canvasTex(THREE, len, 0.8, 70, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#eef2f6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.58px Arial'; g.fillText('BALKAN B\u00c4CKEREI IDEAL', len * 0.5, -0.42, len - 0.4); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.8), new THREE.MeshLambertMaterial({ map: tg, transparent: true })), len * 0.5, 0.58, 3.45);                 // lettering
    put(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 0.08), M('#0f1113')), len * 0.38, 0.3, 1.5);                                                          // window frame
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.7), new THREE.MeshBasicMaterial({ color: '#d7a45a' })), len * 0.38, 0.36, 1.5);                         // warm bread window
    for (const y of [1.0, 1.55]) put(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 0.25), M('#8a5a2b')), len * 0.38, 0.5, y);                              // display shelves
    put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.08), M('#16191c')), 0.9, 0.3, 1.2);                                                                // door
    for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.45), M('#6b6f73')), 0.9, 0.55 + i * 0.35, 0.1 + i * 0.16);          // steps
    put(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.08), M('#202428')), len * 0.72, 0.3, 1.9);                                                        // small window
    const sh = put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.1), M('#dad5c6')), len * 0.88, 0.3, 2.0);                                              // roller shutter
    for (let i = 0; i < 7; i++) put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.025, 0.12), M('#b8b2a2')), len * 0.88, 0.32, 1.3 + i * 0.22);
    for (const u of [len * 0.45, len * 0.8]) put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.1), M('#14171a')), u, 0.28, 0.3);                           // cellar grilles
    return grp;
  },
  // Ireland's Own Irish Pub (Maps photo 06/2022, viewed only): old-town pub front in dark teal-green wood, the opening closed by a lattice roller grille,
  // teal fascia with gold serif "Irish [shamrock] Pub", yellow scalloped awning above, black wall lanterns, round black Guinness hanging sign on a bracket,
  // red-white small plaque on the pilaster, grey roller shutter of the neighbour to the right.
  irishpub(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const TEAL = '#1f6b61', TEAL2 = '#17564e', W = 3.6, ux = 0.6;                       // pub frame: width W starting at u = ux
    for (const u of [ux + 0.17, ux + W - 0.17]) put(new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.9, 0.22), M(TEAL)), u, 0.25, 1.45);                   // pilasters
    put(new THREE.Mesh(new THREE.BoxGeometry(W, 0.32, 0.22), M(TEAL)), ux + W / 2, 0.25, 2.55);                                                     // lintel
    put(new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.45, 0.2), M(TEAL2)), ux + W / 2, 0.22, 0.25);                                              // plinth
    const grille = canvasTex(THREE, W - 0.6, 2.2, 80, (g) => { R(g, 0, 0, W - 0.6, 2.2, '#161a1b'); g.strokeStyle = '#b9bfc0'; g.lineWidth = 0.03; for (let k = -3; k < W + 3; k += 0.18) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 2.2, 2.2); g.moveTo(k + 2.2, 0); g.lineTo(k, 2.2); g.stroke(); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, 2.2), new THREE.MeshLambertMaterial({ map: grille })), ux + W / 2, 0.2, 1.4);                  // lattice grille
    const fg = canvasTex(THREE, W + 0.3, 0.7, 90, (g) => { R(g, 0, 0, W + 0.3, 0.7, TEAL); g.strokeStyle = '#d9b64a'; g.lineWidth = 0.025; g.strokeRect(0.08, 0.07, W + 0.14, 0.56); g.save(); g.scale(1, -1); g.fillStyle = '#e2bd4c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold italic 0.5px Georgia'; g.fillText('Irish', (W + 0.3) * 0.28, -0.36); g.fillText('Pub', (W + 0.3) * 0.76, -0.36); g.fillStyle = '#3fae5b'; g.font = 'bold 0.5px Arial'; g.fillText('\u2618', (W + 0.3) * 0.51, -0.36); g.restore(); });
    put(new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.7, 0.14), M(TEAL)), ux + W / 2, 0.26, 3.0);
    put(new THREE.Mesh(new THREE.PlaneGeometry(W + 0.3, 0.7), new THREE.MeshLambertMaterial({ map: fg })), ux + W / 2, 0.34, 3.0);                   // fascia lettering
    const aw = canvasTex(THREE, W + 0.6, 0.7, 70, (g) => { R(g, 0, 0, W + 0.6, 0.7, '#f1c733'); g.fillStyle = '#d9a91f'; for (let x = 0; x < W + 0.6; x += 0.5) { g.beginPath(); g.arc(x + 0.25, 0.5, 0.25, 0, Math.PI); g.fill(); } });
    const awm = put(new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, 0.7), new THREE.MeshLambertMaterial({ map: aw, side: THREE.DoubleSide })), ux + W / 2, 0.75, 3.7); awm.rotation.order = 'YXZ'; awm.rotation.x = -0.9;   // scalloped awning
    for (const u of [ux - 0.1, ux + W + 0.1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), M('#121212')), u, 0.42, 2.3); put(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), M('#121212')), u, 0.42, 2.5); }   // lanterns
    put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), M('#111')), ux + W + 0.45, 0.5, 3.0);                                                // bracket
    const gs = canvasTex(THREE, 0.7, 0.7, 100, (g) => { R(g, 0, 0, 0.7, 0.7, '#0d0d0d'); g.strokeStyle = '#c9a84a'; g.lineWidth = 0.03; g.beginPath(); g.arc(0.35, 0.35, 0.3, 0, 7); g.stroke(); g.save(); g.scale(1, -1); g.fillStyle = '#e8d48a'; g.textAlign = 'center'; g.font = 'bold 0.12px Arial'; g.fillText('GUINNESS', 0.35, -0.32); g.restore(); });
    const gd = put(new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), new THREE.MeshLambertMaterial({ map: gs, side: THREE.DoubleSide })), ux + W + 0.45, 0.95, 2.85); gd.rotation.y = ry + Math.PI / 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.04), M('#c23a32')), ux + 0.17, 0.38, 1.5);                                                  // small plaque
    const nb = put(new THREE.Mesh(new THREE.BoxGeometry(len - ux - W - 0.5, 2.6, 0.1), M('#d6d2c8')), ux + W + 0.5 + (len - ux - W - 0.5) / 2, 0.15, 1.5);   // neighbour shutter
    for (let i = 0; i < 10; i++) put(new THREE.Mesh(new THREE.BoxGeometry(len - ux - W - 0.5, 0.025, 0.12), M('#b3aea1')), ux + W + 0.5 + (len - ux - W - 0.5) / 2, 0.17, 0.4 + i * 0.24);
    return grp;
  },
  // Cafe & More am Marktplatz, Marktplatz 5/1 (Maps photo 2023-24, viewed only): modern grey-rendered block, tall glazed front in black frames over a black
  // bulkhead, glazed double door at the left with a grey pilaster, slim dark sign band with a small round logo, terrace of olive-green chairs at small black round tables.
  cafemore(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d + 0.9); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const GL = new THREE.MeshLambertMaterial({ color: '#7f95a3', transparent: true, opacity: 0.55 });
    put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 0.3), M('#aeb2b5')), 0.25, 0.15, 1.7);                                                      // grey pilaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len - 0.5, 0.95, 0.16), M('#17191b')), 0.5 + (len - 0.5) / 2, 0.14, 0.48);                            // black bulkhead
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 0.7, 2.2), GL), 0.6 + (len - 0.7) / 2, 0.2, 2.05);                                              // glass
    for (let u = 0.6; u <= len + 0.01; u += (len - 0.7) / 5) put(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.1), M('#141517')), u, 0.22, 2.05);   // mullions
    for (const y of [0.95, 3.15]) put(new THREE.Mesh(new THREE.BoxGeometry(len - 0.5, 0.08, 0.12), M('#141517')), 0.5 + (len - 0.5) / 2, 0.22, y);
    put(new THREE.Mesh(new THREE.BoxGeometry(len - 0.5, 0.32, 0.14), M('#222527')), 0.5 + (len - 0.5) / 2, 0.16, 3.4);                              // dark band
    put(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.12), M('#141517')), 1.55, 0.24, 2.55);                                                    // door transom
    put(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.12), M('#141517')), 1.55, 0.24, 1.05);                                                    // door centre post
    const lg = canvasTex(THREE, 0.6, 0.6, 100, (g) => { R(g, 0, 0, 0.6, 0.6, '#1a1a1a'); g.strokeStyle = '#d9b46a'; g.lineWidth = 0.025; g.beginPath(); g.arc(0.3, 0.3, 0.25, 0, 7); g.stroke(); g.save(); g.scale(1, -1); g.fillStyle = '#e9d9b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.1px Georgia'; g.fillText('CAF\u00c9', 0.3, -0.36); g.fillText('& MORE', 0.3, -0.24); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshLambertMaterial({ map: lg })), len * 0.55, 0.26, 3.42);                      // round logo
    const lt = canvasTex(THREE, 3.0, 0.3, 90, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#e8e4da'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '0.2px Arial'; g.fillText('CAF\u00c9 & MORE  \u00b7  am Marktplatz', 0.1, -0.15); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.3), new THREE.MeshLambertMaterial({ map: lt, transparent: true })), len * 0.55 + 2.3, 0.245, 3.4);
    // terrace: olive-green chairs at small black round tables
    const nT = Math.max(2, Math.floor((len - 2.5) / 1.6));
    for (let i = 0; i < nT; i++) {
      const u = 2.7 + i * 1.6, d = 2.3, tp = at(u, d), ty = terrH(tp[0], tp[1]);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 14), M('#1c1d1f')); top.position.set(tp[0], ty + 0.72, tp[1]); grp.add(top);
      const lg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), M('#2a2c2e')); lg2.position.set(tp[0], ty + 0.36, tp[1]); grp.add(lg2);
      for (const dd of [-0.55, 0.55]) { const cp = at(u, d + dd), g = new THREE.Group(), st = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.4), M('#7f8f4b')), bk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), M('#7f8f4b')); st.position.y = 0.45; bk.position.set(0, 0.7, dd < 0 ? 0.2 : -0.2); g.add(st, bk);
        for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.45, 0.03), M('#3a3d3f')); l.position.set(a, 0.22, b); g.add(l); }
        g.position.set(cp[0], terrH(cp[0], cp[1]), cp[1]); g.rotation.y = ry; grp.add(g); }
    }
    return grp;
  },
  // Santander / Openbank, Boeblinger Str. 2 (Maps photos 06/2022, viewed only): white fascia with red italic "Santander" script, tall glazed bays in
  // black frames over a grey sandstone plinth, pale blue-grey vertical blinds behind the glass, orange-white sale posters, recessed dark entrance door at the left.
  santander(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, 0.2), M('#9b9588')), len / 2, 0.1, 0.35);                                                      // sandstone plinth
    const gl = canvasTex(THREE, len - 1.6, 2.4, 70, (g) => { const W = len - 1.6; R(g, 0, 0, W, 2.4, '#34454f'); for (let x = 0.05; x < W - 0.1; x += 0.22) R(g, x, 0.05, x + 0.18, 1.25, '#a9bfc6'); g.save(); g.scale(1, -1);
      for (const [px, py, pw, ph, c] of [[0.5, 1.5, 0.9, 1.1, '#e8e0d6'], [1.6, 1.3, 0.7, 0.9, '#e07a3a'], [W * 0.55, 1.4, 0.9, 1.2, '#f2ede6'], [W * 0.75, 1.2, 0.6, 0.8, '#e8e0d6'], [W * 0.88, 1.5, 0.5, 1.0, '#e0452f']]) { g.fillStyle = c; g.fillRect(px, -(py + ph), pw, ph); }
      g.restore(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.4, 0); g.lineTo(0.2, 2.4); g.lineTo(0, 2.4); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 1.6, 2.4), new THREE.MeshLambertMaterial({ map: gl })), 1.6 + (len - 1.6) / 2, 0.22, 1.9);              // shop window
    for (let u = 1.6; u <= len + 0.01; u += (len - 1.6) / 3) put(new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.5, 0.12), M('#16191b')), u, 0.24, 1.9);
    for (const y of [0.7, 3.1]) put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.14), M('#16191b')), len / 2, 0.22, y);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 0.1), M('#11151a')), 0.8, 0.12, 1.85);                                                         // recessed entrance, dark glass
    put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.3, 0.12), M('#2a2e31')), 0.8, 0.2, 1.85);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.8, 0.2), M('#f1f0ec')), len / 2, 0.1, 3.55);                                                       // white fascia
    const sg = canvasTex(THREE, len, 0.8, 80, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#e0242c'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = 'italic bold 0.46px Arial'; g.fillText('Santander', 1.6, -0.42); g.restore(); g.fillStyle = '#e0242c'; g.beginPath(); g.arc(1.05, 0.4, 0.2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(1.05, 0.4, 0.09, 0, 7); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.8), new THREE.MeshLambertMaterial({ map: sg, transparent: true })), len / 2, 0.22, 3.55);
    return grp;
  },
  // TARGOBANK, Boeblinger Str. 3 (Maps photo 07/2017, 08/2020, viewed only): dark taupe sign panel with big "TARGO [X] BANK" letters (blue-grey, blue/red X, pink-red BANK),
  // glass front with blue "Deutschlands beste Filialbank" posters and a blue strip at the foot, glass door with dark frame at the right, beige-pink stone pilasters.
  targobank(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    for (const u of [0.2, len - 0.2]) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.7, 0.26), M('#c9b5a5')), u, 0.13, 1.85);                                // stone pilasters
    const W = len - 0.8, gl = canvasTex(THREE, W, 2.5, 70, (g) => { R(g, 0, 0, W, 2.5, '#3b4c58'); g.fillStyle = 'rgba(255,255,255,0.10)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.6, 0); g.lineTo(0.3, 2.5); g.lineTo(0, 2.5); g.fill();
      R(g, 0.5, 0.9, 1.5, 2.2, '#36a0d8'); R(g, 0.6, 1.0, 1.4, 1.2, '#eaf4fb'); R(g, 2.0, 0.8, 2.8, 2.1, '#2c88c7'); R(g, 3.0, 1.2, 3.4, 1.9, '#f2f2f0'); R(g, 0, 0, W, 0.35, '#1b4a9a'); g.fillStyle = '#fff'; g.fillRect(W * 0.4, 0.1, 1.4, 0.06); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(W, 2.5), new THREE.MeshLambertMaterial({ map: gl })), 0.4 + W / 2, 0.22, 1.5);                                  // window with posters
    for (const u of [0.4, 0.4 + W * 0.7, 0.4 + W]) put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.12), M('#1b1f22')), u, 0.24, 1.5);
    put(new THREE.Mesh(new THREE.BoxGeometry(W * 0.3 - 0.1, 2.3, 0.1), M('#14181b')), 0.4 + W * 0.85, 0.2, 1.2);                                              // glass door, dark frame
    put(new THREE.Mesh(new THREE.PlaneGeometry(W * 0.3 - 0.4, 1.9), new THREE.MeshLambertMaterial({ color: '#53707f' })), 0.4 + W * 0.85, 0.27, 1.2);
    for (const y of [0.0, 2.8]) put(new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, 0.14), M('#1b1f22')), 0.4 + W / 2, 0.22, y + 0.05);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.26), M('#6e5c55')), len / 2, 0.14, 3.25);                                                           // taupe sign panel
    const sg = canvasTex(THREE, len, 0.9, 80, (g) => { g.save(); g.scale(1, -1); g.font = 'bold 0.5px Arial'; g.textBaseline = 'middle'; g.textAlign = 'left'; const x0 = 0.9; g.fillStyle = '#8fa2c4'; g.fillText('TARGO', x0, -0.45);
      const tw = g.measureText('TARGO').width; g.fillStyle = '#2b6fcf'; g.fillText('\u2715', x0 + tw + 0.08, -0.45); const xw = g.measureText('\u2715').width; g.fillStyle = '#e8657a'; g.fillText('BANK', x0 + tw + xw + 0.2, -0.45); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), new THREE.MeshLambertMaterial({ map: sg, transparent: true })), len / 2, 0.29, 3.25);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.03), M('#ece7de')), len - 0.55, 0.3, 2.4);                                                          // house number plate
    return grp;
  },
  // Cafe-Bar Amphora, Mercedesstrasse (Maps photo 07/2026, viewed only): glazed front in black frames under a dark sign box with big yellow-orange
  // "AMPHORA" capitals (small "CAFE-BAR" above), double glass door in the middle at the top of two stone steps, small red-blue Sky box at the right,
  // warm interior light, a tall grey concrete block above.
  amphora(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const W = len - 0.4, gl = canvasTex(THREE, W, 2.5, 70, (g) => { const gr = g.createLinearGradient(0, 0, 0, 2.5); gr.addColorStop(0, '#c98a3a'); gr.addColorStop(1, '#6a4a2c'); g.fillStyle = gr; g.fillRect(0, 0, W, 2.5);
      g.fillStyle = 'rgba(30,24,20,0.55)'; for (let i = 0; i < 6; i++) g.fillRect(0.3 + i * (W / 6), 1.0, 0.5, 0.9); g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.3, 0); g.lineTo(0.2, 2.5); g.lineTo(0, 2.5); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(W, 2.5), new THREE.MeshBasicMaterial({ map: gl })), len / 2, 0.22, 1.5);                                          // lit glazing
    for (let i = 0; i <= 6; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.6, 0.12), M('#17191b')), 0.2 + i * (W / 6), 0.25, 1.5);                         // black mullions
    for (const y of [0.25, 1.1, 2.75]) put(new THREE.Mesh(new THREE.BoxGeometry(W, 0.07, 0.12), M('#17191b')), len / 2, 0.25, y);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.14), M('#101214')), len / 2, 0.26, 1.2);                                                                // double-door frame
    for (const dx of [-0.35, 0.35]) put(new THREE.Mesh(new THREE.PlaneGeometry(0.66, 2.1), new THREE.MeshBasicMaterial({ color: '#d9a35a' })), len / 2 + dx, 0.34, 1.2);
    for (const dx of [-0.08, 0.08]) put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.05), M('#c7ccd0')), len / 2 + dx, 0.38, 1.1);                                // door handles
    for (let i = 0; i < 2; i++) put(new THREE.Mesh(new THREE.BoxGeometry(W * 0.33, 0.14, 0.5 - i * 0.2), M('#5b5953')), len / 2, 0.6 + i * 0.3, 0.07 + i * 0.14); // steps
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.4), M('#1a1816')), len / 2, 0.2, 3.35);                                                                // dark sign box
    const sg = canvasTex(THREE, len, 0.95, 80, (g) => { g.save(); g.scale(1, -1); g.textAlign = 'center'; g.fillStyle = '#e8c36a'; g.font = '0.16px Georgia'; g.fillText('CAF\u00c9 \u00b7 BAR', len * 0.4, -0.78); g.fillStyle = '#f2b51f'; g.font = 'bold 0.56px Georgia'; g.fillText('AMPHORA', len * 0.4, -0.3); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.95), new THREE.MeshBasicMaterial({ map: sg, transparent: true })), len / 2, 0.42, 3.35);
    const sky = canvasTex(THREE, 0.6, 0.6, 80, (g) => { R(g, 0, 0, 0.6, 0.6, '#c8202b'); R(g, 0, 0, 0.6, 0.22, '#1f4fb0'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.14px Arial'; g.textAlign = 'center'; g.fillText('sky', 0.3, -0.12); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: sky })), len - 0.5, 0.42, 3.35);
    return grp;
  },
  // NKD, Lange Strasse (Maps photo 07/2023, viewed only): white fascia with big red block "NKD" letters at the right, broad display window with colourful clothes on
  // rails, open glass entrance at the right under a red-lined awning strip, two clothes rails and an A-frame board on the pavement.
  nkd(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const WW = len * 0.62, wg = canvasTex(THREE, WW, 2.3, 70, (g) => { R(g, 0, 0, WW, 2.3, '#4a5058'); R(g, 0, 0, WW, 0.5, '#e9e6df');
      const cols = ['#e7c52f', '#d93f6e', '#3a79c7', '#f2f0ea', '#e8873a', '#5aa85c', '#c2379a']; for (let i = 0; i < 18; i++) { const x = 0.15 + i * (WW - 0.4) / 18; R(g, x, 0.65, x + 0.22, 1.9 + (i % 3) * 0.08, cols[i % cols.length]); }
      g.fillStyle = '#2a2c2e'; g.fillRect(0, 0.62, WW, 0.03); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.3, 0); g.lineTo(0.2, 2.3); g.lineTo(0, 2.3); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(WW, 2.3), new THREE.MeshLambertMaterial({ map: wg })), 0.3 + WW / 2, 0.2, 1.3);                                  // display window
    put(new THREE.Mesh(new THREE.BoxGeometry(WW + 0.1, 0.07, 0.12), M('#222')), 0.3 + WW / 2, 0.22, 2.5);
    put(new THREE.Mesh(new THREE.BoxGeometry(len - WW - 0.7, 2.4, 0.08), M('#171a1c')), 0.3 + WW + 0.2 + (len - WW - 0.7) / 2, 0.14, 1.2);                      // open entrance (dark inside)
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - WW - 1.0, 2.2), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 1.6, 2.2, 60, (g) => { R(g, 0, 0, 1.6, 2.2, '#f1ead8'); R(g, 0, 0, 1.6, 0.9, '#d9d2c0'); for (let i = 0; i < 5; i++) R(g, 0.1 + i * 0.3, 0.9, 0.3 + i * 0.3, 1.9, ['#d93f6e', '#3a79c7', '#e7c52f', '#5aa85c', '#e8873a'][i]); R(g, 0, 1.9, 1.6, 2.2, '#8a7a62'); }) })), 0.3 + WW + 0.2 + (len - WW - 0.7) / 2, 0.2, 1.2);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 1.0, 0.22), new THREE.MeshBasicMaterial({ color: '#f4f1ea' })), len / 2, 0.12, 3.15);                                                              // white fascia
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.26), M('#c8232c')), len / 2, 0.14, 2.62);                                                            // red strip
    const lg = canvasTex(THREE, 2.2, 0.9, 90, (g) => { R(g, 0, 0, 2.2, 0.9, '#f3f1ec'); g.save(); g.scale(1, -1); g.fillStyle = '#e3202b'; g.font = 'bold 0.72px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NKD', 1.1, -0.46); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshBasicMaterial({ map: lg })), len - 1.6, 0.26, 3.15);
    // clothes rails and A-frame on the pavement
    for (const u of [1.6, 3.6]) { const rp = at(u, 1.6), g = new THREE.Group(); for (const dx of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.04), M('#aab0b5')); l.position.set(dx, 0.7, 0); g.add(l); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.04), M('#aab0b5')); bar.position.y = 1.35; g.add(bar); const cs = ['#d93f6e', '#3a79c7', '#e7c52f', '#f2f0ea', '#5aa85c', '#e8873a'];
      for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.3), M(cs[i % 6])); c.position.set(-0.55 + i * 0.14, 0.95, 0); g.add(c); }
      g.position.set(rp[0], terrH(rp[0], rp[1]), rp[1]); g.rotation.y = ry; grp.add(g); }
    const ap = at(len - 0.8, 1.9), ab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.95, 0.05), M('#d9d4c6')); ab.position.set(ap[0], terrH(ap[0], ap[1]) + 0.5, ap[1]); ab.rotation.y = ry; grp.add(ab);
    return grp;
  },
  // Hohl Optik, Planiestrasse 19 (Maps photos 10/2016, 12/2020, 06/2022, viewed only): white plaster house, three tall black steel-framed
  // display windows, a red-lined recessed entrance up a few steps with a steel handrail, white sign panel with black "HOHL OPTIK" (red O),
  // black vertical banners ("NACHTS BESSER SEHEN") with a red ring logo, round red ring blade sign, striped awnings over the right-hand window.
  hohlB(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const RED = '#d8231f', BLK = '#15171a', WH = '#f3f2ee';
    const winW = (len - 3.2 - 0.9) / 3;
    // three black-framed windows with a steel muntin grid and dark glass reflecting the street
    const winTex = canvasTex(THREE, winW, 2.5, 70, (g) => { R(g, 0, 0, winW, 2.5, BLK); const gr = g.createLinearGradient(0, 2.5, 0, 0); gr.addColorStop(0, '#9fb0b8'); gr.addColorStop(0.5, '#5d6b73'); gr.addColorStop(1, '#2a3238'); R(g, 0.07, 0.07, winW - 0.07, 2.43, gr);
      R(g, 0.07, 1.62, winW - 0.07, 1.66, BLK); R(g, winW / 2 - 0.02, 0.07, winW / 2 + 0.02, 2.43, BLK); R(g, 0.2, 0.3, winW - 0.2, 0.9, 'rgba(240,230,210,0.35)'); g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.9, 0.1); g.lineTo(0.3, 2.4); g.lineTo(0.1, 2.4); g.fill(); });
    const doorU = 0.3 + 2 * (winW + 0.15) + 1.5, wx = (i) => i < 2 ? 0.3 + i * (winW + 0.15) + winW / 2 : doorU + 1.5 + 0.15 + winW / 2;
    for (const i of [0, 1, 2]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(winW, 2.5), new THREE.MeshLambertMaterial({ map: winTex })); put(w, wx(i), 0.2, 1.75);
      put(new THREE.Mesh(new THREE.BoxGeometry(winW + 0.1, 0.3, 0.22), M('#e9e7e1')), wx(i), 0.14, 0.4);                            // plaster plinth
    }
    // red-lined recessed entrance with dark glass door
    put(new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.9, 0.1), M(RED)), doorU, 0.13, 1.6);
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.5), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 2.3, 2.5, 60, (g) => { R(g, 0, 0, 2.3, 2.5, BLK); R(g, 0.1, 0.1, 1.1, 2.4, '#3b4a52'); R(g, 1.2, 0.1, 2.2, 2.4, '#3b4a52'); R(g, 0.1, 1.9, 2.2, 2.4, '#d9cfa8'); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.7, 0.1); g.lineTo(0.2, 2.4); g.lineTo(0.1, 2.4); g.fill(); }) })), doorU, 0.2, 1.5);
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.15, 0.4), M(k === 2 ? '#d8231f' : '#cbc8c0')), doorU, 0.3 + (2 - k) * 0.4, 0.075 + k * 0.12);
    // steel handrail along the steps
    for (const du of [-1.45, 1.45]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), M('#c8ccd0')), doorU + du, 1.3, 0.55);
    put(new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.04, 0.04), M('#c8ccd0')), doorU, 1.3, 1.0);
    // white sign panel across the front, black wordmark with a red O above the entrance
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.22), new THREE.MeshBasicMaterial({ color: WH })), len / 2, 0.12, 3.35);
    const lg = canvasTex(THREE, 5.2, 0.9, 90, (g) => { R(g, 0, 0, 5.2, 0.9, WH); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.font = '900 0.6px Arial Black, Arial, sans-serif'; const parts = ['H', 'O', 'H', 'L', ' ', 'O', 'P', 'T', 'I', 'K']; let x = 0.3; parts.forEach((p, ix) => { g.fillStyle = (ix === 1 || ix === 5) ? RED : BLK; g.fillText(p, x, -0.47); x += g.measureText(p).width + 0.04; }); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.9), new THREE.MeshBasicMaterial({ map: lg })), doorU + 0.5, 0.25, 3.35);
    // black vertical banners with ring logo between the windows
    for (const u of [0.3 + winW + 0.075, 0.3 + 2 * (winW + 0.15) - 0.075]) {
      put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.3), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 0.7, 2.3, 70, (g) => { R(g, 0, 0, 0.7, 2.3, BLK); g.strokeStyle = RED; g.lineWidth = 0.03; for (let r = 1; r <= 4; r++) { g.beginPath(); g.arc(0.35, 0.55, r * 0.07, 0, 7); g.stroke(); } g.save(); g.scale(1, -1); g.fillStyle = '#e8e6e0'; g.font = 'bold 0.095px Arial'; g.textAlign = 'center'; g.fillText('NACHTS BESSER', 0.35, -1.64); g.fillText('SEHEN', 0.35, -1.5); g.restore(); }) })), u, 0.3, 1.9);
    }
    // round red ring blade sign above the door, projecting from the wall
    const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 24), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, 1, 1, 64, (g) => { R(g, 0, 0, 1, 1, RED); g.strokeStyle = '#f6ecea'; g.lineWidth = 0.05; for (let r = 1; r <= 4; r++) { g.beginPath(); g.arc(0.5, 0.5, r * 0.11, 0, 7); g.stroke(); } }) }));
    bs.rotation.x = Math.PI / 2; const bp = at(doorU - 2.3, 1.2); bs.position.set(bp[0], terrH(bp[0], bp[1]) + 3.2, bp[1]); bs.rotation.set(Math.PI / 2, 0, 0); const bg = new THREE.Group(); bg.add(bs); bg.position.copy(bs.position); bs.position.set(0, 0, 0); bg.rotation.y = ry; grp.add(bg);
    // striped awning over the right-hand window
    const aw = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.05, 0.9), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, 4, 1, 40, (g) => { for (let i = 0; i < 8; i++) R(g, i * 0.5, 0, i * 0.5 + 0.5, 1, i % 2 ? '#f1efe8' : '#a8a49a'); }) }));
    put(aw, wx(2), 0.7, 2.95); aw.rotation.x = 0.0;
    return grp;
  },
  // Enrique's SchnittRaum Friseur, Untere Vorstadt (Maps photo 06/2022, viewed only): cream-yellow plaster house on a light-grey stone plinth, dark slanted sign
  // panel with spot lamps and cream "ENRIQUE'S SCHNITTRAUM FRISEUR" lettering, big wood-framed window with a mint strip and plants, recessed door with steps and
  // a metal handrail on the left, potted shrubs, pink hanging flower baskets along the cobbled street.
  enrique(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const doorW = 1.4, winW = len - doorW - 0.8;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.7, 0.06), M('#e9dca8')), len / 2, 0.06, 1.85);                                 // cream-yellow plaster over the grey LoD2 wall
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, 0.14), M('#a9a9a3')), len / 2, 0.1, 0.35);                                  // grey stone plinth
    const wt = canvasTex(THREE, winW, 1.9, 70, (g) => { R(g, 0, 0, winW, 1.9, '#5a3d22'); R(g, 0.07, 0.07, winW - 0.07, 1.83, '#2d3a3a'); R(g, 0.07, 0.07, winW - 0.07, 0.5, '#a7d9c5'); R(g, 0.07, 1.4, winW - 0.07, 1.83, '#d5d9d3');   // dark glass, mint strip, blind
      for (const x of [winW * 0.25, winW * 0.6]) { g.fillStyle = '#3f6e3a'; g.beginPath(); g.ellipse(x, 1.0, 0.28, 0.45, 0, 0, 7); g.fill(); R(g, x - 0.03, 0.5, x + 0.03, 0.9, '#2a3d28'); }
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.8, 0.1); g.lineTo(0.3, 1.8); g.lineTo(0.1, 1.8); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(winW, 1.9), new THREE.MeshLambertMaterial({ map: wt })), 0.2 + doorW + 0.3 + winW / 2, 0.2, 1.65);
    put(new THREE.Mesh(new THREE.BoxGeometry(doorW, 2.3, 0.1), M('#242c2d')), 0.2 + doorW / 2, 0.12, 1.2);                          // recessed dark door
    for (let k = 0; k < 2; k++) put(new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.16, 0.4), M('#b8b6ae')), 0.2 + doorW / 2, 0.35 + k * 0.4, 0.08 + (1 - k) * 0.15);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), M('#2a2c2e')), 0.2 + doorW + 0.1, 0.9, 0.5);                       // handrail
    put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.2), M('#2a2c2e')), 0.2 + doorW + 0.1, 0.5, 0.95);
    const sw = len - 0.2, sp = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.85, 0.2), M('#37393d')); put(sp, 0.1 + sw / 2, 0.14, 3.15); sp.rotation.x = -0.08;     // dark sign panel
    const lg = canvasTex(THREE, sw, 0.85, 90, (g) => { R(g, 0, 0, sw, 0.85, '#37393d'); g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#efe7c0'; g.font = 'bold 0.14px Arial'; g.fillText("ENRIQUE'S", sw * 0.62, -0.62); g.font = 'bold 0.34px Arial'; g.fillText('SCHNITTRAUM', sw * 0.62, -0.4); g.font = 'bold 0.12px Arial'; g.fillText('FRISEUR', sw * 0.62, -0.18); g.restore(); });
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.85), new THREE.MeshBasicMaterial({ map: lg })); put(lp, 0.1 + sw / 2, 0.25, 3.15); lp.rotation.x = -0.08;
    for (const u of [len - 0.5, 0.2 + doorW + 0.1]) {                                                                           // potted shrubs
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.55, 10), M('#3a3c3e')), u, 0.9, 0.28);
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), M('#37573a')); put(sh, u, 0.9, 0.95); sh.scale.set(0.9, 1.3, 0.9);
    }
    return grp;
  },
  // Friseur Giuseppe, Untere Torgasse 10 (Maps photo 06/2017, viewed only): white plaster front on a light-grey plinth, narrow window at the left and wide window
  // at the right, both under blue-white striped roll awnings, recessed door with three stone steps and a rail, grey plaque with script "Giuseppe" above the door,
  // script lettering on the right window glass, roller-shuttered upper window.
  giuseppe(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const lw = 1.2, doorW = 1.1, rw = len - lw - doorW - 0.9;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.8, 0.06), M('#efede6')), len / 2, 0.06, 1.9);                                  // white plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.55, 0.14), M('#b9b8b2')), len / 2, 0.1, 0.28);                                // grey plinth
    const win = (w, lettering) => canvasTex(THREE, w, 1.5, 70, (g) => { R(g, 0, 0, w, 1.5, '#ecebe6'); R(g, 0.07, 0.07, w - 0.07, 1.43, '#38444a'); R(g, 0.07, 0.07, w - 0.07, 0.6, 'rgba(235,215,180,0.4)');
      if (lettering) { g.save(); g.scale(1, -1); g.fillStyle = '#e9e6dc'; g.font = 'italic 0.3px Georgia, serif'; g.textAlign = 'center'; g.fillText('Giuseppe', w / 2, -0.6); g.restore(); }
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.7, 0.1); g.lineTo(0.3, 1.4); g.lineTo(0.1, 1.4); g.fill(); });
    const awn = (w) => canvasTex(THREE, w, 0.9, 60, (g) => { const n = Math.max(4, Math.round(w / 0.17)); for (let k = 0; k < n; k++) R(g, k * w / n, 0, (k + 1) * w / n, 0.9, k % 2 ? '#f2f2f0' : '#2f4f86'); R(g, 0, 0, w, 0.07, '#e8e8e4'); });
    const bay = (u, w, lettering) => {
      put(new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), new THREE.MeshLambertMaterial({ map: win(w, lettering) })), u + w / 2, 0.2, 1.35);
      const a = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, 0.9), new THREE.MeshLambertMaterial({ map: awn(w + 0.1), side: THREE.DoubleSide })); put(a, u + w / 2, 0.5, 2.5); a.rotation.order = 'YXZ'; a.rotation.x = -0.6;   // sloped striped awning
    };
    bay(0.2, lw, false); bay(0.2 + lw + doorW + 0.5, rw, true);
    const du = 0.2 + lw + 0.25 + doorW / 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(doorW, 2.2, 0.1), M('#2a2d30')), du, 0.14, 1.15);                                     // recessed dark door
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.2, 0.16, 0.38), M('#a9a8a2')), du, 0.3 + k * 0.38, 0.08 + (2 - k) * 0.16);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.8), M('#2a2c2e')), du + doorW / 2 + 0.2, 0.5, 0.6);                    // rail
    const pl = canvasTex(THREE, 1.4, 0.45, 90, (g) => { R(g, 0, 0, 1.4, 0.45, '#6a6c70'); g.save(); g.scale(1, -1); g.fillStyle = '#eceae4'; g.font = 'italic 0.26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Giuseppe', 0.7, -0.23); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), new THREE.MeshBasicMaterial({ map: pl })), du, 0.22, 2.95);
    for (const u of [0.3 + lw * 0.5, len - 0.9]) { put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.04), M('#cfcdc6')), u, 0.1, 3.4); put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.06), M('#7d8a92')), u, 0.14, 3.4); }   // upper windows with shutters
    return grp;
  },
  // Paul's bar, Untere Vorstadt 2A courtyard (Maps photos 05/2022, 06/2022, 11/2022, viewed only): off-white plaster front, two dark-framed mullioned windows with
  // warm light, centre wooden door with arched glazing and four orange sandstone steps with a rail, round blue "Paul's" sign above, wall lanterns,
  // white-shuttered upper windows; cobbled forecourt with white parasols, round tables and brown chairs.
  pauls(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const ww = 1.7, wh = 1.55, dw = 1.0, cx = len / 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.8, 0.06), M('#ebe8df')), cx, 0.06, 1.9);                                        // off-white plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.4, 0.12), M('#8c8a84')), cx, 0.1, 0.2);                                         // stone plinth
    const wtex = canvasTex(THREE, ww, wh, 70, (g) => { R(g, 0, 0, ww, wh, '#2b2a2a'); R(g, 0.07, 0.07, ww - 0.07, wh - 0.07, '#e8b45e'); R(g, 0.07, 0.07, ww - 0.07, 0.45, '#8a5a2c');
      for (const x of [ww * 0.5]) R(g, x - 0.03, 0.07, x + 0.03, wh, '#2b2a2a'); R(g, 0.07, wh * 0.62 - 0.03, ww - 0.07, wh * 0.62 + 0.03, '#2b2a2a');
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.6, 0.1); g.lineTo(0.2, wh - 0.1); g.lineTo(0.1, wh - 0.1); g.fill(); });
    for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: wtex })), cx + k * (dw / 2 + 0.45 + ww / 2), 0.2, 1.55);
    const dtex = canvasTex(THREE, dw, 2.2, 70, (g) => { R(g, 0, 0, dw, 2.2, '#5a3a1e'); R(g, 0.08, 0.08, dw - 0.08, 2.1, '#a8703a'); R(g, 0.15, 1.45, dw - 0.15, 2.0, '#d9a85a'); g.fillStyle = '#d9a85a'; g.beginPath(); g.arc(dw / 2, 1.95, dw / 2 - 0.15, 0, 7); g.fill(); R(g, dw / 2 - 0.02, 1.4, dw / 2 + 0.02, 2.1, '#5a3a1e'); R(g, 0.15, 0.2, dw - 0.15, 1.3, '#9a622f'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(dw, 2.2), new THREE.MeshLambertMaterial({ map: dtex })), cx, 0.2, 1.3);
    for (let k = 0; k < 4; k++) put(new THREE.Mesh(new THREE.BoxGeometry(dw + 0.5, 0.17, 0.32), M('#c58a5a')), cx, 0.3 + k * 0.3, 0.07 + (3 - k) * 0.17);    // orange sandstone steps
    for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.9), M('#2b2a2a')), cx + s * (dw / 2 + 0.3), 0.55, 0.62);
    const sgn = canvasTex(THREE, 0.8, 0.8, 100, (g) => { g.fillStyle = '#e8e6df'; g.beginPath(); g.arc(0.4, 0.4, 0.4, 0, 7); g.fill(); g.fillStyle = '#12356f'; g.beginPath(); g.arc(0.4, 0.4, 0.35, 0, 7); g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#f4f1e6'; g.font = 'italic bold 0.2px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("Paul's", 0.4, -0.4); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: sgn, transparent: true })), cx, 0.2, 2.95);
    for (const k of [-1, 1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), new THREE.MeshBasicMaterial({ color: '#ffd89a' })), cx + k * (dw / 2 + 0.3), 0.22, 2.2); }   // wall lanterns
    for (const k of [-1, 0, 1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.04), M('#d8d6d0')), cx + k * 1.9, 0.1, 3.5); put(new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.05), M('#3e4b55')), cx + k * 1.9, 0.14, 3.5); }   // upper windows + shutters
    const cob = canvasTex(THREE, 9, 6, 40, (g) => { R(g, 0, 0, 9, 6, '#8d8b86'); for (let r = 0; r < 24; r++) for (let c = 0; c < 36; c++) { const v = 118 + ((r * 7 + c * 13) % 5) * 7; R(g, c * 0.25 + (r % 2) * 0.12, r * 0.25, c * 0.25 + (r % 2) * 0.12 + 0.22, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshLambertMaterial({ map: cob })); put(cp, cx, 2.4, 0.05); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbled forecourt
    for (const u of [cx - 3.4, cx + 3.4]) {                                                                                       // white parasols
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), M('#cfcfcf')), u, 2.8, 1.2);
      put(new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.5, 10, 1, true), new THREE.MeshLambertMaterial({ color: '#f1efe8', side: THREE.DoubleSide })), u, 2.8, 2.45);
    }
    for (const [u, d] of [[cx - 3.4, 2.8], [cx + 3.4, 2.8], [cx - 1.9, 4.4], [cx + 1.9, 4.4]]) {                                  // round tables with chairs
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), M('#5a3b25')), u, d, 0.74);
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), M('#2b2a2a')), u, d, 0.37);
      for (const a of [0.6, 2.2, 3.8, 5.4]) { const c = put(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), M('#6b4630')), u + Math.cos(a) * 0.65, d + Math.sin(a) * 0.65, 0.45); put(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.05), M('#6b4630')), u + Math.cos(a) * 0.82, d + Math.sin(a) * 0.82, 0.7); }
    }
    return grp;
  },
  // Pieksfein Piercing & Tattoo, Wettbachstrasse 15 (Maps photo 01/2026, viewed only): cream plaster corner house on a beige stone plinth, white slanted sign band with
  // navy "TATTOO & PIERCING", one big window in a wide white frame with white "Pieksfein" vinyl letters and a small orange "open" sign, grey stone sill,
  // white information board left of the window, brown downpipe at the corner.
  pieksfein(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const ww = Math.min(3.2, len - 1.9), wh = 1.7, wu = len - ww / 2 - 0.35;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.8, 0.06), M('#ece0bd')), len / 2, 0.06, 1.9);                                  // cream plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.12), M('#cdbf9f')), len / 2, 0.1, 0.47);                                 // beige stone plinth
    const wt = canvasTex(THREE, ww, wh, 80, (g) => { R(g, 0, 0, ww, wh, '#f4f3ee'); const gr = g.createLinearGradient(0, wh - 0.1, 0, 0.1); gr.addColorStop(0, '#9fb3c4'); gr.addColorStop(0.6, '#6c7f8e'); gr.addColorStop(1, '#4a4742'); R(g, 0.12, 0.12, ww - 0.12, wh - 0.12, gr);
      g.save(); g.scale(1, -1); g.fillStyle = '#f6f6f2'; g.font = 'bold ' + Math.min(0.42, ww / 5.2) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Pieksfein', ww * 0.46, -(wh - 0.62)); g.fillStyle = '#ff8a2a'; g.font = 'bold 0.12px Arial'; g.fillText('open', ww * 0.9, -(wh - 0.3)); g.restore();
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0.2, 0.2); g.lineTo(0.9, 0.2); g.lineTo(0.4, wh - 0.2); g.lineTo(0.2, wh - 0.2); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshLambertMaterial({ map: wt })), wu, 0.2, 1.85);
    put(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.3, 0.1, 0.3), M('#8f8c86')), wu, 0.3, 0.95);                                    // grey stone sill
    const sw = len - 0.5, sp = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.8, 0.12), M('#f1f1ee')); put(sp, len / 2, 0.16, 3.25); sp.rotation.order = 'YXZ'; sp.rotation.x = -0.04;   // white sign band
    const lg = canvasTex(THREE, sw, 0.8, 90, (g) => { R(g, 0, 0, sw, 0.8, '#f1f1ee'); g.save(); g.scale(1, -1); g.fillStyle = '#1f2a44'; g.font = 'bold ' + Math.min(0.42, sw / 11) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TATTOO & PIERCING', sw / 2, -0.4); g.restore(); });
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.8), new THREE.MeshBasicMaterial({ map: lg })); put(lp, len / 2, 0.23, 3.25); lp.rotation.order = 'YXZ'; lp.rotation.x = -0.04;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, 0.03), M('#f4f4f2')), 0.55, 0.12, 1.75);                                    // white info board
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8), M('#6a4a36')), len - 0.12, 0.2, 1.8);                        // brown downpipe
    return grp;
  },
  // Sehne Ihr Familienbaecker, Untere Vorstadt 5 (Maps photos 05/2025, 06/2025, viewed only): modern building with dark anthracite expanded-metal cladding,
  // concrete-block wall and slatted balcony railing above, glass shop front with a wide open entrance and warm lit bread counter, posters on the glass,
  // golden-beige 3D lettering "sehne" with "Ihr Familienbaecker" below on the mesh, paved forecourt with wicker bistro chairs.
  sehnefront(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const mesh = canvasTex(THREE, 4, 4, 40, (g) => { R(g, 0, 0, 4, 4, '#2c2e31'); g.strokeStyle = '#4a4d52'; g.lineWidth = 0.025; for (let i = -20; i < 24; i++) { g.beginPath(); g.moveTo(i * 0.2, 0); g.lineTo(i * 0.2 + 4, 4); g.stroke(); g.beginPath(); g.moveTo(i * 0.2 + 4, 0); g.lineTo(i * 0.2, 4); g.stroke(); } });
    mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; mesh.repeat.set(len / 4, 1);
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 4.0), new THREE.MeshLambertMaterial({ map: mesh })), len / 2, 0.08, 2.0);                // expanded-metal cladding
    const bw = [1.3, 2.1, 2.6, 2.1, len - 1.3 - 2.1 - 2.6 - 2.1 - 0.5], kinds = ['pier', 'glass', 'open', 'glass', 'pier'];
    let u = 0.25;
    bw.forEach((w, i) => {
      const cx = u + w / 2, k = kinds[i];
      if (k === 'glass') {
        const t = canvasTex(THREE, w, 2.6, 60, (g) => { R(g, 0, 0, w, 2.6, '#1d1f22'); const gr = g.createLinearGradient(0, 2.5, 0, 0); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(0.5, '#c88f55'); gr.addColorStop(1, '#4a3320'); R(g, 0.06, 0.06, w - 0.06, 2.54, gr);
          R(g, 0.06, 0.06, w - 0.06, 0.9, 'rgba(40,28,20,0.5)'); R(g, w * 0.25, 1.3, w * 0.25 + 0.45, 1.85, '#f1efe8'); R(g, w * 0.6, 1.5, w * 0.6 + 0.4, 1.95, '#2f6fb3');   // posters
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.8, 0.1); g.lineTo(0.3, 2.5); g.lineTo(0.1, 2.5); g.fill(); });
        put(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), new THREE.MeshBasicMaterial({ map: t })), cx, 0.2, 1.4);
      } else if (k === 'open') {
        const t = canvasTex(THREE, w, 2.6, 60, (g) => { R(g, 0, 0, w, 2.6, '#1a1612'); R(g, 0.1, 0.1, w - 0.1, 0.95, '#6a4a2a');                    // counter
          for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) R(g, 0.2 + c * (w - 0.4) / 6, 1.15 + r * 0.38, 0.2 + c * (w - 0.4) / 6 + (w - 0.4) / 6 - 0.08, 1.15 + r * 0.38 + 0.28, ['#c98a4a', '#e0b070', '#a86a32'][(r + c) % 3]);   // bread shelves
          R(g, 0.1, 2.3, w - 0.1, 2.5, '#ffe2b0'); });
        put(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), new THREE.MeshBasicMaterial({ map: t })), cx, 0.4, 1.4);
        put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.5), M('#9a9892')), cx, 0.35, 0.05);                                               // threshold
      } else {
        put(new THREE.Mesh(new THREE.BoxGeometry(w, 2.8, 0.25), new THREE.MeshLambertMaterial({ map: mesh })), cx, 0.14, 1.4);            // mesh-clad pier
      }
      u += w;
    });
    const pw = len + 1, pave = canvasTex(THREE, pw, 4, 40, (g) => { R(g, 0, 0, pw, 4, '#8e8d89'); for (let r = 0; r < 16; r++) for (let c = 0; c < Math.ceil(pw / 0.5); c++) { const v = 128 + ((r * 5 + c * 11) % 4) * 6; R(g, c * 0.5 + (r % 2) * 0.25, r * 0.25, c * 0.5 + (r % 2) * 0.25 + 0.47, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 1) + ',' + (v - 4) + ')'); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 4), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.0, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;   // paved forecourt
    for (const x of [0.25, len - 0.25]) put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.0, 0.3), M('#1f2124')), x, 0.16, 1.5);
    const sg = canvasTex(THREE, 4.6, 1.3, 90, (g) => { g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b57e45'; g.fillText('', 0, 0); g.font = 'bold 0.78px "Arial Rounded MT Bold", Arial, sans-serif'; g.fillStyle = '#7c522a'; g.fillText('sehne', 2.33, -0.62); g.fillStyle = '#e1b070'; g.fillText('sehne', 2.3, -0.65);
      g.font = 'italic bold 0.3px Georgia, serif'; g.fillStyle = '#7c522a'; g.fillText('Ihr Familienbäcker', 2.33, -1.02); g.fillStyle = '#e1b070'; g.fillText('Ihr Familienbäcker', 2.3, -1.05); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.3), new THREE.MeshBasicMaterial({ map: sg, transparent: true })), len * 0.52, 0.22, 3.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.35), M('#b4b2ac')), len / 2, 0.2, 4.25);                                          // concrete band / balcony slab
    for (let k = 0; k < Math.floor(len / 0.18); k++) put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), M('#3a3d40')), 0.2 + k * 0.18, 0.4, 4.9);   // slatted railing
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.06), M('#3a3d40')), len / 2, 0.4, 5.35);
    for (const [x, d] of [[len * 0.3, 1.8], [len * 0.7, 2.0]]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), M('#2e2f31')), x, d, 0.72); put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), M('#2e2f31')), x, d, 0.36);
      for (const a of [0.8, 2.4, 4.0, 5.6]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), M('#8a7864')), x + Math.cos(a) * 0.55, d + Math.sin(a) * 0.55, 0.45); put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.04), M('#8a7864')), x + Math.cos(a) * 0.7, d + Math.sin(a) * 0.7, 0.68); } }
    return grp;
  },
  // Caffista, Wettbachstrasse 13 (Maps photos 04/2023, 10/2024, viewed only): white plaster corner house; ground floor of white square piers with a narrow shelf window,
  // white-framed glass door, a wide display window full of coffee machines, a small hanging "Caffista" sign on a pier and a dark recessed entrance at the right;
  // slanted white sign band "Caffista Kaffeevollautomaten" (navy letters, orange dots) above the left bays, big white board with orange frame
  // "Ihre Fachwerkstatt fuer Kaffeevollautomaten" on the upper wall, brown-framed upper windows.
  caffista(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const WH = '#f3f1ea', OR = '#e8761c', NV = '#1d2a4a', sc = len / 9.5;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M(WH)), len / 2, 0.06, 3.2);                                          // white plaster, ground and upper floor
    // ground-floor bays (scaled to len): [kind, width]
    const bays = [['pier', 0.35], ['win', 1.0], ['pier', 0.4], ['door', 1.1], ['pier', 0.4], ['wide', 2.9], ['pier', 0.55], ['dark', 1.6]].map(([k, w]) => [k, w * sc]);
    let u = 0.15;
    bays.forEach(([k, w]) => {
      const cx = u + w / 2;
      if (k === 'pier') put(new THREE.Mesh(new THREE.BoxGeometry(w, 3.0, 0.3), M(WH)), cx, 0.2, 1.5);
      else if (k === 'dark') { put(new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, 0.08), M('#16181b')), cx, 0.5, 1.3); put(new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.12, 0.6), M('#6c6c6a')), cx, 0.4, 0.06); }
      else {
        const h = k === 'door' ? 2.4 : 2.2, t = canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, k === 'door' ? '#e9e8e4' : '#2a2d30'); const gr = g.createLinearGradient(0, h - 0.1, 0, 0.1); gr.addColorStop(0, '#d8d4cb'); gr.addColorStop(1, '#59554e'); R(g, 0.06, 0.06, w - 0.06, h - 0.06, gr);
          if (k !== 'door') { for (let i = 0; i < Math.max(2, Math.round(w / 0.55)); i++) { const x = 0.15 + i * (w - 0.3) / Math.max(2, Math.round(w / 0.55)); R(g, x, 0.5, x + 0.3, 0.95, '#2b2d2f'); R(g, x + 0.03, 1.05, x + 0.27, 1.45, '#15171a'); R(g, x + 0.06, 1.6, x + 0.22, 1.85, '#b8b9ba'); } R(g, 0.06, 0.06, w - 0.06, 0.45, '#8d7456'); }
          else { R(g, w * 0.3, 0.9, w * 0.7, 1.5, '#f6f6f2'); R(g, w * 0.3 + 0.03, 0.93, w * 0.7 - 0.03, 1.47, '#d9d9d3'); }
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.7, 0.1); g.lineTo(0.2, h - 0.1); g.lineTo(0.1, h - 0.1); g.fill(); });
        put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t })), cx, 0.18, k === 'door' ? 1.4 : 1.35);
      }
      u += w;
    });
    const bw = 6.0 * sc, bsp = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.62, 0.18), M('#e9edef')); put(bsp, 0.15 + bw / 2, 0.22, 3.15); bsp.rotation.order = 'YXZ'; bsp.rotation.x = -0.12;   // slanted white sign band
    const bl = canvasTex(THREE, bw, 0.62, 100, (g) => { R(g, 0, 0, bw, 0.62, '#eef0f1'); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = NV; g.font = 'bold 0.34px Arial, sans-serif'; g.fillText('Caffista', bw * 0.18, -0.31); g.fillStyle = OR; g.beginPath(); g.arc(bw * 0.18 + 0.34, -0.17, 0.035, 0, 7); g.fill(); g.beginPath(); g.arc(bw * 0.18 + 0.51, -0.33, 0.04, 0, 7); g.fill(); g.fillStyle = NV; g.font = 'bold 0.1px Arial'; g.fillText('Kaffeevollautomaten', bw * 0.62, -0.31); g.restore(); });
    const blp = new THREE.Mesh(new THREE.PlaneGeometry(bw, 0.62), new THREE.MeshBasicMaterial({ map: bl })); put(blp, 0.15 + bw / 2, 0.32, 3.14); blp.rotation.order = 'YXZ'; blp.rotation.x = -0.12;
    const hs = canvasTex(THREE, 0.7, 0.35, 100, (g) => { R(g, 0, 0, 0.7, 0.35, '#f4f4f0'); R(g, 0, 0, 0.7, 0.02, '#888'); g.save(); g.scale(1, -1); g.fillStyle = NV; g.font = 'bold 0.15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Caffista', 0.35, -0.18); g.restore(); });
    const hsm = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshBasicMaterial({ map: hs, side: THREE.DoubleSide })); put(hsm, 0.15 + (0.35 + 1.0 + 0.4 + 1.1 + 0.4 + 2.9 + 0.275) * sc, 0.55, 2.7);   // hanging sign
    const fw = 2.3, fh = 1.55, fb = canvasTex(THREE, fw, fh, 80, (g) => { R(g, 0, 0, fw, fh, '#b86a3a'); R(g, 0.05, 0.05, fw - 0.05, fh - 0.05, '#f6f2ea'); g.save(); g.scale(1, -1); g.fillStyle = '#d96a1e'; g.font = 'bold 0.5px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Caffista', fw / 2, -0.5); g.fillStyle = '#33383f'; g.font = '0.14px Arial'; g.fillText('Ihre Fachwerkstatt', fw / 2, -0.98); g.fillText('für Kaffeevollautomaten', fw / 2, -1.2); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: fb })), len - fw / 2 - 0.5, 0.12, 4.7);                 // big upper-wall board
    const ow = 1.1; for (const c of [len * 0.12, len * 0.34]) { put(new THREE.Mesh(new THREE.BoxGeometry(ow, 1.2, 0.08), M('#5b3a2a')), c, 0.12, 4.9); put(new THREE.Mesh(new THREE.BoxGeometry(ow - 0.2, 1.0, 0.1), M('#7f9db5')), c, 0.14, 4.9); }   // brown-framed upper windows
    return grp;
  },
  // City Elsaesser Licht und Wohndesign, Untere Vorstadt 13-15 (Maps photos 11/2022 and an evening shot, viewed only): white upper floors over a mauve-brown ground floor,
  // three big warm-lit display windows full of lamps in dark frames, recessed glazed door with three steps between brown pilasters, black fascia bands
  // "CITY Elsaesser Licht & Wohndesign" with a pink logo, wall lights, a tall orange-red cone lamp sculpture at the entrance, a red double street lamp,
  // a small bistro table with chairs and a potted plant.
  cityelsasser(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const BR = '#8a5f56', sc = len / 11.6;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#f1efe8')), len / 2, 0.06, 3.2);                                   // white plaster, both floors
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.0, 0.1), M(BR)), len / 2, 0.1, 1.5);                                             // mauve-brown ground floor
    const bays = [['pier', 0.4], ['win', 1.4], ['pier', 0.35], ['win', 2.2], ['pier', 0.35], ['door', 1.5], ['pier', 0.35], ['win', 2.6], ['pier', 0.4]].map(([k, w]) => [k, w * sc]);
    const lamps = (g, w, h) => { for (let i = 0; i < Math.max(2, Math.round(w / 0.5)); i++) { const x = 0.25 + i * (w - 0.5) / Math.max(1, Math.round(w / 0.5) - 1), y = 0.8 + ((i * 7) % 5) * 0.2; g.fillStyle = '#fff1c4'; g.beginPath(); g.moveTo(x - 0.16, y + 0.28); g.lineTo(x + 0.16, y + 0.28); g.lineTo(x + 0.08, y); g.lineTo(x - 0.08, y); g.fill(); R(g, x - 0.015, 0.2, x + 0.015, y, '#3a3a3a'); } };
    let u = 0.15;
    bays.forEach(([k, w]) => {
      const cx = u + w / 2;
      if (k === 'pier') put(new THREE.Mesh(new THREE.BoxGeometry(w, 3.0, 0.22), M('#6f4a44')), cx, 0.18, 1.5);
      else if (k === 'win') {
        const h = 1.9, t = canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, '#1f1b1a'); const gr = g.createLinearGradient(0, h - 0.1, 0, 0.1); gr.addColorStop(0, '#ffe2a6'); gr.addColorStop(0.5, '#d89a52'); gr.addColorStop(1, '#6a4524'); R(g, 0.07, 0.07, w - 0.07, h - 0.07, gr); lamps(g, w, h);
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.7, 0.1); g.lineTo(0.3, h - 0.1); g.lineTo(0.1, h - 0.1); g.fill(); });
        put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })), cx, 0.2, 1.45);
        put(new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.07, 0.25), M('#59413d')), cx, 0.28, 0.46);                                // sill
      } else {
        const t = canvasTex(THREE, w, 2.4, 60, (g) => { R(g, 0, 0, w, 2.4, '#26211f'); R(g, 0.1, 0.1, w - 0.1, 2.3, '#caa66a'); R(g, 0.1, 0.1, w - 0.1, 0.9, '#6a4524'); R(g, w / 2 - 0.02, 0.1, w / 2 + 0.02, 2.3, '#26211f'); R(g, 0.1, 1.4, w - 0.1, 1.44, '#26211f'); });
        put(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.4), new THREE.MeshBasicMaterial({ map: t })), cx, 0.4, 1.3);                     // recessed glazed door
        for (let s = 0; s < 3; s++) put(new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.16, 0.3), M('#9b8f88')), cx, 0.6 + s * 0.3, 0.07 + (2 - s) * 0.16);
      }
      u += w;
    });
    const fa = canvasTex(THREE, len - 0.4, 0.55, 80, (g) => { const W = len - 0.4; R(g, 0, 0, W, 0.55, '#16120f'); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'left';
      for (const x of [0.2, W * 0.34, W * 0.7]) { g.fillStyle = '#f2efe8'; g.font = 'bold 0.17px Arial'; g.fillText('CITY', x, -0.2); g.fillStyle = '#e6458a'; g.fillText('Elsässer', x + 0.5, -0.2); g.fillStyle = '#b8b5ae'; g.font = '0.1px Arial'; g.fillText('Licht & Wohndesign', x, -0.42); }
      g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 0.4, 0.55), new THREE.MeshBasicMaterial({ map: fa })), len / 2, 0.28, 2.85);   // black fascia band
    for (const x of [0.15 + 2.15 * sc, 0.15 + 7.0 * sc]) put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), new THREE.MeshBasicMaterial({ color: '#ffd89a' })), x, 0.3, 2.6);   // wall lights
    const pw = len + 1, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#8a847b'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.3); c++) { const v = 122 + ((r * 7 + c * 13) % 5) * 7; R(g, c * 0.3 + (r % 2) * 0.15, r * 0.25, c * 0.3 + (r % 2) * 0.15 + 0.27, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 4) + ',' + (v - 10) + ')'); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbled forecourt
    for (let k = 0; k < 4; k++) { const wx = len * (0.12 + k * 0.255); put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.35, 0.06), M('#fbfaf6')), wx, 0.1, 4.95); put(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.08), M('#2a3440')), wx, 0.12, 4.95); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.09), M('#fbfaf6')), wx, 0.13, 4.95); }   // upper-floor windows
    const du = 0.15 + (0.4 + 1.4 + 0.35 + 2.2 + 0.35 + 0.75) * sc;
    put(new THREE.Mesh(new THREE.ConeGeometry(0.3, 3.8, 14), new THREE.MeshLambertMaterial({ color: '#e8431c', emissive: '#7a1d08' })), du - 1.6, 1.5, 1.9);   // tall orange-red cone lamp
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.6, 8), M('#b3201c')), du + 2.2, 2.6, 1.8);                              // red double street lamp
    for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff0c8' })), du + 2.2 + k * 0.35, 2.6, 3.7);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.04), M('#b3201c')), du + 2.2, 2.6, 3.55);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 12), M('#2a2a2c')), du + 0.9, 2.2, 0.72); put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), M('#2a2a2c')), du + 0.9, 2.2, 0.36);   // bistro table
    for (const a of [0.9, 3.3]) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), M('#222426')), du + 0.9 + Math.cos(a) * 0.6, 2.2 + Math.sin(a) * 0.6, 0.45);
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), M('#2f5a34')), du - 2.4, 1.3, 0.7);                                       // potted plant
    return grp;
  },
  // Ana Nails & Kosmetik, Lange Strasse 5 (Maps photo 10/2024, viewed only): whitewashed old house, arched white-framed glazed door with two open red wooden leaves
  // (round porthole panes) under a curved glass canopy on steel brackets, two white-framed ground windows, upper windows with red shutters, grey cobbled courtyard,
  // pavement sign with a face picture, trimmed hedge on the right, small dark plaque on the wall.
  ananails(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const RD = '#8e1f2a', WH = '#f4f2ec', sc = len / 8;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M(WH)), len / 2, 0.06, 3.2);                                          // whitewashed plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.08), M('#bdb9ae')), len / 2, 0.08, 0.17);                                   // plinth
    const win = (cx, w, h, y, shutters) => {
      put(new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.08), M('#faf9f5')), cx, 0.1, y);
      const t = canvasTex(THREE, w, h, 70, (g) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#9fb6c4'); gr.addColorStop(1, '#5d6e78'); R(g, 0, 0, w, h, gr); R(g, w / 2 - 0.025, 0, w / 2 + 0.025, h, '#faf9f5'); R(g, 0, h * 0.62, w, h * 0.62 + 0.04, '#faf9f5'); R(g, 0, h * 0.3, w, h * 0.3 + 0.03, 'rgba(250,250,245,0.5)'); });
      put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })), cx, 0.15, y);
      put(new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.06, 0.2), M('#cfcbc0')), cx, 0.2, y - h / 2 - 0.12);                          // sill
      if (shutters) for (const k of [-1, 1]) { const sx = cx + k * (w / 2 + 0.3); put(new THREE.Mesh(new THREE.BoxGeometry(0.45, h + 0.1, 0.05), M(RD)), sx, 0.12, y);
        for (let i = 1; i < 7; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.015, 0.06), M('#6c1520')), sx, 0.15, y - h / 2 + i * (h + 0.1) / 7); }
    };
    const wy = 1.55, cxD = len * 0.48;
    win(len * 0.14, 0.95 * sc + 0.1, 1.4, wy, false);                                                                                    // ground windows
    win(len * 0.83, 1.5 * sc, 1.45, wy, false);
    const uy = 4.55; for (const c of [0.125, 0.375, 0.625, 0.875]) win(len * c, 0.85, 1.25, uy, true);                                        // upper windows with red shutters
    const dt = canvasTex(THREE, 1.3, 2.5, 70, (g) => { g.fillStyle = '#faf9f5'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.3, 0); g.lineTo(1.3, 1.95); g.arc(0.65, 1.95, 0.65, 0, Math.PI, true); g.closePath(); g.fill(); const gr = g.createLinearGradient(0, 2.3, 0, 0); gr.addColorStop(0, '#d9c9a8'); gr.addColorStop(1, '#8a7b60'); R(g, 0.08, 0.05, 1.22, 2.0, gr); g.fillStyle = gr; g.beginPath(); g.arc(0.65, 1.95, 0.57, Math.PI, 0); g.fill();
      R(g, 0.62, 0.05, 0.68, 2.55, '#faf9f5'); R(g, 0.08, 1.2, 1.22, 1.24, '#faf9f5'); R(g, 0.08, 0.55, 1.22, 0.59, '#faf9f5'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.5), new THREE.MeshBasicMaterial({ map: dt, transparent: true })), cxD, 0.18, 1.3);               // arched glazed door
    for (const k of [-1, 1]) { const lf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.62), M(RD)); put(lf, cxD + k * 0.95, 0.35, 1.2); lf.rotation.y = 0;   // open red leaves
      const po = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 14), M('#e8dfc8')); put(po, cxD + k * 0.95, 0.35, 1.9); po.rotation.z = Math.PI / 2; po.rotation.y = 0; }
    const can = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 1.1), new THREE.MeshLambertMaterial({ color: '#cfdde0', transparent: true, opacity: 0.55 })); put(can, cxD, 0.65, 3.05); can.rotation.order = 'YXZ'; can.rotation.x = 0.12;   // glass canopy
    for (const k of [-1, 1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.1), M('#3b3f44')), cxD + k * 1.15, 0.6, 3.0); put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), M('#3b3f44')), cxD + k * 0.9, 0.2, 2.8); }
    put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.03), M('#26282b')), len * 0.64, 0.1, 1.9);                                    // plaque
    const pw = len + 1.5, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#7e7c78'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.25); c++) { const v = 108 + ((r * 7 + c * 13) % 5) * 7; R(g, c * 0.25 + (r % 2) * 0.12, r * 0.25, c * 0.25 + (r % 2) * 0.12 + 0.22, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbled courtyard
    for (const [x, d, r] of [[len + 0.4, 1.0, 0.75], [len + 0.6, 2.0, 0.7], [len + 0.5, 3.0, 0.6]]) put(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M('#355f33')), x, d, r * 0.9);   // hedge
    const sg = canvasTex(THREE, 0.6, 0.9, 80, (g) => { R(g, 0, 0, 0.6, 0.9, '#2a2a2c'); R(g, 0.04, 0.04, 0.56, 0.86, '#f1ece6'); R(g, 0.2, 0.3, 0.4, 0.62, '#c99a82'); R(g, 0.16, 0.5, 0.44, 0.78, '#3a2a22'); g.fillStyle = '#c94a64'; g.fillRect(0.24, 0.36, 0.12, 0.03); });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshBasicMaterial({ map: sg, side: THREE.DoubleSide })); put(sp, cxD + 2.2 * sc, 1.9, 0.62);   // pavement sign
    return grp;
  },
  // Hörakustik J. u. M. Hundt, Bahnhofstrasse 2 (Maps photo 12/2020, viewed only): white plastered corner house under a red-tile roof, five white-framed curtained upper windows, a long
  // white fascia with blue "HUNDT" + dark "HÖRAKUSTIK" lettering and a red dot, a glazed door up two steps, light display panes at the left and three tall red-and-green shop windows at the
  // right, a blue parking sign on a pole, grey pavement and street.
  hundt(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).hundt = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 12, DK = '#33363a';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#eceae4')), len / 2, 0.06, 3.2);                                      // white plaster
    const rf = new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.5, 1.2), new THREE.MeshLambertMaterial({ color: '#c26a46', emissive: '#4a2012' })); put(rf, len / 2, 0.55, 6.5); rf.rotation.order = 'YXZ'; rf.rotation.x = -0.35;   // red-tile eave
    const gp = (w, h, kind) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, DK);
      if (kind === 'red') { { const rg = g.createLinearGradient(0, h, 0, 0); rg.addColorStop(0, '#8e1a22'); rg.addColorStop(1, '#d4343b'); g.fillStyle = rg; g.fillRect(0.07, 0.07, w - 0.14, h - 0.14); R(g, w / 2 - 0.02, 0.07, w / 2 + 0.02, h - 0.07, DK); } R(g, 0.07, h * 0.62, w - 0.07, h - 0.07, '#d9d6ce'); R(g, w - 0.07 - 0.1, 0.07, w - 0.07, h - 0.07, '#2f8a5a'); }
      else { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#c4ced3'); gr.addColorStop(1, '#6b7a83'); g.fillStyle = gr; g.fillRect(0.07, 0.07, w - 0.14, h - 0.14); if (kind === 'door') { R(g, w / 2 - 0.02, 0.07, w / 2 + 0.02, h, DK); } else { R(g, 0.07, h * 0.5, w - 0.07, h * 0.5 + 0.03, DK); R(g, w / 2 - 0.02, 0.07, w / 2 + 0.02, h * 0.5, DK); } } });
    const lay = [[3.0 * sc, 'light', 0.3 * sc + 1.5 * sc], [1.7 * sc, 'door', 3.5 * sc + 0.85 * sc], [1.7 * sc, 'red', 5.6 * sc + 0.85 * sc], [1.7 * sc, 'red', 7.5 * sc + 0.85 * sc], [1.7 * sc, 'red', 9.4 * sc + 0.85 * sc]];
    for (const [w, k, cx] of lay) put(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.15), new THREE.MeshBasicMaterial({ map: gp(w, 2.15, k) })), cx, 0.2, 1.3 + 0.2);   // shop glazing
    for (let s = 0; s < 2; s++) put(new THREE.Mesh(new THREE.BoxGeometry(2.0 * sc, 0.12, 0.35 + (1 - s) * 0.3), M('#b0aea8')), 4.35 * sc, 0.2 + (1 - s) * 0.15, 0.06 + s * 0.12);   // door steps
    const fa = canvasTex(THREE, len, 0.7, 60, (g) => { R(g, 0, 0, len, 0.7, '#f7f6f2'); R(g, 0, 0, len, 0.06, DK); R(g, 0, 0.64, len, 0.7, '#8a8d90');
      g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#1b4aa8'; g.font = 'bold 0.3px Arial'; g.fillText('HUNDT', 0.6 * sc, -0.33); g.fillStyle = '#c9211b'; g.beginPath(); g.arc(2.15 * sc + 0.3, -0.33, 0.07, 0, 7); g.fill();
      g.fillStyle = '#3a3c40'; g.font = 'bold 0.26px Arial'; g.fillText('HÖRAKUSTIK', 2.9 * sc, -0.33); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.7), new THREE.MeshBasicMaterial({ map: fa })), len / 2, 0.14, 3.15);               // fascia band
    for (const c of [0.12, 0.31, 0.5, 0.69, 0.88]) { const cx = len * c;
      put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.07), M('#f6f5f1')), cx, 0.1, 5.0); put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 0.09), M('#6a7580')), cx, 0.1, 5.0);
      put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.1), M('#efe9dc')), cx - 0.25, 0.12, 5.0); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.1), M('#f6f5f1')), cx, 0.12, 5.0); put(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.2), M('#cfccc4')), cx, 0.16, 4.1); }   // curtained upper windows
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.2), M('#d6d3cb')), len / 2, 0.14, 3.6);                                        // cornice
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), M('#6e7276')), len + 0.4, 1.8, 1.3); put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.04), M('#1f5fb0')), len + 0.4, 1.8, 2.7);   // parking sign
    const pw = len + 1.5, pv = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#8b8a86'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.5); c++) { const v = 130 + ((r * 7 + c * 13) % 5) * 5; g.fillStyle = 'rgb(' + v + ',' + v + ',' + (v - 4) + ')'; g.fillRect(c * 0.5, r * 0.25, 0.47, 0.22); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: pv })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // pavement
    return grp;
  },
  // Hagenlocher Raumausstattung, Ziegelstrasse 13 (Street View 09/2023 + Maps photo 06/2022, viewed only): ochre-cream plastered house, grey-painted ground floor with a dark door with
  // frosted panes at the left, two tall dark-framed display windows with curtain samples, a glazed double door at the right, a white fascia band with navy "GARDINEN  RAUMGESTALTUNG" and
  // "HAGENLOCHER" lettering with a blue edge stripe, a vertical "13 ZIEGELSTRASSE" plate, white-framed upper windows with roller-blind boxes, cobbled pavement.
  // second take of hagenlocher from branch clever-lamarr (not used: the later hagenlocher wins)
  hagenlocherLamarr(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).hagenlocher = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 10, GR = '#8b9096', DK = '#2a2c2f', NV = '#1d3a78';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#dccb92')), len / 2, 0.06, 3.2);                                      // ochre plaster
    const gt = canvasTex(THREE, len, 3.0, 40, (g) => { R(g, 0, 0, len, 3.0, GR); for (let i = 0; i < 260; i++) { const v = 100 + (i * 37 % 24); g.fillStyle = 'rgb(' + v + ',' + (v + 3) + ',' + (v + 8) + ')'; g.fillRect((i * 0.731) % len, (i * 0.377) % 3.0, 0.06, 0.05); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.0), new THREE.MeshLambertMaterial({ map: gt })), len / 2, 0.1, 1.5);               // grey ground floor
    const gl = (w, h, kind) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, DK); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, kind === 'door' ? '#7a8a92' : '#b9c4ca'); gr.addColorStop(1, kind === 'door' ? '#3d474c' : '#6f7e86'); g.fillStyle = gr; g.fillRect(0.07, 0.07, w - 0.14, h - 0.14);
      if (kind === 'win') { for (let i = 0; i < 5; i++) { g.fillStyle = ['#c9b79a', '#8aa0b4', '#e9e1d3', '#7a8f7a', '#b98f87'][i]; g.fillRect(0.15 + i * (w - 0.3) / 5, h * 0.35, (w - 0.3) / 5 - 0.05, h * 0.5); } R(g, 0.07, h * 0.3, w - 0.07, h * 0.3 + 0.03, DK); }
      if (kind === 'door') { R(g, w / 2 - 0.02, 0.07, w / 2 + 0.02, h - 0.07, DK); R(g, 0.07, h * 0.45, w - 0.07, h * 0.45 + 0.03, DK); } });
    const lay = [['dd', 1.3 * sc, 'door', 0.2 * sc + 0.65 * sc], ['w1', 1.7 * sc, 'win', 1.9 * sc + 0.85 * sc], ['w2', 1.7 * sc, 'win', 3.8 * sc + 0.85 * sc], ['rd', 2.4 * sc, 'door', 7.6 * sc + 1.2 * sc]];
    for (const [, w, kind, cx] of lay) put(new THREE.Mesh(new THREE.PlaneGeometry(w, kind === 'win' ? 2.0 : 2.3), new THREE.MeshBasicMaterial({ map: gl(w, kind === 'win' ? 2.0 : 2.3, kind) })), cx, 0.15, kind === 'win' ? 1.6 : 1.25);   // doors and display windows
    put(new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.9, 0.04), M('#e8e6e0')), len * 0.78, 0.14, 1.5);                                  // vertical house number plate
    const hn = canvasTex(THREE, 0.55, 1.9, 60, (g) => { R(g, 0, 0, 0.55, 1.9, '#ece9e3'); g.save(); g.scale(1, -1); g.fillStyle = '#555'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.3px Arial'; g.fillText('13', 0.275, -1.65); g.translate(0.275, -0.85); g.rotate(-Math.PI / 2); g.font = '0.17px Arial'; g.fillText('ZIEGELSTRASSE', 0, 0); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.9), new THREE.MeshBasicMaterial({ map: hn })), len * 0.78, 0.17, 1.5);
    const fa = canvasTex(THREE, len, 0.85, 60, (g) => { R(g, 0, 0, len, 0.85, '#f6f6f3'); R(g, 0, 0, len, 0.06, NV); R(g, 0, 0.79, len, 0.85, NV); g.save(); g.scale(1, -1); g.fillStyle = NV; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.font = 'bold 0.24px Arial'; g.fillText('GARDINEN', 0.4 * sc, -0.42); g.fillText('RAUMGESTALTUNG', 2.8 * sc, -0.42); g.font = 'bold 0.36px Arial'; g.fillText('HAGENLOCHER', 7.0 * sc, -0.42); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.85), new THREE.MeshBasicMaterial({ map: fa })), len / 2, 0.15, 3.45);              // fascia band
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.25), M('#c8c8c4')), len / 2, 0.2, 3.9);                                         // cornice ledge
    for (const c of [0.15, 0.4, 0.65, 0.88]) { const cx = len * c;
      put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.07), M('#f3f1ea')), cx, 0.1, 5.25); put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.09), M('#566470')), cx, 0.1, 5.25); put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.1), M('#f3f1ea')), cx, 0.1, 5.25);
      put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.2), M('#e7e4dc')), cx, 0.18, 6.15); put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.2), M('#b9b6ac')), cx, 0.18, 4.45); }   // upper windows, blind boxes, sills
    const pw = len + 1.5, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#7b6f66'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.22); c++) { const v = 112 + ((r * 7 + c * 13) % 5) * 8; g.fillStyle = 'rgb(' + v + ',' + (v - 14) + ',' + (v - 22) + ')'; g.fillRect(c * 0.22 + (r % 2) * 0.11, r * 0.25, 0.2, 0.23); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // reddish cobbles
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.4, 8), M('#4a3a2c')), len + 0.5, 2.6, 1.2); put(new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), M('#4f7d34')), len + 0.5, 2.6, 3.4);   // street tree at right
    return grp;
  },
  // Restaurant Adria (Balkan Grill Café), Planiestrasse 20 (Street View 04/2022, viewed only): a low flat-roofed dark-anthracite glass pavilion in front of the apartment block,
  // big dark-framed glass panes with menu stickers, a white sign band with a round logo and red "ADRIA" lettering (Balkan Grill · Café · Restaurant), a dark roof edge, a red awning
  // at the end, bistro tables and chairs on the cobbles, a round planter and a bare plane tree.
  adria(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).adria = { x: p[0], z: p[1], nx, nz, len }; }
    const AN = '#2b2d30', dep = 3.0, H = 3.1, sc = len / 8;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#d9d2c4')), len / 2, 0.06, 3.2);                                      // apartment block plaster behind
    for (const c of [0.12, 0.37, 0.63, 0.88]) { put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.07), M('#f1efe9')), len * c, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.09), M('#566470')), len * c, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.5), M('#6b6a66')), len * c, 0.3, 4.4); }   // balcony slabs and windows above
    put(new THREE.Mesh(new THREE.BoxGeometry(len, H, dep), M('#303236')), len / 2, 0.06 + dep / 2, H / 2);                                  // pavilion body
    const gl = (w, h, bars) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, AN); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#34383c'); gr.addColorStop(1, '#7d8e98'); g.fillStyle = gr; g.fillRect(0.08, 0.08, w - 0.16, h - 0.16);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(w * 0.5, 0.1); g.lineTo(w * 0.2, h - 0.1); g.lineTo(0.1, h - 0.1); g.fill();
      for (let i = 1; i < bars; i++) R(g, i * w / bars - 0.03, 0, i * w / bars + 0.03, h, AN);
      for (let i = 0; i < 3; i++) { g.fillStyle = ['#e8d9b8', '#c94430', '#f0f0ea'][i]; g.fillRect(w - 0.55 + i * 0.16 - 0.5, h * 0.25, 0.12, 0.3); } });
    const gW = [2.6 * sc, 2.4 * sc, 2.0 * sc]; let u = 0.2 * sc;
    gW.forEach((w, i) => { put(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.0), new THREE.MeshBasicMaterial({ map: gl(w, 2.0, 2) })), u + w / 2, 0.06 + dep + 0.02, 1.2); u += w + 0.1; });          // front glass panes
    for (const sd of [0, 1]) { const g2 = new THREE.Mesh(new THREE.PlaneGeometry(dep - 0.3, 2.0), new THREE.MeshBasicMaterial({ map: gl(dep - 0.3, 2.0, 2) })); const p = at(sd ? len + 0.02 : -0.02, 0.06 + dep / 2 + D); g2.position.set(p[0], terrH(p[0], p[1]) + 1.2, p[1]); g2.rotation.y = ry + (sd ? Math.PI / 2 : -Math.PI / 2); grp.add(g2); }   // side glass
    const sg = canvasTex(THREE, len, 0.75, 70, (g) => { R(g, 0, 0, len, 0.75, '#f3f0ea'); R(g, 0, 0, len, 0.05, '#2b2d30'); R(g, 0, 0.7, len, 0.75, '#2b2d30');
      g.fillStyle = '#c9211b'; g.beginPath(); g.arc(0.7, 0.375, 0.26, 0, 7); g.fill(); g.fillStyle = '#f3f0ea'; g.beginPath(); g.arc(0.7, 0.375, 0.18, 0, 7); g.fill(); g.fillStyle = '#1b3f8c'; g.beginPath(); g.arc(0.7, 0.375, 0.1, 0, 7); g.fill();
      g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#c9211b'; g.font = 'bold 0.4px Arial'; g.fillText('ADRIA', 1.15, -0.4); g.fillStyle = '#2b2d30'; g.font = 'bold 0.12px Arial';
      g.fillText('BALKAN GRILL  ·  CAFÉ  ·  RESTAURANT', 3.0, -0.4); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.75), new THREE.MeshBasicMaterial({ map: sg })), len / 2, 0.06 + dep + 0.03, 2.75);   // sign band
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.5, 0.2, dep + 0.5), M('#1f2022')), len / 2, 0.06 + dep / 2 + 0.1, H + 0.1);        // flat roof overhang
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.6, 0.4, 0.04), M('#5a5d60')), len / 2, 0.06 + dep * 0.5, H + 0.4);                  // roof unit
    const aw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 1.0), M('#b3221c')); put(aw, len - 1.2, 0.06 + dep + 0.5, 2.55); aw.rotation.order = 'YXZ'; aw.rotation.x = -0.35;   // red awning
    for (let k = 0; k < 3; k++) { const tz2 = 0.9 + k * 1.9 * sc; put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12), M('#2c2c2e')), tz2 + 0.4, dep + 1.3, 0.76); put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 6), M('#2c2c2e')), tz2 + 0.4, dep + 1.3, 0.37);
      for (const a of [0.8, 3.9]) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), M('#222426')), tz2 + 0.4 + Math.cos(a) * 0.75, dep + 1.3 + Math.sin(a) * 0.75, 0.3); }   // bistro tables + chairs
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.0, 8), M('#5a4e44')), len + 2.4, dep + 3.0, 2.0); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshLambertMaterial({ color: '#7d7a4e' })), len + 2.4, dep + 3.0, 4.6);   // bare plane tree
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 0.45, 12), M('#6a6a66')), len + 0.4, dep + 0.8, 0.22); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), M('#c9a02e')), len + 0.4, dep + 0.8, 0.65);   // planter with yellow flowers
    const pw = len + 3, ph = dep + 5, cob = canvasTex(THREE, pw, ph, 40, (g) => { R(g, 0, 0, pw, ph, '#7a7771'); for (let r = 0; r < Math.ceil(ph / 0.22); r++) for (let c = 0; c < Math.ceil(pw / 0.22); c++) { const v = 108 + ((r * 7 + c * 13) % 5) * 7; g.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 8) + ')'; g.fillRect(c * 0.22 + (r % 2) * 0.11, r * 0.22, 0.2, 0.2); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, ph / 2 - 0.2, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbles
    return grp;
  },
  // Oliver Britsch Juwelier & Goldschmiede, Ziegelstrasse 24 (Maps photo 04/2026, viewed only): white plastered house, a long white scalloped awning band with the lettering
  // "Juwelier · Goldschmiede" over the ground floor, a recessed dark glazed door at the left and two dark-framed jewellery display windows, two white scalloped awnings over the upper
  // windows, a round colourful emblem sign on the wall between them, a flag banner pole with pink script, a small round-crowned tree and an A-frame pavement sign on the cobbles.
  // second take of britsch from branch clever-lamarr (not used: the later britsch wins)
  britschLamarr(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).britsch = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 9, DK = '#232427';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#ebe8e2')), len / 2, 0.06, 3.2);                                      // white plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.1), M('#7f7e7b')), len / 2, 0.1, 0.25);                                       // plinth
    const dw = (w, h) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, DK); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#d9c9a5'); gr.addColorStop(1, '#5d5446'); g.fillStyle = gr; g.fillRect(0.08, 0.08, w - 0.16, h - 0.16);
      R(g, 0.08, h * 0.45, w - 0.08, h * 0.45 + 0.04, '#7a6a52'); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#e7c24a' : '#dfe3e6'; g.beginPath(); g.arc(0.3 + i * (w - 0.6) / 5, h * 0.45 + 0.12, 0.07, 0, 7); g.fill(); g.fillStyle = '#c8cdd1'; g.fillRect(0.2 + i * (w - 0.6) / 5, h * 0.2, 0.12, 0.2); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2 * sc, 1.6), new THREE.MeshBasicMaterial({ map: dw(2.2 * sc, 1.6) })), 2.3 * sc + 1.1 * sc, 0.16, 1.4);        // display window 1
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2 * sc, 1.6), new THREE.MeshBasicMaterial({ map: dw(2.2 * sc, 1.6) })), 5.2 * sc + 1.1 * sc, 0.16, 1.4);        // display window 2
    const dr = canvasTex(THREE, 1.2 * sc, 2.3, 60, (g) => { const w = 1.2 * sc; R(g, 0, 0, w, 2.3, DK); const gr = g.createLinearGradient(0, 2.3, 0, 0); gr.addColorStop(0, '#6c6a66'); gr.addColorStop(1, '#2c2e32'); g.fillStyle = gr; g.fillRect(0.08, 0.08, w - 0.16, 2.14); R(g, 0.08, 0.9, w - 0.08, 0.95, DK); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.2 * sc, 2.3), new THREE.MeshBasicMaterial({ map: dr })), 0.7 * sc + 0.6 * sc, 0.3, 1.2);                         // recessed door
    const ab = canvasTex(THREE, len - 0.6, 0.75, 55, (g) => { const w = len - 0.6; R(g, 0, 0.12, w, 0.75, '#f4f3ef'); g.fillStyle = '#f4f3ef'; for (let i = 0; i < Math.round(w / 0.3); i++) { g.beginPath(); g.arc(0.15 + i * 0.3, 0.12, 0.15, 0, Math.PI); g.fill(); } R(g, 0, 0.7, w, 0.75, '#b8b5ac');
      g.save(); g.scale(1, -1); g.fillStyle = '#3a3a3e'; g.font = 'italic 0.28px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Juwelier · Goldschmiede', w * 0.62, -0.46); g.restore(); });
    const am = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.6, 0.75), new THREE.MeshLambertMaterial({ map: ab, transparent: true, side: THREE.DoubleSide })); put(am, len / 2, 0.45, 3.2); am.rotation.order = 'YXZ'; am.rotation.x = -0.45;   // fascia awning band
    for (const c of [2.0 * sc, 6.5 * sc]) {
      put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.07), M('#f4f3ef')), c, 0.1, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.09), M('#5a6a78')), c, 0.1, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.1), M('#f4f3ef')), c, 0.1, 5.1);
      const up = canvasTex(THREE, 2.0, 0.9, 50, (g) => { R(g, 0, 0.12, 2.0, 0.9, '#f6f5f1'); g.fillStyle = '#f6f5f1'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(0.125 + i * 0.25, 0.12, 0.125, 0, Math.PI); g.fill(); } for (let i = 1; i < 8; i++) R(g, i * 0.25 - 0.01, 0.12, i * 0.25 + 0.01, 0.9, '#d9d6cd'); });
      const um = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.95), M('#f6f5f1')); put(um, c, 0.5, 5.9); um.rotation.order = 'YXZ'; um.rotation.x = -0.45; const vl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.04), M('#e9e6dd')); put(vl, c, 0.92, 5.58); }                // upper-window awnings
    const em = canvasTex(THREE, 0.9, 0.9, 80, (g) => { g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(0.45, 0.45, 0.44, 0, 7); g.fill(); const cols = ['#e14a5a', '#4a8fd1', '#e6b73a', '#58b06b']; for (let i = 0; i < 4; i++) { g.strokeStyle = cols[i]; g.lineWidth = 0.05; g.beginPath(); g.arc(0.45, 0.45, 0.34, i * 1.57, i * 1.57 + 1.3); g.stroke(); } g.fillStyle = '#444'; g.beginPath(); g.arc(0.45, 0.45, 0.06, 0, 7); g.fill(); });
    for (const sd of [1, -1]) { const eb = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: em, transparent: true })); put(eb, 4.2 * sc, 0.5 + sd * 0.012, 4.7); if (sd < 0) eb.rotation.y += Math.PI; }   // round emblem (double-sided)
    put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), M('#333')), 4.2 * sc, 0.25, 4.7);
    const fl = canvasTex(THREE, 0.8, 1.9, 70, (g) => { R(g, 0, 0, 0.8, 1.9, '#f7f4f4'); g.save(); g.scale(1, -1); g.translate(0.4, -0.95); g.rotate(-Math.PI / 2); g.fillStyle = '#d95a8a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic bold 0.24px "Brush Script MT", cursive'; g.fillText('Oliver Britsch', 0, 0); g.fillStyle = '#777'; g.font = '0.1px Arial'; g.fillText('Juwelier · Goldschmiede', 0, 0.3); g.restore(); });
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 6), M('#8d9195')), len - 0.4, 1.4, 2.4); put(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.9), new THREE.MeshLambertMaterial({ map: fl, side: THREE.DoubleSide })), len - 0.05, 1.4, 3.3);   // flag banner pole
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8), M('#4a3a2c')), 3.2 * sc, 2.4, 1.2); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), M('#4f7d34')), 3.2 * sc, 2.4, 3.0);   // small round tree
    const ap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.05), M('#c6417a')); put(ap, 7.8 * sc, 1.6, 0.6); ap.rotation.order = 'YXZ'; ap.rotation.x = -0.12;     // A-frame sign
    const pw = len + 1.5, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#6f6d68'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.22); c++) { const v = 100 + ((r * 7 + c * 13) % 5) * 7; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 5) + ')'; g.fillRect(c * 0.22 + (r % 2) * 0.11, r * 0.25, 0.2, 0.23); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbles
    return grp;
  },
  // Haarkultur by Klaudija, Böblinger Strasse 13 (Maps photo 06/2022, viewed only): mustard-yellow rough-plaster ground floor on a dark grey plinth under a white plastered upper floor,
  // a white-framed yellow sign board with dark-green script "Haarkultur" above the shop, a big white-framed shop window with stickers and reflections, a glazed door at the right,
  // small upper windows, a rain-gutter downpipe at the corner and a paved pavement with a parked e-scooter.
  haarkultur(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).haarkultur = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 7, WH = '#f1efe9';
    const fr = canvasTex(THREE, len, 6.4, 45, (g) => { R(g, 0, 0, len, 6.4, '#ece8de'); R(g, 0, 0, len, 3.5, '#b9ae44'); const hs = (n) => { const q = Math.sin(n * 12.9898) * 43758.5453; return q - Math.floor(q); }; for (let i = 0; i < 2600; i++) { const x = hs(i) * len, y = hs(i + 7777) * 3.5, v = Math.floor(hs(i + 99) * 40); g.fillStyle = 'rgba(' + (95 + v) + ',' + (90 + v) + ',25,0.22)'; g.fillRect(x, y, 0.05 + hs(i + 5) * 0.05, 0.04 + hs(i + 9) * 0.04); } R(g, 0, 0, len, 0.7, '#59595c'); R(g, 0, 3.5, len, 3.58, '#bdb9ac'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 6.4), new THREE.MeshLambertMaterial({ map: fr })), len / 2, 0.1, 3.2);                       // two-tone facade
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#c7b83e')), len / 2, 0.06, 3.2);
    const win = canvasTex(THREE, 3.4 * sc, 1.7, 60, (g) => { const w = 3.4 * sc; R(g, 0, 0, w, 1.7, WH); const gr = g.createLinearGradient(0, 1.7, 0, 0); gr.addColorStop(0, '#c9d3d8'); gr.addColorStop(1, '#7e949f'); g.fillStyle = gr; g.fillRect(0.1, 0.1, w - 0.2, 1.5); g.fillStyle = 'rgba(40,70,35,0.55)'; g.beginPath(); g.ellipse(w * 0.35, 1.2, 0.5, 0.3, 0, 0, 7); g.fill(); R(g, w * 0.55, 0.9, w * 0.55 + 0.45, 1.3, '#e8cf4a'); R(g, w * 0.12, 0.5, w * 0.12 + 0.3, 0.8, '#e45b6a'); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(0.15, 0.1); g.lineTo(0.9, 0.1); g.lineTo(0.4, 1.6); g.lineTo(0.15, 1.6); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.4 * sc, 1.7), new THREE.MeshBasicMaterial({ map: win })), 0.7 * sc + 1.7 * sc, 0.17, 1.65);   // shop window
    const dr = canvasTex(THREE, 1.2 * sc, 2.3, 60, (g) => { const w = 1.2 * sc; R(g, 0, 0, w, 2.3, WH); const gr = g.createLinearGradient(0, 2.3, 0, 0); gr.addColorStop(0, '#dbe3e6'); gr.addColorStop(1, '#6f8794'); g.fillStyle = gr; g.fillRect(0.1, 0.1, w - 0.2, 2.1); R(g, 0.1, 0.95, w - 0.1, 1.0, WH); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.2 * sc, 2.3), new THREE.MeshBasicMaterial({ map: dr })), 4.5 * sc + 0.6 * sc, 0.19, 1.25);   // glazed door
    const sg = canvasTex(THREE, 3.6 * sc, 0.9, 70, (g) => { const w = 3.6 * sc; R(g, 0, 0, w, 0.9, WH); R(g, 0.05, 0.05, w - 0.05, 0.85, '#e6d94a'); g.save(); g.scale(1, -1); g.fillStyle = '#2f5a38'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic bold 0.52px "Brush Script MT", "Segoe Script", cursive'; g.fillText('Haarkultur', w / 2, -0.47); g.restore(); });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.6 * sc, 0.9), new THREE.MeshBasicMaterial({ map: sg })); put(sm, 0.6 * sc + 1.8 * sc, 0.42, 3.95); sm.rotation.order = 'YXZ'; sm.rotation.x = -0.12;   // sign board
    put(new THREE.Mesh(new THREE.BoxGeometry(3.6 * sc, 0.1, 0.12), M(WH)), 0.6 * sc + 1.8 * sc, 0.3, 3.45);
    for (const c of [1.4 * sc, 5.2 * sc]) { put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 0.07), M(WH)), c, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.2, 0.09), M('#6e8392')), c, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 0.1), M(WH)), c, 0.1, 5.2); }
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.2, 6), M('#7c6b58')), len - 0.12, 0.2, 3.2);                                     // downpipe
    const pw = len + 1.5, pave = canvasTex(THREE, pw, 4, 40, (g) => { R(g, 0, 0, pw, 4, '#9b9a95'); for (let r = 0; r < 14; r++) for (let c = 0; c < Math.ceil(pw / 0.4); c++) { const v = 138 + ((r * 7 + c * 13) % 5) * 5; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'; g.fillRect(c * 0.4 + (r % 2) * 0.2, r * 0.28, 0.38, 0.26); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 4), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.0, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.12), M('#2a2c30')), 2.6 * sc, 1.2, 0.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.04), M('#2a2c30')), 2.9 * sc, 1.2, 0.65); put(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), M('#2a2c30')), 2.9 * sc, 1.2, 1.12);   // e-scooter
    return grp;
  },
  // Roberto Pianu Stylisten, Obere Vorstadt 45 (Maps photos 01/2021, 10/2022, viewed only): modern smooth-plastered corner building (light grey, blue-grey at dusk), a black sign band
  // with white "ROBERTO PIANU / STYLISTEN" and the round RP logo, a big three-pane shop window with a black-and-white hair-art poster and a plant, a white-framed glazed door with a
  // small shelf of products, a black mailbox panel, a round wall lamp, upper windows with blue-white curtains, a black corner blade sign.
  pianu(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).pianu = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 8, BL = '#17181b';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#d9dadd')), len / 2, 0.06, 3.2);                                      // smooth plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.1), M('#8d8f93')), len / 2, 0.1, 0.15);                                       // plinth
    const win = canvasTex(THREE, 4.1 * sc, 2.2, 60, (g) => { const w = 4.1 * sc; R(g, 0, 0, w, 2.2, '#cfd1d3'); R(g, 0.06, 0.06, w - 0.06, 2.14, '#8fa0ad'); const gr = g.createLinearGradient(0, 2.2, 0, 0); gr.addColorStop(0, '#f1efe8'); gr.addColorStop(1, '#c9ccd0'); g.fillStyle = gr; g.fillRect(0.1, 0.1, w - 0.2, 2.0);
      const pw = w / 3; for (let i = 0; i < 3; i++) R(g, i * pw - 0.03, 0.06, i * pw + 0.03, 2.14, '#cfd1d3'); g.fillStyle = '#222'; g.beginPath(); g.ellipse(w / 2, 1.05, 0.5, 0.85, 0, 0, 7); g.fill(); g.fillStyle = '#e8e8e8'; for (let k = -3; k <= 3; k++) { g.beginPath(); g.ellipse(w / 2 + k * 0.12, 1.05, 0.05, 0.8, k * 0.12, 0, 7); g.fill(); }
      g.fillStyle = '#3f7a45'; g.beginPath(); g.ellipse(0.35, 0.65, 0.2, 0.5, 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(0.5, 0.55, 0.15, 0.4, -0.3, 0, 7); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(4.1 * sc, 2.2), new THREE.MeshBasicMaterial({ map: win })), 0.8 * sc + 2.05 * sc, 0.16, 1.65);   // shop window
    const sg = canvasTex(THREE, 4.6 * sc, 0.65, 70, (g) => { const w = 4.6 * sc; R(g, 0, 0, w, 0.65, BL); g.strokeStyle = '#f2f2f2'; g.lineWidth = 0.03; g.beginPath(); g.arc(0.4, 0.33, 0.19, 0, 7); g.stroke(); g.save(); g.scale(1, -1); g.fillStyle = '#f2f2f2'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = 'bold 0.12px Arial'; g.fillText('RP', 0.31, -0.33); const fz = Math.min(0.33, (w - 1.0) / 8.6); g.font = 'bold ' + fz + 'px Arial, sans-serif'; g.fillText('ROBERTO PIANU', 0.8, -0.3); g.font = (fz * 0.28) + 'px Arial'; g.fillText('S T Y L I S T E N', 0.8 + fz * 4.1, -0.54); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(4.6 * sc, 0.65), new THREE.MeshBasicMaterial({ map: sg })), 0.7 * sc + 2.3 * sc, 0.2, 3.4);          // black sign band
    const dr = canvasTex(THREE, 1.4 * sc, 2.4, 60, (g) => { const w = 1.4 * sc; R(g, 0, 0, w, 2.4, '#f1f1ee'); const gr = g.createLinearGradient(0, 2.4, 0, 0); gr.addColorStop(0, '#fff8ea'); gr.addColorStop(1, '#d8cdb5'); g.fillStyle = gr; g.fillRect(0.1, 0.1, w - 0.2, 2.2); g.fillStyle = '#ede7d8'; for (let i = 0; i < 3; i++) g.fillRect(0.25, 0.5 + i * 0.5, w - 0.5, 0.05); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.4 * sc, 2.4), new THREE.MeshBasicMaterial({ map: dr })), 6.0 * sc + 0.7 * sc, 0.18, 1.25);        // glazed door
    put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.05), M(BL)), 5.55 * sc, 0.14, 1.4);                                                   // mailbox panel
    put(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#cfe0ff' })), 5.6 * sc, 0.2, 2.5);          // round lamp
    const cw = canvasTex(THREE, 1.9, 1.5, 50, (g) => { R(g, 0, 0, 1.9, 1.5, '#e7e8ea'); R(g, 0.08, 0.08, 1.82, 1.42, '#8fa6bd'); R(g, 0.08, 0.08, 0.5, 1.42, '#f1ecee'); R(g, 1.4, 0.08, 1.82, 1.42, '#f1ecee'); for (let i = 0; i < 3; i++) R(g, 0.62 + i * 0.26, 0.08, 0.74 + i * 0.26, 1.42, '#5f87c4'); R(g, 0.94, 0.08, 0.98, 1.42, '#e7e8ea'); });
    for (const c of [2.75 * sc, 6.6 * sc]) put(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), new THREE.MeshBasicMaterial({ map: cw })), c, 0.16, 5.0);   // upper windows with curtains
    const bs = canvasTex(THREE, 0.9, 0.5, 100, (g) => { R(g, 0, 0, 0.9, 0.5, BL); g.save(); g.scale(1, -1); g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.12px Arial'; g.fillText('ROBERTO PIANU', 0.45, -0.28); g.restore(); });
    for (const sd of [1, -1]) { const bm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ map: bs })); put(bm, 0.25 * sc, 0.5 + sd * 0.01, 3.4); bm.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; }
    const pw = len + 1.5, pave = canvasTex(THREE, pw, 4, 40, (g) => { R(g, 0, 0, pw, 4, '#9b9a95'); for (let r = 0; r < 14; r++) for (let c = 0; c < Math.ceil(pw / 0.45); c++) { const v = 140 + ((r * 7 + c * 13) % 5) * 5; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'; g.fillRect(c * 0.45 + (r % 2) * 0.22, r * 0.28, 0.43, 0.26); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 4), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.0, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    return grp;
  },
  // Piano Hölzle, Bahnhofstrasse 43 (Maps photos 09/2018 + 07/2020, viewed only): red clinker-brick former factory with dark-framed tall windows, a cream stone band between the floors,
  // arched upper windows with cream surrounds, a dark corner entrance door with a small canopy, a tall vertical grey blade sign "PIANO HÖLZLE" with a "WiPlus GmbH Steuerberatung"
  // board above it, and a free-standing black totem pylon with piano keys and white lettering at the pavement edge.
  piano(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).piano = { x: p[0], z: p[1], nx, nz, len }; }
    const H = 7.4, DK = '#26272b', CR = '#d9cdb0';
    const nW = Math.max(3, Math.round(len / 2.2)), cw = len / nW;
    const fr = canvasTex(THREE, len, H, 50, (g) => {
      R(g, 0, 0, len, H, '#a24a2c');
      for (let r = 0; r < Math.ceil(H / 0.1); r++) { g.fillStyle = 'rgba(70,30,18,0.35)'; g.fillRect(0, r * 0.1, len, 0.012); for (let c = 0; c < Math.ceil(len / 0.24); c++) { g.fillStyle = 'rgba(' + (r * 5 + c * 11) % 30 + ',0,0,0.10)'; g.fillRect(c * 0.24 + (r % 2) * 0.12, r * 0.1, 0.22, 0.09); } }
      R(g, 0, 0, len, 0.4, '#7e7a74'); R(g, 0, 3.45, len, 3.75, CR); R(g, 0, H - 0.3, len, H, CR);
      for (let i = 0; i < nW; i++) {
        const x0 = i * cw + cw * 0.17, x1 = (i + 1) * cw - cw * 0.17;
        R(g, x0 - 0.08, 0.75, x1 + 0.08, 3.2, CR); R(g, x0, 0.85, x1, 3.1, DK); R(g, x0 + 0.06, 0.95, (x0 + x1) / 2 - 0.03, 3.0, '#4d6477'); R(g, (x0 + x1) / 2 + 0.03, 0.95, x1 - 0.06, 3.0, '#4d6477'); R(g, x0, 2.1, x1, 2.16, DK);
        R(g, x0 - 0.08, 3.9, x1 + 0.08, 6.5, CR); g.fillStyle = DK; g.beginPath(); g.moveTo(x0, 4.0); g.lineTo(x0, 5.7); g.arc((x0 + x1) / 2, 5.7, (x1 - x0) / 2, Math.PI, 0, true); g.lineTo(x1, 4.0); g.fill();
        g.fillStyle = '#5a7387'; g.beginPath(); g.moveTo(x0 + 0.06, 4.06); g.lineTo(x0 + 0.06, 5.7); g.arc((x0 + x1) / 2, 5.7, (x1 - x0) / 2 - 0.06, Math.PI, 0, true); g.lineTo(x1 - 0.06, 4.06); g.fill(); R(g, (x0 + x1) / 2 - 0.025, 4.0, (x0 + x1) / 2 + 0.025, 6.3, DK); R(g, x0, 4.85, x1, 4.9, DK);
      }
    });
    put(new THREE.Mesh(new THREE.BoxGeometry(len, H, 0.06), M('#a24a2c')), len / 2, 0.06, H / 2);                                      // backing slab
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: fr })), len / 2, 0.1, H / 2);              // brick front with windows
    const dr = canvasTex(THREE, 1.3, 2.6, 60, (g) => { R(g, 0, 0, 1.3, 2.6, DK); R(g, 0.08, 0.08, 0.62, 2.0, '#35505f'); R(g, 0.68, 0.08, 1.22, 2.0, '#35505f'); R(g, 0.08, 2.1, 1.22, 2.5, '#35505f'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6), new THREE.MeshBasicMaterial({ map: dr })), cw * 0.5, 0.16, 1.4);             // entrance door (over first bay)
    put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.6), M('#e0d5ba')), cw * 0.5, 0.4, 2.95);                                     // small canopy
    const bs = canvasTex(THREE, 0.5, 3.6, 80, (g) => { R(g, 0, 2.5, 0.5, 3.6, '#f1f1ee'); R(g, 0, 0, 0.5, 2.45, '#8b8e91'); g.save(); g.scale(1, -1); g.translate(0.27, -1.2); g.rotate(-Math.PI / 2); g.fillStyle = '#1f1f1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.26px Arial, sans-serif'; g.fillText('PIANO HÖLZLE', 0, 0); g.restore();
      g.save(); g.scale(1, -1); g.translate(0.27, -3.05); g.rotate(-Math.PI / 2); g.fillStyle = '#444'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '0.17px Arial, sans-serif'; g.fillText('WiPlus GmbH · Steuerberatung', 0, 0); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.6), new THREE.MeshBasicMaterial({ map: bs })), cw * 1.0 + 0.1, 0.2, 5.0);        // vertical blade-look sign on the wall
    const tt = canvasTex(THREE, 0.6, 3.3, 70, (g) => { R(g, 0, 0, 0.6, 3.3, '#202124'); for (let i = 0; i < 6; i++) { R(g, 0.06 + i * 0.08, 2.55, 0.06 + i * 0.08 + 0.065, 3.25, '#f1f1ee'); if (i % 3 !== 2) R(g, 0.06 + i * 0.08 + 0.05, 2.9, 0.06 + i * 0.08 + 0.095, 3.25, '#111'); }
      g.save(); g.scale(1, -1); g.translate(0.34, -1.3); g.rotate(-Math.PI / 2); g.fillStyle = '#f4f4f0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.28px Arial, sans-serif'; g.fillText('PIANO HÖLZLE', 0, 0); g.restore(); });
    for (const sd of [1, -1]) { const tm = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 3.3), new THREE.MeshBasicMaterial({ map: tt })); put(tm, len - 1.1, 2.0 + sd * 0.11, 1.8); if (sd < 0) tm.rotation.y += Math.PI; }
    put(new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.3, 0.2), M('#202124')), len - 1.1, 2.0, 1.8);                                      // totem body
    const pw = len + 2, pave = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#8f8d88'); for (let r = 0; r < 18; r++) for (let c = 0; c < Math.ceil(pw / 0.5); c++) { const v = 128 + ((r * 7 + c * 13) % 5) * 5; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'; g.fillRect(c * 0.5 + (r % 2) * 0.25, r * 0.28, 0.48, 0.26); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.5, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    return grp;
  },
  // Palast Kebap, Mercedesstrasse 9 (Maps photo 10/2018, viewed only): white plaster ground floor under a sloping green copper-look skirt roof, a long dark-red illuminated sign
  // band "PALAST KEBAB" in gold letters with a doner-kebab emblem at each end, a row of lit menu photo boards below it, a glazed centre door between two big windows with white
  // frames and warm interior light, a blue closed parasol and a green parasol with a planter on the paving.
  palast(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).palast = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 8, RD = '#8d1d1d';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#efece4')), len / 2, 0.06, 3.2);                                      // white plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, 0.1), M('#8b8a86')), len / 2, 0.1, 0.22);                                      // plinth
    const rt = canvasTex(THREE, len, 1.6, 40, (g) => { R(g, 0, 0, len, 1.6, '#4f6e5c'); for (let i = 0; i < Math.round(len / 0.5); i++) R(g, i * 0.5, 0, i * 0.5 + 0.04, 1.6, '#3b5546'); R(g, 0, 1.55, len, 1.6, '#2e4337'); });
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.6), new THREE.MeshLambertMaterial({ map: rt, side: THREE.DoubleSide })); put(rm, len / 2, 0.55, 4.55); rm.rotation.order = 'YXZ'; rm.rotation.x = 0.5;   // sloping green roof
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.2), M('#2e4337')), len / 2, 0.15, 3.82);                                     // roof eave
    const sb = canvasTex(THREE, len - 2.0, 0.6, 70, (g) => { const w = len - 2.0; R(g, 0, 0, w, 0.6, RD); R(g, 0, 0, w, 0.03, '#e8c35a'); R(g, 0, 0.57, w, 0.6, '#e8c35a'); g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold italic 0.38px Georgia, serif'; g.lineWidth = 0.03; g.strokeStyle = '#4a0a0a'; g.strokeText('PALAST KEBAB', w / 2, -0.31); g.fillStyle = '#f2cf63'; g.fillText('PALAST KEBAB', w / 2, -0.31); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 2.0, 0.6), new THREE.MeshBasicMaterial({ map: sb })), len / 2, 0.2, 3.35);       // sign band
    for (const x of [0.55, len - 0.55]) { put(new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.0, 10), new THREE.MeshBasicMaterial({ color: '#d9822b' })), x, 0.3, 3.4); put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.08), new THREE.MeshBasicMaterial({ color: RD })), x, 0.16, 3.4); }
    const mb = canvasTex(THREE, len - 1.4, 0.7, 60, (g) => { const w = len - 1.4; R(g, 0, 0, w, 0.7, '#2b2220'); for (let i = 0; i < Math.round((w - 0.1) / 0.5); i++) { const x = 0.08 + i * 0.5; R(g, x, 0.05, x + 0.42, 0.65, '#f3ead8'); g.fillStyle = ['#c0432a', '#d9a23a', '#6e8a3a', '#a8672f'][i % 4]; g.beginPath(); g.arc(x + 0.21, 0.35, 0.15, 0, 7); g.fill(); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 1.4, 0.7), new THREE.MeshBasicMaterial({ map: mb })), len / 2, 0.16, 2.75);        // menu photo boards
    const wn = (w) => canvasTex(THREE, w, 1.7, 60, (g) => { R(g, 0, 0, w, 1.7, '#e9e6de'); const gr = g.createLinearGradient(0, 1.7, 0, 0); gr.addColorStop(0, '#f3dcae'); gr.addColorStop(1, '#a97a46'); g.fillStyle = gr; g.fillRect(0.07, 0.07, w - 0.14, 1.56); R(g, w / 2 - 0.025, 0.07, w / 2 + 0.025, 1.63, '#e9e6de'); R(g, 0.07, 0.4, w - 0.07, 0.43, 'rgba(60,40,25,0.5)'); g.fillStyle = 'rgba(60,40,25,0.55)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0.35 + i * (w - 0.7) / 3, 0.62, 0.12, 0, 7); g.fill(); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.4 * sc, 1.7), new THREE.MeshBasicMaterial({ map: wn(2.4 * sc) })), 0.4 + 1.2 * sc, 0.16, 1.2);       // left window
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.4 * sc, 1.7), new THREE.MeshBasicMaterial({ map: wn(2.4 * sc) })), len - 0.4 - 1.2 * sc, 0.16, 1.2);  // right window
    const dr = canvasTex(THREE, 1.5 * sc, 2.2, 60, (g) => { const w = 1.5 * sc; R(g, 0, 0, w, 2.2, '#e9e6de'); const gr = g.createLinearGradient(0, 2.2, 0, 0); gr.addColorStop(0, '#f8e9c4'); gr.addColorStop(1, '#b98a52'); g.fillStyle = gr; g.fillRect(0.07, 0.07, w - 0.14, 2.06); R(g, w / 2 - 0.03, 0.07, w / 2 + 0.03, 2.13, '#e9e6de'); R(g, 0.07, 0.9, w - 0.07, 0.93, '#e9e6de'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.5 * sc, 2.2), new THREE.MeshBasicMaterial({ map: dr })), len / 2, 0.2, 1.1);              // glazed door
    for (const [x, d, c] of [[0.8, 2.4, '#2c4a9a'], [len - 0.7, 2.2, '#2f7a4b']]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), M('#444')), x, d, 1.3); put(new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.6, 8), M(c)), x, d, 1.7); }   // closed parasols
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.5, 10), M('#6a5a4a')), len * 0.28, 1.2, 0.4); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), M('#4f8a3a')), len * 0.28, 1.2, 0.9);     // planter
    const pw = len + 1.5, pave = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#a4a29c'); for (let r = 0; r < 18; r++) for (let c = 0; c < Math.ceil(pw / 0.4); c++) { const v = 150 + ((r * 7 + c * 13) % 5) * 5; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'; g.fillRect(c * 0.4 + (r % 2) * 0.2, r * 0.28, 0.38, 0.26); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.5, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    return grp;
  },
  // Spitalscheune, Hintere Gasse 35 (Maps photos 03/2022, viewed only): half-timbered old-town house, white plaster between dark-brown beams with diagonal braces, upper windows
  // with white frames and green shutters, a stone plinth, a green double barn door with a wagon-wheel emblem under a big diagonal wooden strut, a small red-tiled sign roof with
  // the glowing blue "SPITAL SCHEUNE" board, beer enamel plaques, an iron-bracket blade sign "Spital Scheune", gravel lane.
  spital(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).spital = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 8, BM = '#4a3022', GR = '#5f8a4c';
    const fr = canvasTex(THREE, len, 6.4, 50, (g) => {
      R(g, 0, 0, len, 6.4, '#eee8da');
      for (let r = 0; r < 14; r++) for (let c = 0; c < Math.ceil(len / 0.5); c++) { g.fillStyle = 'rgba(120,100,70,' + (0.03 + ((r * 3 + c * 7) % 5) * 0.012) + ')'; g.fillRect(c * 0.5, 3.4 + r * 0.2, 0.5, 0.2); }
      R(g, 0, 0, len, 0.5, '#8c8478'); for (let i = 0; i < 10; i++) R(g, 0, 0.05 + i * 0.05, len, 0.052 + i * 0.05, 'rgba(60,55,48,0.18)');
      R(g, 0, 0, 2.3 * sc, 3.4, '#8c8478'); for (let r = 0; r < 12; r++) for (let c = 0; c < 6; c++) { const v = 128 + ((r * 5 + c * 9) % 6) * 7; g.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 12) + ')'; g.fillRect(0.02 + c * 0.4 + (r % 2) * 0.2, r * 0.28 + 0.02, 0.38, 0.26); }
      R(g, 0, 3.3, len, 3.5, BM); R(g, 0, 6.1, len, 6.35, BM); R(g, 0, 0, 0.22, 6.4, BM); R(g, len - 0.22, 0, len, 6.4, BM);
      R(g, 5.4 * sc, 0.5, len, 3.3, '#5a3d28'); for (let i = 0; i < Math.round((len - 5.4 * sc) / 0.22); i++) R(g, 5.4 * sc + i * 0.22, 0.5, 5.4 * sc + i * 0.22 + 0.02, 3.3, 'rgba(25,15,8,0.6)'); for (const x of [2.3 * sc, 5.4 * sc]) R(g, x - 0.1, 0, x + 0.1, 6.4, BM);
      for (const x of [1.3, 2.9, 4.5, 6.1].map((v) => v * sc)) R(g, x - 0.1, 3.4, x + 0.1, 6.1, BM);
      g.strokeStyle = BM; g.lineWidth = 0.17; for (const [x0, y0, x1, y1] of [[0.2, 3.5, 1.2, 4.9], [1.4, 6.0, 2.2, 4.9], [5.5, 4.9, 6.2, 6.0], [6.4, 3.5, 7.3, 4.8]]) { g.beginPath(); g.moveTo(x0 * sc, y0); g.lineTo(x1 * sc, y1); g.stroke(); }
      for (const x of [0.9, 3.6, 4.9, 7.2].map((v) => v * sc)) { }
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 6.4), new THREE.MeshLambertMaterial({ map: fr })), len / 2, 0.14, 3.2);          // timber-frame front
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#e4ddcd')), len / 2, 0.06, 3.2);                                      // backing slab
    const door = canvasTex(THREE, 2.6 * sc, 2.5, 60, (g) => { const w = 2.6 * sc; R(g, 0, 0, w, 2.5, '#3d2a1c'); R(g, 0.1, 0, w - 0.1, 2.4, GR); R(g, w / 2 - 0.03, 0, w / 2 + 0.03, 2.4, '#2c4a26'); for (let i = 0; i < 8; i++) R(g, 0.1 + i * (w - 0.2) / 8, 0, 0.12 + i * (w - 0.2) / 8, 2.4, 'rgba(30,60,25,0.55)');
      for (const cx of [w * 0.25, w * 0.75]) { g.strokeStyle = '#7a5a36'; g.lineWidth = 0.05; g.beginPath(); g.arc(cx, 1.55, 0.36, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, 1.55, 0.06, 0, 7); g.stroke(); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx, 1.55); g.lineTo(cx + Math.cos(k * 0.785) * 0.36, 1.55 + Math.sin(k * 0.785) * 0.36); g.moveTo(cx, 1.55); g.lineTo(cx - Math.cos(k * 0.785) * 0.36, 1.55 - Math.sin(k * 0.785) * 0.36); g.stroke(); } } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.6 * sc, 2.5), new THREE.MeshBasicMaterial({ map: door })), 2.8 * sc + 1.3 * sc, 0.2, 1.25);   // green barn door
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.3, 0.16), M('#6b4a30')); put(st, 5.7 * sc, 0.36, 2.1); st.rotation.order = 'YXZ'; st.rotation.z = -0.62;      // diagonal strut
    const rf = new THREE.Mesh(new THREE.BoxGeometry(2.1 * sc, 0.1, 0.55), M('#8c3a2a')); put(rf, 4.1 * sc, 0.45, 3.25); rf.rotation.order = 'YXZ'; rf.rotation.x = 0.35;       // small tiled roof
    const sg = canvasTex(THREE, 2.0 * sc, 0.5, 80, (g) => { const w = 2.0 * sc; R(g, 0, 0, w, 0.5, '#bfe9ff'); R(g, 0, 0, w, 0.04, '#5aa8d8'); R(g, 0, 0.46, w, 0.5, '#5aa8d8'); g.save(); g.scale(1, -1); g.fillStyle = '#17508a'; g.font = 'bold 0.19px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SPITAL SCHEUNE', w / 2, -0.26); g.restore(); });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.0 * sc, 0.5), new THREE.MeshBasicMaterial({ map: sg })); put(sm, 4.1 * sc, 0.72, 3.0); sm.rotation.order = 'YXZ'; sm.rotation.x = -0.25;   // glowing blue board
    put(new THREE.Mesh(new THREE.BoxGeometry(2.0 * sc, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#7fd0ff' })), 4.1 * sc, 0.76, 3.28);
    for (const [x, y, c] of [[3.0 * sc, 2.5, '#e9e9e4'], [3.0 * sc, 1.9, '#b8341e'], [5.5 * sc, 2.6, '#d9b44a']]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12), M(c)), x, 0.22, y).rotation.x = Math.PI / 2;     // beer plaques
    const bs = canvasTex(THREE, 0.7, 0.8, 100, (g) => { R(g, 0, 0, 0.7, 0.8, '#3c3d40'); R(g, 0.04, 0.04, 0.66, 0.76, '#e9e6dc'); g.save(); g.scale(1, -1); g.fillStyle = '#222'; g.textAlign = 'center'; g.font = 'bold 0.13px Georgia, serif'; g.fillText('Spital', 0.35, -0.5); g.fillText('Scheune', 0.35, -0.34); g.restore(); });
    for (const sd of [1, -1]) { const bm = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.8), new THREE.MeshBasicMaterial({ map: bs })); put(bm, 7.55 * sc, 0.5 + sd * 0.014, 4.2); bm.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; }
    put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.6), M('#222')), 7.55 * sc, 0.3, 4.7);
    for (const x of [1.3, 2.9, 4.5, 6.1].map((v) => v * sc)) { put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.07), M('#f4f2ec')), x, 0.2, 4.85); put(new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.1, 0.09), M('#73879a')), x, 0.2, 4.85); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.1), M('#f4f2ec')), x, 0.2, 4.85);
      for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.2, 0.05), M(GR)), x + k * 0.66, 0.2, 4.85); }
    const pw = len + 1.5, gv = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#8a8479'); for (let i = 0; i < 700; i++) { const v = 105 + ((i * 37) % 60); g.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 10) + ')'; g.fillRect(((i * 53) % (pw * 100)) / 100, ((i * 29) % 500) / 100, 0.1, 0.07); } });
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: gv })); put(gp, len / 2, 2.5, 0.16); gp.rotation.order = 'YXZ'; gp.rotation.x = -Math.PI / 2;   // gravel
    return grp;
  },
  // Körber Uhren Schmuck Optik, Ziegelstrasse 6 (Maps photo 06/2022, viewed only): shop front clad in grey granite, a long dark-brown overhang with white soffit slats,
  // a big display window (green plants reflecting), a recessed glazed door with a stone step, a white-grey "KÖRBER UHREN·SCHMUCK·OPTIK" blade sign on a bracket,
  // a white board "Augenoptik · Kontaktlinsen" under the overhang, a dark vent grille in the plinth, white upper windows, cobbled lane.
  koerber(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).koerber = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 8, BR = '#4a3426';
    const gran = canvasTex(THREE, len, 4, 50, (g) => { R(g, 0, 0, len, 4, '#7c7a75'); for (let r = 0; r < 14; r++) for (let c = 0; c < Math.ceil(len / 0.6); c++) { const v = 108 + ((r * 5 + c * 11) % 7) * 6; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'; g.fillRect(c * 0.6 + (r % 2) * 0.3, r * 0.3, 0.58, 0.28); } });
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#e4dfd5')), len / 2, 0.06, 3.2);                                      // plaster upper floors
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.5, 0.12), new THREE.MeshLambertMaterial({ map: gran })), len / 2, 0.12, 1.75);   // granite ground floor
    const oh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.8), M(BR)); put(oh, len / 2, 0.45, 3.65);                             // dark overhang
    const so = canvasTex(THREE, len, 0.8, 40, (g) => { R(g, 0, 0, len, 0.8, '#ece6da'); for (let i = 0; i < Math.round(len / 0.25); i++) R(g, i * 0.25, 0, i * 0.25 + 0.04, 0.8, '#b6ac98'); });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.8), new THREE.MeshLambertMaterial({ map: so })); put(sm, len / 2, 0.45, 3.46); sm.rotation.order = 'YXZ'; sm.rotation.x = Math.PI / 2;   // soffit slats
    const win = canvasTex(THREE, 4.2 * sc, 1.9, 60, (g) => { const w = 4.2 * sc, h = 1.9; R(g, 0, 0, w, h, '#2e2a26'); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#d9d3c4'); gr.addColorStop(0.5, '#a9b79f'); gr.addColorStop(1, '#6e8a6a'); g.fillStyle = gr; g.fillRect(0.08, 0.08, w - 0.16, h - 0.16);
      R(g, 0.08, 0.55, w - 0.08, 0.6, '#f3f0e8'); for (let i = 0; i < 9; i++) { g.fillStyle = '#2b2b2b'; g.fillRect(0.3 + i * 0.4, 0.62, 0.22, 0.06); } for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#e6c349' : '#d4d4d4'; g.beginPath(); g.arc(0.5 + i * 0.6, 1.1, 0.12, 0, 7); g.fill(); }
      for (let i = 0; i < 7; i++) { const cx = 0.45 + i * (w - 0.9) / 6; g.fillStyle = '#1e1e1e'; g.beginPath(); g.arc(cx, 1.55, 0.17, 0, 7); g.fill(); g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(cx, 1.55, 0.14, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 0.015; g.beginPath(); g.moveTo(cx, 1.55); g.lineTo(cx, 1.46); g.moveTo(cx, 1.55); g.lineTo(cx + 0.07, 1.58); g.stroke(); } for (let i = 0; i < 5; i++) { const cx = 0.7 + i * (w - 1.4) / 4; g.strokeStyle = '#2a2a2a'; g.lineWidth = 0.03; g.beginPath(); g.arc(cx - 0.12, 0.85, 0.09, 0, 7); g.arc(cx + 0.12, 0.85, 0.09, 0, 7); g.stroke(); } g.fillStyle = '#e8b83a'; g.beginPath(); g.arc(w * 0.78, 1.3, 0.18, 0, 7); g.fill(); g.fillStyle = '#c63d4a'; g.beginPath(); g.arc(w * 0.9, 1.45, 0.14, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.9, 0.1); g.lineTo(0.5, h - 0.1); g.lineTo(0.1, h - 0.1); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(4.2 * sc, 1.9), new THREE.MeshBasicMaterial({ map: win })), 3.6 * sc + 2.1 * sc, 0.19, 1.55);                        // display window
    const dr = canvasTex(THREE, 1.1 * sc, 2.3, 60, (g) => { const w = 1.1 * sc; R(g, 0, 0, w, 2.3, '#3a2b20'); const gr = g.createLinearGradient(0, 2.3, 0, 0); gr.addColorStop(0, '#f0e6cc'); gr.addColorStop(1, '#8a7b60'); g.fillStyle = gr; g.fillRect(0.09, 0.2, w - 0.18, 1.9); R(g, w / 2 - 0.02, 0.2, w / 2 + 0.02, 2.1, '#3a2b20'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.1 * sc, 2.3), new THREE.MeshBasicMaterial({ map: dr })), 1.5 * sc + 0.55 * sc, 0.3, 1.2);                                  // recessed door
    put(new THREE.Mesh(new THREE.BoxGeometry(1.4 * sc, 0.12, 0.5), M('#8a8984')), 1.5 * sc + 0.55 * sc, 0.45, 0.08);                                                    // stone step
    put(new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.3, 0.18), M('#5e5c58')), 1.3 * sc, 0.2, 1.65);                                                                      // jamb
    const fb = canvasTex(THREE, 3.4 * sc, 0.5, 80, (g) => { const w = 3.4 * sc; R(g, 0, 0, w, 0.5, '#f4f2ec'); R(g, 0, 0, w, 0.03, '#9a968c'); g.save(); g.scale(1, -1); g.fillStyle = '#1f1f1f'; g.font = 'italic 0.26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Augenoptik · Kontaktlinsen', w / 2, -0.26); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.4 * sc, 0.5), new THREE.MeshBasicMaterial({ map: fb })), 3.7 * sc + 1.7 * sc, 0.2, 3.15);                                 // fascia board
    const bs = canvasTex(THREE, 1.3, 0.8, 100, (g) => { R(g, 0, 0, 1.3, 0.8, '#ebe8e0'); R(g, 0, 0, 1.3, 0.05, '#8a867c'); R(g, 0, 0.75, 1.3, 0.8, '#8a867c'); g.save(); g.scale(1, -1); g.fillStyle = '#1d1d1d'; g.textAlign = 'center'; g.font = '0.30px Georgia, serif'; g.fillText('KÖRBER', 0.65, -0.46); g.font = '0.11px Georgia, serif'; g.fillText('UHREN · SCHMUCK · OPTIK', 0.65, -0.24); g.restore(); });
    for (const sd of [1, -1]) { const bm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), new THREE.MeshBasicMaterial({ map: bs })); put(bm, 7.6 * sc, 0.55 + sd * 0.012, 3.0); bm.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; }   // blade sign
    put(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), M('#222')), 7.6 * sc, 0.28, 3.05);                                                                  // bracket
    put(new THREE.Mesh(new THREE.BoxGeometry(1.0 * sc, 0.4, 0.05), M('#2a2826')), 2.2 * sc, 0.2, 0.25);                                                                    // vent grille
    for (const c of [0.2, 0.5, 0.8]) { const wx = len * c; put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.07), M('#f6f4ee')), wx, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.09), M('#6f8392')), wx, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.1), M('#f6f4ee')), wx, 0.1, 5.2); }
    const pw = len + 1.5, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#6f6d68'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.22); c++) { const v = 96 + ((r * 7 + c * 13) % 5) * 7; g.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 5) + ')'; g.fillRect(c * 0.22 + (r % 2) * 0.11, r * 0.25, 0.2, 0.23); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbles
    return grp;
  },
  // 's Café, Turmgasse 7 (Maps photo 12/2025 at night, viewed only): grey-white rough-plaster house on a dark plinth, warm-lit wood-framed windows with white "'sCAFE" lettering
  // and a coffee-cup logo on both sides of a glazed door with a low stone step, a blue-framed white box sign on the wall (cup logo), round wall lamp and spot lamp,
  // upper windows with brown slatted shutters, cobbled lane, small grey bin.
  scafe(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).scafe = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 8, BR = '#3b2a1f';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#d3d0c8')), len / 2, 0.06, 3.2);                                    // grey-white stucco
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.55, 0.1), M('#5d5e60')), len / 2, 0.1, 0.28);                                      // dark plinth
    const win = (w, h, left) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, BR); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(0.6, '#e8a05a'); gr.addColorStop(1, '#8a4f26'); R(g, 0.08, 0.08, w - 0.08, h - 0.08, gr);
      R(g, w / 2 - 0.03, 0.08, w / 2 + 0.03, h - 0.08, BR); R(g, 0.08, h * 0.78, w - 0.08, h * 0.78 + 0.04, BR);
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(70,40,25,0.55)'; g.beginPath(); g.arc(0.35 + i * (w - 0.7) / 3, 0.55 + (i % 2) * 0.12, 0.13, 0, 7); g.fill(); R(g, 0.25 + i * (w - 0.7) / 3, 0.15, 0.45 + i * (w - 0.7) / 3, 0.45, 'rgba(70,40,25,0.5)'); }
      g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("'sCAFÉ", w * 0.5, -h * 0.62); g.fillStyle = '#2a63b5'; g.beginPath(); g.ellipse(w * 0.5, -h * 0.35, 0.2, 0.09, 0, 0, 7); g.fill(); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.1 * sc, 1.7), new THREE.MeshBasicMaterial({ map: win(2.1 * sc, 1.7) })), 0.4 + 1.05 * sc, 0.16, 1.5);                  // left window
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.3 * sc, 1.7), new THREE.MeshBasicMaterial({ map: win(3.3 * sc, 1.7) })), 4.6 * sc + 1.65 * sc, 0.16, 1.5);               // wide right window
    const dt = canvasTex(THREE, 1.1 * sc, 2.3, 60, (g) => { const w = 1.1 * sc; R(g, 0, 0, w, 2.3, '#2b2220'); const gr = g.createLinearGradient(0, 2.3, 0, 0); gr.addColorStop(0, '#ffe0aa'); gr.addColorStop(1, '#b5702f'); R(g, 0.1, 0.1, w - 0.1, 2.2, gr); for (const y of [0.7, 1.3, 1.9]) R(g, 0.1, y, w - 0.1, y + 0.04, '#2b2220'); R(g, w / 2 - 0.02, 0.1, w / 2 + 0.02, 2.2, '#2b2220'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.1 * sc, 2.3), new THREE.MeshBasicMaterial({ map: dt })), 3.2 * sc + 0.55 * sc, 0.2, 1.25);                              // glazed door
    for (let s = 0; s < 2; s++) put(new THREE.Mesh(new THREE.BoxGeometry(1.8 * sc, 0.14, 0.35), M('#7d7b76')), 3.75 * sc, 0.3 + s * 0.3, 0.07 + (1 - s) * 0.14);   // stone steps
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.14), M('#2f66b3')); put(bx, 0.5, 0.35, 3.5); put(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.16), M('#f4f4f0')), 0.5, 0.37, 3.5);
    const bl = canvasTex(THREE, 0.6, 1.0, 100, (g) => { R(g, 0, 0, 0.6, 1.0, '#f4f4f0'); g.save(); g.scale(1, -1); g.fillStyle = '#2f66b3'; g.font = 'bold 0.14px Arial'; g.textAlign = 'center'; g.fillText("'sCAFÉ", 0.3, -0.55); g.beginPath(); g.ellipse(0.3, -0.35, 0.16, 0.07, 0, 0, 7); g.fill(); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.0), new THREE.MeshBasicMaterial({ map: bl })), 0.5, 0.46, 3.5);                                                      // box sign face
    put(new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3d0' })), 3.0 * sc, 0.3, 2.9);                                      // round wall lamp
    for (const c of [0.25, 0.7]) { const wx = len * c; put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 0.07), M('#5b4a3c')), wx, 0.1, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.09), M('#7e919a')), wx, 0.12, 5.1);
      for (const k of [-1, 1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.3, 0.05), M('#6a4430')), wx + k * 0.72, 0.11, 5.1); for (let i = 1; i < 8; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.012, 0.06), M('#4a2e20')), wx + k * 0.72, 0.14, 4.45 + i * 0.16); } }
    const pw = len + 1.5, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#6f6d68'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.22); c++) { const v = 96 + ((r * 7 + c * 13) % 5) * 7; R(g, c * 0.22 + (r % 2) * 0.11, r * 0.25, c * 0.22 + (r % 2) * 0.11 + 0.2, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbles
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 10), M('#8d8e90')), 5.2 * sc, 0.5, 0.5);                                                                   // bin
    return grp;
  },
  // Piccolo Bar, Wettbachstrasse 3 (Maps photo 06/2022, viewed only): white corner house with a brick-red corner pier, dark-brown framed glass front and glazed door,
  // a long dark red retractable awning, a round "PICCOLO" plaque, a red-white projecting flag sign, black wall lanterns, white upper windows with red frames,
  // paved terrace with big planters of flowers, teal parasols and black bar tables and chairs.
  piccolo(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).piccolo = { x: p[0], z: p[1], nx, nz, len }; }
    const BR = '#a9553f', DK = '#3b2a22', sc = len / 8;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#f3eee6')), len / 2, 0.06, 3.2);                                    // white plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 0.2), M(BR)), len - 0.55, 0.12, 3.2);                                          // brick-red corner pier
    const glass = (w, h, door) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, DK); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#8d7a62'); gr.addColorStop(1, '#2d2620'); R(g, 0.07, 0.07, w - 0.07, h - 0.07, gr);
      R(g, w / 2 - 0.03, 0.07, w / 2 + 0.03, h - 0.07, DK); R(g, 0.07, h * 0.72, w - 0.07, h * 0.72 + 0.05, DK); if (!door) { g.fillStyle = '#c9506a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(0.2 + i * (w - 0.4) / 5, 0.28 + (i % 2) * 0.08, 0.09, 0, 7); g.fill(); } R(g, 0.15, 0.1, w - 0.15, 0.2, '#3f5a35'); }
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.6, 0.1); g.lineTo(0.25, h - 0.1); g.lineTo(0.1, h - 0.1); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.9 * sc, 1.9), new THREE.MeshBasicMaterial({ map: glass(1.9 * sc, 1.9, false) })), 0.3 + 0.95 * sc, 0.16, 1.45);        // left window
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.4 * sc, 2.3), new THREE.MeshBasicMaterial({ map: glass(1.4 * sc, 2.3, true) })), 0.3 + 2.4 * sc + 0.4 + 0.7 * sc, 0.2, 1.25);   // glazed door
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.9 * sc, 1.9), new THREE.MeshBasicMaterial({ map: glass(1.9 * sc, 1.9, false) })), 0.3 + 4.9 * sc + 0.95 * sc, 0.16, 1.45);   // right window
    const aw = canvasTex(THREE, 6.2 * sc, 1.3, 40, (g) => { R(g, 0, 0, 6.2 * sc, 1.3, '#7e2a2e'); for (let i = 0; i < Math.round(6.2 * sc / 0.35); i++) R(g, i * 0.35, 0, i * 0.35 + 0.03, 1.3, '#6a2226'); R(g, 0, 0, 6.2 * sc, 0.12, '#5e1d22'); });
    const am = new THREE.Mesh(new THREE.PlaneGeometry(6.2 * sc, 1.3), new THREE.MeshLambertMaterial({ map: aw, side: THREE.DoubleSide })); put(am, 0.3 + 3.1 * sc, 0.6, 2.55); am.scale.y = 0.75; am.rotation.order = 'YXZ'; am.rotation.x = -0.3;   // long retractable awning
    const pq = canvasTex(THREE, 0.7, 0.7, 100, (g) => { g.fillStyle = '#d99a9a'; g.beginPath(); g.arc(0.35, 0.35, 0.34, 0, 7); g.fill(); g.fillStyle = '#7e2a2e'; g.beginPath(); g.arc(0.35, 0.35, 0.28, 0, 7); g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#f6e9e0'; g.font = 'bold 0.12px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PICCOLO', 0.35, -0.35); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: pq, transparent: true })), 0.3 + 3.2 * sc, 0.12, 3.35);                        // round plaque
    const fl = canvasTex(THREE, 0.95, 0.5, 100, (g) => { R(g, 0, 0, 0.95, 0.5, '#f1ece6'); R(g, 0, 0, 0.95, 0.04, '#7e2a2e'); R(g, 0, 0.46, 0.95, 0.5, '#7e2a2e'); g.save(); g.scale(1, -1); g.fillStyle = '#7e2a2e'; g.font = 'bold 0.2px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PICCOLO', 0.475, -0.26); g.restore(); });
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.5), new THREE.MeshBasicMaterial({ map: fl, side: THREE.DoubleSide })); put(fm, 0.3 + 5.3 * sc, 0.4, 3.9); fm.rotation.y = Math.PI / 2; { const fm2 = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.5), new THREE.MeshBasicMaterial({ map: fl })); put(fm2, 0.3 + 5.3 * sc, 0.4, 3.9); fm2.rotation.y = -Math.PI / 2; } fm.material.side = THREE.FrontSide; put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.6), M('#2a2a2c')), 0.3 + 5.3 * sc, 0.25, 4.2);   // projecting flag sign
    for (const x of [0.3 + 2.6 * sc, 0.3 + 4.7 * sc]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.2), new THREE.MeshBasicMaterial({ color: '#ffd89a' })), x, 0.26, 2.7); put(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), M('#222')), x, 0.16, 2.7); }   // wall lanterns
    for (const c of [0.12, 0.38, 0.62]) { const wx = len * c; put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.07), M('#a9553f')), wx, 0.1, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.09), M('#41505c')), wx, 0.12, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.1), M('#f3eee6')), wx, 0.13, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.1), M('#f3eee6')), wx, 0.13, 5.2); }
    const pw = len + 1.5, pave = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#85837e'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.3); c++) { const v = 118 + ((r * 7 + c * 13) % 5) * 7; R(g, c * 0.3 + (r % 2) * 0.15, r * 0.25, c * 0.3 + (r % 2) * 0.15 + 0.27, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.5, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    for (const [x, d] of [[0.5, 1.4], [len - 1.4, 1.2], [len * 0.45, 4.2]]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.55, 10), M('#4a3f38')), x, d, 0.45); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), M('#d97a9a')), x, d, 1.0); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), M('#3f6a3a')), x + 0.2, d + 0.1, 0.82); }   // flower planters
    for (const x of [len * 0.28, len * 0.62]) { const d = 3.2; put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), M('#444')), x, d, 1.3); put(new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.4, 8), new THREE.MeshLambertMaterial({ color: '#2f8a80', side: THREE.DoubleSide })), x, d, 2.65);   // teal parasols
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), M('#222')), x, d, 1.0); put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), M('#222')), x, d, 0.5);
      for (const a of [0.8, 3.0, 4.9]) put(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.8, 0.34), M('#1d1d20')), x + Math.cos(a) * 0.65, d + Math.sin(a) * 0.65, 0.5); }
    return grp;
  },
  // Ristorante Zum Rad (Da Paolo), Wettbachstrasse 6 (Maps photo 12/2025, viewed only): white plaster house; left a tall white-framed multi-pane window bay with grey planters
  // and a rust-red shrub, in the middle a plastered pediment with a wagon-wheel relief over a wooden menu box between two wall lanterns, right a dark double door with arched
  // glazed panes, a round lantern and a wine barrel; dark grey awning band with white lettering above the windows; paved forecourt.
  // second take of zumrad from branch clever-lamarr (not used: the later zumrad wins)
  zumradLamarr(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).zumrad = { x: p[0], z: p[1], nx, nz, len }; }
    const sc = len / 9, WH = '#f4f1e8';
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M(WH)), len / 2, 0.06, 3.2);                                          // white plaster, both floors
    // left window bay: white frames with many panes, lit warm
    const lw = 2.9 * sc, lh = 2.2, lt = canvasTex(THREE, lw, lh, 60, (g) => { R(g, 0, 0, lw, lh, '#faf8f2'); const gr = g.createLinearGradient(0, lh, 0, 0); gr.addColorStop(0, '#6a5a44'); gr.addColorStop(1, '#2a241d'); R(g, 0.05, 0.05, lw - 0.05, lh - 0.05, gr);
      for (let i = 1; i < 4; i++) R(g, i * lw / 4 - 0.02, 0.05, i * lw / 4 + 0.02, lh - 0.05, '#faf8f2'); for (let j = 1; j < 4; j++) R(g, 0.05, j * lh / 4 - 0.02, lw - 0.05, j * lh / 4 + 0.02, '#faf8f2'); R(g, 0.3, 1.3, 0.55, 1.5, '#d9b26a'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), new THREE.MeshBasicMaterial({ map: lt })), 0.35 + lw / 2, 0.16, 1.4);
    // pediment with wagon wheel
    const px = 0.35 + lw + 0.5 + 1.2 * sc; put(new THREE.Mesh(new THREE.BoxGeometry(2.7 * sc, 1.5, 0.22), M('#e7dfcf')), px, 0.16, 2.1);
    const roofTri = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.35 * sc, 0.5, 3, 1), M('#e7dfcf')); roofTri.rotation.x = Math.PI / 2; roofTri.rotation.order = 'YXZ'; put(roofTri, px, 0.16, 2.95); roofTri.scale.set(1, 0.3, 1);
    put(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 6, 18), M('#8a7e6a')), px, 0.3, 2.45);                                      // wagon wheel rim
    for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.03), M('#8a7e6a')); sp.rotation.z = k * Math.PI / 4; put(sp, px, 0.3, 2.45); }
    put(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.1), M('#5a3d26')), px, 0.2, 1.55); put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.12), M('#ece9e0')), px, 0.22, 1.55);   // wooden menu box
    for (const k of [-1, 1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: '#f6dd9a' })), px + k * 1.2 * sc, 0.2, 2.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), M('#2a2a2c')), px + k * 1.2 * sc, 0.12, 2.4); }   // wall lanterns
    // right: dark double door with arched glass
    const dx = len - 0.35 - 1.1 * sc, dwid = 2.2 * sc, dt = canvasTex(THREE, dwid, 2.5, 60, (g) => { R(g, 0, 0, dwid, 2.5, '#1b1c1e'); R(g, 0.08, 0.08, dwid - 0.08, 2.2, '#2a2b2e'); for (const x of [0.2, dwid / 2 + 0.07]) { const w = dwid / 2 - 0.27; g.fillStyle = '#e4c78a'; g.beginPath(); g.moveTo(x, 0.6); g.lineTo(x, 1.7); g.arc(x + w / 2, 1.7, w / 2, Math.PI, 0); g.lineTo(x + w, 0.6); g.fill(); R(g, x + w / 2 - 0.015, 0.6, x + w / 2 + 0.015, 2.1, '#1b1c1e'); R(g, x, 1.1, x + w, 1.13, '#1b1c1e'); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(dwid, 2.5), new THREE.MeshBasicMaterial({ map: dt, transparent: true })), dx, 0.22, 1.3);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: '#f6dd9a' })), dx - dwid / 2 - 0.35, 0.2, 2.2);
    for (let s = 0; s < 2; s++) put(new THREE.Mesh(new THREE.BoxGeometry(dwid + 0.2, 0.16, 0.3), M('#8a7a68')), dx, 0.4 + s * 0.3, 0.08 + (1 - s) * 0.14);   // steps
    // dark grey awning band with white lettering
    const aw = canvasTex(THREE, len, 0.55, 80, (g) => { R(g, 0, 0, len, 0.55, '#3b3d41'); g.save(); g.scale(1, -1); g.fillStyle = '#f4f1e8'; g.font = 'italic bold 0.28px Georgia, serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Zum Rad  ·  Da Paolo', 0.35, -0.27); g.restore(); });
    const am = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.55), new THREE.MeshLambertMaterial({ map: aw })); put(am, len / 2, 0.45, 3.3); am.rotation.order = 'YXZ'; am.rotation.x = -0.35;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.7), M('#8d8e90')), len / 2, 0.3, 3.8);                                         // grey eave over the awning
    for (const c of [0.2, 0.5, 0.8]) { put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 0.07), M('#faf8f2')), len * c, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.09), M('#58666f')), len * c, 0.12, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.3, 0.1), M('#faf8f2')), len * c, 0.13, 5.2); }   // upper windows
    // forecourt, planters, shrub, barrel
    const pw = len + 1.2, pave = canvasTex(THREE, pw, 4, 40, (g) => { R(g, 0, 0, pw, 4, '#8b8984'); for (let r = 0; r < 16; r++) for (let c = 0; c < Math.ceil(pw / 0.5); c++) { const v = 128 + ((r * 5 + c * 11) % 4) * 6; R(g, c * 0.5 + (r % 2) * 0.25, r * 0.25, c * 0.5 + (r % 2) * 0.25 + 0.47, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 1) + ',' + (v - 4) + ')'); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 4), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.0, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    for (const x of [0.9, 2.3]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.4), M('#9a9a98')), x, 0.65, 0.41); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), M(x < 1.5 ? '#a8472f' : '#4d6e3a')), x, 0.65, 1.15); }
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.34, 0.85, 12), M('#8a6a45')), dx - dwid / 2 - 0.75, 1.0, 0.58);
    for (const h of [0.25, 0.65]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 12), M('#3a3a3c')), dx - dwid / 2 - 0.75, 1.0, h + 0.17);
    return grp;
  },
  // Champa Thai-Lao-Imbiss, Untere Vorstadt 8 (Maps photos 07/2021 and 05/2026, viewed only): corner house, ochre-tan ground floor under a white upper floor with grey-shuttered windows
  // and a red "CHAMPA" wall sign; a flat concrete cornice over the ground floor, a red "CHAMPA IMBISS Thai-Lao Spezialitaeten" sign band, a red-white striped awning marked ASIA,
  // glass-paned double door and window with menu board, planters with a white-flowering shrub, dark terrace tables with green parasols on cobbles.
  // second take of champa from branch clever-lamarr (not used: the later champa wins)
  champaLamarr(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).champa = { x: p[0], z: p[1], nx, nz, len }; }
    const RD = '#c4202a', sc = len / 7.5;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#f2f0ea')), len / 2, 0.06, 3.2);                                    // white plaster, upper floor
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.0, 0.1), M('#cf9f72')), len / 2, 0.1, 1.5);                                       // ochre-tan ground floor
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.22, 0.9), M('#b9b6ae')), len / 2, 0.5, 3.1);                                  // concrete cornice
    const gl = (w, h, door) => canvasTex(THREE, w, h, 60, (g) => { R(g, 0, 0, w, h, '#f4f2ec'); const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#7d6a52'); gr.addColorStop(1, '#2d2822'); R(g, 0.06, 0.06, w - 0.06, h - 0.06, gr);
      for (let i = 1; i < Math.round(w / 0.5); i++) R(g, i * w / Math.round(w / 0.5) - 0.02, 0.06, i * w / Math.round(w / 0.5) + 0.02, h - 0.06, '#f4f2ec');
      R(g, 0.06, h * 0.7, w - 0.06, h * 0.7 + 0.04, '#f4f2ec'); if (!door) { R(g, 0.15, 0.3, 0.5, 0.9, '#e9d9a8'); R(g, w - 0.5, 0.3, w - 0.15, 0.9, '#e9d9a8'); }
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.6, 0.1); g.lineTo(0.25, h - 0.1); g.lineTo(0.1, h - 0.1); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.1 * sc, 2.4), new THREE.MeshBasicMaterial({ map: gl(2.1 * sc, 2.4, true) })), len * 0.34, 0.18, 1.3);   // double door
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.4 * sc, 1.7), new THREE.MeshBasicMaterial({ map: gl(2.4 * sc, 1.7, false) })), len * 0.76, 0.18, 1.5);   // window with menu boards
    put(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.05), M('#1d1d1f')), len * 0.55, 0.14, 1.45);                                   // menu board between
    const sw = len - 0.3, sb = canvasTex(THREE, sw, 0.6, 90, (g) => { R(g, 0, 0, sw, 0.6, RD); R(g, 0, 0, sw, 0.03, '#8a1219'); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = 'bold italic 0.36px Georgia, serif'; g.fillText('CHAMPA IMBISS', 0.2, -0.3); g.font = 'italic 0.17px Georgia, serif'; g.fillText('Thai - Lao Spezialitäten', sw * 0.62, -0.3); g.restore(); });
    const sbm = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.6), new THREE.MeshBasicMaterial({ map: sb })); put(sbm, len / 2, 0.58, 2.85); sbm.rotation.order = 'YXZ'; sbm.rotation.x = -0.1;   // red sign band under the cornice
    const aw = canvasTex(THREE, 2.6, 1.0, 40, (g) => { for (let i = 0; i < 13; i++) R(g, i * 0.2, 0, i * 0.2 + 0.2, 1.0, i % 2 ? '#f2eee6' : '#c4202a'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.28px Arial'; g.textAlign = 'center'; g.fillText('ASIA', 1.3, -0.1); g.restore(); });
    const am = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshLambertMaterial({ map: aw, side: THREE.DoubleSide })); put(am, len * 0.34, 0.65, 2.45); am.rotation.order = 'YXZ'; am.rotation.x = -0.45;   // striped awning
    for (const c of [0.28, 0.72]) { const wx = len * c; put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.08), M('#f7f6f1')), wx, 0.1, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.1), M('#4b5967')), wx, 0.12, 5.1); put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.3, 0.11), M('#f7f6f1')), wx, 0.13, 5.1);
      for (const k of [-1, 1]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.45, 0.05), M('#7b8088')), wx + k * 0.8, 0.11, 5.1); for (let i = 1; i < 7; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.06), M('#5d6168')), wx + k * 0.8, 0.14, 4.4 + i * 0.2); } }   // grey shutters
    const cw = canvasTex(THREE, 1.2, 0.5, 80, (g) => { R(g, 0, 0, 1.2, 0.5, RD); R(g, 0, 0, 1.2, 0.025, '#8a1219'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CHAMPA', 0.6, -0.26); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), new THREE.MeshBasicMaterial({ map: cw })), len * 0.5, 0.12, 4.0);               // red CHAMPA wall sign
    const pw = len + 1.5, cob = canvasTex(THREE, pw, 5, 40, (g) => { R(g, 0, 0, pw, 5, '#807d79'); for (let r = 0; r < 20; r++) for (let c = 0; c < Math.ceil(pw / 0.25); c++) { const v = 112 + ((r * 7 + c * 13) % 5) * 7; R(g, c * 0.25 + (r % 2) * 0.12, r * 0.25, c * 0.25 + (r % 2) * 0.12 + 0.22, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')'); } });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw, 5), new THREE.MeshLambertMaterial({ map: cob })); put(cp, len / 2, 2.5, 0.16); cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2;   // cobbles
    for (const [x, r] of [[0.5, 0.55], [len - 0.4, 0.5]]) { put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.5), M('#6d6a64')), x, 0.8, 0.43); put(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M('#e9eee6')), x, 0.8, 1.05); put(new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.7, 1), M('#3f6a3a')), x + 0.2, 0.7, 0.9); }   // planters with white blossom
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.5, 10), M('#b0562f')), len * 0.12, 1.5, 0.4); put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), M('#2f5a34')), len * 0.12, 1.5, 1.0);   // potted plant
    for (const x of [len * 0.3, len * 0.62, len * 0.9]) { const d = 2.8; put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), M('#2a2a2c')), x, d, 0.75); for (const dx of [-0.38, 0.38]) for (const dd of [-0.38, 0.38]) put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), M('#2a2a2c')), x + dx, d + dd, 0.38);
      for (const a of [0, 3.14]) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), M('#232326')), x + Math.cos(a) * 0.8, d, 0.42); }
    for (const x of [len * 0.08, len * 0.98]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), M('#444')), x, 3.9, 1.2); put(new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.5, 8), new THREE.MeshLambertMaterial({ color: '#2f6a3d', side: THREE.DoubleSide })), x, 3.9, 2.55); }   // green parasols
    return grp;
  },
  // Weinkult, Untere Vorstadt 10 (Maps photo 11/2023, viewed only): white plaster house, long navy sign band with a gold wine-glass disc and gold "WEINKULT" letters,
  // grey/white striped awning below it, a ground floor of dark-framed glass between white piers with blue-lit curtains and shelves of wine inside,
  // two warm-lit upper windows with white frames, bistro tables on the terrace.
  weinkult(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    { const p = at(len / 2, 0); (window.__sw = window.__sw || {}).weinkult = { x: p[0], z: p[1], nx, nz, len }; }
    const NV = '#17284a', GD = '#c9a24a', sc = len / 10;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 6.4, 0.06), M('#f0eee8')), len / 2, 0.06, 3.2);                                    // white plaster
    // glass front: dark frame, wine shelves and blue-lit curtains
    const gw = len - 0.3, gh = 2.35, gl = canvasTex(THREE, gw, gh, 60, (g) => {
      R(g, 0, 0, gw, gh, '#1a1c20'); const gr = g.createLinearGradient(0, gh, 0, 0); gr.addColorStop(0, '#6f86a0'); gr.addColorStop(1, '#25354c'); R(g, 0.05, 0.05, gw - 0.05, gh - 0.05, gr);
      R(g, 0.05, 0.9, gw - 0.05, 0.96, '#6b4c2e'); for (let i = 0; i < Math.round(gw / 0.5); i++) { const x = 0.15 + i * 0.5; R(g, x, 1.0, x + 0.07, 1.5, '#2f5a38'); R(g, x + 0.17, 1.0, x + 0.24, 1.45, '#5a1f2c'); R(g, x + 0.3, 1.0, x + 0.37, 1.5, '#d9d2a0'); }
      const px = []; for (let i = 0; i < 5; i++) px.push(0.5 + i * (gw - 1.0) / 4);
      for (const x of px) { const gg = g.createLinearGradient(0, 0, 0, gh); gg.addColorStop(0, 'rgba(70,120,255,0.1)'); gg.addColorStop(1, 'rgba(60,110,255,0.65)'); g.fillStyle = gg; g.fillRect(x - 0.28, 0.2, 0.56, 1.9); R(g, x - 0.03, 0.12, x + 0.03, 0.22, '#9bc0ff'); }
      for (let i = 1; i < 6; i++) R(g, i * gw / 6 - 0.02, 0.05, i * gw / 6 + 0.02, gh - 0.05, '#1a1c20'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: gl })), len / 2, 0.2, 1.4);
    for (const x of [0.08, len - 0.08]) put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.0, 0.25), M('#f0eee8')), x, 0.18, 1.5);   // end piers
    // sign band with gold disc logo and letters
    const sw = len - 0.2, sb = canvasTex(THREE, sw, 0.95, 80, (g) => { R(g, 0, 0, sw, 0.95, NV); R(g, 0, 0, sw, 0.03, '#0b1426'); g.save(); g.scale(1, -1); g.fillStyle = GD; g.beginPath(); g.arc(sw * 0.17, -0.47, 0.3, 0, 7); g.fill(); g.fillStyle = NV; g.beginPath(); g.arc(sw * 0.17 - 0.06, -0.52, 0.12, 0, 7); g.fill(); g.fillRect(sw * 0.17 - 0.09, -0.78, 0.06, 0.22); g.fillRect(sw * 0.17 - 0.13, -0.28, 0.14, 0.04);
      g.font = 'bold 0.62px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = GD; g.fillText('WEINKULT', sw * 0.27, -0.49); g.restore(); });
    const sbm = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.95), new THREE.MeshBasicMaterial({ map: sb })); put(sbm, len / 2, 0.26, 3.6); sbm.rotation.order = 'YXZ'; sbm.rotation.x = -0.08;
    put(new THREE.Mesh(new THREE.BoxGeometry(sw, 0.95, 0.2), M(NV)), len / 2, 0.14, 3.6);
    // striped awning
    const aw = canvasTex(THREE, len, 1.1, 40, (g) => { for (let i = 0; i < Math.round(len / 0.22); i++) R(g, i * 0.22, 0, i * 0.22 + 0.22, 1.1, i % 2 ? '#e7e5df' : '#6a6c70'); });
    const am = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.1), new THREE.MeshLambertMaterial({ map: aw, side: THREE.DoubleSide })); put(am, len / 2, 0.7, 2.35); am.rotation.order = 'YXZ'; am.rotation.x = -0.35;
    // upper windows, warm lit
    for (const c of [0.3, 0.72]) { const wx = len * c; put(new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, 0.08), M('#fbfaf6')), wx, 0.1, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.1), new THREE.MeshBasicMaterial({ color: '#f6e3a0' })), wx, 0.12, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.35, 0.11), M('#fbfaf6')), wx, 0.13, 5.2); put(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.11), M('#fbfaf6')), wx, 0.13, 5.3); }
    // terrace: paving and bistro tables
    const pw = len + 1, pave = canvasTex(THREE, pw, 4, 40, (g) => { R(g, 0, 0, pw, 4, '#8a8883'); for (let r = 0; r < 16; r++) for (let c = 0; c < Math.ceil(pw / 0.4); c++) { const v = 124 + ((r * 5 + c * 11) % 4) * 6; R(g, c * 0.4 + (r % 2) * 0.2, r * 0.25, c * 0.4 + (r % 2) * 0.2 + 0.37, r * 0.25 + 0.22, 'rgb(' + v + ',' + (v - 1) + ',' + (v - 4) + ')'); } });
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(pw, 4), new THREE.MeshLambertMaterial({ map: pave })); put(pv, len / 2, 2.0, 0.16); pv.rotation.order = 'YXZ'; pv.rotation.x = -Math.PI / 2;
    for (const x of [len * 0.25, len * 0.55, len * 0.85]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 12), M('#25272a')), x, 2.3, 0.78); put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6), M('#25272a')), x, 2.3, 0.4);
      for (const a of [0.7, 2.4, 4.0]) put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 0.3), M('#2f4f66')), x + Math.cos(a) * 0.62, 2.3 + Math.sin(a) * 0.62, 0.45); }
    return grp;
  },
  // Coiffeur Erdal, Poststrasse (Maps photos 01/2018, 01/2024, viewed only): modern concrete-grey front, tall dark glass front with round mint-grey pillars,
  // dark band with metal "COIFFEUR ERDAL" letters, white strips "Haarverlaengerung" and "Nagelmodellage" with red dots either side, grey planters with shrubs.
  erdal(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const BAND = '#3d3b3c', MINT = '#9fb8b2';
    const gw = len - 0.6, gl = canvasTex(THREE, gw, 2.7, 60, (g) => { R(g, 0, 0, gw, 2.7, '#25292d'); const gr = g.createLinearGradient(0, 2.6, 0, 0); gr.addColorStop(0, '#6f7f8a'); gr.addColorStop(0.5, '#4d5a63'); gr.addColorStop(1, '#2c353b'); R(g, 0.05, 0.05, gw - 0.05, 2.65, gr);
      R(g, 0.05, 0.05, gw - 0.05, 1.0, 'rgba(240,215,170,0.35)');                                                          // lit salon interior behind the glass
      for (const x of [gw * 0.38, gw * 0.62]) { g.fillStyle = '#c9a85a'; g.beginPath(); g.ellipse(x, 1.3, 0.14, 0.4, 0, 0, 7); g.fill(); R(g, x - 0.18, 0.1, x + 0.18, 0.9, '#8f2d8a'); }   // mannequins and gift boxes
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(1.0, 0.1); g.lineTo(0.3, 2.6); g.lineTo(0.1, 2.6); g.fill(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(gw, 2.7), new THREE.MeshBasicMaterial({ map: gl })), len / 2, 0.2, 1.7);
    for (const f of [0.0, 0.33, 0.66, 1.0]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.1, 14), M(MINT)), 0.3 + f * gw, 0.3, 1.55);   // round mint-grey pillars
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.22), new THREE.MeshLambertMaterial({ color: BAND })), len / 2, 0.12, 3.5);              // dark sign band
    const lg = canvasTex(THREE, len - 0.2, 0.9, 90, (g) => { const W = len - 0.2; R(g, 0, 0, W, 0.9, BAND); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#dedcd8'; g.font = 'bold 0.3px Georgia, serif'; g.fillText('COIFFEUR', W / 2, -0.64); g.fillText('ERDAL', W / 2 - 0.15, -0.28);
      for (const [x, t] of [[W * 0.2, 'Haarverlängerung'], [W * 0.8, 'Nagelmodellage']]) { g.fillStyle = '#f3f2ee'; g.fillRect(x - 1.15, -0.62, 2.3, 0.3); g.fillStyle = '#c4231e'; g.beginPath(); g.arc(x - 1.0, -0.47, 0.045, 0, 7); g.fill(); g.fillStyle = '#26282b'; g.font = 'bold 0.15px Arial'; g.textAlign = 'left'; g.fillText(t, x - 0.88, -0.47); g.textAlign = 'center'; }
      g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 0.2, 0.9), new THREE.MeshBasicMaterial({ map: lg })), len / 2, 0.24, 3.5);
    for (const u of [len * 0.22, len * 0.5, len * 0.8]) {                                                                       // grey planters with shrubs
      put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.45), M('#4a4c4e')), u, 1.2, 0.25);
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), M('#3c5a3a')); put(sh, u, 1.2, 0.8); sh.scale.set(1.2, 0.9, 0.8);
    }
    return grp;
  },
  // Valentino Haircompany, Untere Vorstadt 4 (Maps photo 12/2023, viewed only): white plaster front on a black stone plinth, light-grey sign panel with black
  // "VALENTINO HAIRCOMPANY" and a round VH monogram, big white-mullioned windows (left one with a portrait poster, frosted stripes on the lower panes),
  // glass door at the right with a black step.
  valentino(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const WH = '#f1f0ec', BLK = '#17181a', doorW = 1.3, winW = (len - doorW - 0.9) / 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.75, 0.2), M(BLK)), len / 2, 0.12, 0.38);                                       // black stone plinth
    const winTex = (poster) => canvasTex(THREE, winW, 2.2, 70, (g) => { R(g, 0, 0, winW, 2.2, WH); const gr = g.createLinearGradient(0, 2.1, 0, 0); gr.addColorStop(0, '#b8c4c6'); gr.addColorStop(1, '#66777b'); R(g, 0.08, 0.08, winW - 0.08, 2.12, gr);
      R(g, 0.08, 1.6, winW - 0.08, 1.66, WH); for (let k = 1; k < 3; k++) R(g, k * winW / 3 - 0.03, 0.08, k * winW / 3 + 0.03, 2.12, WH);   // mullions + transom
      R(g, 0.08, 0.5, winW - 0.08, 1.05, 'rgba(240,244,244,0.55)');                                                      // frosted band
      if (poster) { R(g, winW * 0.07, 0.3, winW * 0.07 + 0.78, 1.45, '#d9d9d6'); g.fillStyle = '#3a3a3a'; g.beginPath(); g.ellipse(winW * 0.07 + 0.39, 1.0, 0.22, 0.3, 0, 0, 7); g.fill(); R(g, winW * 0.07 + 0.2, 0.3, winW * 0.07 + 0.58, 0.7, '#555'); }
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.8, 0.1); g.lineTo(0.3, 2.1); g.lineTo(0.1, 2.1); g.fill(); });
    [0, 1].forEach((i) => put(new THREE.Mesh(new THREE.PlaneGeometry(winW, 2.2), new THREE.MeshLambertMaterial({ map: winTex(i === 0) })), 0.3 + winW / 2 + i * (winW + 0.15), 0.2, 1.95));
    const du = len - doorW / 2 - 0.15;
    put(new THREE.Mesh(new THREE.PlaneGeometry(doorW, 2.45), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, doorW, 2.45, 60, (g) => { R(g, 0, 0, doorW, 2.45, WH); const gr = g.createLinearGradient(0, 2.4, 0, 0); gr.addColorStop(0, '#9fb0b3'); gr.addColorStop(1, '#4e5f63'); R(g, 0.08, 0.08, doorW - 0.08, 2.3, gr); R(g, 0.08, 0.9, doorW - 0.08, 1.2, 'rgba(240,244,244,0.5)'); R(g, doorW - 0.25, 1.0, doorW - 0.2, 1.4, '#c9ccd0'); }) })), du, 0.2, 1.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.4, 0.18, 0.7), M(BLK)), du, 0.5, 0.09);                                       // step
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.55, 0.12), M(WH)), len / 2, 0.1, 3.3);                                          // plaster band above windows
    const sw = Math.min(len - 0.6, 5.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(sw, 0.85, 0.16), new THREE.MeshLambertMaterial({ color: '#c8c9cb' })), len - sw / 2 - 0.2, 0.2, 3.65);   // sign panel
    const lg = canvasTex(THREE, sw - 0.1, 0.8, 90, (g) => { const W = sw - 0.1; R(g, 0, 0, W, 0.8, '#d4d5d7'); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.fillStyle = '#1b1c1e'; g.strokeStyle = '#1b1c1e'; g.lineWidth = 0.03; g.beginPath(); g.arc(0.5, -0.4, 0.28, 0, 7); g.stroke(); g.font = 'bold 0.2px Georgia, serif'; g.textAlign = 'center'; g.fillText('VH', 0.5, -0.4);
      g.textAlign = 'left'; g.font = 'bold 0.22px "Arial Black", Arial, sans-serif'; g.fillText('VALENTINO HAIRCOMPANY', 0.95, -0.4); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(sw - 0.1, 0.8), new THREE.MeshBasicMaterial({ map: lg })), len - sw / 2 - 0.2, 0.3, 3.65);
    return grp;
  },
  // Final Cut Barbershop (Maps photo 11/2021, viewed only): long black sign band with glowing white-blue "FINAL CUT BARBERSHOP" and the line
  // "CUT | SHAVE | TRIM", wide glass front in thin dark frames (narrow left panel, big centre panel, right panel) with a warm lit interior,
  // dark glossy tile piers, barber chairs and a back bar visible inside.
  finalcut(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const panels = [{ w: 1.4 }, { w: len - 1.4 - 2.6 - 0.9, big: true }, { w: 2.6 }];
    let u = 0.25;
    panels.forEach((p, i) => {
      const cx = u + p.w / 2;
      const tex = canvasTex(THREE, p.w, 2.6, 70, (g) => { R(g, 0, 0, p.w, 2.6, '#101214'); const gr = g.createLinearGradient(0, 2.5, 0, 0); gr.addColorStop(0, '#f6c77a'); gr.addColorStop(0.45, '#d89448'); gr.addColorStop(1, '#4a3320'); R(g, 0.08, 0.08, p.w - 0.08, 2.52, gr);
        R(g, 0.08, 0.08, p.w - 0.08, 0.9, 'rgba(30,22,16,0.55)');                                                      // back bar / counter
        for (let k = 0; k < Math.max(2, Math.round(p.w / 0.7)); k++) { const x = 0.25 + k * (p.w - 0.5) / Math.max(1.5, Math.round(p.w / 0.7) - 0.5); R(g, x, 1.1, x + 0.12, 1.5, 'rgba(255,240,200,0.55)'); }   // bottles on shelves
        if (p.w > 2) { for (const x of [p.w * 0.3, p.w * 0.7]) { g.fillStyle = '#1b1e20'; g.beginPath(); g.ellipse(x, 0.75, 0.22, 0.14, 0, 0, 7); g.fill(); g.fillRect(x - 0.22, 0.2, 0.44, 0.5); R(g, x - 0.04, 1.0, x + 0.04, 1.6, '#2a2c2e'); } }
        g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.9, 0.1); g.lineTo(0.3, 2.5); g.lineTo(0.1, 2.5); g.fill(); });
      put(new THREE.Mesh(new THREE.PlaneGeometry(p.w, 2.6), new THREE.MeshBasicMaterial({ map: tex })), cx, 0.2, 1.6);
      u += p.w;
      if (i < panels.length - 1) put(new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.3), M('#1a1d1f')), u + 0.225, 0.15, 1.6), u += 0.45;
    });
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.24), new THREE.MeshBasicMaterial({ color: '#0d0e10' })), len / 2, 0.12, 3.5);                     // black sign band
    const lg = canvasTex(THREE, len - 0.4, 0.9, 90, (g) => { const W = len - 0.4; R(g, 0, 0, W, 0.9, '#0d0e10'); g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#7fb2ff'; g.shadowBlur = 0.08;
      g.fillStyle = '#eef4ff'; g.font = 'bold italic 0.4px "Arial Black", Arial, sans-serif'; g.fillText('FINAL CUT BARBERSHOP', W / 2, -0.36); g.font = 'bold 0.17px Arial'; g.fillText('CUT  |  SHAVE  |  TRIM', W / 2, -0.72); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - 0.4, 0.9), new THREE.MeshBasicMaterial({ map: lg })), len / 2, 0.26, 3.5);
    return grp;
  },
  // Mieder Müller, Marktplatz/Planiestrasse (Maps photos 04/2016, 09/2017, viewed only): white plaster front with red-framed windows, a red-framed
  // glazed double door under a red-edged canopy slab, white pilasters between the bays, tall display windows with mannequins in lingerie and swimwear,
  // white sign board with dark serif lowercase "mieder müller".
  mieder(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.12, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const RED = '#b0121b', WH = '#f4f2ec', PIL = 0.4, BUR = '#7a1f34', CRM = '#f5ebdd';
    // bay layout along the wall: narrow window | door | wide window | window
    const bays = [{ w: 1.4, k: 'win' }, { w: 2.0, k: 'door' }, { w: 3.2, k: 'win' }, { w: len - 1.4 - 2.0 - 3.2 - 4 * PIL - 0.5, k: 'win' }];
    let u = 0.25;
    const manq = (g, x, w, h, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, h * 0.62, 0.22, 0.32, 0, 0, 7); g.fill(); g.fillRect(x - 0.18, h * 0.32, 0.36, h * 0.3); g.fillStyle = '#6b5a52'; g.fillRect(x - 0.025, 0.1, 0.05, h * 0.22); g.fillRect(x - 0.15, 0.08, 0.3, 0.04); };   // torso forms on stands
    bays.forEach((b, i) => {
      const cx = u + b.w / 2;
      if (b.k === 'win') {
        const tex = canvasTex(THREE, b.w, 2.5, 70, (g) => { R(g, 0, 0, b.w, 2.5, RED); const gr = g.createLinearGradient(0, 2.5, 0, 0); gr.addColorStop(0, '#d9b0a8'); gr.addColorStop(1, '#c98f94'); R(g, 0.1, 0.1, b.w - 0.1, 2.4, gr); R(g, 0.1, 1.9, b.w - 0.1, 2.4, '#e9dfcf');
          const n = Math.max(1, Math.round(b.w / 1.3)); for (let k = 0; k < n; k++) manq(g, 0.1 + (k + 0.5) * (b.w - 0.2) / n, 0.5, 2.0, ['#f7e9e4', '#fbf3ec', '#f2dcd8'][(i + k) % 3]);
          g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.moveTo(0.1, 0.1); g.lineTo(0.8, 0.1); g.lineTo(0.2, 2.4); g.lineTo(0.1, 2.4); g.fill(); });
        put(new THREE.Mesh(new THREE.PlaneGeometry(b.w, 2.5), new THREE.MeshLambertMaterial({ map: tex })), cx, 0.2, 1.65);
        put(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.1, 0.3, 0.2), M('#e8e5dd')), cx, 0.14, 0.3);                         // plinth
      } else {
        put(new THREE.Mesh(new THREE.BoxGeometry(b.w, 2.7, 0.16), M(RED)), cx, 0.0, 1.55);                                      // door reveal frame
        put(new THREE.Mesh(new THREE.PlaneGeometry(b.w - 0.3, 2.45), new THREE.MeshLambertMaterial({ map: canvasTex(THREE, b.w - 0.3, 2.45, 60, (g) => { const W = b.w - 0.3; R(g, 0, 0, W, 2.45, RED); const gr = g.createLinearGradient(0, 2.45, 0, 0); gr.addColorStop(0, '#6e7c86'); gr.addColorStop(1, '#2e363c'); R(g, 0.07, 0.07, W / 2 - 0.04, 2.3, gr); R(g, W / 2 + 0.04, 0.07, W - 0.07, 2.3, gr); R(g, 0.07, 2.3, W - 0.07, 2.4, RED); R(g, W / 2 - 0.2, 1.0, W / 2 - 0.15, 1.2, '#d8d8d8'); R(g, W / 2 + 0.15, 1.0, W / 2 + 0.2, 1.2, '#d8d8d8'); }) })), cx, 0.12, 1.4);
        put(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.1, 0.4), M('#5a1626')), cx, 0.3, 2.98);                           // shallow awning under the fascia
        put(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.06, 0.04), M(RED)), cx, 0.5, 2.92);                               // red leading edge
      }
      u += b.w + PIL;
      if (i < bays.length - 1) put(new THREE.Mesh(new THREE.BoxGeometry(PIL, 3.2, 0.3), M(WH)), u - PIL / 2, 0.15, 1.6);      // white pilaster
    });
    // sign board with serif lowercase wordmark across the upper front
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.22), new THREE.MeshLambertMaterial({ color: BUR, emissive: BUR, emissiveIntensity: 0.25 })), len / 2, 0.12, 3.5);   // same lift as the logo plane
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.25), M(RED)), len / 2, 0.14, 3.02);
    const lg = canvasTex(THREE, 5.6, 0.9, 90, (g) => { R(g, 0, 0, 5.6, 0.9, BUR); g.save(); g.scale(1, -1); g.fillStyle = CRM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold italic 0.56px Georgia, "Times New Roman", serif'; g.fillText('mieder müller', 3.25, -0.45); g.restore();
      g.strokeStyle = CRM; g.lineWidth = 0.05; g.beginPath(); g.arc(0.72, 0.66, 0.07, Math.PI, 2.2 * Math.PI); g.moveTo(0.78, 0.62); g.lineTo(0.72, 0.55); g.lineTo(0.42, 0.3); g.lineTo(1.02, 0.3); g.lineTo(0.72, 0.55); g.stroke(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.9), new THREE.MeshLambertMaterial({ map: lg, emissive: '#ffffff', emissiveMap: lg, emissiveIntensity: 0.25 })), len / 2, 0.25, 3.5);
    for (const uu of [0.1, len - 0.1]) put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.95, D + 0.3), M(WH)), uu, -D / 2 + 0.05, 1.975);   // side returns to the wall
    return grp;
  },
  // Mueller drugstore, Marktplatz (Maps photo 06/2022, viewed only): wide white-framed display windows with large posters, white fascia with orange
  // "Mueller" wordmark, projecting white-orange "M" logo panel left of the glass entrance with a handrail, grey sloping canopy band above.
  mueller(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const dw = len * 0.8, gt = canvasTex(THREE, dw, 2.6, 60, (g) => { R(g, 0, 0, dw, 2.6, '#f1f2f2'); const n = 3, w = dw / n;
      for (let i = 0; i < n; i++) { const x = i * w; R(g, x + 0.06, 0.08, x + w - 0.06, 2.5, '#d9dfe3'); R(g, x + 0.3, 0.4, x + w - 0.3, 1.8, ['#c9b79d', '#e3e6ea', '#8fb1c9'][i]); R(g, x + 0.3, 1.8, x + w - 0.3, 2.0, '#fff'); R(g, x + 0.2, 2.1, x + w - 0.2, 2.3, '#f3efe6'); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(x + 0.2, 0.08); g.lineTo(x + 0.8, 0.08); g.lineTo(x + 0.3, 2.5); g.lineTo(x + 0.06, 2.5); g.fill(); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(dw, 2.6), new THREE.MeshLambertMaterial({ map: gt })), len - dw / 2 - 0.1, 0.2, 1.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(len - dw - 0.3, 2.6, 0.08), M('#1a1d20')), (len - dw - 0.3) / 2 + 0.05, 0.14, 1.3);                       // entrance, dark glass
    put(new THREE.Mesh(new THREE.PlaneGeometry(len - dw - 0.7, 2.4), new THREE.MeshBasicMaterial({ color: '#b9c4cc' })), (len - dw - 0.3) / 2 + 0.05, 0.2, 1.25);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.24), new THREE.MeshBasicMaterial({ color: '#f4f4f2' })), len / 2, 0.12, 3.25);                          // fascia
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.2, 1.0), M('#7d848b')), len / 2, 0.45, 3.78);                                                          // canopy slab
    const lg = canvasTex(THREE, 3.6, 0.8, 90, (g) => { R(g, 0, 0, 3.6, 0.8, '#f4f4f2'); g.save(); g.scale(1, -1); g.fillStyle = '#f26a1f'; g.font = 'bold 0.62px Arial'; g.textBaseline = 'middle'; g.fillText('Müller', 0.2, -0.42); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.8), new THREE.MeshBasicMaterial({ map: lg })), 4.4, 0.26, 3.25);
    const mg = canvasTex(THREE, 0.8, 1.1, 90, (g) => { R(g, 0, 0, 0.8, 1.1, '#f4f4f2'); g.fillStyle = '#f26a1f'; g.fillRect(0.1, 0.12, 0.6, 0.86); g.fillStyle = '#c3302a'; g.fillRect(0.1, 0.12, 0.6, 0.12); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.6px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 0.4, -0.6); g.restore(); });
    for (const sgn of [0.0]) { const m = put(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshBasicMaterial({ map: mg, side: THREE.DoubleSide })), len - dw - 0.15, 0.45, 2.7); m.rotation.y = ry + Math.PI / 2; }
    for (const u of [0.3, 1.5]) put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), M('#9aa0a6')), u, 0.9, 0.5);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.04), M('#9aa0a6')), 0.9, 0.9, 0.95);
    return grp;
  },
  // Weinhaus Bacchus (Maps photo 11/2018 + Street View 2014, viewed only): half-timbered house with cream plaster panels and dark beams, ground floor
  // a red-framed lattice window wall full of wine bottles, a red arched double glass door, red hanging blade sign "WEINHAUS BACCHUS" and white
  // vertical lettering on a red board beside the door, wine crates stacked on the pavement.
  bacchus(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 6.0, ft = canvasTex(THREE, len, H, 50, (g) => {
      R(g, 0, 3.2, len, H, '#efe6d2'); const bm = '#4a3426';                                                       // plaster + beams above
      R(g, 0, 3.15, len, 3.35, bm); R(g, 0, 5.9, len, H, bm); for (let i = 0; i <= 4; i++) R(g, i * len / 4 - 0.07, 3.3, i * len / 4 + 0.07, 5.95, bm);
      for (let i = 0; i < 4; i++) { g.strokeStyle = bm; g.lineWidth = 0.12; g.beginPath(); g.moveTo(i * len / 4 + 0.1, 3.4); g.lineTo(i * len / 4 + len / 8, 4.6); g.stroke(); g.beginPath(); g.moveTo((i + 1) * len / 4 - 0.1, 3.4); g.lineTo((i + 1) * len / 4 - len / 8, 4.6); g.stroke(); }
      R(g, 0, 0, len, 3.15, '#efe6d2');                                                                            // ground floor plaster
      const wx = 0.4, ww = len * 0.52; R(g, wx - 0.08, 0.35, wx + ww + 0.08, 2.9, '#a11a1f'); R(g, wx, 0.43, wx + ww, 2.82, '#2b1f1a');                // lattice window
      for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) R(g, wx + 0.06 + c * ww / 8, 0.5 + r * 0.46, wx + ww / 8 * (c + 1) - 0.06, 0.5 + r * 0.46 + 0.4, ['#3c5a2a', '#5a1d22', '#6a5a2a', '#27331f'][(r * 3 + c) % 4]);
      g.strokeStyle = '#a11a1f'; g.lineWidth = 0.07; for (let c = 1; c < 8; c++) { g.beginPath(); g.moveTo(wx + c * ww / 8, 0.43); g.lineTo(wx + c * ww / 8, 2.82); g.stroke(); } for (let r = 1; r < 5; r++) { g.beginPath(); g.moveTo(wx, 0.43 + r * 0.48); g.lineTo(wx + ww, 0.43 + r * 0.48); g.stroke(); }
      const dx = wx + ww + 0.7, dw = 1.9; R(g, dx - 0.1, 0.0, dx + dw + 0.1, 2.75, '#a11a1f'); g.fillStyle = '#a11a1f'; g.beginPath(); g.arc(dx + dw / 2, 2.75, dw / 2 + 0.1, 0, Math.PI); g.fill();   // arched door
      g.fillStyle = '#1f2a2c'; R(g, dx, 0.05, dx + dw, 2.7, '#1f2a2c'); g.beginPath(); g.arc(dx + dw / 2, 2.7, dw / 2, 0, Math.PI); g.fill(); g.fillStyle = '#7d9aa3'; R(g, dx + 0.12, 0.3, dx + dw - 0.12, 2.6, '#7d9aa3'); g.beginPath(); g.arc(dx + dw / 2, 2.6, dw / 2 - 0.12, 0, Math.PI); g.fill();
      g.strokeStyle = '#a11a1f'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(dx + dw / 2, 0.1); g.lineTo(dx + dw / 2, 3.7); g.stroke();
      R(g, dx + dw + 0.35, 0.5, dx + dw + 0.95, 3.1, '#a11a1f'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.15, H / 2);
    const vt = canvasTex(THREE, 0.55, 2.4, 100, (g) => { g.save(); g.translate(0.3, 1.2); g.rotate(-Math.PI / 2); g.scale(1, -1); g.fillStyle = '#f1e9d8'; g.font = 'bold 0.26px Arial Narrow, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WEINHAUS BACCHUS', 0, 0); g.restore(); });
    const wbx = len * 0.52 + 0.4 + 0.7 + 1.9 + 0.65; put(new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.4), new THREE.MeshBasicMaterial({ map: vt, transparent: true })), wbx, 0.22, 1.8);
    const bg = canvasTex(THREE, 0.9, 0.9, 100, (g) => { R(g, 0, 0, 0.9, 0.9, '#a11a1f'); R(g, 0.04, 0.04, 0.86, 0.86, '#c0262c'); g.save(); g.scale(1, -1); g.fillStyle = '#f3e8d6'; g.font = 'bold 0.15px Georgia'; g.textAlign = 'center'; g.fillText('WEINHAUS', 0.45, -0.52); g.fillText('BACCHUS', 0.45, -0.32); g.restore(); });
    for (const sg of [1, -1]) { const bs = put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: bg })), len * 0.52 + 0.55, 0.9, 3.9); bs.rotation.y = ry + sg * Math.PI / 2; }
    put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.0), M('#222')), len * 0.52 + 0.55, 0.5, 4.5).rotation.y = ry + Math.PI / 2;
    for (let i = 0; i < 4; i++) { const p = at(len * 0.52 + 3.7 + (i % 2) * 0.5, 1.4 + D); const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.35), M('#d9d3c4')); c.position.set(p[0], terrH(p[0], p[1]) + 0.15 + (i > 1 ? 0.3 : 0), p[1]); c.rotation.y = ry; grp.add(c); }
    return grp;
  },
  // Bierhaeusle (Maps photos 09-10/2025, viewed only): sandstone-yellow brick front, grey roller door, small white-framed barred windows, dark-green
  // "Bierhaeusle" signboards with cream letters, cream Stuttgarter Hofbraeu parasols over lime-green plastic chairs and dark tables on cobbles.
  bierhaeusle(env, spec) {
    const { THREE, terrH } = env, grp = CUSTOM.erdinger(env, { ...spec, terr: { paraCols: ['#efe3c8', '#efe3c8', '#efe3c8'], plainPara: true, chair: '#9cc83c', back: '#9cc83c', top: '#4a4d50', cloth: '#5a5e62', rows: 1, pots: 1, noSign: true } });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 3.2, ft = canvasTex(THREE, len, H, 50, (g) => { R(g, 0, 0, len, H, '#d3b98a'); for (let j = 0; j < H / 0.2; j++) for (let i = 0; i < len / 0.4 + 1; i++) R(g, i * 0.4 + (j % 2) * 0.2, j * 0.2, i * 0.4 + (j % 2) * 0.2 + 0.38, j * 0.2 + 0.18, (i * 7 + j * 3) % 5 ? '#d8c092' : '#c9ac78');
      R(g, 0, H - 0.25, len, H, '#e7e0cf');
      const win = (x) => { R(g, x - 0.06, 0.88, x + 1.26, 2.22, '#f2efe6'); R(g, x, 0.94, x + 1.2, 2.16, '#2b3033'); for (let k = 1; k < 4; k++) R(g, x + k * 0.3 - 0.015, 0.94, x + k * 0.3 + 0.015, 2.16, '#8a8f93'); R(g, x, 1.5, x + 1.2, 1.53, '#8a8f93'); };
      win(len - 3.6); win(len - 1.9); win(1.0);
      R(g, len * 0.3 - 1.4, 0.0, len * 0.3 + 1.4, 2.6, '#6b7076'); for (let k = 0; k < 13; k++) R(g, len * 0.3 - 1.4, k * 0.2, len * 0.3 + 1.4, k * 0.2 + 0.02, '#575c61');
      R(g, len * 0.55 - 0.05, 0.0, len * 0.55 + 0.95, 2.3, '#2c2a28'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.15, H / 2);
    const sg = canvasTex(THREE, 2.0, 0.55, 90, (g) => { R(g, 0, 0, 2.0, 0.55, '#d8d0b8'); R(g, 0.05, 0.05, 1.95, 0.5, '#2f4a35'); g.save(); g.scale(1, -1); g.fillStyle = '#f0e7cc'; g.font = 'bold 0.34px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Bierhäusle', 1.0, -0.28); g.restore(); });
    for (const u of [len - 2.0, 1.8]) put(new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.55), new THREE.MeshBasicMaterial({ map: sg })), u, 0.24, 2.8);
    return grp;
  },
  // Juwelier-Kutsche (Maps photos 04/2016 + gallery, viewed only): ochre-yellow plaster ground floor under a half-timbered upper storey, big green-framed
  // arched display window with watches on glass shelves, white arched door under a curved dark-brown sign "Juwelier-Kutsche", two small green arched
  // windows to the right, A-frame board on the pavement.
  kutsche(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 3.9, ft = canvasTex(THREE, len, H, 55, (g) => {
      R(g, 0, 0, len, H, '#d9b94a'); for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(150,120,30,0.10)'; g.fillRect(Math.random() * len, Math.random() * H, 0.1, 0.1); }
      const arch = (x0, x1, y0, y1, frame, glass) => { const w = x1 - x0, r = w / 2; for (const [pad, col] of [[0.12, frame], [0, glass]]) { g.fillStyle = col; g.fillRect(x0 - pad, y0 - pad, w + 2 * pad, y1 - y0 - r + pad); g.beginPath(); g.arc(x0 + r, y1 - r, r + pad, 0, Math.PI); g.fill(); } };
      arch(0.5, 3.1, 0.6, 3.0, '#1f8f3f', '#4a5c60');                                                             // big window
      R(g, 0.6, 1.0, 3.0, 1.06, '#c7d2d6'); R(g, 0.6, 1.8, 3.0, 1.86, '#c7d2d6'); for (let i = 0; i < 9; i++) { R(g, 0.8 + i * 0.25, 1.06, 0.92 + i * 0.25, 1.2, '#e8e4d8'); R(g, 0.8 + i * 0.25, 1.86, 0.92 + i * 0.25, 2.0, '#d8c47a'); R(g, 0.8 + i * 0.25, 2.2, 0.9 + i * 0.25, 2.5, '#9fb3bf'); }
      const dx = 3.7; arch(dx, dx + 1.1, 0.0, 2.8, '#f4f1ea', '#20282a'); R(g, dx + 0.14, 0.05, dx + 0.96, 2.0, '#2b3234'); R(g, dx + 0.3, 0.5, dx + 0.8, 1.4, '#e8d06a');   // white arched door
      arch(5.4, 6.4, 1.0, 2.6, '#1f8f3f', '#7cb9b0'); arch(6.9, 7.9, 1.0, 2.6, '#1f8f3f', '#7cb9b0');                // small green windows
      R(g, 0, H - 0.1, len, H, '#4a3426'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.15, H / 2);
    const sg = canvasTex(THREE, 1.9, 0.5, 110, (g) => { g.fillStyle = '#3a2a22'; g.beginPath(); g.moveTo(0, 0.0); g.quadraticCurveTo(0.95, 0.6, 1.9, 0.0); g.lineTo(1.9, 0.32); g.quadraticCurveTo(0.95, 0.92, 0, 0.32); g.fill();
      g.save(); g.translate(0.95, 0.3); g.scale(1, -1); g.fillStyle = '#efe6d2'; g.font = 'italic bold 0.2px Georgia'; g.textAlign = 'center'; g.fillText('Juwelier-Kutsche', 0, 0); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5), new THREE.MeshBasicMaterial({ map: sg, transparent: true })), 4.25, 0.25, 3.25);
    const ap = at(5.4, 1.4 + D), ab = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.05), M('#2b2b2b')); ab.position.set(ap[0], terrH(ap[0], ap[1]) + 0.5, ap[1]); ab.rotation.y = ry; grp.add(ab);
    return grp;
  },
  // Ristorante Zum Rad (Maps photo 12/2025 + 02/2026, viewed only): white plaster front, tall white French windows with stone sills, dark double door with
  // glass panes, a wheel-shaped stucco ornament on a curved pediment above the door, two black lanterns, a dark-grey awning with white script "Rad Da Paolo",
  // a framed menu case between window and door, a wine barrel and planters with red shrubs by the entrance.
  zumrad(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const D = 0.9, put = (m, u, d, y) => { const p = at(u, d + D); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 4.2, ft = canvasTex(THREE, len, H, 50, (g) => {
      R(g, 0, 0, len, H, '#f1ede4');
      const win = (x) => { R(g, x - 0.1, 0.55, x + 1.7, 3.0, '#e7e1d3'); R(g, x, 0.65, x + 1.6, 2.9, '#2d3538'); R(g, x + 0.05, 0.7, x + 1.55, 2.85, '#9db0b8');
        for (let i = 1; i < 3; i++) R(g, x + i * 0.53 - 0.02, 0.7, x + i * 0.53 + 0.02, 2.85, '#f4f1e8'); for (let j = 1; j < 5; j++) R(g, x + 0.05, 0.7 + j * 0.43, x + 1.55, 0.72 + j * 0.43, '#f4f1e8'); R(g, x - 0.15, 0.48, x + 1.75, 0.58, '#c9c2b0'); };
      win(0.5); win(2.5);
      const dx = len - 2.2; R(g, dx - 0.12, 0.0, dx + 1.5, 2.8, '#d9d2c0'); R(g, dx, 0.0, dx + 1.38, 2.7, '#1c1a19'); R(g, dx + 0.12, 0.3, dx + 0.66, 2.55, '#4b5a5e'); R(g, dx + 0.72, 0.3, dx + 1.26, 2.55, '#4b5a5e');
      R(g, 4.6, 1.0, 5.4, 2.0, '#2a2624'); R(g, 4.65, 1.05, 5.35, 1.95, '#e9e4d6');                                                           // menu case
      R(g, 4.9, 3.0, 4.9 + 0.01, 3.0, '#000'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.15, H / 2);
    const dxm = len - 2.2 + 0.69;
    put(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 0.2), M('#cbbf9f')), dxm, 0.2, 3.1);                                                       // pediment base
    put(new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), M('#b9ad8c')), dxm, 0.32, 3.55);                                                       // wheel ornament
    put(new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 20), M('#8c8062')), dxm, 0.33, 3.55);
    for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.8, 0.02), M('#8c8062')); sp.rotation.z = k * Math.PI / 4; put(sp, dxm, 0.34, 3.55); }
    for (const dx of [-1.3, 1.3]) put(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.28), M('#2a2a2a')), dxm + dx, 0.35, 2.65);                  // lanterns
    const aw = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.06, 1.2), M('#3a3c3f')); put(aw, len - 5.0 + 0.3, 0.7, 3.2);
    const ag = canvasTex(THREE, 3.2, 0.4, 100, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#f0eee6'; g.font = 'italic 0.3px Georgia'; g.textAlign = 'center'; g.fillText('Rad Da Paolo', 1.6, -0.12); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.4), new THREE.MeshBasicMaterial({ map: ag, transparent: true })), len - 5.0 + 0.3, 1.31, 3.0);
    { const p = at(len - 0.6, 1.2 + D), b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 14), M('#6a4a2d')); b.position.set(p[0], terrH(p[0], p[1]) + 0.35, p[1]); grp.add(b); }
    for (const u of [0.3, 4.4]) { const p = at(u, 0.8 + D), pot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), M('#8f9396')), sh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), M('#8d2f33')); pot.position.set(p[0], terrH(p[0], p[1]) + 0.25, p[1]); sh.position.set(p[0], terrH(p[0], p[1]) + 0.9, p[1]); grp.add(pot, sh); }
    return grp;
  },
  // Dimi's Diner, Planiestrasse (Maps photos 2015/2017, viewed only): narrow burger bar in a blue-grey plastered house; light-grey stone
  // surround around a glass double door (one leaf open), white sign box with blue italic "Dimi's Diner", blue stripes and a burger icon,
  // red neon "Open" in the glass, menu board left of the door, small stone-sill windows, rain pipe, grey rubbish bin.
  dimis(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(5.4, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 5.2, dx0 = 2.8, ft = canvasTex(THREE, len, H, 60, (g) => {
      R(g, 0, 0, len, H, '#aab1c0');
      for (let k = 0; k < 14; k++) R(g, 0, k * 0.37, len, k * 0.37 + 0.01, '#9fa6b5');
      R(g, 0, 0, len, 0.35, '#7c818c');                                                                          // plinth
      const win = (x, y, w, h) => { R(g, x - 0.1, y - 0.1, x + w + 0.1, y + h + 0.1, '#8d93a0'); R(g, x, y, x + w, y + h, '#d9dde0'); R(g, x + 0.06, y + 0.06, x + w - 0.06, y + h - 0.06, '#59636d'); R(g, x + w / 2 - 0.02, y + 0.06, x + w / 2 + 0.02, y + h - 0.06, '#e8eaec'); R(g, x - 0.14, y - 0.2, x + w + 0.14, y - 0.1, '#7c818c'); };
      win(0.35, 1.25, 0.8, 1.0); win(1.5, 1.25, 0.8, 1.0);
      for (const x of [0.35, 1.5, dx0 + 0.1, dx0 + 0.95]) win(x, 3.7, 0.8, 1.3);
      // door: light-grey stone surround, dark opening with warm bar lights, glass leaves
      R(g, dx0 - 0.17, 0, dx0 + 1.67, 2.62, '#c9ccd2'); R(g, dx0 - 0.1, 0, dx0 + 1.6, 2.55, '#1d1816');
      R(g, dx0 + 0.04, 0.12, dx0 + 1.56, 2.5, '#2a211d'); for (const lx of [0.3, 0.8, 1.3]) R(g, dx0 + lx, 2.2, dx0 + lx + 0.2, 2.3, '#f3c477');
      R(g, dx0 + 0.15, 0.3, dx0 + 1.45, 1.1, '#3a2c25'); R(g, dx0 + 0.15, 1.1, dx0 + 1.45, 1.16, '#6b4a30');         // counter
      R(g, dx0 + 0.82, 0.05, dx0 + 0.86, 2.5, '#2b2b2d'); R(g, dx0 + 0.1, 2.45, dx0 + 1.5, 2.5, '#2b2b2d');
      R(g, dx0 + 1.0, 1.55, dx0 + 1.45, 1.8, '#c8202a'); g.save(); g.scale(1, -1); g.fillStyle = '#ffd8d8'; g.font = 'bold 0.14px Arial'; g.textAlign = 'center'; g.fillText('Open', dx0 + 1.22, -1.63); g.restore();   // neon
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // sign box over the door
    const sg = canvasTex(THREE, 1.9, 0.5, 120, (g) => {
      R(g, 0, 0, 1.9, 0.5, '#f4f6fa'); R(g, 0.05, 0.4, 1.85, 0.43, '#1d3f9a'); R(g, 0.05, 0.35, 1.85, 0.37, '#1d3f9a'); R(g, 0.05, 0.07, 1.85, 0.1, '#1d3f9a');
      g.save(); g.scale(1, -1); g.fillStyle = '#1d3f9a'; g.font = 'italic bold 0.24px Georgia'; g.textAlign = 'center'; g.fillText("Dimi's  Diner", 0.98, -0.16); g.restore();
      g.fillStyle = '#e8e8ea'; g.beginPath(); g.arc(0.95, 0.455, 0.045, 0, 7); g.fill(); g.strokeStyle = '#1d3f9a'; g.lineWidth = 0.012; g.stroke(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5), new THREE.MeshBasicMaterial({ map: sg })), dx0 + 0.75, 0.3, 2.95);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.55, 0.12), M('#dfe2e8')), dx0 + 0.75, 0.15, 2.95);
    // open door leaf swung out on the left, glass with a steel frame
    { const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.4, 0.04), new THREE.MeshLambertMaterial({ color: '#8fa0a8', transparent: true, opacity: 0.55 })); const p = at(dx0 - 0.05, 0.4); leaf.position.set(p[0], terrH(p[0], p[1]) + 1.25, p[1]); leaf.rotation.y = ry + 1.15; grp.add(leaf); }
    // menu board left of the door
    { const mb = canvasTex(THREE, 0.5, 0.95, 80, (g) => { R(g, 0, 0, 0.5, 0.95, '#2b2b2d'); R(g, 0.03, 0.03, 0.47, 0.92, '#f1ebdc'); for (let i = 0; i < 6; i++) R(g, 0.06, 0.08 + i * 0.14, 0.44, 0.19 + i * 0.14, ['#d9b07a', '#c8553a', '#e8c35a', '#6c8f4a', '#d98a3a', '#b8442e'][i]); });
      put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.95), new THREE.MeshLambertMaterial({ map: mb })), dx0 - 0.5, 0.13, 1.7); }
    // rain pipe at the right end, grey rubbish bin at the left of the door
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.8, 8), M('#e4dfd8')), len - 0.15, 0.14, 2.4);
    { const p = at(dx0 - 1.25, 0.35), b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.95, 0.4), M('#a7abb0')); b.position.set(p[0], terrH(p[0], p[1]) + 0.48, p[1]); b.rotation.y = ry; grp.add(b); addCircle(p[0], p[1], 0.25); }
    return grp;
  },
  // Champa Thai-Lao-Imbiss, Planiestrasse (Maps photos 07/2021, viewed only): warm orange plaster front with white-framed multi-pane glass
  // doors, long red awning with white lettering "CHAMPA" / "IMBISS Thai - Lao-Spezialitaeten", small terrace of dark tables with black chairs,
  // a folded green parasol and big terracotta pots with shrubs.
  champa(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(9, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 3.7, sx = len / 9, ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 9, H, '#d79a62'); for (let k = 0; k < 10; k++) R(g, 0, k * 0.4, 9, k * 0.4 + 0.012, '#c98b55');
      R(g, 0, 0, 9, 0.3, '#8a6a4c');
      const glass = (x0, x1, y0, y1, cols, rows) => { R(g, x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08, '#f2eee4'); R(g, x0, y0, x1, y1, '#31383c'); R(g, x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, '#7f97a3'); R(g, x0 + 0.04, (y0 + y1) / 2 + 0.2, x1 - 0.04, y1 - 0.04, '#e0b878');   // warm interior glow in the upper part
        for (let i = 1; i < cols; i++) R(g, x0 + (x1 - x0) * i / cols - 0.025, y0, x0 + (x1 - x0) * i / cols + 0.025, y1, '#f2eee4'); for (let j = 1; j < rows; j++) R(g, x0, y0 + (y1 - y0) * j / rows - 0.025, x1, y0 + (y1 - y0) * j / rows + 0.025, '#f2eee4'); };
      glass(0.4, 2.7, 0.4, 2.75, 3, 4); glass(3.0, 5.3, 0.4, 2.75, 3, 4); glass(5.7, 7.0, 0.3, 2.65, 2, 4); glass(7.4, 8.7, 0.4, 2.75, 2, 4);
      R(g, 6.2, 0.0, 6.8, 0.3, '#8a6a4c');
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // red awning: sloped, with white lettering on the valance
    { const aw = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 1.5), M('#c4202a')), p = at(len / 2, 0.85); aw.position.set(p[0], terrH(p[0], p[1]) + 3.0, p[1]); aw.rotation.set(0.2, ry, 0, 'YXZ'); grp.add(aw); }
    const vl = canvasTex(THREE, len, 0.42, 80, (g) => { R(g, 0, 0, len, 0.42, '#c4202a'); g.save(); g.scale(1, -1); g.fillStyle = '#fff6ee'; g.textAlign = 'center'; const f = Math.min(0.26, len * 0.04); g.font = 'bold ' + f + 'px Arial'; g.fillText('CHAMPA', len * 0.2, -0.13); g.font = 'bold ' + (f * 0.72) + 'px Arial'; g.fillText('IMBISS Thai-Lao', len * 0.63, -0.17); g.fillText('Spezialitäten', len * 0.63, -0.03); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.42), new THREE.MeshLambertMaterial({ map: vl })), len / 2, 1.62, 2.85);
    // terrace: three small dark tables with two black chairs each (chairs are separate so cars can knock them over)
    for (const [u0_, d] of [[1.5, 1.9], [4.1, 1.9], [6.8, 2.1]]) { const u = u0_ * sx;
      const p = at(u, d), t = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.75), M('#3d2e26')), lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), M('#222')); top.position.y = 0.74; lg.position.y = 0.36; t.add(top, lg);
      t.position.set(p[0], terrH(p[0], p[1]), p[1]); t.rotation.y = ry; grp.add(t);
      for (const sgn of [-1, 1]) { const ch = new THREE.Group(), c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), M('#1d1d1f')); c.position.y = 0.45; const bk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.04), M('#1d1d1f')); bk.position.set(0, 0.7, sgn * 0.2);
        ch.add(c, bk); for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.43, 0.03), M('#2a2a2c')); l.position.set(lx, 0.215, lz); ch.add(l); }
        const q = at(u + sgn * 0.62, d); ch.position.set(q[0], terrH(q[0], q[1]), q[1]); ch.rotation.y = ry + (sgn > 0 ? Math.PI / 2 : -Math.PI / 2) ; grp.add(ch); } }
    // folded green parasol and terracotta pots with shrubs
    { const p = at(len - 0.4, 2.6), g2 = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), M('#6e6e6a')), fold = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.6, 8), M('#2f5d3a')), base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), M('#8c8f92')); pole.position.y = 1.1; fold.position.y = 1.5; base.position.y = 0.05; g2.add(pole, fold, base); g2.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g2); }
    for (const u of [-0.1, len - 0.2]) { const p = at(u, 0.7), g3 = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.6, 12), M('#b8602f')), sh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 9, 7), M('#3d6a35')); pot.position.y = 0.3; sh.position.y = 1.05; sh.scale.y = 1.25; g3.add(pot, sh); g3.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g3); addCircle(p[0], p[1], 0.45); }
    return grp;
  },

  // Caliente Cafe-Bar, Bahnhofstrasse (Street View 09/2023 + Maps photos, viewed only): dark recessed glass bar front under a brown modern
  // office block, small white "Caliente" sign board, long pavement terrace with white parasols, beige rattan armchairs and low tables.
  caliente(env, spec) {
    const { THREE, terrH } = env, grp = CUSTOM.erdinger(env, { ...spec, terr: { paraCols: ['#f3f1ea', '#f3f1ea', '#e6e2d6'], plainPara: true, chair: '#b69a76', back: '#a98c68', top: '#6b4f33', cloth: '#7a5c3c', rows: 2, pots: 4, noSign: true } });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz], L = wl.L, ry = Math.atan2(nx, nz);
    const len = Math.min(10, L - 0.4), u0 = Math.max(0.2, Math.min(L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d];
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 10, H = 3.2, ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 10, H, '#6d5a49'); R(g, 0, 2.7, 10, 3.2, '#4a3d33');
      R(g, 0.4, 0.15, 9.6, 2.55, '#1b1c1e'); for (let k = 0; k < 6; k++) R(g, 0.4 + k * 1.6, 0.15, 0.46 + k * 1.6, 2.55, '#2e2f31');
      R(g, 0.46, 0.9, 9.6, 2.5, '#2b3a40'); R(g, 0.46, 0.15, 9.6, 0.9, '#171819');
      for (const lx of [1.5, 4.0, 6.5, 8.6]) { R(g, lx, 2.3, lx + 0.4, 2.4, '#f2d9a0'); }
      R(g, 5.6, 0.15, 7.0, 2.2, '#222426'); R(g, 6.26, 0.15, 6.34, 2.2, '#0e0e0f');
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    const sg = canvasTex(THREE, 2.2, 0.55, 100, (g) => { R(g, 0, 0, 2.2, 0.55, '#f2f0ea'); g.save(); g.scale(1, -1); g.fillStyle = '#1a1a1a'; g.font = 'italic 0.32px Georgia'; g.textAlign = 'center'; g.fillText('Caliente', 1.1, -0.27); g.font = '0.1px Arial'; g.fillText('CAFE-BAR', 1.1, -0.12); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshLambertMaterial({ map: sg })), len * 0.3, 0.14, 2.35);
    return grp;
  },

  // Mieder Müller (Maps photo 09/2017, viewed only): white plastered corner house, red-framed glass double door in the middle, two red-framed display
  // windows with mannequins, red pilasters, light-grey sign band "mieder müller" in dark lowercase, small white canopy over the door, flower pot.
  miedermueller(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(9, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 9, H = 4.2, RED = '#c8202a', ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 9, H, '#f1efe9'); R(g, 0, 0, 9, 0.35, '#d8d4c8');
      for (const x of [0, 1.9, 7.0, 8.8]) R(g, x, 0, x + 0.2, 3.1, RED);
      const win = (x0, x1) => { R(g, x0, 0.4, x1, 3.0, RED); R(g, x0 + 0.1, 0.5, x1 - 0.1, 2.9, '#a9b6bb'); R(g, x0 + 0.1, 0.5, x1 - 0.1, 1.2, '#8c9a9f'); R(g, x0 + (x1 - x0) / 2 - 0.05, 0.5, x0 + (x1 - x0) / 2 + 0.05, 2.9, RED);
        R(g, x0 + 0.4, 0.55, x0 + 1.0, 1.9, '#e0d8cc'); R(g, x0 + 0.5, 1.9, x0 + 0.9, 2.2, '#d4b49a'); R(g, x0 + 0.55, 2.2, x0 + 0.85, 2.5, '#e3cdb8'); };
      win(2.1, 4.1); win(5.0, 6.9); // two display windows with mannequins
      R(g, 4.2, 0.0, 4.9, 2.9, RED); R(g, 4.28, 0.0, 4.82, 2.8, '#9fb0b6'); R(g, 4.53, 0.0, 4.57, 2.8, RED);
      for (const x of [0.25, 7.3]) { R(g, x, 0.9, x + 1.3, 2.3, '#e8e5dc'); R(g, x + 0.1, 1.0, x + 1.2, 2.2, '#7c8d94'); R(g, x + 0.62, 1.0, x + 0.68, 2.2, '#e8e5dc'); }
      for (const x of [0.4, 2.9, 5.4, 7.9]) { R(g, x - 0.05, 3.55, x + 0.8, 4.2, '#e9e6de'); R(g, x, 3.6, x + 0.75, 4.2, '#6d7e86'); R(g, x + 0.34, 3.6, x + 0.4, 4.2, '#e9e6de'); }
      R(g, 0, 3.15, 9, 3.55, '#d9d8d4'); g.save(); g.scale(1, -1); g.fillStyle = '#2b2b2d'; g.font = 'bold 0.27px Georgia'; g.textAlign = 'center'; g.fillText('mieder müller', 4.5, -3.28); g.restore();
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // small white canopy over the door
    put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.6), M('#f4f3ee')), 4.55 * sx, 0.35, 2.95);
    // flower pot with white blooms left of the door
    { const p = at(4.0 * sx, 0.55), g2 = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 10), M('#8d8f90')), fl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), M('#f3f0e6')); pot.position.y = 0.18; fl.position.y = 0.55; fl.scale.y = 0.7; g2.add(pot, fl); g2.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g2); addCircle(p[0], p[1], 0.22); }
    return grp;
  },

  // Hagenlocher Raumausstattung (Maps photos 06/2022 + 05/2026, viewed only): plastered house, dark navy fascia with white "HAGENLOCHER" lettering,
  // tall floor-to-ceiling shop windows in grey frames showing fabric/wallpaper sample racks, glass door with green-white sticker and opening hours, house no. 13.
  hagenlocher(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(10, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 10, H = 3.7, ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 10, H, '#e0ddd5'); R(g, 0, 0, 10, 0.3, '#b9b4a8');
      R(g, 0, 3.05, 10, 3.65, '#1c3558'); g.save(); g.scale(1, -1); g.fillStyle = '#f4f4f0'; g.font = 'bold 0.4px Arial'; g.textAlign = 'center'; g.fillText('HAGENLOCHER', 5.0, -3.2); g.restore();
      const win = (x0, x1) => { R(g, x0, 0.3, x1, 3.0, '#4b4f54'); R(g, x0 + 0.1, 0.4, x1 - 0.1, 2.9, '#8da0a8'); R(g, x0 + 0.1, 2.0, x1 - 0.1, 2.9, '#9db0b8');
        for (let k = 0; k < 8; k++) R(g, x0 + 0.25 + k * (x1 - x0 - 0.5) / 8, 1.5, x0 + 0.25 + (k + 0.7) * (x1 - x0 - 0.5) / 8, 2.6, ['#b3463a', '#d9c9a0', '#3f6a8a', '#c9b79a', '#7a8f6a', '#e8e2d4', '#8a5a7a', '#caa75a'][k]);
        R(g, x0 + 0.1, 1.0, x1 - 0.1, 1.2, '#f2f0ea'); for (let k = 0; k < 5; k++) R(g, x0 + 0.3 + k * 0.45, 0.45, x0 + 0.62 + k * 0.45, 1.0, '#2f3235');
        R(g, x0 + (x1 - x0) / 2 - 0.04, 0.3, x0 + (x1 - x0) / 2 + 0.04, 3.0, '#4b4f54'); };
      win(0.3, 3.3); win(3.5, 6.5);
      R(g, 6.8, 0.3, 8.2, 3.0, '#4b4f54'); R(g, 6.9, 0.3, 8.1, 2.9, '#6f8087'); R(g, 7.45, 0.3, 7.55, 2.9, '#4b4f54'); R(g, 7.0, 1.7, 7.4, 2.3, '#e4f0e0'); R(g, 7.6, 1.2, 8.0, 2.2, '#f4f4ee');
      for (let k = 0; k < 4; k++) R(g, 7.65, 1.35 + k * 0.2, 7.95, 1.4 + k * 0.2, '#555');
      R(g, 8.8, 0.3, 9.4, 2.4, '#4b4f54'); R(g, 8.9, 0.4, 9.3, 2.3, '#7f939a'); R(g, 8.4, 2.5, 8.7, 2.8, '#f2f2ee');
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    return grp;
  },

  // Oliver Britsch Juwelier & Goldschmiede (Maps photo 04/2026, viewed only): white plastered house, long white retractable awning printed
  // "Oliver Britsch" (script) and "Juwelier · Goldschmiede", three dark-framed small-pane display windows, dark glass door at the left,
  // round-crowned street tree in front, hanging flag banner with pink flowers at the right edge.
  britsch(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(10, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 10, H = 3.6, ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 10, H, '#efede7'); R(g, 0, 0, 10, 0.4, '#cfcabd');
      R(g, 0.4, 0.4, 2.1, 2.7, '#2b2c2e'); R(g, 0.5, 0.45, 2.0, 2.6, '#53666e'); R(g, 1.2, 0.45, 1.26, 2.6, '#2b2c2e'); R(g, 0.5, 1.5, 2.0, 1.56, '#2b2c2e');
      const win = (x0, x1) => { R(g, x0, 0.8, x1, 2.7, '#2b2c2e'); R(g, x0 + 0.08, 0.88, x1 - 0.08, 2.62, '#6d8189'); for (let k = 1; k < 3; k++) R(g, x0 + k * (x1 - x0) / 3 - 0.03, 0.88, x0 + k * (x1 - x0) / 3 + 0.03, 2.62, '#2b2c2e'); R(g, x0 + 0.08, 1.5, x1 - 0.08, 1.55, '#2b2c2e');
        R(g, x0 + 0.3, 0.95, x1 - 0.3, 1.1, '#d9c89a'); for (let k = 0; k < 4; k++) R(g, x0 + 0.4 + k * (x1 - x0 - 0.8) / 4, 1.15, x0 + 0.55 + k * (x1 - x0 - 0.8) / 4, 1.4, '#e3c864'); };
      win(2.9, 5.2); win(5.5, 7.8); win(8.1, 9.8);
      R(g, 0, 3.1, 10, 3.6, '#e7e4dc');
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // white awning with printed lettering on the front valance
    const vt = canvasTex(THREE, len, 0.4, 55, (g) => { R(g, 0, 0, len, 0.4, '#f6f5f0'); g.save(); g.scale(1, -1); g.fillStyle = '#25272a'; g.font = 'italic 0.22px Georgia'; g.fillText('Oliver Britsch', 0.3, -0.14); g.font = '0.17px Arial'; g.textAlign = 'right'; g.fillText('Juwelier · Goldschmiede', len - 0.3, -0.14); g.restore(); });
    const aw = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 1.3), M('#f4f3ee')); put(aw, len / 2, 0.75, 3.0); aw.rotation.set(0.15, ry, 0, 'YXZ');
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 0.4), new THREE.MeshLambertMaterial({ map: vt })), len / 2, 1.4, 2.78);
    // round-crowned street tree in front of the door
    { const p = at(-0.7, 2.2), g2 = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.4, 8), M('#4f3f30')), cr = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), M('#4b7f3a')); tr.position.y = 1.2; cr.position.y = 2.9; g2.add(tr, cr); g2.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g2); addCircle(p[0], p[1], 0.3); }
    // hanging flag banner with pink flowers at the right edge
    const fl = canvasTex(THREE, 0.6, 1.8, 60, (g) => { R(g, 0, 0, 0.6, 1.8, '#f2f0ea'); for (const [x, y] of [[0.2, 1.4], [0.42, 1.1], [0.25, 0.8], [0.4, 0.5]]) { g.fillStyle = '#d9468a'; g.beginPath(); g.arc(x, y, 0.1, 0, 7); g.fill(); g.fillStyle = '#7ab04a'; g.beginPath(); g.arc(x + 0.1, y - 0.08, 0.05, 0, 7); g.fill(); } });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.8), new THREE.MeshLambertMaterial({ map: fl, side: THREE.DoubleSide })), len + 0.1, 0.5, 2.6);
    return grp;
  },

  // Handy Doktor-BB, Wettbachstrasse 29 (Maps photo 06/2026, viewed only): red-brick corner house, white-plastered ground floor on a granite plinth,
  // white sign band "Handy Doktor - BB" (red/blue lettering) with phone number, window with white blind and blue Lycamobile poster, brown-framed glass
  // corner door with three granite steps, house number 29.
  handydoktor(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(7, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 7, H = 3.4, ft = canvasTex(THREE, len, H, 60, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 7, H, '#f1f0ec'); R(g, 0, 0, 7, 0.6, '#9b9a98'); for (let k = 0; k < 3; k++) R(g, 0, 0.2 * k + 0.19, 7, 0.2 * k + 0.2, '#868583');
      // sign band
      R(g, 0, 2.55, 7, 3.3, '#fbfbf9'); R(g, 0, 2.55, 7, 2.6, '#c9c9c6'); g.save(); g.scale(1, -1); g.font = 'bold 0.42px Arial'; g.textAlign = 'left'; g.fillStyle = '#c8202a'; g.fillText('Handy', 0.35, -2.98); g.fillStyle = '#1f3f8f'; g.fillText('Doktor', 1.6, -2.98); g.fillStyle = '#c8202a'; g.fillText('- BB', 3.2, -2.98); g.font = '0.13px Arial'; g.fillStyle = '#2b2b2b'; g.fillText('Tel.: 07031 / 49 109 44   www.handydoktor-bb.de', 0.35, -2.72); g.restore();
      // window with blind + poster
      R(g, 0.4, 0.8, 3.7, 2.4, '#f6f6f2'); R(g, 0.5, 0.9, 3.6, 2.3, '#35495a'); R(g, 0.5, 1.9, 3.6, 2.3, '#e9e9e3'); R(g, 2.2, 0.95, 3.1, 2.25, '#1c3f7c'); R(g, 2.3, 2.0, 3.0, 2.15, '#6ab2e8'); R(g, 2.35, 1.1, 3.0, 1.4, '#e8f0f6'); R(g, 1.0, 1.0, 1.8, 1.6, '#cdd5da');
      // corner door (brown frame, glass)
      R(g, 4.5, 0.55, 6.3, 2.5, '#6b3f2a'); R(g, 4.62, 0.55, 6.18, 2.4, '#b9c8cc'); for (let k = 0; k < 8; k++) R(g, 4.7 + k * 0.18, 0.55, 4.72 + k * 0.18, 2.4, '#7d8a8f');
      R(g, 6.55, 1.1, 6.85, 1.5, '#e8e8e2'); g.save(); g.scale(1, -1); g.fillStyle = '#444'; g.font = '0.22px Arial'; g.fillText('29', 6.62, -1.4); g.restore();
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // three granite steps up to the door
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16 * (3 - k), 0.3), M('#8d8b88')), 5.4 * sx, 0.2 + (k + 1) * 0.28, 0.08 * (3 - k));
    return grp;
  },

  // Reisebuero Levent Fly, Wettbachstrasse 21/23 (Street View 09/2023 + Maps logo, viewed only): yellow plastered house, ground floor with two brown
  // wooden garage doors, a grey side door in a red-brick frame and a small shop window in red brick with blue plinth; cream sign board with navy
  // italic "Levent Fly" and plane; A-frame board on the pavement; beige roller-blind windows upstairs.
  leventfly(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(12, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 12, H = 3.2, ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 12, H, '#cdbf8e'); R(g, 0, 0, 12, 0.25, '#a69d78');
      const garage = (x0, x1) => { R(g, x0, 0.1, x1, 2.5, '#6b3d24'); for (let k = 0; k < 6; k++) R(g, x0 + 0.1, 0.2 + k * 0.38, x1 - 0.1, 0.22 + k * 0.38, '#5a3220'); R(g, x1 - 0.5, 1.0, x1 - 0.4, 1.2, '#cfcfcf'); R(g, x1 - 0.7, 1.6, x1 - 0.2, 1.8, '#f4f4f0'); };
      garage(0.2, 2.8); garage(8.8, 11.6);
      R(g, 3.0, 0.1, 8.5, 2.7, '#a4452f'); for (let k = 0; k < 10; k++) for (let j = 0; j < 12; j++) if ((j + k) % 2 === 0) R(g, 3.0 + j * 0.46, 0.1 + k * 0.26, 3.0 + j * 0.46 + 0.02, 0.1 + k * 0.26 + 0.26, '#8d3a28');
      R(g, 3.3, 0.1, 4.3, 2.3, '#3c4146'); R(g, 3.4, 0.2, 4.2, 2.2, '#585e63');
      R(g, 4.6, 0.7, 7.1, 2.4, '#2a2b2d'); R(g, 4.7, 0.8, 7.0, 2.3, '#b4ced0'); R(g, 4.7, 0.8, 7.0, 1.0, '#2f6fb0'); R(g, 4.9, 1.0, 6.8, 1.15, '#8b6a45'); R(g, 5.2, 1.15, 5.6, 1.55, '#d8dad8'); R(g, 6.0, 1.15, 6.5, 1.8, '#e07a2d'); R(g, 5.0, 1.8, 6.8, 2.3, '#cfd9dc');
      R(g, 7.3, 0.9, 8.2, 2.1, '#f1f1ec'); R(g, 7.4, 1.0, 8.1, 2.0, '#9dc3d8');
      R(g, 3.4, 2.65, 7.8, 3.15, '#f2eddc'); g.save(); g.scale(1, -1); g.fillStyle = '#1b2a62'; g.font = 'italic bold 0.36px Georgia'; g.textAlign = 'center'; g.fillText('Levent Fly', 5.5, -2.9); g.restore(); g.fillStyle = '#1b2a62'; g.beginPath(); g.moveTo(7.0, 2.8); g.lineTo(7.5, 2.95); g.lineTo(7.1, 2.98); g.lineTo(7.2, 3.08); g.lineTo(7.05, 3.0); g.closePath(); g.fill();
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // brick sill step in front of the window and a pavement A-frame board
    put(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.35), M('#8c3f2b')), 5.9 * sx, 0.3, 0.1);
    { const p = at(7.6 * sx, 0.8), g2 = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.03), M('#e8e0b8')), b = a.clone(); a.position.set(0, 0.45, 0.14); a.rotation.x = -0.18; b.position.set(0, 0.45, -0.14); b.rotation.x = 0.18; g2.add(a, b); g2.position.set(p[0], terrH(p[0], p[1]), p[1]); g2.rotation.y = ry; grp.add(g2); }
    return grp;
  },

  // Zeile Raumausstattung, Wettbachstrasse 25-27 (Maps Street View photo 06/2022, viewed only): white plastered house with a long glass ground-floor
  // front in white aluminium frames, colourful fabric-stripe band above the glass, long grey glass-and-steel canopy, white double glass door at the right
  // end, vertical red "Zeile" blade sign at the left corner, parking sign pole.
  zeile(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(18, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 18, H = 3.5, cols = ['#7fb04a', '#e8c43a', '#d9453a', '#e58aa8', '#3f7fbf', '#f2eddc', '#c9772e', '#8a5aa0'], ft = canvasTex(THREE, len, H, 50, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 18, H, '#f0efea'); R(g, 0, 0, 18, 0.35, '#c8c6c0');
      // fabric stripe band
      for (let k = 0; k < 36; k++) R(g, k * 0.5, 2.85, (k + 1) * 0.5, 3.3, cols[(k * 3 + (k >> 2)) % cols.length]);
      R(g, 0, 3.3, 18, 3.35, '#d4d2cc');
      // glass front: white frames, glass, colourful curtains inside
      for (let k = 0; k < 11; k++) { const x0 = 0.3 + k * 1.2; R(g, x0, 0.35, x0 + 1.2, 2.85, '#fafaf8'); R(g, x0 + 0.07, 0.42, x0 + 1.13, 2.78, '#5e7078'); R(g, x0 + 0.07, 1.8, x0 + 1.13, 2.78, '#7f929a'); if (k % 2 === 0) R(g, x0 + 0.2, 0.45, x0 + 0.95, 2.3, cols[(k * 2) % cols.length]); else R(g, x0 + 0.3, 0.45, x0 + 0.9, 1.0, '#c26a3a'); }
      // double glass door at the right end
      R(g, 13.6, 0.35, 17.6, 2.85, '#fafaf8'); R(g, 13.7, 0.42, 15.55, 2.78, '#9db2ba'); R(g, 15.65, 0.42, 17.5, 2.78, '#9db2ba'); R(g, 15.57, 0.35, 15.63, 2.85, '#fafaf8'); R(g, 14.0, 0.9, 15.2, 2.2, '#e8d9a0'); R(g, 16.0, 0.9, 17.2, 2.2, '#e9b8c8'); R(g, 15.3, 1.1, 15.5, 1.6, '#444'); R(g, 15.7, 1.1, 15.9, 1.6, '#444');
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // long grey glass-and-steel canopy
    const can = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 1.3), new THREE.MeshLambertMaterial({ color: '#8f9ba1' })); put(can, len / 2, 0.75, 3.05); can.rotation.set(0.1, ry, 0, 'YXZ');
    for (const u of [0.3, len / 2, len - 0.3]) put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.2), M('#3a3f42')), u, 0.65, 3.0);
    // vertical red Zeile blade sign at the left corner
    const bs = canvasTex(THREE, 0.45, 1.8, 70, (g) => { R(g, 0, 0, 0.45, 1.8, '#c8202a'); g.save(); g.translate(0.22, 0.9); g.rotate(-Math.PI / 2); g.scale(1, -1); g.fillStyle = '#f6f6f2'; g.font = 'italic bold 0.3px Georgia'; g.textAlign = 'center'; g.fillText('Zeile', 0, 0.1); g.restore(); });
    for (const sg of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.8), new THREE.MeshLambertMaterial({ map: bs, side: THREE.DoubleSide })); put(m, 0.0, 0.5, 3.6); m.rotation.y = ry + sg; }
    // parking sign pole
    { const p = at(1.2, 1.7), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), M('#8b8f92')), sgn = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.02), M('#1f5fb0')); pole.position.set(p[0], terrH(p[0], p[1]) + 1.3, p[1]); sgn.position.set(p[0], terrH(p[0], p[1]) + 2.4, p[1]); sgn.rotation.y = ry; grp.add(pole, sgn); addCircle(p[0], p[1], 0.1); }
    return grp;
  },

  // Gustaggio Pizzathek, Mercedesstrasse 3 (Maps Street View photo 06/2022, viewed only): modern grey-clad block with a big glass ground-floor front
  // and coloured window strips above, small dark sign panel with gold "GUSTAGGIO", big square black parasols over grey metal tables with black
  // chairs with wooden slat seats, olive trees in black planters, steel rail.
  gustaggio(env, spec) {
    const { THREE, terrH } = env, grp = CUSTOM.erdinger(env, { ...spec, terr: { paraCols: ['#26282b', '#26282b', '#26282b'], plainPara: true, chair: '#a67c52', back: '#2a2b2d', top: '#8e949a', cloth: '#9ea4aa', rows: 2, pots: 5, noSign: true } });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz], L = wl.L, ry = Math.atan2(nx, nz);
    const len = Math.min(12, L - 0.4), u0 = Math.max(0.2, Math.min(L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d];
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 12, H = 3.75, cols = ['#2f6fb8', '#e8892d', '#f0d23a', '#e0709a'], ft = canvasTex(THREE, len, H, 50, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 12, H, '#7c828a'); R(g, 0, 0, 12, 0.3, '#4e5358');
      for (let k = 0; k < 9; k++) R(g, 0.3 + k * 1.3, 0.3, 0.38 + k * 1.3, 3.2, '#2b2e32');
      R(g, 0.3, 0.3, 11.9, 3.2, 'rgba(0,0,0,0)'); for (let k = 0; k < 9; k++) { R(g, 0.38 + k * 1.3, 0.35, 1.6 + k * 1.3, 3.15, k % 3 === 1 ? '#3b4a52' : '#56707c'); R(g, 0.38 + k * 1.3, 2.3, 1.6 + k * 1.3, 3.15, k % 3 === 1 ? '#4c6270' : '#7d99a6'); }
      R(g, 0, 3.5, 12, 3.7, '#4a4f55');
      R(g, 3.8, 3.05, 5.4, 3.45, '#1b1c1e'); g.save(); g.scale(1, -1); g.fillStyle = '#d9b96a'; g.font = 'bold 0.2px Georgia'; g.textAlign = 'center'; g.fillText('GUSTAGGIO', 4.6, -3.19); g.restore();
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    return grp;
  },
  // Hohl Optik, Planiestrasse (Maps photos 2022, viewed only): white plastered house, tall black-framed shop windows over a light stone plinth,
  // black vertical banners "NACHTS BESSER SEHEN" with the red logo, a black disc blade sign with red rings, vertical white/red "HOHL OPTIK"
  // lettering on the entrance pier, red-framed entrance recess with red carpet, three stone steps with a steel handrail.
  hohl(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(9, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const sx = len / 9, H = 4.4, ft = canvasTex(THREE, len, H, 55, (g) => {
      g.scale(sx, 1); R(g, 0, 0, 9, H, '#ebe9e4'); R(g, 0, 0, 9, 0.9, '#c9c3b3'); for (let k = 0; k < 4; k++) R(g, 0, k * 0.22, 9, k * 0.22 + 0.01, '#b3ac9a');
      const win = (x0, x1) => { R(g, x0 - 0.1, 0.9, x1 + 0.1, 3.4, '#17181a'); R(g, x0, 1.0, x1, 3.3, '#44555c'); R(g, x0, 2.3, x1, 3.3, '#5f7479'); R(g, x0, 1.0, x1, 1.6, '#2d393e');
        R(g, x0 + (x1 - x0) / 2 - 0.04, 1.0, x0 + (x1 - x0) / 2 + 0.04, 3.3, '#17181a'); R(g, x0, 2.78, x1, 2.84, '#17181a'); };
      win(0.7, 3.2); win(4.0, 6.3);
      // entrance recess framed in red
      R(g, 6.55, 0.0, 8.75, 3.0, '#bf1f27'); R(g, 6.7, 0.0, 8.6, 2.9, '#181716'); R(g, 6.85, 0.1, 8.45, 2.8, '#2b2d30'); R(g, 7.5, 0.1, 7.55, 2.8, '#101010'); R(g, 6.85, 2.7, 8.45, 2.8, '#101010');
      for (const lx of [7.0, 7.6, 8.1]) R(g, lx, 2.45, lx + 0.25, 2.55, '#f6e2b0');
      // upper floor windows
      for (const x of [0.9, 3.6, 6.6]) { R(g, x - 0.08, 3.5, x + 1.0, 4.4, '#cfcfca'); R(g, x, 3.6, x + 0.9, 4.4, '#4a5a66'); R(g, x + 0.43, 3.6, x + 0.47, 4.4, '#e6e6e0'); }
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: ft })), len / 2, 0.08, H / 2);
    // black banners with NACHTS BESSER SEHEN
    const bn = canvasTex(THREE, 0.7, 2.4, 80, (g) => { R(g, 0, 0, 0.7, 2.4, '#111214'); g.save(); g.translate(0.35, 1.45); g.rotate(-Math.PI / 2); g.scale(1, -1); g.fillStyle = '#f2f2ee'; g.font = 'bold 0.14px Arial'; g.textAlign = 'center'; g.fillText('NACHTS BESSER SEHEN', 0, 0.05); g.restore(); g.fillStyle = '#c8202a'; g.beginPath(); g.arc(0.35, 0.22, 0.11, 0, 7); g.fill(); g.fillStyle = '#111214'; g.beginPath(); g.arc(0.35, 0.22, 0.055, 0, 7); g.fill(); });
    for (const u of [0.25 * sx, 3.45 * sx]) put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.4), new THREE.MeshLambertMaterial({ map: bn })), u + 0.2, 0.15, 2.0);
    // vertical HOHL OPTIK lettering on the pier left of the entrance
    const vt = canvasTex(THREE, 0.5, 2.2, 80, (g) => { R(g, 0, 0, 0.5, 2.2, '#f4f2ee'); g.save(); g.translate(0.27, 1.1); g.rotate(-Math.PI / 2); g.scale(1, -1); g.font = 'bold 0.3px Arial'; g.textAlign = 'center'; g.fillStyle = '#c8202a'; g.fillText('HOHL OPTIK', 0, 0.1); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), new THREE.MeshLambertMaterial({ map: vt })), 6.3 * sx + 0.1, 0.2, 2.3);
    // black disc blade sign with red rings, at the left corner, projecting
    { const rg = canvasTex(THREE, 1, 1, 128, (g) => { g.fillStyle = '#121214'; g.beginPath(); g.arc(0.5, 0.5, 0.5, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { g.strokeStyle = '#d3202a'; g.lineWidth = 0.05; g.beginPath(); g.arc(0.5, 0.5, 0.42 - i * 0.1, 0, 7); g.stroke(); } g.fillStyle = '#d3202a'; g.beginPath(); g.arc(0.5, 0.5, 0.06, 0, 7); g.fill(); });
      for (const sg of [1, -1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshBasicMaterial({ map: rg, transparent: true, alphaTest: 0.3 })); put(m, 0.1, 0.9, 3.5); m.rotation.y = ry + sg * Math.PI / 2; }
      put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), M('#202020')), 0.1, 0.45, 3.5); }
    // red carpet and three steps with a steel handrail to the right of the entrance
    put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 1.4), M('#b8202a')), 7.6 * sx + 0.1, 0.9, 0.02);
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12 * (k + 1), 0.35), M('#aaa597')), len - 0.9, 1.05 - k * 0.35, 0.06 * (k + 1));
    put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.04), M('#aab0b6')), len - 0.9, 0.2, 0.95);
    { const p = at(len + 0.1, 1.6), b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), M('#7a7d82')); b.position.set(p[0], terrH(p[0], p[1]) + 0.4, p[1]); grp.add(b); addCircle(p[0], p[1], 0.12); }
    return grp;
  },
  // Salva's Curry-Truck, Mercedesstrasse 4 (Maps photos, viewed only): black food trailer, white chalk-style logo, serving hatch with
  // small awning, black menu board on an easel, two standing tables.
  salva(env, spec) {
    const { THREE, terrH, addCircle, scene } = env, grp = new THREE.Group(); scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    // flip: the wall it was placed against (a demolished block, see GONE in city.html) is gone, so the hatch faces the open square
    const fl = spec.flip ? -1 : 1, nx = wl.nx * fl, nz = wl.nz * fl, tx = nz, tz = -nx, M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const c0 = [spec.at[0] + nx * 2.2, spec.at[1] + nz * 2.2], y = terrH(c0[0], c0[1]), ry = Math.atan2(nx, nz);
    const P = (u, d) => [c0[0] + tx * u + nx * d, c0[1] + tz * u + nz * d];          // u along the trailer, d out of the hatch side
    const place = (o, u, d, yy = 0, rot = 0) => { const p = P(u, d); o.position.set(p[0], terrH(p[0], p[1]) + yy, p[1]); o.rotation.y = ry + rot; grp.add(o); return o; };
    const box = (w, h, d, c, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || M(c)); m.castShadow = true; return m; };
    // dusty gravel pitch (reviews: "gravel, a bit dusty"; aerial: compacted grey ground) with tyre tracks
    const GW = 20, GD = 17, gv = canvasTex(THREE, GW, GD, 12, (g) => { R(g, 0, 0, GW, GD, '#aca699');
      const rnd = (k) => { const a = Math.sin(k * 12.9898) * 43758.5453; return a - Math.floor(a); };
      for (let i = 0; i < 1400; i++) { g.fillStyle = i % 3 ? '#a09a8e' : '#bcb6aa'; g.fillRect(rnd(i) * GW, rnd(i + 0.5) * GD, 0.25, 0.25); }
      for (const x of [13.0, 14.8]) R(g, x, 0, x + 0.5, 9.0, 'rgba(130,124,112,0.5)');          // tyre tracks to the van
      // soft, ragged edge: keep an irregular blob, fade it out over ~2 m
      g.globalCompositeOperation = 'destination-in'; const gr = g.createRadialGradient(GW / 2, GD / 2, 0, GW / 2, GD / 2, GD / 2);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(GW / 2, GD / 2); g.scale(GW / GD, 1); g.translate(-GW / 2, -GD / 2); g.fillStyle = gr; g.beginPath();
      for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, r = GD / 2 * (0.9 + 0.1 * rnd(k + 7)); g.lineTo(GW / 2 + Math.cos(a) * r, GD / 2 + Math.sin(a) * r); } g.fill(); g.restore(); });
    const gm = new THREE.MeshLambertMaterial({ map: gv, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD, 20, 17), gm); gp.receiveShadow = true; gp.renderOrder = 11;
    { const pa = gp.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const lx = pa.getX(i), ly = pa.getY(i), p = P(lx + 1, -ly + 4); pa.setXYZ(i, p[0], terrH(p[0], p[1]) + 0.1, p[1]); }
      gp.geometry.computeVertexNormals(); gm.side = THREE.DoubleSide; grp.add(gp); }
    // trailer
    const t = new THREE.Group(); t.position.set(c0[0], y, c0[1]); t.rotation.y = ry;   // local +z = hatch side, +x = along the trailer
    const BLK = '#1c1d1f', body = box(5.2, 2.0, 2.2, BLK); body.position.y = 1.35; t.add(body);
    const roof = box(5.3, 0.08, 2.3, '#2b2c2e'); roof.position.y = 2.38; t.add(roof);
    const vent = box(0.6, 0.3, 0.4, '#2a2a2a'); vent.position.set(1.2, 2.57, -0.2); t.add(vent);
    const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 10), M('#8e9296')); chim.position.set(-1.2, 2.67, -0.5); t.add(chim);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), M('#8e9296')); cap.position.set(-1.2, 2.95, -0.5); t.add(cap);
    for (const x of [-1.6, 1.6]) for (const z of [-1.0, 1.0]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 14), M('#111')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.4, z * 1.02); t.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.27, 10), M('#9a9da1')); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); t.add(hub); }
    // warm accent stripe all round, 0.12 m at 0.9 m
    const stripe = new THREE.MeshLambertMaterial({ color: '#e8a21a' });
    for (const z of [-1.11, 1.11]) { const s = box(5.21, 0.12, 0.02, 0, stripe); s.position.set(0, 0.9, z); t.add(s); }
    for (const x of [-2.61, 2.61]) { const s = box(0.02, 0.12, 2.21, 0, stripe); s.position.set(x, 0.9, 0); t.add(s); }
    // serving opening: dark lit interior, grey frame, steel counter, red/white awning
    const frm = box(2.6, 1.2, 0.04, '#8c8f93'); frm.position.set(-0.7, 1.6, 1.11); t.add(frm);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.05), new THREE.MeshLambertMaterial({ color: '#1b1410', emissive: '#ffc46b', emissiveIntensity: 0.18 })); inner.position.set(-0.7, 1.6, 1.12); t.add(inner);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.04), new THREE.MeshBasicMaterial({ color: '#ffd9a0' })); lamp.position.set(-0.7, 2.05, 1.15); t.add(lamp);
    const ledge = box(2.7, 0.06, 0.38, '#b4b7bb'); ledge.position.set(-0.7, 1.08, 1.3); t.add(ledge);
    const awc = canvasTex(THREE, 3.0, 0.9, 40, (g) => { for (let i = 0; i < 10; i++) R(g, i * 0.3, 0, i * 0.3 + 0.3, 0.9, i % 2 ? '#f4f1ea' : '#c8321e'); });
    const red = M('#c8321e'), awm = new THREE.MeshLambertMaterial({ map: awc });
    const aw = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.05, 0.9), [red, red, awm, awm, red, red]);
    aw.castShadow = true; aw.position.set(-0.7, 2.28, 1.53); aw.rotation.x = 0.26; t.add(aw);
    const val = box(3.0, 0.22, 0.03, 0, red); val.position.set(-0.7, 2.08, 1.97); t.add(val);
    // logos: one on the hatch side, a big one on the back, small ones on both ends
    const logoTex = (w, h) => canvasTex(THREE, w, h, 110, (g) => { R(g, 0, 0, w, h, BLK); g.save(); g.scale(1, -1); g.textAlign = 'center'; g.fillStyle = '#f4f1ea';
      g.font = `italic bold ${h * 0.34}px Georgia`; g.fillText("Salva's", w / 2, -h * 0.5); g.font = `bold ${h * 0.2}px Arial`; g.fillStyle = '#e8a21a'; g.fillText('CURRY TRUCK', w / 2, -h * 0.18); g.restore(); });
    const logo = (w, h, x, yy, z, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: logoTex(w, h) })); m.position.set(x, yy, z); m.rotation.y = r; t.add(m); };
    logo(2.0, 1.0, 1.45, 1.6, 1.115, 0); logo(3.4, 1.2, 0, 1.6, -1.115, Math.PI); logo(1.6, 0.8, 2.615, 1.55, 0, Math.PI / 2); logo(1.6, 0.8, -2.615, 1.55, 0, -Math.PI / 2);
    const hitch = box(1.2, 0.12, 0.12, '#2b2c2e'); hitch.position.set(-3.2, 0.5, 0); t.add(hitch);
    const jack = box(0.1, 0.5, 0.1, '#8e9296'); jack.position.set(-3.6, 0.25, 0); t.add(jack);
    grp.add(t);
    // chalkboard menu on a stand, angled to the approach
    const cb = canvasTex(THREE, 0.9, 1.2, 120, (g) => { R(g, 0, 0, 0.9, 1.2, '#8b5a2b'); R(g, 0.05, 0.05, 0.85, 1.15, '#1e3a2e'); g.save(); g.scale(1, -1); g.fillStyle = '#f2f2ea'; g.textAlign = 'center';
      g.font = 'bold 0.11px Arial'; g.fillText('MENÜ', 0.45, -1.0); g.font = '0.065px Arial'; ['Currywurst', 'Pommes', 'Curry-Bowl', 'Chili Cheese', 'Getränke'].forEach((s, i) => g.fillText(s, 0.45, -0.82 + i * 0.14)); g.restore(); });
    const brown = M('#8b5a2b'), board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.04), [brown, brown, brown, brown, new THREE.MeshLambertMaterial({ map: cb }), brown]);
    board.position.y = 0.7; board.rotation.x = -0.18; board.castShadow = true; const af = new THREE.Group(); af.add(board); place(af, -3.0, 2.1, 0, 0.5);
    // bistro tables with stools in front of the hatch
    const WOOD = brown, STEEL = M('#55585c');
    for (const [u, d] of [[-1.6, 2.4], [0.5, 2.6]]) {
      const tb = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16), WOOD), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), STEEL), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 12), STEEL);
      top.position.y = 1.1; pole.position.y = 0.55; foot.position.y = 0.015; top.castShadow = pole.castShadow = true; tb.add(top, pole, foot); place(tb, u, d);
      for (const s of [-1, 1]) { const st = new THREE.Group(), seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), WOOD), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6), STEEL);
        seat.position.y = 0.76; leg.position.y = 0.375; st.add(seat, leg); place(st, u + s * 0.65, d + 0.1); }
    }
    // string lights over the seating
    { const pa = P(-2.9, 3.4), pb = P(1.9, 3.6), pole = (p) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), STEEL); m.position.set(p[0], terrH(p[0], p[1]) + 1.3, p[1]); grp.add(m); };
      pole(pa); pole(pb); const bulb = new THREE.MeshBasicMaterial({ color: '#ffe2a8' }), wp = [];
      for (let i = 0; i <= 12; i++) { const f = i / 12, x = pa[0] + (pb[0] - pa[0]) * f, z = pa[1] + (pb[1] - pa[1]) * f, yy = terrH(x, z) + 2.55 - Math.sin(f * Math.PI) * 0.35;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), bulb); b.position.set(x, yy - 0.06, z); grp.add(b); wp.push(new THREE.Vector3(x, yy, z)); }
      grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wp), new THREE.LineBasicMaterial({ color: '#222' }))); }
    // bins
    for (const [u, c] of [[3.2, '#3a5f3a'], [3.8, '#3a3d41']]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.9, 12), M(c)); b.castShadow = true; place(b, u, 1.4, 0.45); }
    // the other vehicles of the pitch (aerial: a cluster of trailers/vans): a white van beside the trailer
    { const v = new THREE.Group(), vb = box(3.3, 1.75, 1.9, '#cfcfcf'); vb.position.set(-0.45, 1.2, 0); v.add(vb);
      const nose = box(0.9, 1.0, 1.9, '#cfcfcf'); nose.position.set(1.65, 0.85, 0); v.add(nose);
      const ws = box(0.05, 0.6, 1.7, '#1f2a36'); ws.position.set(1.22, 1.62, 0); ws.rotation.z = -0.35; v.add(ws);
      for (const z of [-0.96, 0.96]) { const sw = box(0.7, 0.45, 0.02, '#1f2a36'); sw.position.set(0.8, 1.6, z); v.add(sw); const st = box(3.4, 0.06, 0.02, '#8a8f96'); st.position.set(-0.4, 1.0, z); v.add(st); }
      for (const x of [-2.1, 2.1]) { const bp = box(0.1, 0.2, 1.92, '#555555'); bp.position.set(x, 0.45, 0); v.add(bp); }
      for (const x of [-1.5, 1.4]) for (const z of [-0.95, 0.95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12), M('#111')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); v.add(w); }
      place(v, 6.4, -0.9, 0, 0.14); }
    // white pop-up tents further onto the square (aerial)
    for (const [u, d] of [[-4.0, 7.5], [-0.6, 8.2]]) { const tn = new THREE.Group(), tm = M('#f5f5f5'), roof2 = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.7, 4, 1), tm);
      roof2.rotation.y = Math.PI / 4; roof2.position.y = 2.45; roof2.castShadow = true; tn.add(roof2);
      for (const a of [-1.45, 1.45]) for (const b of [-1.45, 1.45]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), M('#d0d0d0')); l.position.set(a, 1.05, b); tn.add(l); }
      const vl = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 3.0), tm); vl.position.y = 2.0; tn.add(vl); place(tn, u, d); }
    addCircle(c0[0], c0[1], 2.6); { const p = P(6.6, -0.8); addCircle(p[0], p[1], 2.2); }
    return grp;
  },
  // KFC, Neckarstrasse (Maps photo 04/2024, viewed only): white/light-grey upper facade with big red "KFC" letters, lower wall of grey
  // wood slats, dark-framed windows, glass door; red corner tower with the white Colonel panel; drive-thru menu stand with red awning.
  kfc(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, grp = new THREE.Group(); scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len || 12, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    // facade: grey slat base, light upper, red letters
    const N = 100, H = 4.0, tex = canvasTex(THREE, len, H, 60, (g) => {
      R(g, 0, 0, len, H, '#eeeeea'); R(g, 0, 0, len, 1.25, '#7d8186'); for (let y = 0.1; y < 1.25; y += 0.12) R(g, 0, y, len, y + 0.012, '#5f6367');
      R(g, 0, 1.25, len, 1.32, '#c8202a');
      R(g, len * 0.1, 1.5, len * 0.45, 2.55, '#1f2428'); R(g, len * 0.12, 1.52, len * 0.43, 2.5, '#38454f');    // big window
      R(g, len * 0.58, 1.5, len * 0.74, 2.55, '#1f2428'); R(g, len * 0.6, 1.52, len * 0.72, 2.5, '#38454f');
      R(g, len * 0.78, 0.0, len * 0.92, 2.4, '#2a2c2f'); R(g, len * 0.79, 0.05, len * 0.91, 2.35, '#4a5a66');   // door
      g.save(); g.scale(1, -1); g.fillStyle = '#c8202a'; g.font = 'italic 900 1.1px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('KFC', len * 0.5, -3.1); g.restore();
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: tex })); put(pl, len / 2, 0.1, H / 2);
    // red corner tower with Colonel panel
    const tw = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.0, 1.2), M('#c8202a')); put(tw, -0.2, 0.7, 3.0);
    const col = canvasTex(THREE, 1.2, 1.7, 100, (g) => { R(g, 0, 0, 1.2, 1.7, '#fbfbf8'); g.fillStyle = '#c8202a'; g.fillRect(0, 0, 0.12, 1.7); g.fillRect(1.08, 0, 0.12, 1.7);
      g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(0.6, 1.05, 0.34, 0, 7); g.fill(); g.fillStyle = '#f2e0c8'; g.beginPath(); g.arc(0.6, 1.05, 0.26, 0, 7); g.fill();
      g.fillStyle = '#e8e8e8'; g.beginPath(); g.arc(0.6, 1.3, 0.2, 0, 7); g.fill(); g.fillStyle = '#c8202a'; g.fillRect(0.4, 0.62, 0.4, 0.12);
      g.save(); g.scale(1, -1); g.fillStyle = '#c8202a'; g.font = 'italic 900 0.3px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('KFC', 0.6, -0.3); g.restore(); });
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.7), new THREE.MeshLambertMaterial({ map: col })); put(cp, -0.2, 1.32, 4.6);
    // drive-thru menu stand + red awning over the door
    const ms = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.2), M('#2a2c2f')); put(ms, len + 2.5, 3.5, 1.0);
    const mb = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshBasicMaterial({ color: '#d84a3a' })); put(mb, len + 2.5, 3.62, 1.2);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(len * 0.2, 0.06, 1.0), M('#c8202a')); put(aw, len * 0.85, 0.6, 2.6); aw.rotation.x = 0;
    addCircle && addCircle(...at(len + 2.5, 3.5), 0.6);
    return grp;
  },
  // Vince & Rob Hairstyling, Untere Vorstadt (Street View 2017, viewed only): red-brick corner house, white ground floor on a black plinth,
  // left window with poster portraits, black sign board with spaced white lettering over a shelf window, white-framed glass door,
  // right window with mannequin heads; round bench with orange wooden seat and a plane tree on the square.
  vince(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, grp = new THREE.Group(); scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len || 14, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 3.3, tex = canvasTex(THREE, len, H, 60, (g) => {
      R(g, 0, 0, len, H, '#efeeea'); R(g, 0, 0, len, 0.55, '#16171a');
      const win = (a, b, fill) => { R(g, a, 0.7, b, 2.5, '#f4f4f0'); R(g, a + 0.08, 0.78, b - 0.08, 2.42, '#2a3036'); fill && fill(a + 0.08, b - 0.08); };
      win(len * 0.02, len * 0.34, (a, b) => { const n = 4; for (let i = 0; i < n; i++) { const x0 = a + (b - a) * i / n; R(g, x0 + 0.1, 0.95, x0 + (b - a) / n - 0.1, 2.2, i % 2 ? '#d8c4b0' : '#b88a6a'); } });
      win(len * 0.38, len * 0.52, (a, b) => { R(g, a + 0.1, 0.9, b - 0.1, 2.3, '#c8c8c4'); for (let y = 1.2; y < 2.3; y += 0.4) R(g, a + 0.1, y, b - 0.1, y + 0.04, '#6a6c70'); for (let i = 0; i < 5; i++) R(g, a + 0.2 + i * 0.3, 1.3, a + 0.4 + i * 0.3, 1.9, ['#c04a3a', '#2f6f9a', '#d8b43a', '#4a8a5a', '#8a4a9a'][i]); });
      R(g, len * 0.54, 0.0, len * 0.64, 2.5, '#f4f4f0'); R(g, len * 0.55, 0.05, len * 0.63, 2.45, '#313a42');
      win(len * 0.66, len * 0.98, (a, b) => { for (let i = 0; i < 4; i++) { const cx = a + 0.6 + i * (b - a - 1.2) / 3; g.fillStyle = '#e4d6c8'; g.beginPath(); g.arc(cx, 1.6, 0.17, 0, 7); g.fill(); R(g, cx - 0.12, 1.1, cx + 0.12, 1.4, '#e4d6c8'); } });
      R(g, len * 0.355, 2.62, len * 0.665, 3.22, '#101113');
      g.save(); g.scale(1, -1); g.fillStyle = '#f4f4f0'; g.textAlign = 'center'; g.font = 'bold 0.26px Arial'; g.fillText('V I N C E  & R O B', len * 0.51, -2.9); g.font = '0.12px Arial'; g.fillText('H A I R S T Y L I N G', len * 0.51, -2.72); g.restore();
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: tex })); put(pl, len / 2, 0.08, H / 2);
    // round bench with orange wooden seat on the square
    for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.5, R0 = 3.2, cu = len * 0.55, cd = 3.6, p = at(cu + Math.cos(a) * R0 * 1.3, cd + Math.sin(a) * R0), tu = -Math.sin(a) * 1.3, td = Math.cos(a), vx = tx * tu + nx * td, vz = tz * tu + nz * td, rot = Math.atan2(-vz, vx), y0 = terrH(p[0], p[1]);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.42), M('#d9822b')); b.position.set(p[0], y0 + 0.45, p[1]); b.rotation.y = rot; grp.add(b);
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 0.1), M('#2a2c2f')); f.position.set(p[0], y0 + 0.2, p[1]); f.rotation.y = rot; grp.add(f); }
    return grp;
  },
  // Röhm Buch und Büro, Marktplatz (Maps photos 2020/2021/2025, viewed only): ground floor of beige and grey-green vertical tile stripes,
  // big steel-framed display window on the left, wide glass entrance with grey metal "röhm" letters on a light board and a round porthole
  // window above, teal feather flag, postcard spinner and A-boards on the cobbled pavement.
  roehm(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, grp = new THREE.Group(); scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len || 12, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 3.6, tex = canvasTex(THREE, len, H, 60, (g) => {
      R(g, 0, 0, len, H, '#d4cfbd');
      for (let x = 0; x < len; x += 0.45) R(g, x, 0, x + 0.45, 3.3, (Math.floor(x / 0.45) % 2) ? '#c6c2ae' : '#aebaa9');
      R(g, 0, 3.3, len, H, '#e6dfc4');                                                    // cream cornice
      const a = 0.4, b = len * 0.46;                                                       // left display window
      R(g, a, 0.5, b, 3.05, '#8a8f94'); R(g, a + 0.1, 0.6, b - 0.1, 2.95, '#32414d'); R(g, (a + b) / 2 - 0.04, 0.6, (a + b) / 2 + 0.04, 2.95, '#8a8f94');
      R(g, a + 0.2, 0.7, (a + b) / 2 - 0.12, 2.8, '#e8c88a'); R(g, (a + b) / 2 + 0.12, 0.7, b - 0.2, 2.8, '#d8b878');
      R(g, a + 0.5, 1.2, a + 1.3, 1.9, '#7ec04a'); R(g, b - 1.4, 1.1, b - 0.6, 1.8, '#d85a4a');   // posters
      const c = len * 0.54, d = len * 0.9;                                                // entrance
      R(g, c, 0.0, d, 2.9, '#8a8f94'); R(g, c + 0.1, 0.0, d - 0.1, 2.8, '#e0b872'); R(g, (c + d) / 2 - 0.04, 0.0, (c + d) / 2 + 0.04, 2.8, '#8a8f94');
      R(g, c - 0.1, 2.95, d + 0.1, 3.5, '#dcd9cf');                                         // sign board
      g.save(); g.scale(1, -1); g.fillStyle = '#7c8186'; g.textAlign = 'center'; g.font = 'bold 0.4px Arial'; g.fillText('röhm', (c + d) / 2, -3.08); g.restore();
      g.fillStyle = '#e9e6d8'; 
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: tex })); put(pl, len / 2, 0.08, H / 2);
    // teal feather flag, postcard spinner, A-boards
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.8), new THREE.MeshLambertMaterial({ color: '#1f9aa0', side: THREE.DoubleSide })); put(fl, len * 0.93, 0.9, 2.3);
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), M('#444')); put(fp, len * 0.93, 0.9, 1.2);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), M('#b8a88a')); put(sp, len * 0.8, 0.9, 0.8); addCircle && addCircle(...at(len * 0.8, 0.9), 0.4);
    for (const u of [len * 0.5, len * 0.97]) { const ab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.06), M('#e7e3d6')); put(ab, u, 1.1, 0.45); ab.rotation.x = -0.1; }
    return grp;
  },
  // Hotel Post, Bahnhofstrasse corner (Maps photo 10/2020 + Street View 2023, viewed only): cream corner house with grey-green shutters,
  // ground floor of three small windows with white sills and a brown wooden "POST" board with cream lettering, vertical white "HOTEL"
  // blade sign at the corner, copper-coloured cornice band above the ground floor, arched side windows.
  hotelpost(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, grp = new THREE.Group(); scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len || 12, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const H = 3.7, tex = canvasTex(THREE, len, H, 60, (g) => {
      R(g, 0, 0, len, H, '#f1eddf'); R(g, 0, 0, len, 0.35, '#c9c4b2');
      R(g, 0, 3.45, len, 3.7, '#b8734a');                                                        // copper cornice band
      const n = Math.max(3, Math.round(len / 2.6));
      for (let i = 0; i < n; i++) { const cx = (i + 0.5) * len / n; R(g, cx - 0.55, 0.7, cx + 0.55, 1.95, '#f8f6ee'); R(g, cx - 0.48, 0.77, cx + 0.48, 1.9, '#27323a'); R(g, cx - 0.02, 0.77, cx + 0.02, 1.9, '#f8f6ee'); R(g, cx - 0.65, 0.63, cx + 0.65, 0.73, '#fbfaf5'); }
      R(g, len * 0.1, 2.1, len * 0.5, 2.75, '#5a3a22');
      g.save(); g.scale(1, -1); g.fillStyle = '#efe6cc'; g.textAlign = 'center'; g.font = 'bold 0.4px Georgia'; g.fillText('HOTEL POST', len * 0.3, -2.3); g.restore();
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshLambertMaterial({ map: tex })); put(pl, len / 2, 0.08, H / 2);
    // vertical HOTEL blade sign
    const bs = canvasTex(THREE, 0.4, 1.6, 100, (g) => { R(g, 0, 0, 0.4, 1.6, '#f4f4f0'); g.save(); g.translate(0.2, 0.8); g.rotate(-Math.PI / 2); g.scale(1, -1); g.fillStyle = '#2a2e33'; g.textAlign = 'center'; g.font = 'bold 0.2px Arial'; g.fillText('H O T E L', 0, 0.07); g.restore(); });
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1.6), new THREE.MeshLambertMaterial({ map: bs, side: THREE.DoubleSide })); put(bm, len - 0.3, 0.7, 3.0); bm.rotation.y = ry + Math.PI / 2;
    return grp;
  },
  // Cityfriseur Gert Held, Ziegelstrasse (Maps Street View 08/2024, viewed only): grey-clad shop front, long mid-grey fascia with white
  // "GERT HELD Cityfriseur" in pink-white letters and a white WELLA logo at the right end, tall white-framed windows filled with hair-model posters,
  // a red-white "Z1" sign over the right window, small blue "Hairdreams" blade sign by the door, A-board on the cobbles.
  held(env, spec) {
    const { THREE, terrH } = env, grp = addShop(env, { ...spec, name: 'Gert Held', custom: undefined, sign: ' ', fascia: '#8e9398', frame: '#e8e8e6', glassFrame: '#e8e8e6', glass: ['#f4d9dc', '#c9a9ae', '#6a5558'], glow: 0.85, bayW: 2.2, door: 0.6, signH: 0.05 });
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl || !grp) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    // grey fascia band with lettering
    const fw = len * 0.95, fh = 0.62, ft = canvasTex(THREE, 8, 0.62, 80, (g) => { R(g, 0, 0, 8, 0.62, '#868b90'); R(g, 0, 0.58, 8, 0.62, '#6e7378'); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f2d9dc'; g.font = 'bold 0.26px Arial'; g.fillText('GERT HELD', 0.3, -0.3); g.fillStyle = '#f4f2ee'; g.font = 'italic 0.34px "Brush Script MT", "Segoe Script", cursive'; g.fillText('Cityfriseur', 2.05, -0.3); g.textAlign = 'right'; g.fillStyle = '#f4f2ee'; g.font = 'bold 0.34px Arial'; g.fillText('WELLA', 7.75, -0.3); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshLambertMaterial({ map: ft })), len * 0.5, 0.1, 3.3);
    // posters (hair models) in the tall windows
    const pc = [['#f6e3dc', '#d9a35c'], ['#f0e8f0', '#5a3a3a'], ['#f8efe6', '#c9a07a'], ['#ece6f2', '#2a2224']];
    for (let i = 0; i < 4; i++) { const u = len * (0.14 + i * 0.2), c = pc[i];
      const pt = canvasTex(THREE, 0.8, 1.6, 60, (g) => { R(g, 0, 0, 0.8, 1.6, c[0]); g.fillStyle = c[1]; g.beginPath(); g.ellipse(0.4, 1.0, 0.28, 0.42, 0, 0, 7); g.fill(); g.fillStyle = '#e9c4a8'; g.beginPath(); g.ellipse(0.4, 0.95, 0.15, 0.2, 0, 0, 7); g.fill(); R(g, 0.1, 0.1, 0.7, 0.2, 'rgba(255,255,255,0.6)'); });
      put(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.6), new THREE.MeshLambertMaterial({ map: pt })), u, 0.3, 1.45); }
    // Z1 sign over the right window and Hairdreams blade by the door
    const z1 = canvasTex(THREE, 0.7, 0.5, 90, (g) => { R(g, 0, 0, 0.7, 0.5, '#f3f1ea'); R(g, 0, 0, 0.7, 0.14, '#c8202a'); g.save(); g.scale(1, -1); g.fillStyle = '#1f4f9a'; g.font = 'bold 0.28px Arial'; g.textAlign = 'center'; g.fillText('Z1', 0.35, -0.2); g.restore(); });
    put(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.35), [M('#d8d6d0'), M('#d8d6d0'), M('#d8d6d0'), M('#d8d6d0'), new THREE.MeshLambertMaterial({ map: z1 }), M('#d8d6d0')]), len * 0.92, 0.3, 2.55);
    const hd = canvasTex(THREE, 0.7, 0.35, 90, (g) => { R(g, 0, 0, 0.7, 0.35, '#2f5f86'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.14px Arial'; g.textAlign = 'center'; g.fillText('Hairdreams', 0.35, -0.2); g.restore(); });
    const bl = put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshLambertMaterial({ map: hd, side: THREE.DoubleSide })), len * 0.02, 0.5, 2.6); bl.rotation.y = ry + Math.PI / 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.05), M('#eeeeea')), len * 0.4, 1.4, 0.45).rotateX(-0.15);   // A-board
    return grp;
  },
  // Uhren Schmuck Optik Körber, Ziegelstrasse 6 (Maps Street View 06/2022, viewed only): dark grey granite-clad ground floor, one big
  // window in a stone surround with a plant/car reflection, narrow recessed door with a cream roller shutter, black box sign "KÖRBER / UHREN · SCHMUCK · OPTIK"
  // hung high and angled, light board "Augenoptik · Kontaktlinsen" below it, basement-light grating, two stone steps.
  koerber(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    // granite cladding (dark grey blocks) over the ground floor
    const gr = canvasTex(THREE, 3, 2, 60, (g) => { R(g, 0, 0, 3, 2, '#55575b'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) R(g, i * 0.75 + (j % 2) * 0.3 + 0.02, j * 0.5 + 0.02, i * 0.75 + (j % 2) * 0.3 + 0.73, j * 0.5 + 0.48, ((i * 7 + j * 3) % 3 === 0) ? '#4b4d51' : '#5d5f63'); });
    gr.wrapS = gr.wrapT = THREE.RepeatWrapping; gr.repeat.set(len / 3, 1.2);
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 2.8), new THREE.MeshLambertMaterial({ map: gr })), len * 0.5, 0.1, 1.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.5 + 0.3, 1.9, 0.08), M('#3c3e42')), len * 0.62, 0.13, 1.6);        // stone-framed window surround
    const wg = canvasTex(THREE, 1, 1, 100, (g) => { const gd = g.createLinearGradient(0, 0, 0, 1); gd.addColorStop(0, '#9fb6c4'); gd.addColorStop(1, '#4f5f64'); g.fillStyle = gd; g.fillRect(0, 0, 1, 1); g.fillStyle = '#4e8a48'; g.beginPath(); g.arc(0.7, 0.4, 0.16, 0, 7); g.fill(); g.fillStyle = '#d8a63a'; g.beginPath(); g.arc(0.3, 0.45, 0.1, 0, 7); g.fill(); R(g, 0.45, 0, 0.5, 1, 'rgba(30,30,30,0.7)'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len * 0.5, 1.6), new THREE.MeshLambertMaterial({ map: wg })), len * 0.62, 0.19, 1.6);
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.5 + 0.2, 0.1, 0.3), M('#6d6f73')), len * 0.62, 0.25, 0.75);    // sill
    // black box sign KÖRBER, angled
    const ks = canvasTex(THREE, 2.2, 0.9, 80, (g) => { R(g, 0, 0, 2.2, 0.9, '#d9d6cf'); R(g, 0.04, 0.04, 2.16, 0.86, '#1f2022'); g.save(); g.scale(1, -1); g.fillStyle = '#f2f0ea'; g.textAlign = 'center'; g.font = 'bold 0.42px Georgia'; g.fillText('KÖRBER', 1.1, -0.45); g.font = 'bold 0.1px Arial'; g.fillText('UHREN · SCHMUCK · OPTIK', 1.1, -0.2); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshLambertMaterial({ map: ks })), len * 0.58, 0.2, 3.45).rotateY(0.18);
    const ab = canvasTex(THREE, 2.2, 0.5, 80, (g) => { R(g, 0, 0, 2.2, 0.5, '#e6e2d6'); g.save(); g.scale(1, -1); g.fillStyle = '#2a2a2c'; g.textAlign = 'center'; g.font = 'bold 0.16px Arial'; g.fillText('Augenoptik · Kontaktlinsen', 1.1, -0.28); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshLambertMaterial({ map: ab })), len * 0.58, 0.2, 2.8).rotateY(0.18);
    // recessed door with cream shutter, steps, grating
    put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.12), M('#cfc6ae')), len * 0.1, 0.14, 1.05);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 0.5), M('#8d8f93')), len * 0.1, 0.4, 0.07);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.3), M('#8d8f93')), len * 0.1, 0.25, 0.15).position.y += 0.07;
    const gt = canvasTex(THREE, 1, 0.4, 50, (g) => { R(g, 0, 0, 1, 0.4, '#222'); for (let i = 0; i < 12; i++) R(g, i / 12 + 0.01, 0.02, (i + 1) / 12 - 0.01, 0.38, '#6d6f73'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1, 0.4), new THREE.MeshLambertMaterial({ map: gt })), len * 0.88, 0.1, 0.25);
    return grp;
  },
  // Yale Yaman 1988 Friseur- und Beautysalon, Ziegelstrasse 15 (Maps Street View 06/2016 + photo 04/2026, viewed only): black shop front, wide fascia with
  // white serif "19 88" over a grey photo band, big window in a silver frame (street reflections, flyers), narrow glass door with a steel handrail,
  // two concrete steps with grey mats, a black hanging board at the right with a hair-model portrait, white crescent moon and "1988".
  y1988(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.0), M('#1c1c1e')), len * 0.5, 0.1, 1.5);                // black front
    const fa = canvasTex(THREE, 6, 0.9, 70, (g) => { const gd = g.createLinearGradient(0, 0, 6, 0); gd.addColorStop(0, '#3a3a3c'); gd.addColorStop(0.5, '#6a6a6c'); gd.addColorStop(1, '#2a2a2c'); g.fillStyle = gd; g.fillRect(0, 0, 6, 0.9); R(g, 0, 0, 6, 0.04, '#d8d8d8'); g.save(); g.scale(1, -1); g.fillStyle = '#f4f2ee'; g.font = '0.62px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('19 88', 3, -0.47); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, len / 6 * 0.9), new THREE.MeshLambertMaterial({ map: fa })), len * 0.5, 0.14, 3.2);
    // big window with street reflection, silver frame
    const wx = len * 0.34, ww = len * 0.5;
    put(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.16, 1.7, 0.08), M('#aeb2b6')), wx, 0.14, 1.5);
    const wg = canvasTex(THREE, 1, 1, 100, (g) => { const gd = g.createLinearGradient(0, 0, 0, 1); gd.addColorStop(0, '#8fa88a'); gd.addColorStop(1, '#4d5a55'); g.fillStyle = gd; g.fillRect(0, 0, 1, 1); R(g, 0.05, 0.1, 0.35, 0.9, '#d9e8dc'); R(g, 0.5, 0.2, 0.9, 0.6, '#7a7e80'); R(g, 0.58, 0.55, 0.78, 0.8, '#e8e6e0'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.55), new THREE.MeshLambertMaterial({ map: wg })), wx, 0.19, 1.5);
    // door, handrail, steps with mats
    put(new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.08), M('#2d3a2d')), len * 0.78, 0.14, 1.1);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.04), M('#c9ccd0')), len * 0.7, 0.3, 1.1);
    for (let i = 0; i < 2; i++) { put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 0.4), M('#9a9a96')), len * 0.78, 0.3 + i * 0.4, 0.07 + (1 - i) * 0.0); put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.3), M('#3a3a3c')), len * 0.78, 0.3 + i * 0.4, 0.17); }
    // hanging black board with portrait + moon + 1988
    const bd = canvasTex(THREE, 0.7, 1.7, 80, (g) => { R(g, 0, 0, 0.7, 1.7, '#111112'); g.fillStyle = '#8a8a8c'; g.beginPath(); g.ellipse(0.35, 1.2, 0.28, 0.4, 0, 0, 7); g.fill(); g.fillStyle = '#d6d2cc'; g.beginPath(); g.ellipse(0.35, 1.1, 0.14, 0.2, 0, 0, 7); g.fill(); g.fillStyle = '#f2f0ea'; g.beginPath(); g.arc(0.3, 0.55, 0.14, 0, 7); g.fill(); g.fillStyle = '#111112'; g.beginPath(); g.arc(0.37, 0.57, 0.12, 0, 7); g.fill(); g.save(); g.scale(1, -1); g.fillStyle = '#f2f0ea'; g.font = '0.16px Georgia'; g.textAlign = 'center'; g.fillText('1988', 0.35, -0.22); g.restore(); });
    const bl = put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.7), new THREE.MeshLambertMaterial({ map: bd, side: THREE.DoubleSide })), len * 0.97, 0.45, 1.6); bl.rotation.y = ry - Math.PI / 2;
    return grp;
  },
  // Final Cut Barbershop, Bahnhofstrasse area (Maps photo 11/2021, viewed only, night): black front, backlit white-blue sign "FINAL CUT BARBERSHOP /
  // CUT I SHAVE I TRIM" on a black box, three big black-framed windows glowing warm over dark green subway tiles (barber chairs, mirrors, "BARBERSHOP" wall logo), narrow door at the left.
  finalcut(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.1), M('#17181a')), len * 0.5, 0.1, 1.55);
    const sg = canvasTex(THREE, 4.2, 0.85, 90, (g) => { R(g, 0, 0, 4.2, 0.85, '#0c0c0e'); g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8f3ff'; g.font = 'italic bold 0.29px Arial'; g.fillText('FINAL CUT BARBERSHOP', 2.1, -0.36); g.fillStyle = '#9fd0ff'; g.font = 'bold 0.14px Arial'; g.fillText('CUT  I  SHAVE  I  TRIM', 2.1, -0.68); g.restore(); });
    const sm = put(new THREE.Mesh(new THREE.PlaneGeometry(len * 0.88, len * 0.88 * 0.85 / 4.2), new THREE.MeshBasicMaterial({ map: sg })), len * 0.5, 0.27, 3.15);
    put(new THREE.Mesh(new THREE.BoxGeometry(len * 0.9, len * 0.88 * 0.85 / 4.2 + 0.1, 0.12), M('#0c0c0e')), len * 0.5, 0.15, 3.15);
    const wg = canvasTex(THREE, 1, 1, 100, (g) => { const gd = g.createLinearGradient(0, 0, 0, 1); gd.addColorStop(0, '#f0b45a'); gd.addColorStop(1, '#8a5a2a'); g.fillStyle = gd; g.fillRect(0, 0, 1, 1); R(g, 0, 0.35, 1, 0.8, '#2d5a3c'); for (let i = 0; i < 8; i++) R(g, i / 8 + 0.01, 0.37, (i + 1) / 8 - 0.01, 0.78, '#3a6e48'); R(g, 0.15, 0.4, 0.3, 0.72, '#e0d8c4'); R(g, 0.6, 0.4, 0.78, 0.72, '#d0c8b4'); R(g, 0, 0.0, 1, 0.12, '#6b4a2a'); });
    const ww = (len - 1.5) / 3;
    for (let i = 0; i < 3; i++) { const u = 1.2 + ww * (i + 0.5) + 0.1;
      put(new THREE.Mesh(new THREE.BoxGeometry(ww - 0.05, 1.9, 0.08), M('#0c0c0e')), u, 0.13, 1.25);
      put(new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.2, 1.75), new THREE.MeshBasicMaterial({ map: wg })), u, 0.19, 1.25); }
    put(new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.1, 0.08), M('#0c0c0e')), 0.55, 0.13, 1.05);
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.75), new THREE.MeshBasicMaterial({ map: wg })), 0.55, 0.19, 1.05);
    return grp;
  },
  // Coiffeur Erdal, Poststrasse 7 (Maps photos 01/2018 + 05/2023, viewed only): full-height glass shop front between turquoise columns with a pale stone plinth,
  // dark grey sign "COIFFEUR ERDAL" flanked by dark-red text stripes (Permanent Make Up, Haarverlängerung, Nagelmodellage), glass doors at both ends,
  // lit window display with mannequins, three big grey tubs with shrubs on the cobbles.
  erdal(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.4), M('#c9cac8')), len * 0.5, 0.1, 1.7);                      // pale grey cladding behind the glass
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, 0.15), M('#d9d4c8')), len * 0.5, 0.12, 0.22);               // stone plinth
    const dsp = canvasTex(THREE, 1, 1, 100, (g) => { const gd = g.createLinearGradient(0, 0, 0, 1); gd.addColorStop(0, '#e8d9bd'); gd.addColorStop(1, '#8a6e52'); g.fillStyle = gd; g.fillRect(0, 0, 1, 1); R(g, 0, 0.0, 1, 0.12, '#5a4636'); R(g, 0.2, 0.15, 0.28, 0.75, '#e8e4dc'); R(g, 0.55, 0.15, 0.63, 0.75, '#d94a8a'); R(g, 0.4, 0.5, 0.5, 0.7, '#9a5ab0'); g.fillStyle = '#f2e6a8'; g.beginPath(); g.arc(0.45, 0.82, 0.07, 0, 7); g.fill(); });
    const n = Math.max(3, Math.round(len / 2.4)), cw = 0.28, bay = (len - 0.4 - cw * (n + 1)) / n;
    for (let i = 0; i < n; i++) { const u = 0.2 + cw + i * (bay + cw) + bay / 2;
      put(new THREE.Mesh(new THREE.BoxGeometry(bay, 2.35, 0.06), M('#2a2e33')), u, 0.15, 1.7);
      put(new THREE.Mesh(new THREE.PlaneGeometry(bay - 0.12, 2.2), new THREE.MeshBasicMaterial({ map: dsp, transparent: false })), u, 0.2, 1.7); }
    for (let i = 0; i <= n; i++) put(new THREE.Mesh(new THREE.BoxGeometry(cw, 3.1, 0.25), M('#7fc7bd')), 0.2 + cw / 2 + i * (bay + cw), 0.2, 1.55);   // turquoise columns
    // sign band and text stripes
    const sg = canvasTex(THREE, 6, 0.55, 90, (g) => { R(g, 0, 0, 6, 0.55, '#5b5a57'); R(g, 0, 0, 1.9, 0.55, '#6a2a2e'); R(g, 4.1, 0, 6, 0.55, '#6a2a2e'); g.save(); g.scale(1, -1); g.textBaseline = 'middle'; g.fillStyle = '#f2efe8'; g.textAlign = 'center'; g.font = 'bold 0.1px Arial'; g.fillText('Permanent Make Up · Haarverlängerung', 0.95, -0.28); g.fillText('Nagelmodellage', 5.05, -0.28); g.font = 'bold 0.2px Georgia'; g.fillText('COIFFEUR', 3.0, -0.4); g.fillText('ERDAL', 3.0, -0.18); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, len / 6 * 0.55), new THREE.MeshLambertMaterial({ map: sg })), len * 0.5, 0.33, 3.15);
    // planters with shrubs
    for (let i = 0; i < 3; i++) { const u = len * (0.25 + i * 0.28), p = at(u, 1.1), g = new THREE.Group();
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.33, 0.55, 12), M('#6a6e73')); tub.position.y = 0.28; const sh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), M('#4f7a42')); sh.position.y = 0.8; sh.scale.set(1, 0.8, 1); g.add(tub, sh); g.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(g); env.addCircle && env.addCircle(p[0], p[1], 0.45); }
    return grp;
  },
  // Weltladen (AG Eine Welt), Corbeil-Essonnes-Platz 10 (Maps photo, viewed only): pale plaster house on a cobbled forecourt, grey-green wooden door with small panes,
  // small white window, orange rectangular "Weltladen" plate and a vertical orange banner at the corner, big segmental-arched white-mullioned window at the right, stone bollards.
  weltladen(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.3), M('#b9b09a')), len * 0.5, 0.1, 1.65);                 // plaster, tinted to blend with the LoD2 wall
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.4, 0.1), M('#a7a49c')), len * 0.5, 0.12, 0.2);               // plinth
    // grey-green door with small panes
    const dr = canvasTex(THREE, 1, 2.1, 80, (g) => { R(g, 0, 0, 1, 2.1, '#6f7d6e'); R(g, 0.12, 1.3, 0.88, 1.95, '#2c3436'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) R(g, 0.14 + i * 0.25, 1.32 + j * 0.31, 0.36 + i * 0.25, 1.6 + j * 0.31, '#3a4548'); R(g, 0.1, 0.1, 0.9, 1.2, '#657363'); R(g, 0.78, 0.9, 0.84, 1.05, '#c9c6b8'); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), new THREE.MeshLambertMaterial({ map: dr })), len * 0.42, 0.16, 1.05);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.2), M('#8d8a82')), len * 0.42, 0.2, 0.06);               // step
    // small window left of the door
    put(new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.08), M('#f2f0ea')), len * 0.2, 0.13, 1.5);
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.84), M('#4a5258')), len * 0.2, 0.18, 1.5);
    // orange plate and banner
    const pl = canvasTex(THREE, 1.0, 0.5, 90, (g) => { R(g, 0, 0, 1, 0.5, '#e8522c'); R(g, 0.03, 0.03, 0.97, 0.47, '#f06a3c'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.16px Arial'; g.textAlign = 'center'; g.fillText('Weltladen', 0.5, -0.27); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshLambertMaterial({ map: pl })), len * 0.6, 0.15, 2.45);
    const bn = canvasTex(THREE, 0.5, 1.6, 60, (g) => { R(g, 0, 0, 0.5, 1.6, '#e8522c'); g.save(); g.translate(0.27, 0.8); g.rotate(-Math.PI / 2); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.22px Arial'; g.textAlign = 'center'; g.fillText('Weltladen', 0, 0.08); g.restore(); });
    const b = put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6), new THREE.MeshLambertMaterial({ map: bn, side: THREE.DoubleSide })), 0.2, 0.45, 2.2); b.rotation.y = ry + Math.PI / 2;
    // big arched window
    const ax = len * 0.8, aw = Math.min(2.4, len * 0.34);
    put(new THREE.Mesh(new THREE.BoxGeometry(aw + 0.2, 1.7, 0.1), M('#c9c6bc')), ax, 0.13, 1.6);
    const ar = canvasTex(THREE, 1, 1, 100, (g) => { R(g, 0, 0, 1, 1, '#2f3a42'); g.strokeStyle = '#f2f0ea'; g.lineWidth = 0.035; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i / 4, 0); g.lineTo(i / 4, 1); g.stroke(); } for (let j = 1; j < 3; j++) { g.beginPath(); g.moveTo(0, j / 3); g.lineTo(1, j / 3); g.stroke(); } g.strokeRect(0.02, 0.02, 0.96, 0.96); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(aw, 1.5), new THREE.MeshLambertMaterial({ map: ar })), ax, 0.19, 1.6);
    // stone bollards on the cobbles
    for (const u of [len * 0.1, len * 0.5, len * 0.95]) { const p = at(u, 1.6), m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.7, 10), M('#8a8780')); m.position.set(p[0], terrH(p[0], p[1]) + 0.35, p[1]); grp.add(m); env.addCircle && env.addCircle(p[0], p[1], 0.2); }
    return grp;
  },
  // J.O. Outlet-Store, Gartenstraße 13 (Maps photo 12/2020 + Street View 09/2023, viewed only): beige polished-granite clad block, ground-floor shop with a blue-grey framed glass front
  // and a glass door, gold 3D house number "13" at the right, a white box sign "J.O. outlet store" projecting at the left corner, black wrought-iron tree guard around a young tree.
  jo(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const stone = canvasTex(THREE, 4, 3.4, 60, (g) => { R(g, 0, 0, 4, 3.4, '#cdb99b'); for (let i = 0; i < 700; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(150,120,90,0.25)' : 'rgba(255,240,215,0.25)'; g.fillRect(Math.random() * 4, Math.random() * 3.4, 0.03, 0.03); } g.fillStyle = 'rgba(110,90,70,0.35)'; for (let k = 1; k < 4; k++) g.fillRect(k, 0, 0.012, 3.4); for (let k = 1; k < 6; k++) g.fillRect(0, k * 0.55, 4, 0.012); });
    stone.wrapS = THREE.RepeatWrapping; stone.repeat.set(len / 4, 1);
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.4), new THREE.MeshLambertMaterial({ map: stone })), len * 0.5, 0.1, 1.7);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.12), M('#7d7366')), len * 0.5, 0.12, 0.175);                         // dark stone plinth
    // glass front (blue-grey frames, mullions, transom), door in the middle
    const x0 = 0.7, x1 = len - 0.5, gw = x1 - x0, doorU = x0 + gw * 0.52, doorW = 1.1;
    put(new THREE.Mesh(new THREE.BoxGeometry(gw + 0.24, 2.5, 0.1), M('#5d6a74')), (x0 + x1) / 2, 0.12, 1.55);                  // frame backing
    const gl = canvasTex(THREE, gw, 2.3, 60, (g) => {
      R(g, 0, 0, gw, 2.3, '#3d4650');
      const pane = (a, b) => { R(g, a, 0.05, b, 2.25, '#8fa0ab'); R(g, a, 1.1, b, 2.25, '#a9bac4'); R(g, a + 0.05, 0.3, b - 0.05, 1.0, '#566069'); };   // sky tint above, dim shop below
      const dl = doorU - x0 - doorW / 2, dr = dl + doorW; pane(0.04, dl - 0.04); pane(dr + 0.04, gw - 0.04);
      for (let k = 1; k < 3; k++) { const a = 0.04 + (dl - 0.08) * k / 3; R(g, a - 0.03, 0, a + 0.03, 2.3, '#5d6a74'); }
      for (let k = 1; k < 3; k++) { const a = dr + 0.04 + (gw - dr - 0.08) * k / 3; R(g, a - 0.03, 0, a + 0.03, 2.3, '#5d6a74'); }
      R(g, dl, 0.05, dr, 2.25, '#2f3841'); R(g, dl + 0.08, 0.1, dr - 0.08, 2.1, '#a9bac4'); R(g, dl + 0.08, 0.35, dr - 0.08, 1.0, '#566069');  // glass door
      R(g, dl + 0.08, 1.05, dr - 0.08, 1.1, '#2f3841'); R(g, dr - 0.2, 0.95, dr - 0.14, 1.2, '#c9ccce');                                      // push bar
      R(g, 0, 1.0, gw, 1.05, '#4a545e');
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(gw, 2.3), new THREE.MeshLambertMaterial({ map: gl })), (x0 + x1) / 2, 0.19, 1.5);
    // gold 3D house number 13 at the right, above the glass
    const no = canvasTex(THREE, 0.9, 0.6, 100, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#d8b25a'; g.font = 'bold 0.55px Arial'; g.textAlign = 'center'; g.fillText('13', 0.45, -0.1); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshLambertMaterial({ map: no, transparent: true })), len - 0.8, 0.14, 3.0);
    // projecting white box sign, J.O. outlet store with a small photo panel
    const sg = canvasTex(THREE, 0.9, 1.0, 100, (g) => { R(g, 0, 0, 0.9, 1.0, '#2c3034'); R(g, 0.03, 0.03, 0.87, 0.97, '#f4f4f2'); R(g, 0.06, 0.06, 0.84, 0.48, '#7fb0cf'); R(g, 0.2, 0.06, 0.7, 0.45, '#e7a0a0'); R(g, 0.3, 0.06, 0.55, 0.3, '#f1d9c3');
      g.save(); g.scale(1, -1); g.fillStyle = '#c0282c'; g.font = 'bold 0.26px Georgia'; g.textAlign = 'center'; g.fillText('J.O.', 0.45, -0.78); g.fillStyle = '#333'; g.font = 'bold 0.085px Arial'; g.fillText('OUTLET STORE', 0.45, -0.92); g.restore(); });
    const sm = new THREE.MeshLambertMaterial({ map: sg }), bx = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.18), [M('#2c3034'), M('#2c3034'), M('#2c3034'), M('#2c3034'), sm, sm]);
    put(bx, 0.55, 0.2, 2.9);
    // black wrought-iron tree guard and a young tree in front of the left window
    const tu = 1.3, tp = at(tu, 1.5);
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.6, 5), M('#18191b')); m.position.set(tp[0] + Math.cos(a) * 0.5, terrH(tp[0], tp[1]) + 0.8, tp[1] + Math.sin(a) * 0.5); grp.add(m); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 5, 18), M('#18191b')); ring.rotation.x = Math.PI / 2; ring.position.set(tp[0], terrH(tp[0], tp[1]) + 1.2, tp[1]); grp.add(ring);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.6, 7), M('#4a3d30')); tr.position.set(tp[0], terrH(tp[0], tp[1]) + 1.3, tp[1]); grp.add(tr);
    const cr = new THREE.Mesh(new THREE.SphereGeometry(0.8, 9, 7), M('#5a8a3a')); cr.position.set(tp[0], terrH(tp[0], tp[1]) + 3.1, tp[1]); cr.scale.set(1, 0.85, 1); grp.add(cr);
    env.addCircle && env.addCircle(tp[0], tp[1], 0.4);
    return grp;
  },
  // DreamBurger Point, Untere Vorstadt 8 (Maps photo 02/2025, viewed only): glass-enclosed shopfront with white frames on a grey tiled plinth, warm wood-slat interior with a green plant wall and a small neon sign,
  // black banner with burger photos over the glass, red window lettering, a white-framed door at the right standing open, cobbled forecourt.
  dreamburger(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.5), M('#cfc9bc')), len * 0.5, 0.1, 1.75);                       // plaster wall behind
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.14), M('#8d8d8a')), len * 0.5, 0.15, 0.25);                  // grey tiled plinth
    const gw = len - 0.6, gx = 0.3, doorW = 1.0;
    // interior: warm wood slats, plant wall, menu screens, neon
    const inn = canvasTex(THREE, gw, 2.3, 60, (g) => {
      R(g, 0, 0, gw, 2.3, '#4a3828'); const bx0 = 0.1, bx1 = gw - doorW - 0.2;
      R(g, bx0, 0, bx1, 2.3, '#6b4a30'); for (let x = bx0; x < bx1; x += 0.12) R(g, x, 0, x + 0.02, 2.3, '#4e3420');
      R(g, bx0 + 0.5, 1.0, bx0 + 1.4, 1.9, '#3f7f3a'); for (let i = 0; i < 70; i++) { g.fillStyle = ['#2f6a30', '#5aa24a', '#245a28'][i % 3]; g.fillRect(bx0 + 0.5 + Math.random() * 0.85, 1.0 + Math.random() * 0.85, 0.08, 0.08); }
      R(g, bx0 + 1.7, 1.45, bx0 + 2.2, 1.7, '#f4efe0'); R(g, bx0 + 1.72, 1.47, bx0 + 2.18, 1.68, '#c93a2a');
      R(g, bx1 - 1.1, 1.2, bx1 - 0.2, 1.9, '#232628'); R(g, bx1 - 1.05, 1.25, bx1 - 0.25, 1.85, '#d9a23a');
      R(g, bx0, 0, bx1, 0.9, '#2a2d2f'); R(g, bx0 + 0.3, 0.9, bx0 + 1.3, 1.0, '#8a6a4a'); R(g, bx0, 1.9, bx1, 2.3, '#1a1c1e');
      R(g, bx1, 0, gw, 2.3, '#3a3128'); R(g, bx1 + 0.15, 0, gw - 0.1, 2.0, '#8a7a62'); });
    put(tex(inn, gw, 2.3), gx + gw / 2, 0.19, 1.65);
    // glass overlay (slight tint) with white mullions
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(gw, 2.3), new THREE.MeshBasicMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.1, depthWrite: false })); put(gl, gx + gw / 2, 0.24, 1.65);
    for (const u of [gx, gx + gw * 0.25, gx + gw * 0.5, gx + gw - doorW - 0.1, gx + gw]) put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.1), M('#efefed')), u, 0.26, 1.55);
    put(new THREE.Mesh(new THREE.BoxGeometry(gw + 0.08, 0.08, 0.1), M('#efefed')), gx + gw / 2, 0.26, 2.78);
    // black banner with burger photos
    const bn = canvasTex(THREE, gw * 0.8, 0.7, 80, (g) => { R(g, 0, 0, gw * 0.8, 0.7, '#14161a'); for (let i = 0; i < 4; i++) { const cx = 0.5 + i * (gw * 0.8 - 1) / 3; g.fillStyle = '#c8802a'; g.beginPath(); g.ellipse(cx, 0.38, 0.28, 0.16, 0, 0, 7); g.fill(); R(g, cx - 0.25, 0.28, cx + 0.25, 0.34, '#5a2a1a'); R(g, cx - 0.22, 0.34, cx + 0.22, 0.38, '#7dbf3a'); g.fillStyle = '#e8c07a'; g.beginPath(); g.ellipse(cx, 0.22, 0.26, 0.12, 0, 0, 7); g.fill(); } });
    put(tex(bn, gw * 0.8, 0.7), gx + gw * 0.42, 0.22, 3.05);
    // red window lettering
    const rl = canvasTex(THREE, 1.4, 0.3, 80, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#e03020'; g.font = 'bold 0.115px Arial'; g.textAlign = 'center'; g.fillText('ÖFFNUNGSZEITEN', 0.7, -0.12); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), new THREE.MeshLambertMaterial({ map: rl, transparent: true })), gx + gw * 0.125, 0.27, 1.2);
    // open door at the right
    const dg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.9), M('#efefed')); put(dg, len - 0.45, 0.6, 1.15);
    return grp;
  },
  // Burger King, Eschenbrünnlestraße 2 (Maps photo 10/2024, viewed only): dark-grey clad box with a flat roof slab, tall dark-framed glazing lit warm from inside (yellow pendant lamps, red booths),
  // a red-lit fascia with big white-outlined "BURGER KING" lettering and an orange bun logo disc at each end, a round BK emblem on the right wall above a dark panel "HOME OF THE WHOPPER".
  burgerking(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    const disc = (g, cx, cy, r) => { g.fillStyle = '#f2f0ea'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#e8772a'; g.beginPath(); g.arc(cx, cy, r * 0.88, 0, 7); g.fill(); g.fillStyle = '#d63a1f'; g.fillRect(cx - r * 0.7, cy - r * 0.2, r * 1.4, r * 0.4); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold ' + (r * 0.3) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BK', cx, -cy); g.restore(); };
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 4.4), M('#32353a')), len * 0.5, 0.1, 2.2);                       // dark cladding
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 0.3, 0.9), M('#25272b')), len * 0.5, 0.45, 4.5);              // roof slab
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.4, 0.14), M('#4a4d52')), len * 0.5, 0.15, 0.2);                   // plinth
    const gw = len * 0.7, gx = 0.4, gh = 3.2;
    const gl = canvasTex(THREE, gw, gh, 50, (g) => {
      R(g, 0, 0, gw, gh, '#3a2a1c'); R(g, 0.05, 0.05, gw - 0.05, gh - 0.05, '#d9a84a');                              // warm lit interior
      for (let y = 0; y < gh; y += 0.1) { const t = y / gh; g.fillStyle = `rgba(255,${Math.round(220 - 60 * (1 - t))},120,${0.25 * (1 - t)})`; g.fillRect(0, y, gw, 0.1); }
      R(g, 0.05, 0.05, gw - 0.05, 0.9, '#6b3a22');
      for (let i = 0; i < Math.floor(gw / 0.9); i++) { R(g, 0.2 + i * 0.9, 0.9, 0.7 + i * 0.9, 1.4, '#c8281f'); R(g, 0.15 + i * 0.9, 1.4, 0.75 + i * 0.9, 1.5, '#7a1810'); }
      for (let i = 0; i < Math.floor(gw / 1.3); i++) { R(g, 0.5 + i * 1.3, 2.6, 0.58 + i * 1.3, 3.0, '#6a5a2a'); g.fillStyle = '#ffd36a'; g.beginPath(); g.ellipse(0.54 + i * 1.3, 2.55, 0.14, 0.09, 0, 0, 7); g.fill(); }
      R(g, 0.05, 2.1, gw - 0.05, 2.15, '#e8e0cc');                                                                    // mid rail
      g.fillStyle = '#1b1d20'; const nm = Math.round(gw / 1.6); for (let i = 0; i <= nm; i++) g.fillRect(i * (gw / nm) - 0.05, 0, 0.1, gh); g.fillRect(0, 0, gw, 0.06); g.fillRect(0, gh - 0.06, gw, 0.06); });
    put(tex(gl, gw, gh), gx + gw / 2, 0.16, 0.4 + gh / 2);
    // red fascia with lettering and logo discs
    const fw = gw + 0.6, fh = 0.9;
    const fa = canvasTex(THREE, fw, fh, 70, (g) => { R(g, 0, 0, fw, fh, '#a31c14'); R(g, 0, 0, fw, 0.06, '#e8e0cc'); disc(g, 0.55, fh / 2, 0.32); disc(g, fw - 0.55, fh / 2, 0.32);
      g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 0.52px Arial'; g.lineWidth = 0.04; g.strokeStyle = '#fff'; g.strokeText('BURGER KING', fw / 2, -fh / 2); g.fillStyle = '#e8281c'; g.fillText('BURGER KING', fw / 2, -fh / 2); g.restore(); });
    put(tex(fa, fw, fh), gx + gw / 2, 0.2, 3.95);
    // right wall: round BK emblem + dark panel with slogan
    const px = gx + gw + 0.5, pw = len - px - 0.3;
    const em = canvasTex(THREE, 1.0, 1.0, 80, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0.5, 0.5, 0.5, 0, 7); g.fill(); g.fillStyle = '#e8772a'; g.beginPath(); g.arc(0.5, 0.5, 0.45, 0, 7); g.fill(); g.fillStyle = '#d63a1f'; g.fillRect(0.12, 0.38, 0.76, 0.24);
      g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 0.16px Arial'; g.fillText('BURGER', 0.5, -0.56); g.fillText('KING', 0.5, -0.4); g.restore(); });
    put(tex(em, 0.9, 0.9, { transparent: true }), px + pw * 0.55, 0.22, 3.6);
    const pn = canvasTex(THREE, Math.max(pw, 1.5), 1.6, 50, (g) => { const w = Math.max(pw, 1.5); R(g, 0, 0, w, 1.6, '#1f2125'); R(g, 0.1, 0.1, w - 0.1, 1.5, '#2a2d32'); g.save(); g.scale(1, -1); g.fillStyle = '#d8d8d4'; g.font = 'bold 0.17px Arial'; g.textAlign = 'center'; g.fillText('HOME OF THE WHOPPER', w / 2, -0.75); g.restore(); });
    put(tex(pn, Math.max(pw, 1.5), 1.6), px + Math.max(pw, 1.5) / 2, 0.14, 1.4);
    // shrubs along the base
    for (const u of [0.3, len * 0.45, len * 0.9]) { const p = at(u, 1.3), m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), M('#3f6a30')); m.position.set(p[0], terrH(p[0], p[1]) + 0.45, p[1]); m.scale.set(1.2, 0.8, 1); grp.add(m); }
    return grp;
  },
  // Weigl Zweiradzentrale, Zimmerstraße 20 (Maps photo 11/2017, viewed only): white plaster ground floor of a two-storey house, blue steel-beam fascia band,
  // blue-framed shop glazing with teal posters and bikes inside, a recessed glass door, blue pier strips, sandwich board.
  weigl(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.5), M('#f3f0ea')), len * 0.5, 0.1, 1.75);                       // white plaster
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.32, 0.3), M('#2f6fb0')), len * 0.5, 0.22, 3.3);               // blue steel beam
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.14), M('#8b8d90')), len * 0.5, 0.15, 0.1);                    // plinth
    const gw = len - 0.8, gh = 2.7, gx = 0.4;
    const gl = canvasTex(THREE, gw, gh, 50, (g) => {
      R(g, 0, 0, gw, gh, '#8d9aa0'); R(g, 0.05, 0.05, gw - 0.05, gh - 0.05, '#d9e2e4');                               // bright shop interior
      R(g, 0.05, 0.05, gw - 0.05, 0.9, '#a8b0b4');
      const nb = Math.max(2, Math.round(gw / 1.8)), bw = gw / nb;
      for (let i = 0; i < nb; i++) {
        const x0 = i * bw;
        if (i === nb - 1) { R(g, x0 + 0.1, 0.05, x0 + bw - 0.1, 2.2, '#4a5a60'); R(g, x0 + 0.25, 0.1, x0 + bw - 0.25, 2.15, '#c8d8dc'); continue; }      // door
        R(g, x0 + 0.2, 1.4, x0 + bw * 0.45, 2.3, '#1f8a82');                                                         // teal poster
        R(g, x0 + bw * 0.55, 1.5, x0 + bw - 0.2, 2.2, '#2a2d30');                                                    // dark poster
        g.strokeStyle = '#1b1d20'; g.lineWidth = 0.05;                                                              // bike wheels
        for (const wx of [x0 + 0.4, x0 + bw - 0.45]) { g.beginPath(); g.arc(wx, 0.5, 0.32, 0, 7); g.stroke(); }
        g.beginPath(); g.moveTo(x0 + 0.4, 0.5); g.lineTo(x0 + bw * 0.5, 0.95); g.lineTo(x0 + bw - 0.45, 0.5); g.stroke();
      }
      g.fillStyle = '#2f6fb0'; for (let i = 0; i <= nb; i++) g.fillRect(i * bw - 0.05, 0, 0.1, gh); g.fillRect(0, 0, gw, 0.06); g.fillRect(0, gh - 0.06, gw, 0.06); });
    put(tex(gl, gw, gh), gx + gw / 2, 0.14, 0.2 + gh / 2);
    const bn = canvasTex(THREE, len, 0.3, 60, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.2px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WEIGL ZWEIRADZENTRALE', len / 2, -0.15); g.restore(); });
    put(tex(bn, len, 0.3, { transparent: true }), len * 0.5, 0.38, 3.3);
    const sbt = canvasTex(THREE, 0.6, 1.0, 120, (g) => { R(g, 0, 0, 0.6, 1.0, '#2a2d30'); R(g, 0.04, 0.04, 0.56, 0.96, '#1f8a82'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.09px Arial'; g.textAlign = 'center'; g.fillText('E-BIKES', 0.3, -0.55); g.fillText('SERVICE', 0.3, -0.42); g.restore(); }); put(tex(sbt, 0.6, 1.0), len * 0.35, 1.0, 0.55);        // sandwich board
    return grp;
  },
  // Blumen Flora, Bachstraße 19 (Maps photo 10/2017, viewed only): low cream kiosk-style shop, grey fascia with pink flower logo + "BlumenFlora", big shop window full of flowers
  // under a green awning, open right bay with tiered flower stands, wooden barrel with plants out front.
  blumenflora(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.3), M('#ece6d6')), len * 0.5, 0.1, 1.65);                      // cream wall
    const fa = canvasTex(THREE, len, 0.6, 60, (g) => { R(g, 0, 0, len, 0.6, '#6d7276'); R(g, 0, 0, len, 0.05, '#9aa0a4');
      g.fillStyle = '#e66aa6'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(1.3 + 0.1 * Math.cos(k * 1.256), 0.3 + 0.1 * Math.sin(k * 1.256), 0.07, 0, 7); g.fill(); }
      g.save(); g.scale(1, -1); g.fillStyle = '#e8d6e0'; g.font = 'bold 0.34px Arial'; g.textBaseline = 'middle'; g.fillText('BlumenFlora', 1.6, -0.3); g.restore(); });
    put(tex(fa, len, 0.6), len * 0.5, 0.2, 3.0);
    // shop window with flowers
    const ww = Math.min(len * 0.6, 5.5), wh = 1.8;
    const win = canvasTex(THREE, ww, wh, 60, (g) => {
      R(g, 0, 0, ww, wh, '#cfd8d6'); R(g, 0.05, 0.05, ww - 0.05, wh - 0.05, '#e9efe9'); R(g, 0.05, 0.05, ww - 0.05, 0.6, '#9aa49e');
      const cols = ['#e8c93a', '#d63a6a', '#8a4fb0', '#f2f0ea', '#e8772a', '#d62a2a', '#5a8fd8'];
      for (let i = 0; i < 70; i++) { const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1, x = 0.15 + h1 * (ww - 0.3), y = 0.35 + h2 * (wh - 0.6); g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(x, y, 0.09 + (i % 3) * 0.03, 0, 7); g.fill(); }
      for (let i = 0; i < 9; i++) { g.fillStyle = ['#7aa6c8', '#b05a8a', '#4a8a70'][i % 3]; g.fillRect(0.2 + i * (ww - 0.4) / 9, 0.05, 0.28, 0.5); }
      g.fillStyle = '#58606a'; g.fillRect(0, 0, ww, 0.05); g.fillRect(0, wh - 0.05, ww, 0.05); g.fillRect(0, 0, 0.05, wh); g.fillRect(ww - 0.05, 0, 0.05, wh); });
    put(tex(win, ww, wh), 0.5 + ww / 2, 0.16, 0.8 + wh / 2);
    // green striped awning
    const aw = canvasTex(THREE, ww + 0.4, 0.8, 50, (g) => { for (let i = 0; i < Math.round((ww + 0.4) / 0.3); i++) R(g, i * 0.3, 0, (i + 1) * 0.3, 0.8, i % 2 ? '#f2f0ea' : '#1f6b45'); R(g, 0, 0, ww + 0.4, 0.05, '#17543a'); });
    const awm = tex(aw, ww + 0.4, 0.8); awm.rotation.order = 'YXZ'; put(awm, 0.5 + ww / 2, 0.5, 2.3); awm.rotation.x = -0.55;
    // open right bay with tiered stands
    const bx = 0.5 + ww + 0.4, bw = len - bx - 0.3;
    if (bw > 1) {
      const bay = canvasTex(THREE, bw, 2.2, 50, (g) => { R(g, 0, 0, bw, 2.2, '#4a3a2e'); R(g, 0.05, 1.0, bw - 0.05, 2.15, '#8a3a32'); R(g, 0, 0, bw, 0.05, '#2a2420'); });
      put(tex(bay, bw, 2.2), bx + bw / 2, 0.14, 1.2);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const p = at(bx + 0.25 + i * (bw - 0.5) / 5, 0.6 + r * 0.35), m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 5), M(['#e8c93a', '#d63a6a', '#8a4fb0', '#f2f0ea', '#e8772a', '#d62a2a'][(i + r) % 6])); m.position.set(p[0], terrH(p[0], p[1]) + 0.35 + r * 0.38, p[1]); grp.add(m); }
    }
    const ba = at(0.9, 1.1), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.6, 10), M('#7a5a3a')); bar.position.set(ba[0], terrH(ba[0], ba[1]) + 0.3, ba[1]); grp.add(bar);
    const bp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), M('#4a8a3a')); bp.position.set(ba[0], terrH(ba[0], ba[1]) + 0.75, ba[1]); grp.add(bp);
    return grp;
  },
  // Caffista, Wettbachstraße 13 (Maps photos, viewed only): white plaster ground floor of a half-timbered corner house, white-framed shop windows with espresso machines on shelves,
  // dark glass entrance door at the right, white square sign board with pink "Caffista" lettering and logo, white fascia lettering.
  caffista(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.4), M('#f1eee7')), len * 0.5, 0.1, 1.7);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.12), M('#9a9a98')), len * 0.5, 0.15, 0.1);
    const up = canvasTex(THREE, len, 3.4, 40, (g) => { R(g, 0, 0, len, 3.4, '#f1eee7'); g.fillStyle = '#4a3426';
      for (const x of [0, len * 0.33, len * 0.66, len - 0.14]) g.fillRect(x, 0, 0.14, 3.4); g.fillRect(0, 0, len, 0.14); g.fillRect(0, 1.7, len, 0.12); g.fillRect(0, 3.26, len, 0.14);
      for (const x of [len * 0.12, len * 0.45, len * 0.78]) { R(g, x, 2.0, x + 0.8, 3.0, '#e8e8e6'); R(g, x + 0.08, 2.08, x + 0.72, 2.92, '#4a5864'); R(g, x, 0.4, x + 0.8, 1.4, '#e8e8e6'); R(g, x + 0.08, 0.48, x + 0.72, 1.32, '#4a5864'); } });
    put(tex(up, len, 3.4), len * 0.5, 0.1, 5.1);
    const gw = len - 2.4, gh = 2.5, gx = 0.3;
    const gl = canvasTex(THREE, gw, gh, 50, (g) => {
      R(g, 0, 0, gw, gh, '#f4f4f2'); R(g, 0.05, 0.05, gw - 0.05, gh - 0.05, '#c9ced0'); R(g, 0.05, 0.05, gw - 0.05, 0.8, '#8a6a4a');
      for (let i = 0; i < Math.floor(gw / 0.8); i++) { const x = 0.15 + i * 0.8; R(g, x, 0.85, x + 0.55, 1.45, i % 2 ? '#3a3d42' : '#b8bcc2'); R(g, x + 0.1, 1.5, x + 0.45, 1.9, '#2a2d30'); }
      R(g, 0.05, 0.82, gw - 0.05, 0.86, '#5a4028'); R(g, 0.05, 1.47, gw - 0.05, 1.5, '#5a4028');
      g.fillStyle = '#f4f4f2'; const nm = Math.round(gw / 1.5); for (let i = 0; i <= nm; i++) g.fillRect(i * (gw / nm) - 0.04, 0, 0.08, gh); g.fillRect(0, 0, gw, 0.06); g.fillRect(0, gh - 0.06, gw, 0.06); });
    put(tex(gl, gw, gh), gx + gw / 2, 0.14, 0.25 + gh / 2);
    const dw = 1.2, dx = gx + gw + 0.3;
    const dr = canvasTex(THREE, dw, 2.4, 50, (g) => { R(g, 0, 0, dw, 2.4, '#f4f4f2'); R(g, 0.08, 0.05, dw - 0.08, 2.3, '#1f2326'); R(g, 0.18, 0.6, dw - 0.18, 2.2, '#3b4a52'); R(g, 0.2, 1.0, 0.3, 1.5, '#cfd2d4'); });
    put(tex(dr, dw, 2.4), dx + dw / 2, 0.16, 1.4);
    const fa = canvasTex(THREE, gw, 0.4, 60, (g) => { R(g, 0, 0, gw, 0.4, '#f4f4f2'); g.save(); g.scale(1, -1); g.fillStyle = '#d96a8a'; g.font = 'bold 0.26px Arial'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('Caffista', gw / 2, -0.2); g.restore(); });
    put(tex(fa, gw, 0.4), gx + gw / 2, 0.17, 3.0);
    const sg = canvasTex(THREE, 1.0, 1.0, 100, (g) => { R(g, 0, 0, 1, 1, '#c8c8c4'); R(g, 0.03, 0.03, 0.97, 0.97, '#fbfbf8'); g.fillStyle = '#d96a8a'; g.beginPath(); g.arc(0.5, 0.68, 0.14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0.5, 0.68, 0.07, 0, 7); g.fill();
      g.save(); g.scale(1, -1); g.fillStyle = '#d96a8a'; g.font = 'bold 0.2px Arial'; g.textAlign = 'center'; g.fillText('Caffista', 0.5, -0.32); g.restore(); });
    put(tex(sg, 1.0, 1.0), len - 0.7, 0.2, 2.9);
    return grp;
  },
  // City Elsässer Licht und Wohndesign, Untere Vorstadt 13-15 (Maps photos, viewed only): white plaster front, dark-brown timber piers, three warm-lit display windows full of lamps,
  // a recessed entrance with a small flat canopy, pink "city" lettering on a brown band, tall orange cone lamp standing out front.
  cityelsaesser(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.6), M('#efebe2')), len * 0.5, 0.1, 1.8);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.12), M('#6a5a4a')), len * 0.5, 0.15, 0.12);
    const lampWin = (w, h) => canvasTex(THREE, w, h, 50, (g) => {
      R(g, 0, 0, w, h, '#3a2c20'); R(g, 0.06, 0.06, w - 0.06, h - 0.06, '#f0d28a');
      for (let y = 0; y < h; y += 0.1) { g.fillStyle = `rgba(255,170,60,${0.3 * (1 - y / h)})`; g.fillRect(0, y, w, 0.1); }
      R(g, 0.06, 0.06, w - 0.06, 0.5, '#6a4a30');
      for (let i = 0; i < Math.floor(w / 0.7); i++) { const x = 0.3 + i * 0.7; R(g, x + 0.2, 0.5, x + 0.23, 1.1, '#3a3a3a'); g.fillStyle = ['#fff3c8', '#e8b04a', '#d8d8d4'][i % 3]; g.beginPath(); g.moveTo(x, 1.3); g.lineTo(x + 0.45, 1.3); g.lineTo(x + 0.38, 1.0); g.lineTo(x + 0.07, 1.0); g.fill(); g.fillRect(x + 0.2, 1.3, 0.03, h - 1.4); }
      g.fillStyle = '#4a3426'; g.fillRect(0, 0, w, 0.06); g.fillRect(0, h - 0.06, w, 0.06); g.fillRect(0, 0, 0.06, h); g.fillRect(w - 0.06, 0, 0.06, h); });
    const ww = (len - 3.0) / 2, wh = 2.2;
    put(tex(lampWin(ww, wh), ww, wh), 0.4 + ww / 2, 0.14, 0.3 + wh / 2);
    const x2 = 0.4 + ww + 1.6;
    put(tex(lampWin(ww, wh), ww, wh), x2 + ww / 2, 0.14, 0.3 + wh / 2);
    // recessed entrance with canopy
    const ex = 0.4 + ww + 0.2;
    const en = canvasTex(THREE, 1.2, 2.5, 50, (g) => { R(g, 0, 0, 1.2, 2.5, '#2a2018'); R(g, 0.1, 0.05, 1.1, 2.3, '#5a7480'); R(g, 0.15, 0.1, 1.05, 1.0, '#44606c'); R(g, 0.95, 1.0, 1.0, 1.4, '#cfd2d4'); });
    put(tex(en, 1.2, 2.5), ex + 0.6, 0.14, 1.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.6), M('#7a7c80')), ex + 0.6, 0.35, 2.75);
    // brown fascia band with pink "city"
    const fa = canvasTex(THREE, len - 0.6, 0.55, 60, (g) => { const w = len - 0.6; R(g, 0, 0, w, 0.55, '#5a4030'); g.save(); g.scale(1, -1); g.fillStyle = '#e0508a'; g.font = 'bold 0.34px Arial'; g.textBaseline = 'middle'; g.fillText('city', w * 0.62, -0.28); g.fillStyle = '#e8d8c8'; g.font = '0.2px Arial'; g.fillText('ELSÄSSER · Licht & Wohndesign', w * 0.08, -0.28); g.restore(); });
    put(tex(fa, len - 0.6, 0.55), len * 0.5, 0.17, 3.0);
    for (const u of [0.1, len - 0.1]) put(new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.16), M('#4a3426')), u, 0.18, 1.8);
    const gl2 = new THREE.PointLight('#ffb050', 0.6, 6); const lp = at(len * 0.5, 1.2); gl2.position.set(lp[0], terrH(lp[0], lp[1]) + 2.0, lp[1]); grp.add(gl2);
    // tall orange cone lamp
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.6, 12), new THREE.MeshLambertMaterial({ color: '#e8651a', emissive: '#a03a08' }));
    const cp = at(-0.7, 0.9); cone.position.set(cp[0], terrH(cp[0], cp[1]) + 1.3, cp[1]); grp.add(cone);
    return grp;
  },
  // Kunst- und Posterhaus (Kunsthaus), Obere Vorstadt 29 (Maps photo, viewed only): cream plaster ground floor, yellow sign board "KUNSTHAUS" with multicolour letters,
  // vertical white banners with colourful "KUNSTHAUS" at both ends, three bays (multi-pane window, recessed glass door, multi-pane window), red/white bollards.
  kunsthaus(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = spec.len, u0 = (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2; // frontage spans several short LoD2 wall segments
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.5), M('#e9e4d6')), len * 0.5, 0.1, 1.75);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.12), M('#8a8a86')), len * 0.5, 0.15, 0.15);
    const bw = (len - 1.6) / 3;
    const win = (w, h) => canvasTex(THREE, w, h, 50, (g) => {
      R(g, 0, 0, w, h, '#4a4a48'); R(g, 0.05, 0.05, w - 0.05, h - 0.05, '#b9c4c4'); R(g, 0.05, 0.05, w - 0.05, 0.5, '#d8d4c8');
      const cols = ['#c8403a', '#3a6aa8', '#e8c030', '#2f8a5a', '#f2f0ea'];
      for (let i = 0; i < Math.floor(w / 0.45); i++) { R(g, 0.15 + i * 0.45, 0.6, 0.5 + i * 0.45, 1.4 + (i % 3) * 0.25, cols[i % 5]); R(g, 0.19 + i * 0.45, 0.64, 0.46 + i * 0.45, 1.36 + (i % 3) * 0.25, '#f4f0e6'); }
      g.fillStyle = '#4a4a48'; const nm = Math.round(w / 0.9); for (let i = 0; i <= nm; i++) g.fillRect(i * (w / nm) - 0.025, 0, 0.05, h); g.fillRect(0, h * 0.62, w, 0.05); g.fillRect(0, 0, w, 0.05); g.fillRect(0, h - 0.05, w, 0.05); });
    const wh = 1.9;
    put(tex(win(bw, wh), bw, wh), 0.8 + bw / 2, 0.14, 0.35 + wh / 2);
    put(tex(win(bw, wh), bw, wh), 0.8 + 2 * bw + bw / 2, 0.14, 0.35 + wh / 2);
    // middle bay: recessed glass door under a small flat overhang
    const dx = 0.8 + bw;
    const dr = canvasTex(THREE, bw, 2.5, 50, (g) => { R(g, 0, 0, bw, 2.5, '#d0ccbe'); R(g, 0.3, 0.05, bw - 0.3, 2.3, '#3b3f42'); R(g, 0.4, 0.1, bw - 0.4, 2.25, '#b4c6c8'); R(g, bw / 2 - 0.03, 0.1, bw / 2 + 0.03, 2.25, '#3b3f42'); R(g, bw / 2 + 0.1, 1.0, bw / 2 + 0.16, 1.4, '#cfd2d4'); });
    put(tex(dr, bw, 2.5), dx + bw / 2, 0.16, 1.4);
    put(new THREE.Mesh(new THREE.BoxGeometry(bw, 0.12, 0.7), M('#a8a49a')), dx + bw / 2, 0.45, 2.75);
    // yellow sign board
    const sg = canvasTex(THREE, 2.6, 0.55, 80, (g) => { R(g, 0, 0, 2.6, 0.55, '#e8b820'); R(g, 0.04, 0.04, 2.56, 0.51, '#f4cc34');
      g.save(); g.scale(1, -1); g.font = 'bold 0.4px Arial'; g.textBaseline = 'middle'; const L = 'KUNSTHAUS', cl = ['#c8403a', '#2f6aa8', '#2f8a5a', '#e07020', '#7a3a8a', '#c8403a', '#2f6aa8', '#2f8a5a', '#e07020']; for (let i = 0; i < 9; i++) { g.fillStyle = cl[i]; g.fillText(L[i], 0.1 + i * 0.27, -0.28); } g.restore(); });
    put(tex(sg, 2.6, 0.55), 0.8 + 1.2 * bw, 0.22, 3.05);
    // vertical banners at both ends
    for (const u of [0.45, len - 0.45]) {
      const vb = canvasTex(THREE, 0.5, 2.3, 60, (g) => { R(g, 0, 0, 0.5, 2.3, '#f4f2ec'); g.save(); g.scale(1, -1); g.font = 'bold 0.3px Arial'; g.textAlign = 'center'; const L = 'KUNSTHAUS', cl = ['#c8403a', '#2f6aa8', '#2f8a5a', '#e07020', '#7a3a8a', '#c8403a', '#2f6aa8', '#2f8a5a', '#e07020']; for (let i = 0; i < 9; i++) { g.fillStyle = cl[i]; g.fillText(L[i], 0.25, -(2.05 - i * 0.24)); } g.restore(); });
      put(tex(vb, 0.5, 2.3), u, 0.2, 1.55);
    }
    // red/white bollards
    for (const u of [0.8, len * 0.5, len - 0.8]) { const p = at(u, 1.6), b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), M('#d8d4cc')); b.position.set(p[0], terrH(p[0], p[1]) + 0.45, p[1]); grp.add(b); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.25, 8), M('#c8281f')); t.position.set(p[0], terrH(p[0], p[1]) + 0.78, p[1]); grp.add(t); }
    return grp;
  },
  // Heininger Farben & mehr..., Hirsauer Straße 4 (Maps photo, viewed only): plain white plastered house wall, large white sign board with blue/red "Heininger" logo and
  // "Farben & mehr... Autolackier-Fachbetrieb" small print, brown-framed ground-floor window, brown shutters-style window pair upstairs, white utility van at the kerb.
  heininger(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 5.6), M('#f1efe9')), len * 0.5, 0.1, 2.8);
    const sw = Math.min(4.2, len - 1.2), sh = 1.3;
    const sg = canvasTex(THREE, sw, sh, 80, (g) => { R(g, 0, 0, sw, sh, '#c8c8c4'); R(g, 0.04, 0.04, sw - 0.04, sh - 0.04, '#fbfbf9');
      g.fillStyle = '#1d3f8f'; g.beginPath(); g.moveTo(0.3, 0.3); g.lineTo(0.65, 1.05); g.lineTo(0.8, 1.05); g.lineTo(0.45, 0.3); g.fill(); g.fillStyle = '#c8281f'; g.beginPath(); g.moveTo(0.55, 0.3); g.lineTo(0.9, 1.05); g.lineTo(1.0, 1.05); g.lineTo(0.65, 0.3); g.fill();
      g.save(); g.scale(1, -1); g.fillStyle = '#1d3f8f'; g.font = 'bold 0.4px Arial'; g.fillText('Heininger', 1.15, -0.75); g.fillStyle = '#444'; g.font = '0.14px Arial'; g.fillText('Farben & mehr...', 1.2, -0.5); g.fillText('Autolackier-Fachbetrieb', 1.2, -0.3); g.restore(); });
    put(tex(sg, sw, sh), 0.6 + sw / 2, 0.16, 2.9);
    const wi = (w, h) => canvasTex(THREE, w, h, 50, (g) => { R(g, 0, 0, w, h, '#5a4030'); R(g, 0.08, 0.08, w - 0.08, h - 0.08, '#6a7c88'); R(g, w / 2 - 0.03, 0.08, w / 2 + 0.03, h - 0.08, '#5a4030'); });
    put(tex(wi(1.4, 1.5), 1.4, 1.5), 0.6 + sw + 0.7 > len - 0.8 ? len - 0.9 : 0.6 + sw + 0.7, 0.14, 1.3);
    for (const u of [0.9, 2.2]) put(tex(wi(1.0, 1.3), 1.0, 1.3), u, 0.14, 4.6);
    const vn = new THREE.Group(), vb = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 4.8), M('#dfe3e6')); vb.position.y = 1.0; vn.add(vb);
    const vc = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.8, 1.6), M('#c8d0d6')); vc.position.set(0, 1.7, 1.2); vn.add(vc);
    const vg = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.5, 1.2), M('#3a4650')); vg.position.set(0, 1.75, 1.3); vn.add(vg);
    for (const [wx, wz] of [[-0.9, 1.5], [0.9, 1.5], [-0.9, -1.5], [0.9, -1.5]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 10), M('#1b1d20')); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.38, wz); vn.add(w); }
    const vp = at(len * 0.5, 3.2); vn.position.set(vp[0], terrH(vp[0], vp[1]), vp[1]); vn.rotation.y = ry + Math.PI / 2; grp.add(vn);
    return grp;
  },
  // Harald Kogel Orthopädie-Technik, Maichinger Str. 54 (Maps photo 07/2017, viewed only): white 3-storey house, single-storey shop box in front with a low flat canopy,
  // teal "KOGEL  Orthopädie-Technik" lettering on a white fascia, glass door left, big shop window with curtain, white pole sign, bike rack.
  kogel(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 9), M('#f4f3ee')), len * 0.5, 0.1, 4.5);
    // shop box front
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 3.0, 0.5), M('#f1f0ea')), len / 2, 0.35, 1.5);
    const gw = len - 1.0;
    const fg = canvasTex(THREE, gw, 2.3, 60, (g) => { R(g, 0, 0, gw, 2.3, '#4a5a64');
      R(g, 0.1, 0.1, 1.2, 2.1, '#7f96a2'); R(g, 0.1, 0.1, 1.2, 0.2, '#2a3238'); R(g, 1.2, 0, 1.3, 2.3, '#e8e8e4');
      R(g, 1.5, 0.45, gw - 0.1, 2.1, '#8aa0aa'); R(g, 1.5, 0.45, gw - 0.1, 0.6, '#c9b9a6'); R(g, 2.6, 0.6, 3.6, 1.8, '#d8d2c8'); R(g, gw * 0.62, 0.6, gw * 0.62 + 0.04, 2.1, '#e8e8e4'); });
    put(tex(fg, gw, 2.3), 0.5 + gw / 2, 0.62, 1.2);
    // canopy
    put(new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.14, 1.0), M('#dcdcd6')), len / 2, 0.75, 3.05);
    const fw = len - 0.4, fh = 0.55;
    const fz = canvasTex(THREE, fw, fh, 80, (g) => { R(g, 0, 0, fw, fh, '#f7f7f4'); g.save(); g.scale(1, -1); g.fillStyle = '#1f6f86'; g.font = 'bold 0.3px Arial'; g.fillText('KOGEL', 0.2, -0.19); g.font = 'bold 0.34px Arial'; g.fillText('Orthopädie-Technik', 1.45, -0.17); g.restore(); R(g, 0.2, 0.04, fw - 0.2, 0.08, '#1f6f86'); });
    put(tex(fz, fw, fh), len / 2, 1.27, 2.88);
    // pole sign
    const sg = canvasTex(THREE, 0.9, 1.6, 60, (g) => { R(g, 0, 0, 0.9, 1.6, '#f6f6f3'); R(g, 0.04, 0.04, 0.86, 1.56, '#1f6f86'); R(g, 0.08, 0.08, 0.82, 1.52, '#f6f6f3'); g.save(); g.scale(1, -1); g.fillStyle = '#1f6f86'; g.font = 'bold 0.14px Arial'; g.fillText('HARALD', 0.18, -1.35); g.fillText('KOGEL', 0.2, -1.2); g.font = '0.07px Arial'; g.fillStyle = '#333'; g.fillText('Orthopädie-Technik', 0.1, -1.0); g.fillText('Sanitätshaus', 0.1, -0.88); g.fillStyle = '#c03020'; g.font = 'bold 0.14px Arial'; g.fillText('rehamobil', 0.12, -0.4); g.restore(); });
    put(tex(sg, 0.9, 1.6), len + 0.6, 1.4, 0.9);
    const uw = canvasTex(THREE, 1.4, 1.5, 50, (g) => { R(g, 0, 0, 1.4, 1.5, '#e6e4dc'); R(g, 0.08, 0.08, 1.32, 1.42, '#6f8590'); R(g, 0.08, 0.7, 1.32, 1.42, '#d9d9d6'); for (let y = 0.74; y < 1.4; y += 0.08) R(g, 0.08, y, 1.32, y + 0.02, '#bdbdb8'); R(g, 0.68, 0.08, 0.72, 0.7, '#e6e4dc'); });
    for (const yy of [5.0, 7.7]) for (const f of [0.22, 0.52, 0.8]) put(tex(uw, 1.4, 1.5), len * f, 0.14, yy);
    // bike rack
    for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 10, Math.PI), M('#8a8f94')), 1.5 + i * 0.35, 2.4, 0.04);
    return grp;
  },
  // Kovas Cevape · Burger · Chicken, Bahnhofstraße/Altinger Str. (Maps photo, viewed only): light-grey rendered 2-storey house, dark-framed glass shopfront with "NEU" stickers,
  // yellow sign board "Kovas Cevape. Burger. Chicken." above the door, open glass door at the top of 4 concrete steps with steel railing, tall orange banners left and right,
  // green A-frame board "TÄGLICH 11:30 20:30", wood-top steel picnic table + benches on the paving, a tree.
  kovas(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 7.0), M('#d9dcdc')), len * 0.5, 0.1, 3.5);
    // glass shopfront (raised on a plinth, steps in the middle)
    const gw = len - 1.8, gh = 3.0;
    const doorU = gw * 0.55;
    const fg = canvasTex(THREE, gw, gh, 60, (g) => { R(g, 0, 0, gw, gh, '#23303a');
      for (let x = 0.15; x < gw - 0.3; x += 1.45) { if (Math.abs(x + 0.7 - doorU) < 1.0) continue; R(g, x, 0.15, x + 1.3, gh - 0.15, '#5f7686'); R(g, x, gh - 0.55, x + 1.3, gh - 0.15, '#4a6070'); R(g, x + 0.65, 0.15, x + 0.69, gh - 0.15, '#23303a'); }
      R(g, doorU - 0.55, 0.0, doorU + 0.55, gh - 0.15, '#17202a'); R(g, doorU - 0.5, 0.1, doorU + 0.5, gh - 0.55, '#3a2a22'); R(g, doorU - 0.5, gh - 0.55, doorU + 0.5, gh - 0.15, '#4a6070');
      g.save(); g.scale(1, -1); g.fillStyle = '#e03020'; g.font = 'bold 0.2px Arial'; g.fillText('NEU', 0.35, -(gh - 0.35)); g.fillText('NEU', gw - 1.0, -(gh - 0.35)); g.restore(); });
    put(tex(fg, gw, gh), 0.9 + gw / 2, 0.55, 2.2);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.6, 0.6), M('#b9bcbc')), len / 2, 0.4, 0.3);
    // open door leaf
    put(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.9), M('#2a3640')), 0.9 + doorU + 0.45, 0.9, 1.9).rotation.y = ry + 0.0;
    // steps
    for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.45), M('#c9c9c6')), 0.9 + doorU, 0.8 + (3 - i) * 0.45, 0.075 + i * 0.15 - 0.0 + 0.0);
    for (const sx of [-1.35, 1.35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.9), M('#7a8088')); put(r, 0.9 + doorU + sx, 1.35, 0.95); }
    // yellow sign
    const sw = 2.8, sh = 0.9;
    const sg = canvasTex(THREE, sw, sh, 70, (g) => { R(g, 0, 0, sw, sh, '#f2c21a'); g.save(); g.scale(1, -1); g.fillStyle = '#4a2a10'; g.font = 'italic bold 0.4px Georgia'; g.fillText('Kovas', 0.3, -0.55); g.font = 'bold 0.14px Arial'; g.fillStyle = '#222'; g.fillText('Cevape. Burger. Chicken.', 0.35, -0.8); g.restore(); R(g, 2.1, 0.45, 2.5, 0.75, '#6a8a2a'); });
    put(tex(sg, sw, sh), 0.9 + doorU, 0.2, 4.1);
    // orange banners
    const bw = 0.9, bh = 2.4;
    const bg = canvasTex(THREE, bw, bh, 60, (g) => { R(g, 0, 0, bw, bh, '#e8892a'); R(g, 0.08, 0.08, bw - 0.08, bh - 0.08, '#f0a040'); R(g, 0.15, 1.2, bw - 0.15, 1.9, '#5a2a14'); R(g, 0.2, 1.3, bw - 0.2, 1.8, '#d88a30'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.14px Arial'; g.fillText('CEVAPE', 0.15, -0.5); g.fillText('& BURGER', 0.1, -0.7); g.restore(); });
    put(tex(bg, bw, bh), 0.45, 0.2, 2.2); put(tex(bg, bw, bh), len - 0.45, 0.2, 2.2);
    // green A-frame board
    const ag = canvasTex(THREE, 1.0, 1.4, 60, (g) => { R(g, 0, 0, 1.0, 1.4, '#e8e8e4'); R(g, 0.05, 0.05, 0.95, 1.35, '#1f7a4a'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.14px Arial'; g.fillText('TÄGLICH', 0.2, -1.0); g.font = 'bold 0.13px Arial'; g.fillText('11:30', 0.3, -0.75); g.fillText('20:30', 0.3, -0.55); g.restore(); R(g, 0.3, 0.12, 0.7, 0.3, '#e8a030'); });
    put(tex(ag, 1.0, 1.4), len - 1.8, 3.2, 0.7);
    // picnic table + benches
    const tp = (u, d) => { put(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.8), M('#8a5a30')), u, d, 0.78); for (const sd of [-0.65, 0.65]) put(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.28), M('#8a5a30')), u, d + sd, 0.46); for (const su of [-0.8, 0.8]) put(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 1.5), M('#22262a')), u + su, d, 0.39); };
    tp(2.0, 3.6);
    return grp;
  },
  // Valentino Haircompany, Untere Vorstadt 4 (Maps photo, viewed only): white plastered ground floor under a red-brick upper floor with white-framed windows,
  // grey rounded sign board "VALENTINO HAIRCOMPANY" with circular VH logo, wide dark-framed windows with a frosted lower band and a portrait poster, glass door at the right
  // reached by two dark steps, black plinth.
  valentino(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    // ground floor plaster + brick upper floor
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 3.6), M('#f1efea')), len * 0.5, 0.1, 1.8);
    const bk = canvasTex(THREE, len, 3.0, 40, (g) => { R(g, 0, 0, len, 3.0, '#a9573f'); for (let y = 0; y < 3.0; y += 0.12) { R(g, 0, y, len, y + 0.02, '#c9b8a8'); for (let x = (Math.round(y / 0.12) % 2) * 0.12; x < len; x += 0.25) R(g, x, y, x + 0.02, y + 0.12, '#c9b8a8'); } });
    put(tex(bk, len, 3.0), len * 0.5, 0.11, 5.1);
    const uw = canvasTex(THREE, 1.2, 1.5, 50, (g) => { R(g, 0, 0, 1.2, 1.5, '#f1f1ee'); R(g, 0.1, 0.1, 1.1, 1.4, '#6f8794'); R(g, 0.59, 0.1, 0.61, 1.4, '#f1f1ee'); });
    for (const f of [0.18, 0.5, 0.82]) put(tex(uw, 1.2, 1.5), len * f, 0.14, 5.0);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.2), M('#e4e2dc')), len / 2, 0.2, 3.65);
    // plinth
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.55, 0.3), M('#25272a')), len / 2, 0.25, 0.28);
    // windows
    const ww = len - 2.4, wh = 2.2;
    const wg = canvasTex(THREE, ww, wh, 60, (g) => { R(g, 0, 0, ww, wh, '#2a2f33');
      for (let x = 0.08; x < ww - 0.3; x += 2.0) { R(g, x, 0.08, Math.min(x + 1.92, ww - 0.08), wh - 0.08, '#6f8794'); R(g, x, 0.08, Math.min(x + 1.92, ww - 0.08), 0.9, '#c8d4da'); R(g, x + 0.96, 0.08, x + 1.0, wh - 0.08, '#2a2f33'); }
      R(g, 0.35, 0.5, 1.15, 1.9, '#d8d4cc'); R(g, 0.45, 0.6, 1.05, 1.8, '#8a7f74'); R(g, ww * 0.62, 0.6, ww * 0.62 + 0.6, 1.5, '#5f8a55'); });
    put(tex(wg, ww, wh), 0.2 + ww / 2, 0.16, 1.65);
    // glass door at the right
    const dg = canvasTex(THREE, 1.1, 2.3, 50, (g) => { R(g, 0, 0, 1.1, 2.3, '#2a2f33'); R(g, 0.07, 0.07, 1.03, 2.23, '#7f98a4'); R(g, 0.8, 0.9, 0.86, 1.2, '#cfcfcf'); });
    put(tex(dg, 1.1, 2.3), len - 0.9, 0.16, 1.45);
    for (let i = 0; i < 2; i++) put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.4), M('#2a2c30')), len - 0.9, 0.5 + (1 - i) * 0.4, 0.07 + i * 0.14);
    // sign
    const sw = 3.1, sh = 1.0;
    const sg = canvasTex(THREE, sw, sh, 70, (g) => { R(g, 0, 0, sw, sh, '#c9cbcc'); R(g, 0.05, 0.05, sw - 0.05, sh - 0.05, '#9ea1a3'); g.fillStyle = '#26282a'; g.beginPath(); g.arc(0.75, 0.52, 0.22, 0, 7); g.fill(); g.strokeStyle = '#9ea1a3'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.62, 0.62); g.lineTo(0.72, 0.4); g.lineTo(0.82, 0.62); g.stroke(); g.save(); g.scale(1, -1); g.fillStyle = '#1e2022'; g.font = 'bold 0.2px Arial'; g.fillText('VALENTINO HAIRCOMPANY', 0.12, -0.2); g.restore(); });
    put(tex(sg, sw, sh), 0.3 + sw / 2, 0.2, 3.1);
    return grp;
  },
  // My Hairstyle, Grabenstraße 25 (Maps photo 05/2019, viewed only): plain light-grey plastered wall with the house number "25", wide window half-covered by a grey roller shutter
  // with black film and white script "My Hairstyle" + scissors, dark door to its right with a tall black sign panel beside it and a small black hanging sign, grey garage door further right,
  // shuttered windows on the floor above.
  myhairstyle(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 6.0), M('#c5c6c4')), len * 0.5, 0.1, 3.0);
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.2), M('#9a9b99')), len / 2, 0.15, 0.15);
    // house number
    const nn = canvasTex(THREE, 0.5, 0.4, 80, (g) => { g.save(); g.scale(1, -1); g.fillStyle = '#222'; g.font = 'bold 0.32px Arial'; g.fillText('25', 0.02, -0.08); g.restore(); });
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.4), new THREE.MeshLambertMaterial({ map: nn, transparent: true })), 0.7, 0.13, 2.9);
    // shop window with half-down shutter and film lettering
    const ww = 3.2, wh = 1.6;
    const wg = canvasTex(THREE, ww, wh, 80, (g) => { R(g, 0, 0, ww, wh, '#f2f2f0'); R(g, 0.1, 0.1, ww - 0.1, wh - 0.1, '#15171a');
      R(g, 0.1, 0.8, ww - 0.1, wh - 0.1, '#bfc2c4'); for (let y = 0.82; y < wh - 0.1; y += 0.1) R(g, 0.1, y, ww - 0.1, y + 0.025, '#9fa3a6');
      g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'italic bold 0.36px Georgia'; g.fillText('My', 0.3, -0.5); g.fillText('Hairstyle', 1.3, -0.5); g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.95, 0.25); g.lineTo(1.25, 0.65); g.moveTo(1.25, 0.25); g.lineTo(0.95, 0.65); g.stroke(); });
    put(tex(wg, ww, wh), 0.9 + ww / 2, 0.14, 1.65);
    put(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 0.08, 0.25), M('#e4e4e2')), 0.9 + ww / 2, 0.22, 0.85);
    // door
    const dg = canvasTex(THREE, 1.0, 2.2, 50, (g) => { R(g, 0, 0, 1.0, 2.2, '#e4e4e2'); R(g, 0.06, 0.0, 0.94, 2.14, '#1a1c1f'); R(g, 0.55, 0.6, 0.65, 1.5, '#6a7480'); });
    put(tex(dg, 1.0, 2.2), 5.2, 0.14, 1.1);
    // sign panel next to the door
    const sp = canvasTex(THREE, 0.6, 1.4, 60, (g) => { R(g, 0, 0, 0.6, 1.4, '#1a1c1f'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'italic bold 0.11px Georgia'; g.fillText('My Hairstyle', 0.05, -1.0); g.font = '0.05px Arial'; g.fillText('Damen · Herren', 0.07, -0.8); g.fillText('Kinder', 0.07, -0.7); g.restore(); R(g, 0.2, 1.1, 0.4, 1.3, '#fff'); });
    put(tex(sp, 0.6, 1.4), 4.55, 0.15, 1.6);
    // small hanging sign
    const hs = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.5), M('#1a1c1f')); put(hs, 5.9, 0.5, 2.6);
    // garage door
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), M('#a8aaa8')), 7.6, 0.14, 1.2);
    for (let y = 0.3; y < 2.4; y += 0.3) put(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.02), M('#8a8c8a')), 7.6, 0.15, y);
    // upper shuttered windows
    const uw = canvasTex(THREE, 1.5, 1.4, 50, (g) => { R(g, 0, 0, 1.5, 1.4, '#f0f0ee'); R(g, 0.08, 0.08, 1.42, 1.32, '#bdbfbf'); for (let y = 0.12; y < 1.3; y += 0.1) R(g, 0.08, y, 1.42, y + 0.02, '#9a9c9c'); });
    for (const f of [0.18, 0.55, 0.85]) put(tex(uw, 1.5, 1.4), len * f, 0.14, 4.3);
    return grp;
  },
  // Handy/Zubehör #1 (variatel partner shop), Mercedesstraße 1 (Maps photo 03/2025, viewed only): grey-rendered house, dark granite pilaster with horizontal strips on the left,
  // dark flat canopy over the shopfront, black sign band "H HANDY/ZUBEHÖR#1" with red edge, purple "variatel" panels above both windows, left window with orange-white "REPARATUR" sign,
  // glass door in the middle (open), right window with purple lower band, upper windows above.
  handyzubehoer(env, spec) {
    const { THREE, terrH } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    put(new THREE.Mesh(new THREE.PlaneGeometry(len, 7.0), M('#c9c8c4')), len * 0.5, 0.1, 3.5);
    // dark granite pilaster (left) with horizontal strips
    const pg = canvasTex(THREE, 0.9, 3.4, 50, (g) => { R(g, 0, 0, 0.9, 3.4, '#4a4b4d'); for (let y = 0.1; y < 3.3; y += 0.22) R(g, 0, y, 0.9, y + 0.03, '#2a2b2d'); });
    put(tex(pg, 0.9, 3.4), 0.45, 0.14, 1.7);
    // shopfront glazing
    const gw = len - 1.2, gh = 2.4;
    const fg = canvasTex(THREE, gw, gh, 60, (g) => { R(g, 0, 0, gw, gh, '#26282b');
      const lw = gw * 0.3, rw = gw * 0.3;
      R(g, 0.08, 0.5, lw, gh - 0.08, '#8aa0aa'); for (let i = 0; i < 4; i++) R(g, 0.2 + i * 0.3, 1.0, 0.45 + i * 0.3, 1.9, '#c0c8cc'); R(g, 0.08, gh - 0.55, lw, gh - 0.08, '#f2f2f0'); R(g, 0.1, gh - 0.5, lw - 0.02, gh - 0.1, '#e07a20'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.16px Arial'; g.fillText('REPARATUR', 0.2, -(gh - 0.22)); g.restore();
      R(g, lw + 0.12, 0.0, gw - rw - 0.12, gh - 0.08, '#1a1c1f'); R(g, lw + 0.2, 0.0, gw - rw - 0.2, gh - 0.2, '#9aa9b2'); R(g, (lw + gw - rw) / 2 - 0.02, 0.0, (lw + gw - rw) / 2 + 0.02, gh - 0.2, '#1a1c1f');
      R(g, gw - rw, 0.5, gw - 0.08, gh - 0.08, '#8aa0aa'); for (let i = 0; i < 3; i++) R(g, gw - rw + 0.15 + i * 0.35, 1.0, gw - rw + 0.4 + i * 0.35, 1.9, '#c0c8cc'); R(g, gw - rw, 0.0, gw - 0.08, 0.7, '#7a2fa0'); });
    put(tex(fg, gw, gh), 0.9 + gw / 2, 0.2, 1.3);
    // purple variatel panels above windows
    const pw = gw * 0.3, ph = 0.6;
    const vp = canvasTex(THREE, pw, ph, 70, (g) => { R(g, 0, 0, pw, ph, '#7a2fa0'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.2px Arial'; g.fillText('variatel', 0.15, -0.38); g.restore(); R(g, 0.05, 0.05, 0.12, 0.12, '#c0e040'); });
    put(tex(vp, pw, ph), 0.9 + pw / 2, 0.22, 2.75); put(tex(vp, pw, ph), 0.9 + gw - pw / 2, 0.22, 2.75);
    // black sign band
    const sw = gw * 0.42, sh = 0.55;
    const sg = canvasTex(THREE, sw, sh, 70, (g) => { R(g, 0, 0, sw, sh, '#a82a2a'); R(g, 0.03, 0.05, sw - 0.03, sh - 0.03, '#141416'); g.save(); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'bold 0.2px Arial'; g.fillText('H  HANDY/ZUBEHÖR#1', 0.15, -0.3); g.restore(); });
    put(tex(sg, sw, sh), 0.9 + gw / 2, 0.25, 2.8);
    // dark canopy
    put(new THREE.Mesh(new THREE.BoxGeometry(len - 0.9, 0.12, 1.1), M('#2a2c30')), 0.9 + (len - 0.9) / 2, 0.7, 3.2);
    // upper windows
    const uw = canvasTex(THREE, 1.3, 1.5, 50, (g) => { R(g, 0, 0, 1.3, 1.5, '#e8e7e2'); R(g, 0.08, 0.08, 1.22, 1.42, '#6a7f8a'); R(g, 0.63, 0.08, 0.67, 1.42, '#e8e7e2'); });
    for (const f of [0.28, 0.62]) put(tex(uw, 1.3, 1.5), len * f, 0.14, 5.3);
    return grp;
  },
  // Bernardo's Café & Eis, Hanns-Martin-Schleyer-Str. 9 (Maps photo 2024/25, viewed only): free-standing wooden-slat kiosk on the plaza, dark flat roof with a deep overhang,
  // white "BERNARDO'S CAFÉ" sign band, serving hatch facing the square, big red parasol over a few tables with yellow and red chairs, ice-cream menu board.
  bernardos(env, spec) {
    const { THREE, scene, terrH, addCircle } = env, grp = new THREE.Group(); scene.add(grp);
    const O = spec.at, ang = spec.ang ?? 0, ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux, M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const at = (u, v) => [O[0] + ux * u + vx * v, O[1] + uz * u + vz * v], ry = Math.atan2(vx, vz);
    const put = (m, u, v, y, rot) => { const p = at(u, v); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry + (rot || 0); grp.add(m); return m; };
    const tex = (m, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m }));
    // body: wooden slat box 6 x 3 x 2.6, front faces +v
    const sl = canvasTex(THREE, 6, 2.6, 40, (g) => { R(g, 0, 0, 6, 2.6, '#8a5a30'); for (let x = 0; x < 6; x += 0.14) R(g, x, 0, x + 0.02, 2.6, '#6b4524'); });
    put(new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 3), M('#8a5a30')), 0, 0, 1.3);
    put(tex(sl, 6, 2.6), 0, 1.52, 1.3);
    // serving hatch with counter
    const hg = canvasTex(THREE, 3.4, 1.3, 60, (g) => { R(g, 0, 0, 3.4, 1.3, '#1a1a1c'); R(g, 0.1, 0.1, 3.3, 1.2, '#59451f'); R(g, 0.1, 0.1, 3.3, 0.5, '#d8d4c8'); for (let i = 0; i < 6; i++) R(g, 0.3 + i * 0.5, 0.55, 0.65 + i * 0.5, 0.95, ['#e8c8d8', '#f4e8a0', '#c8a070', '#a0d0a0', '#e0a0a0', '#f4f4f0'][i]); });
    put(tex(hg, 3.4, 1.3), 0.4, 1.55, 1.5);
    put(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.5), M('#3a3a3c')), 0.4, 1.7, 0.95);
    // roof overhang
    put(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 4.4), M('#2c2e32')), 0, 0.4, 2.7);
    // sign band
    const sg = canvasTex(THREE, 3.6, 0.55, 80, (g) => { R(g, 0, 0, 3.6, 0.55, '#f6f4ee'); g.save(); g.scale(1, -1); g.fillStyle = '#7a1f1f'; g.font = 'bold 0.3px Arial'; g.fillText("BERNARDO'S CAFÉ", 0.2, -0.2); g.font = '0.1px Arial'; g.fillText('Kaffee · Eis · Snacks', 0.25, -0.42); g.restore(); });
    put(tex(sg, 3.6, 0.55), -0.4, 2.2, 2.35);
    // menu board
    const mb = canvasTex(THREE, 0.7, 1.0, 60, (g) => { R(g, 0, 0, 0.7, 1.0, '#202224'); for (let y = 0.15; y < 0.9; y += 0.12) R(g, 0.08, y, 0.6, y + 0.04, '#e8e8e4'); });
    put(tex(mb, 0.7, 1.0), -2.4, 1.56, 1.4);
    // parasol + tables + chairs
    const pp = at(1.0, 4.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), M('#7a7a78')); pole.position.set(pp[0], terrH(pp[0], pp[1]) + 1.3, pp[1]); grp.add(pole);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 0.6, 14), M('#c8202a')); cone.position.set(pp[0], terrH(pp[0], pp[1]) + 2.75, pp[1]); grp.add(cone);
    for (const du of [-1.0, 1.0]) { const tp = at(1.0 + du * 0.6, 4.4 + du * 0.3); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 10), M('#2a2a2c')); t.position.set(tp[0], terrH(tp[0], tp[1]) + 0.75, tp[1]); grp.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), M('#2a2a2c')); l.position.set(tp[0], terrH(tp[0], tp[1]) + 0.37, tp[1]); grp.add(l); }
    const ccol = ['#e6b820', '#c8202a', '#e6b820', '#c8202a', '#e6b820'];
    for (let i = 0; i < 5; i++) { const a = i * 1.26, cp = at(1.0 + Math.cos(a) * 1.3, 4.4 + Math.sin(a) * 1.3); const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), M(ccol[i])); c.position.set(cp[0], terrH(cp[0], cp[1]) + 0.46, cp[1]); grp.add(c); const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.05), M(ccol[i])); b.position.set(cp[0] + Math.cos(a) * 0.2, terrH(cp[0], cp[1]) + 0.7, cp[1] + Math.sin(a) * 0.2); grp.add(b); }
    addCircle(O[0], O[1], 3.4);
    return grp;
  },
  // Apotheke im Spitzholz, Spitzholz arcade (Street View 360 06/2023, viewed only): 1960s block, cream plaster upper floor with white-framed windows, deep flat concrete
  // canopy over a long ribbon display window (brown mullions, white band with red "Wir sorgen uns um Ihre Gesundheit!" lettering) on a dark glazed-brick dado, red apothecary A,
  // glass-block pier and a recessed glass door at the right, concrete planter with shrubs in front.
  spitzholz(env, spec) {
    const { THREE, terrH, addCircle } = env, grp = new THREE.Group(); env.scene.add(grp);
    const wl = pickWall(env, spec.at[0], spec.at[1]); if (!wl) return grp;
    const nx = wl.nx, nz = wl.nz, tx = nz, tz = -nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(spec.len, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (spec.at[0] - s0[0]) * tx + (spec.at[1] - s0[1]) * tz - len / 2));
    const at = (u, d) => [s0[0] + tx * (u0 + u) + nx * d, s0[1] + tz * (u0 + u) + nz * d], M = (c) => new THREE.MeshLambertMaterial({ color: c }), ry = Math.atan2(nx, nz);
    const put = (m, u, d, y) => { const p = at(u, d); m.position.set(p[0], terrH(p[0], p[1]) + y, p[1]); m.rotation.y = ry; grp.add(m); return m; };
    const tex = (m, w, h, extra) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: m, ...(extra || {}) }));
    const H = spec.h || 6.5;
    // cream plaster wall with white-framed windows on the upper floor
    const wt = canvasTex(THREE, len, H, 40, (g) => { R(g, 0, 0, len, H, '#e6dcb4'); for (let u = 1.0; u < len - 1.4; u += 2.6) { R(g, u, 3.9, u + 1.4, 5.5, '#f4f4f0'); R(g, u + 0.08, 3.98, u + 1.32, 5.42, '#7c929e'); R(g, u + 0.68, 3.98, u + 0.72, 5.42, '#f4f4f0'); } });
    put(tex(wt, len, H), len * 0.5, 0.1, H / 2);
    // dark glazed-brick dado + ribbon window
    const gw = len - 3.2, gh = 2.2;
    const fg = canvasTex(THREE, gw, gh, 60, (g) => { R(g, 0, 0, gw, gh, '#4a3524');
      R(g, 0, 0, gw, 0.6, '#2c3038'); for (let x = 0; x < gw; x += 0.24) R(g, x, 0, x + 0.015, 0.6, '#1a1c20'); for (let y = 0.15; y < 0.6; y += 0.15) R(g, 0, y, gw, y + 0.012, '#1a1c20');
      const n = Math.max(2, Math.round(gw / 2.4)); for (let i = 0; i < n; i++) { const x0 = i * gw / n + 0.05, x1 = (i + 1) * gw / n - 0.05; R(g, x0, 0.65, x1, 1.55, '#c9d6d2'); for (let k = 0; k < 5; k++) R(g, x0 + 0.1 + k * (x1 - x0 - 0.3) / 5, 0.7, x0 + 0.1 + k * (x1 - x0 - 0.3) / 5 + 0.22, 0.7 + 0.35 + (k % 3) * 0.12, ['#e8c040', '#d06a8a', '#8a60c0', '#f0f0e8', '#e0904a'][k]); }
      R(g, 0, 1.6, gw, gh, '#f6f4ee'); g.save(); g.scale(1, -1); g.fillStyle = '#c4202a'; g.font = 'bold 0.34px Arial'; g.fillText('Wir sorgen uns um Ihre Gesundheit!', 0.25, -1.9); g.restore(); });
    put(tex(fg, gw, gh), 0.4 + gw / 2, 0.25, 1.1);
    // glass-block pier + recessed glass door
    const dg = canvasTex(THREE, 2.4, 2.4, 50, (g) => { R(g, 0, 0, 2.4, 2.4, '#7a8284'); for (let y = 0; y < 2.4; y += 0.2) for (let x = 0; x < 0.8; x += 0.2) R(g, x + 0.01, y + 0.01, x + 0.19, y + 0.19, '#b4c8c4'); R(g, 0.9, 0, 2.3, 2.2, '#26282a'); R(g, 0.98, 0.04, 1.6, 2.1, '#9ab0b4'); R(g, 1.62, 0.04, 2.22, 2.1, '#9ab0b4'); });
    put(tex(dg, 2.4, 2.4), len - 1.4, 0.5, 1.2);
    // concrete canopy over everything + planter
    put(new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 2.2), M('#bcb8ae')), len * 0.5, 1.1, 2.6);
    put(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.7), M('#a9a69e')), len - 2.4, 1.6, 0.25);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 7, 6), M(i % 2 ? '#3f6a34' : '#52803f')); put(b, len - 3.3 + i * 0.9, 1.6, 0.9); }
    // red apothecary A (projecting box sign)
    const ag = canvasTex(THREE, 0.7, 0.7, 80, (g) => { R(g, 0, 0, 0.7, 0.7, '#f4f4f0'); g.save(); g.scale(1, -1); g.fillStyle = '#d4202a'; g.font = 'bold 0.62px Arial'; g.fillText('A', 0.13, -0.1); g.restore(); R(g, 0, 0, 0.7, 0.03, '#d4202a'); });
    const sgn = tex(ag, 0.7, 0.7); put(sgn, 1.8 + gw - 1.6, 0.55, 2.0); const sg2 = tex(ag, 0.7, 0.7); sg2.rotation.y = Math.PI / 2; put(sg2, 1.8 + gw - 1.6, 0.55, 2.0); sg2.rotation.y = ry + Math.PI / 2;
    return grp;
  },
};

export const SHOPS = [
  { name: 'Gustaggio Pizzathek', custom: 'gustaggio', hand: true, cover: true, at: [-139.8, 255.5], len: 12, h: 3.75 },
  { name: 'Zeile Raumausstattung', custom: 'zeile', hand: true, cover: true, at: [-334.8, 190.3], len: 18, h: 3.5 },
  { name: 'Reisebuero Levent Fly', custom: 'leventfly', hand: true, cover: true, at: [-322.4, 171.6], len: 12, h: 3.2 },
  { name: 'Handy Doktor-BB', custom: 'handydoktor', hand: true, cover: true, at: [-348.8, 211.1], len: 7, h: 3.4 },
  { name: 'Oliver Britsch Juwelier', custom: 'britsch', hand: true, cover: true, at: [-54.8, -113.5], len: 10, h: 3.6 },
  { name: 'Hagenlocher Raumausstattung', custom: 'hagenlocher', hand: true, cover: true, at: [-48.0, -44.6], len: 10, h: 3.7 },
  { name: 'Mieder Müller', custom: 'miedermueller', alt: 'A', hand: true, cover: true, at: [-94.0, 41.5], len: 9, h: 4.2 },
  { name: 'Caliente Cafe-Bar', custom: 'caliente', hand: true, cover: true, at: [-73.3, 310.9], len: 10, h: 3.4 },
  // Hohl Optik (Maps pin 48.7094662 / 9.0017229)
  { name: 'Hohl Optik', custom: 'hohl', alt: 'A', hand: true, cover: true, at: [-94.0, -51.8], len: 9, h: 4.4 },
  // Champa (Maps pin 48.7082089 / 9.0003752)
  { name: 'Champa Thai Restaurant', custom: 'champa', hand: true, cover: true, at: [-193.1, 87.9], len: 9, h: 3.7 },
  // Dimi's Diner (Maps pin 48.708381 / 9.001712; the OSM auto entry was 9 m south)
  { name: "Dimi's Diner", custom: 'dimis', hand: true, cover: true, at: [-94.8, 68.8], len: 5.4, h: 5.2 },
  { name: 'Ristorante Zum Rad', cover: true, custom: 'zumrad', hand: true, at: [-283.2, 94.8], len: 8, h: 4.2 },
  { name: 'Juwelier-Kutsche', cover: true, custom: 'kutsche', hand: true, at: [-184.3, -196.2], len: 8.5, h: 3.4 },
  { name: 'Bierhäusle', cover: true, custom: 'bierhaeusle', hand: true, at: [-108.0, -128.5], len: 9, h: 3.6 },
  { name: 'Weinhaus Bacchus', cover: true, custom: 'bacchus', hand: true, at: [-98.7, -18.4], len: 9, h: 6.0 },
  { name: 'Müller', cover: true, custom: 'mueller', hand: true, at: [-51.5, 131.2], len: 12, h: 3.6 },
  { name: 'Hörakustik Hundt', custom: 'hundt', hand: true, cover: true, at: [-82, 170], len: 12, h: 3.8 },
  { name: 'Restaurant Adria', custom: 'adria', hand: true, cover: true, at: [-70.7, -58.6], len: 8, h: 3.8 },
  { name: 'Haarkultur by Klaudija', custom: 'haarkultur', hand: true, cover: true, at: [104.6, 191.4], len: 7, h: 3.8 },
  { name: 'Roberto Pianu Stylisten', custom: 'pianu', hand: true, cover: true, at: [-223.3, -433], len: 8, h: 3.8 },
  { name: 'Piano Hölzle', custom: 'piano', hand: true, cover: true, at: [-15.3, 624.9], len: 9, h: 7.4 },
  { name: 'Palast Kebap', custom: 'palast', hand: true, cover: true, at: [-172.8, 349.1], len: 6.2, h: 3.8 },
  { name: 'Spitalscheune', custom: 'spital', hand: true, cover: true, at: [-268.6, -138.5], len: 8, h: 3.8 },
  { name: "'s Café", custom: 'scafe', hand: true, cover: true, at: [-145.3, 2.9], len: 8, h: 3.8 },
  { name: 'Piccolo Bar', custom: 'piccolo', hand: true, cover: true, at: [-269.6, 99], len: 8, h: 3.8 },
  { name: 'Weinkult', custom: 'weinkult', hand: true, at: [-209, 69], len: 10, h: 3.8 },
  { name: 'Ana Nails & Kosmetik', custom: 'ananails', hand: true, at: [-217.9, 21.3], len: 8, h: 3.8 },
  { name: 'City Elsässer', custom: 'cityelsasser', hand: true, at: [-188.6, 111.1], len: 11.6, h: 3.8 },
  { name: 'Pieksfein Piercing & Tattoo', custom: 'pieksfein', hand: true, at: [-289, 156], len: 5.6, h: 3.8 },
  { name: "Paul's", custom: 'pauls', hand: true, at: [-135, 108], len: 7, h: 3.8 },
  { name: 'Friseur Giuseppe', custom: 'giuseppe', hand: true, at: [-227.7, 136.6], len: 6.2, h: 3.8 },
  { name: "Enrique's Schnittraum", custom: 'enrique', hand: true, at: [-210.6, 91.4], len: 6.5, h: 3.6 },
  { name: 'Mieder Müller', custom: 'mieder', alt: 'B', hand: true, at: [-91.8, 38.5], len: 9.6, h: 3.6 },
  { name: 'Hohl Optik', custom: 'hohlB', alt: 'B', hand: true, at: [-92.2, -56.5], len: 12, h: 3.6 },
  { name: 'NKD', cover: true, custom: 'nkd', hand: true, at: [-167.5, 123.0], len: 9, h: 3.6 },
  { name: 'Cafe-Bar Amphora', cover: true, custom: 'amphora', hand: true, at: [-263.6, 464.9], len: 9, h: 3.6 },
  { name: 'TARGOBANK', custom: 'targobank', hand: true, at: [81.4, 127.5], len: 7, h: 3.6 },
  { name: 'Santander Bank', custom: 'santander', hand: true, at: [81.4, 119.9], len: 6.5, h: 3.6 },
  { name: 'Cafe & More am Marktplatz', cover: true, custom: 'cafemore', hand: true, at: [-62.5, 128.6], len: 8, h: 3.6 },
  { name: "Ireland's Own Irish Pub", cover: true, custom: 'irishpub', hand: true, at: [-6.3, -1.6], len: 7, h: 3.6 },
  { name: 'Balkan Baeckerei Ideal', cover: true, custom: 'balkan', hand: true, at: [489.2, 65.5], len: 9, h: 3.6 },
  { name: 'Polizeirevier Sindelfingen', custom: 'polizei', hand: true, at: [47.0, 212.4], len: 14, h: 3.6 },
  { name: 'BW-Bank', custom: 'bwbank', hand: true, at: [47.3, 38.9], len: 14, h: 3.6 },
  { name: 'Stuttgart Marriott Hotel Sindelfingen', custom: 'marriott', hand: true, at: [1365.0, 234.0], len: 6, h: 3.6 },
  { name: 'Appartis Hotel am Stadtpark', custom: 'appartis', hand: true, at: [515.0, 52.0], len: 8, h: 3.2 },
  { name: 'Hotel Knote', custom: 'knote', hand: true, at: [212.0, 71.0], len: 14, h: 3.6 },
  { name: 'Hotel Fässle', custom: 'faessle', hand: true, at: [3.0, 115.5], len: 9, h: 3.6 },
  { name: 'Volksbank Sindelfingen', custom: 'volksbank', hand: true, at: [-130.0, 230.5], len: 20, h: 3.6 },
  { name: 'Optiker Mezger', cover: true, custom: 'mezger', hand: true, at: [-73.4, -6.7], len: 8, h: 3.6 },
  { name: 'Sanitätshaus Bächle', cover: true, custom: 'baechle', hand: true, at: [-72.0, 82.0], len: 9, h: 3.6 },
  { name: 'Schuhhaus Koch', cover: true, custom: 'koch', hand: true, at: [-101.6, -161.6], len: 6, h: 3.2 },
  { name: 'Irene Georgii', custom: 'georgii', hand: true, cover: true, at: [-9.7, 71.8], len: 9, h: 3.8 },
  { name: 'Körber', custom: 'koerber', hand: true, cover: true, at: [1.5, 12.5], len: 7, h: 3.6 },
  { name: 'Weltladen', custom: 'weltladen', hand: true, cover: true, at: [-164.9, -183.6], len: 8, h: 3.4 },
  { name: 'Burger King', custom: 'burgerking', hand: true, cover: true, at: [1698.9, 310.7], len: 14, h: 4.4 },
  { name: 'Weigl Zweiradzentrale', custom: 'weigl', hand: true, cover: true, at: [-438.5, -516.2], len: 14, h: 3.4 },
  { name: 'Blumen Flora', custom: 'blumenflora', hand: true, cover: true, at: [-564, -129], len: 10, h: 3.3 },
  { name: 'Caffista', custom: 'caffista', hand: true, cover: true, at: [-294.6, 134.8], len: 8, h: 3.4 },
  { name: 'City Elsässer', custom: 'cityelsaesser', hand: true, cover: true, at: [-188.6, 111.1], len: 10, h: 3.6 },
  { name: 'Kunst- und Posterhaus', custom: 'kunsthaus', hand: true, cover: true, at: [-208.2, -315.6], len: 7, h: 3.5 },
  { name: 'Heininger Farben & mehr', custom: 'heininger', hand: true, cover: true, at: [-271.9, -266.5], len: 8, h: 3.5 },
  { name: 'Harald Kogel Orthopädie-Technik', custom: 'kogel', hand: true, cover: true, at: [-690.5, -562.8], len: 9, h: 3.3 },
  { name: 'Kovas Cevape Burger', custom: 'kovas', hand: true, cover: true, at: [-47, 633], len: 10, h: 6.0 },
  { name: 'Valentino Haircompany', custom: 'valentino', hand: true, cover: true, at: [-147.1, 109.6], len: 9, h: 6.5 },
  { name: 'My Hairstyle', custom: 'myhairstyle', hand: true, cover: true, at: [-349.7, -78.1], len: 10, h: 6.0 },
  { name: 'Handy/Zubehör #1', custom: 'handyzubehoer', hand: true, cover: true, at: [-115.9, 182.8], len: 9, h: 6.5 },
  { name: "Bernardo's Café & Eis", custom: 'bernardos', hand: true, cover: true, at: [-309.5, 533.7], ang: 0, len: 6, h: 3.4, free: true },
  { name: 'Apotheke im Spitzholz', custom: 'spitzholz', hand: true, cover: true, at: [266.4, -1855.4], len: 14, h: 6.5 },
  { name: 'DreamBurger Point', custom: 'dreamburger', hand: true, cover: true, at: [-187.3, 84.0], len: 6.5, h: 3.5 },
  { name: 'J.O. Outlet-Store', custom: 'jo', hand: true, cover: true, at: [-33.9, 239.2], len: 8, h: 3.6 },
  { name: 'Coiffeur Erdal', custom: 'erdal', hand: true, cover: true, at: [-157.1, 157.4], len: 10, h: 3.6 },
  { name: 'Final Cut Barbershop', custom: 'finalcut', hand: true, cover: true, at: [-113.4, 149.6], len: 9, h: 3.6 },
  { name: '1988 Friseur', custom: 'y1988', hand: true, cover: true, at: [-50.3, -52.0], len: 4.6, h: 3.6 },
  { name: 'Gert Held', custom: 'held', hand: true, cover: true, at: [-9.4, -9.0], len: 9, h: 3.6 },
  { name: 'Metzgerei Mornhinweg', custom: 'mornhinweg', hand: true, cover: true, at: [-19.8, -19.6], len: 8, h: 3.6 },
  { name: 'Uhren-Schmuck Firnrohr', cover: true, custom: 'firnrohr', hand: true, at: [-115.3, 125.4], len: 8, h: 3.8 },
  { name: 'Roehm Buch und Buero', cover: true, custom: 'roehm', hand: true, at: [-59.5, 87.0], len: 11, h: 3.8 },
  { name: 'Tennis Bistro', custom: 'tennis', at: [-1158.7, -524.5], len: 9, h: 3.4, hand: true },
  { name: 'Kaufland Calwer Carree', custom: 'calwer', at: [-441.6, 147.1], len: 12, h: 4.0, hand: true },
  // clothing / hairdresser (Maps + Nominatim)
  { name: 'Mode Klein', custom: 'modeklein', cover: true, sign: ' ', sub: '', hand: true, at: [-76.4, 55.4], len: 10, h: 3.4, fascia: '#cfcfcb', text: '#2a2a2a', frame: '#2b2f31', glassFrame: '#2b2f31', pil2: '#a8a9a6', glass: ['#efe4da', '#cdbfae', '#8a7a68'], glow: 0.6, signH: 0.8, bayW: 3.2, door: 0.15, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.3, rows: 1, tables: 0 },
  // Ami Friseursalon, Ziegelstrasse 4 (Street View 09/2023, viewed only): cream corner house, two big white-framed dark windows with window lettering, dark grey retractable awning over the right one, tiny sign.
  { name: 'Ami Friseursalon', custom: 'ami', cover: true, sign: 'Ami', sub: 'Friseursalon', at: [15.5, 23.3], len: 8, h: 3.4, fascia: '#d9cfba', text: '#3a3834', textLit: '#3a3834', frame: '#f2efe8', glassFrame: '#f2efe8', pil2: '#d9cfba', glass: ['#46505a', '#2e363e', '#12161a'], glow: 0.2, signH: 0.45, bayW: 3.2, door: 0.15, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.3, rows: 1, tables: 0, awning: '#3b3e42', awningSolid: true, awningY: 3.0, awningD: 1.3, hand: true },
  // pharmacies (Maps + Nominatim)
  { name: 'Sonnen-Apotheke', custom: 'sonnenapo', cover: true, sign: 'Sonnen-Apotheke', sub: '', hand: true, at: [-196.0, 389.0], len: 9, h: 3.4, fascia: '#2b2a2a', text: '#ee5a8a', textLit: '#ff7aa8', frame: '#2b2d30', glassFrame: '#2b2d30', pil2: '#eeeeea', glass: ['#e8f0e8', '#c0d0c0', '#6a7a6a'], glow: 0.85, signH: 0.6, bayW: 3.0, door: 0.6, weight: 'italic bold', fontFamily: 'Arial, sans-serif', fontSize: 0.3, tables: 0 },
  { name: 'Staufer Apotheke', custom: 'staufer', cover: true, sign: ' ', sub: '', hand: true, at: [-185.9, 237.0], len: 9, h: 3.4, fascia: '#f4f3ee', text: '#0f7a3a', textLit: '#2fb060', frame: '#f0efe9', glassFrame: '#f0efe9', pil2: '#0f6a35', glass: ['#eef3ee', '#c8d4c8', '#8a9a8a'], glow: 0.85, signH: 0.01, bayW: 3.0, door: 0.6, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.3, tables: 0 },
  { name: 'Rotbühl-Apotheke', custom: 'rotbuehl', cover: true, sign: ' ', sub: '', hand: true, at: [-32.6, -810.5], len: 9, h: 3.4, fascia: '#44484d', text: '#ffffff', frame: '#a8aeb4', glassFrame: '#a8aeb4', pil2: '#7c8187', glass: ['#fff3dc', '#e8d6b4', '#8a7a62'], glow: 0.9, signH: 0.7, bayW: 3.0, door: 0.3, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.3, tables: 0 },
  // outer districts (Maps + Nominatim geocode; only places inside the loaded LGL area)
  { name: 'Kasa Bar & Restaurant', custom: 'kasa', at: [-33.1, -1367.0], len: 9, h: 3.4 },
  { name: 'Ingrids Glückswelt', custom: 'ingrids', z0: -1445.1, th: 0.083, hand: true, at: [-2385.0, -1445.1], len: 9 },
  { name: 'GSV Maichingen', custom: 'gsv', at: [-2143.0, -1042.1], len: 9, h: 3.4, hand: true },
  // bulk-generated from stores.md by type palette (exteriors not yet individually checked against Street View)
  { name: 'Sangam - Indisches Restaurant', cover: true, custom: 'sangam', sign: 'Sangam', sub: 'Indisches Restaurant', at: [-254.0, 207.7], len: 9, h: 3.4, frame: '#2b2f31', glassFrame: '#2b2f31', glow: 0.8, signH: 0.7, bayW: 2.8, door: 0.3, rows: 1, weight: 'bold', fontFamily: 'Georgia, serif', fascia: '#6e1b1b', text: '#f0d58a', glass: ['#e6b276', '#b9854a', '#5a3a22'], tableCol: '#4a2a1c', chairCol: '#3a2a20', tables: 0, awning: '#d98a1c', awningSolid: true, awningY: 3.0, awningD: 1.2 },
  { name: 'Gustaggio', custom: 'gustaggio', cover: true, at: [-119.7, 243.8], len: 14 },
  { name: 'Funzel', custom: 'funzel', at: [-220.3, 61.2], len: 20 },
  { name: 'Bei Schwejk', custom: 'schwejk', at: [-517.9, -252.5], len: 12 },
  { name: 'Paulaner Sindelfingen', custom: 'paulaner', at: [-173.2, 334.5], len: 12 },
  { name: 'Come Sempre', custom: 'comesempre', at: [-234.6, 53.3], len: 9 },
  // The House of Doener (Maps photos 01/2026, interior + terrace only): orange interior, black counter, outdoor dark-wood tables with orange plastic chairs.
  { name: 'The House of Döner', sign: 'The House of Döner', sub: '', at: [-119.0, 194.1], len: 6, h: 3.4, frame: '#1c1c1e', glassFrame: '#1c1c1e', glow: 0.9, signH: 0.75, bayW: 2.8, door: 0.5, rows: 1, weight: 'bold', fontFamily: 'Arial, sans-serif', fascia: '#e8561c', text: '#fff6e0', glass: ['#ff9a4a', '#d9661c', '#5a2a0c'], tableCol: '#3a2e26', chairCol: '#e8541a', tables: 2, hand: true },
  {"name": "Café Bar Mojo", "sign": "Café Bar Mojo", "sub": "", "at": [-220.6, -230.1], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#1f4a40", "text": "#f4ecd8", "glass": ["#d9a868", "#a47a48", "#3e2c1c"], "tableCol": "#4a3626", "chairCol": "#b8864e", "tables": 0, "rows": 1, "bayW": 4.2, "frame": "#15181a", "glassFrame": "#15181a"},
  // Mr. Eis, Mercedesstraße 1 (Maps photo 07/2019, viewed only): white sign box with purple "MR. EIS" and a purple band, dark canopy over a
  // glass front, dark stone piers, warm lit ice-cream counter.
  { name: 'Mr. Eis', sign: 'MR. EIS', sub: '', at: [-127.0, 194.6], len: 6, h: 3.6, fascia: '#f6f3ee', text: '#6a1b9a', textLit: '#8a3ac0', frame: '#2b2d30', glassFrame: '#232427', glass: ['#ffd9a0', '#e0a860', '#7a5528'], glow: 0.9, signH: 0.9, bayW: 3.5, door: 0.5, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.5, rows: 1, tables: 0, awning: '#2a2c30', awningSolid: true, awningY: 3.05, awningD: 1.0, hand: true },
  // Gyros bei Teo, Ziegelstraße 35 (Street View 09/2023): corner shop with a brown stone-tile front, black sign band with white lettering,
  // windows full of blue food-poster panels, glass door at the right.
  { name: 'Gyros bei Teo', sign: 'Gyros bei Teo', sub: '', at: [-161.3, -158.7], len: 8, h: 3.5, fascia: '#141416', text: '#f4f4ee', textLit: '#ffffff', frame: '#5c3226', glassFrame: '#3a1f17', glass: ['#3a74c4', '#2456a0', '#0f2650'], glow: 0.85, signH: 0.8, bayW: 2.7, door: 0.8, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.42, rows: 1, tables: 0, hand: true },
  // Mikel Coffee, Mercedesstraße 11/1 (Maps photo 04/2026, viewed only): dark navy sign band with round red logo and "mikel coffee" lettering,
  // tall glass front under a concrete slab block, feather flag by the door.
  { name: 'Mikel Coffee', custom: 'mikel', cover: true, sign: 'mikel coffee', sub: '', at: [-188.6, 410.8], len: 10, h: 3.2, fascia: '#142238', text: '#f6f1e6', textLit: '#ffffff', frame: '#1a1d22', glassFrame: '#121418', glass: ['#f2dcb0', '#c9a672', '#6a5030'], glow: 0.85, signH: 0.75, bayW: 3.0, door: 0.5, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.4, signDx: 0.3, rows: 1, tables: 0, hand: true },
  // Devran Kebap, Gartenstraße 22 (Street View 09/2023, viewed only; the shop was "Royal Döner" then): white corner house with a red-tiled roof,
  // a red-brown skirt roof over the ground floor, dark maroon sign board with gold lettering, glass door.
  { name: 'Devran Kebap', sign: 'Devran Kebap', sub: '', at: [-236.0, 215.6], len: 6, h: 3.4, fascia: '#4a1620', text: '#e0be66', textLit: '#ffd98a', frame: '#2b1a14', glassFrame: '#241512', glass: ['#ffd9a0', '#d49c58', '#6a4422'], glow: 0.9, signH: 0.7, bayW: 3.5, door: 0.7, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.36, rows: 1, tables: 0, awning: '#9c3a22', awningSolid: true, awningY: 3.15, awningD: 1.2, hand: true },
  // GEERS Hörgeräte, Untere Vorstadt 11 (Maps photo 11/2025, viewed only): black fascia band with bold green "GEERS" lettering and a small second sign line below, dark-framed glass double door and shop window, white plaster upper floors with white-framed windows.
  { name: 'GEERS Hörgeräte', sign: 'GEERS', sub: '', at: [-175.0, 122.5], len: 7, h: 3.3, fascia: '#16181a', text: '#58a838', textLit: '#7ad04a', frame: '#2b2f33', glassFrame: '#202327', pil2: '#d8d8d2', glass: ['#e6ecef', '#b9c4ca', '#6a7882'], glow: 0.7, signH: 0.8, bayW: 2.4, door: 0.7, weight: '800', fontFamily: 'Arial, sans-serif', fontSize: 0.5, rows: 1, tables: 0, hand: true },
  { name: 'Parkrestaurant Stadthalle', custom: 'parkrest', cover: true, sign: 'Park Restaurant', sub: '', hand: true, at: [483.5, -107.7], len: 8, h: 3.6, fascia: '#2b2622', text: '#2f9c97', textLit: '#6fd0cb', frame: '#2a2522', glassFrame: '#2a2522', pil2: '#3a322c', glass: ['#bfc9c4', '#8f9c96', '#4a5650'], glow: 0.6, signH: 0.8, bayW: 2.6, door: 0.3, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.46, awning: '#f2f0ea', awningSolid: true, tables: 0 },
  { name: 'Wiesengarten', custom: 'wiesengarten', hand: true, at: [216.5, -762.0], len: 8 },
  { name: 'Action', custom: 'action', cover: true, sign: 'ACTION', sub: '', hand: true, at: [217.0, 47.0], len: 9, h: 3.6, fascia: '#f3f3f1', text: '#1d3fa6', textLit: '#3a62d4', frame: '#1b3a9a', glassFrame: '#1b3a9a', pil2: '#8a8074', stallriser: '#7c7268', glass: ['#e9ecee', '#c9ced2', '#7d8388'], glow: 0.9, signH: 1.0, bayW: 2.6, door: 0.5, weight: 'italic bold', fontFamily: 'Arial, sans-serif', fontSize: 0.7, tables: 0 },
  { name: 'Apotheke am Marktplatz', custom: 'apotheke', cover: true, sign: 'APOTHEKE am Marktplatz', sub: '', hand: true, at: [-13.6, 122.7], len: 9, h: 3.4, fascia: '#fbf4e2', text: '#d3202a', textLit: '#ff4a52', frame: '#f0efe9', glassFrame: '#f0efe9', pil2: '#3f4042', glass: ['#fff3dc', '#e8d6b4', '#8a7a62'], glow: 0.85, signH: 0.8, bayW: 3.4, door: 0.12, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.36, tables: 0 },
  { name: 'Kreissparkasse Böblingen', custom: 'sparkasse', cover: true, sign: 'Kreissparkasse Böblingen', sub: '', hand: true, at: [-0.9, 69.2], len: 10, h: 3.6, fascia: '#e9e9e7', text: '#d6101c', textLit: '#ff3a44', frame: '#2a2e33', glassFrame: '#2a2e33', pil2: '#d8d8d4', glass: ['#9fb4c8', '#6f8aa4', '#33475c'], glow: 0.6, signH: 0.9, bayW: 3.2, door: 0.72, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.42, tables: 0 },
  // KFC: now a full restyle of the LGL building in city.html (kfcSindelfingen: red tower, channel letters, pylon, totem)
  { name: 'Vince & Rob Hairstyling', custom: 'vince', hand: true, cover: true, at: [-159.6, 111.0], len: 9 },
  { name: 'Röhm Buch und Büro', custom: 'roehm', hand: true, cover: true, at: [-61.9, 93.3], len: 12 },
  { name: 'Hotel Post', custom: 'hotelpost', hand: true, cover: true, at: [-79.5, 212.1], len: 12 },
  { name: 'Eiscafe Venedig', custom: 'venedig', cover: true, at: [-17.8, -55.4], len: 9 },
  {"name": "AMAIA Restaurant", "sign": "AMAIA Restaurant", "sub": "", "at": [-56.6, 572.2], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#16171a", "text": "#e8d8a8", "textLit": "#ffe9a8", "glass": ["#7a4fd0", "#43257e", "#1a0f33"], "tableCol": "#222", "chairCol": "#6a5a7a", "tables": 0, "bayW": 4.6, "frame": "#0f1012", "glassFrame": "#0f1012", "fontFamily": "Arial, sans-serif", "weight": "600"},
  { name: 'Indian Palace', custom: 'indianpalace', at: [576.9, 4.5], len: 9, h: 3.4, hand: true },
  {"name": "klein imbiss", "sign": "klein imbiss", "sub": "", "at": [-205.1, 583.2], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#b32a1e", "text": "#fff6e0", "glass": ["#f1d49a", "#c9a060", "#6a4a2a"], "tableCol": "#d9d6cc", "chairCol": "#2a2c2f", "tables": 0},
  {"name": "CELEBRE", "sign": "CELEBRE", "sub": "", "at": [-148.1, 110.2], "len": 9, "h": 3.4, "frame": "#141516", "glassFrame": "#141516", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Arial, sans-serif", "fascia": "#1c1d1f", "text": "#f4ecd8", "glass": ["#e8c88e", "#c49a62", "#7a5a38"], "tableCol": "#b08a5a", "chairCol": "#2c4f4a", "tables": 0},
  { name: "Salva's Curry-Truck", custom: 'salva', at: [-147.5, 195.3], len: 5, flip: true },
  {"name": "'s Café", "sign": "'s Café", "sub": "", "at": [-143.1, -7.7], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#2d3b34", "text": "#f4ecd8", "glass": ["#e0b980", "#b98f58", "#6a4e32"], "tableCol": "#b08a5a", "chairCol": "#2c4f4a", "tables": 0},
  { name: 'Ōsaka Ramen & Sushi', custom: 'osaka', cover: true, at: [-220.7, 105.0], len: 6 },
  { name: 'Sehne Familienbäcker (Untere Vorstadt)', custom: 'sehnefront', hand: true, at: [-133.6, 149.4], len: 9, h: 3.6 },
  { name: "Alpi's Bowl", sign: "ALPI'S BOWL", sub: 'Wrap it. Bowl it. Waffle it.', at: [-325.8, 148.0], len: 9, h: 3.6, fascia: '#141416', text: '#f2a024', textLit: '#ffc860', frame: '#1a1b1e', glassFrame: '#111214', glass: ['#ffe0a0', '#e8a850', '#5a3a18'], glow: 0.95, signH: 1.05, bayW: 4.5, door: 0.85, weight: 'bold', fontFamily: 'Arial, sans-serif', fontSize: 0.38, rows: 1, tables: 0, awning: '#1c1d20', awningSolid: true, awningY: 3.1, awningD: 1.0, hand: true },
  {"name": "Friends Cafe-Bar", "sign": "Friends Cafe-Bar", "sub": "", "at": [-568.3, 172.7], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#2d3b34", "text": "#f4ecd8", "glass": ["#e0b980", "#b98f58", "#6a4e32"], "tableCol": "#b08a5a", "chairCol": "#2c4f4a", "tables": 0},
  {"name": "KOA - Café & Bar", "sign": "KOA - Café & Bar", "sub": "", "at": [-66.6, -85.9], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#2d3b34", "text": "#f4ecd8", "glass": ["#e0b980", "#b98f58", "#6a4e32"], "tableCol": "#b08a5a", "chairCol": "#2c4f4a", "tables": 0},
  // Casa Vecchia zum Hirsch, Ziegelstraße 32 (Maps photo 07/2026, viewed only): cream band with red "CASA VECCHIA / Ristorante & Bar" lettering,
  // dark wooden door, burgundy parasols with dark chairs on the pavement in front.
  { name: 'Casa Vecchia zum Hirsch', sign: 'CASA VECCHIA', sub: '', at: [-136.2, -173.2], len: 8, h: 3.4, fascia: '#efe6d4', text: '#a4262c', textLit: '#d03a40', frame: '#3a2418', glassFrame: '#2b1a10', glass: ['#ffd9a0', '#d49c58', '#6a4422'], glow: 0.85, signH: 0.9, bayW: 3.0, door: 0.45, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.4, rows: 1, tables: 3, terraceW: 7, umbrella: '#7a1f2a', umbrellaR: 1.5, tableCol: '#2a2a2c', chairCol: '#2a2a2c', hand: true },
  {"name": "Kramer's Stüble", "sign": "Kramer's Stüble", "sub": "", "at": [-157.3, 575.3], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#3a2a20", "text": "#efe2c4", "glass": ["#d8b274", "#a98450", "#5c4630"], "tableCol": "#8a6a44", "chairCol": "#4a3a2c", "tables": 0},
  // Bistro Planie, Planiestraße 9 (Maps photo 05/2026, viewed only): terrace on the cobbled pedestrian zone, green Jever and orange Schöfferhofer parasols, black wicker chairs, dark tables, flower beds.
  { name: 'Bistro Planie', sign: 'Bistro Planie', sub: '', at: [-103.2, 66.8], len: 9, h: 3.4, fascia: '#2a2320', text: '#f0e0c0', textLit: '#ffe9b8', frame: '#2b2f31', glassFrame: '#2b2f31', glass: ['#d8a560', '#a07a44', '#4a3822'], glow: 0.8, signH: 0.7, bayW: 2.8, door: 0.5, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.4, rows: 2, tables: 5, terraceW: 9, umbrella: '#1f6b4c', umbrellaR: 1.6, tableCol: '#26282a', chairCol: '#1e1f21', hand: true },
  { name: 'Kovas Burger & Cevapcici', custom: 'kovas', cover: true, at: [-47.0, 632.2], len: 9, hand: true },
  {"name": "Boso`s Imbiss", "sign": "Boso's Imbiss", "sub": "", "at": [-29.0, 77.8], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#b32a1e", "text": "#fff6e0", "glass": ["#f1d49a", "#c9a060", "#6a4a2a"], "tableCol": "#d9d6cc", "chairCol": "#2a2c2f", "tables": 0},
  { name: 'Ciao Giulia', custom: 'ciao', cover: true, sign: 'Ciao Giulia', sub: '', at: [-220.6, 79.4], len: 4.6, h: 3.4, fascia: '#1f2a44', text: '#efe6d0', textLit: '#fff4d8', frame: '#2b2f31', glassFrame: '#2b2f31', glow: 0.8, signH: 0.7, bayW: 2.0, door: 0.6, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.34, glass: ['#e8dccb', '#c9b9a3', '#6a5a4c'], hand: true },
  // Pizzeria Italvino, Obere Vorstadt 19 (Maps photo 03/2023, viewed only): small old half-timbered house, stone plinth, open wooden door into a warm-lit pizza oven room, weathered grey-green shutters, white-framed windows with Italian flag strips, small dark carved board 'ITALVINO' above, red/green/yellow fairy lights.
  { name: 'Pizzeria Italvino', sign: 'ITALVINO', sub: '', at: [-220.5, -274.8], len: 4.6, h: 2.8, fascia: '#4b453d', text: '#cfc6b2', textLit: '#e8dcc0', frame: '#ece7dc', glassFrame: '#ece7dc', glass: ['#f2c98a', '#c9904e', '#6a4424'], glow: 0.85, signH: 0.45, bayW: 1.5, door: 0.45, weight: 'bold', fontFamily: 'Georgia, serif', fontSize: 0.26, rows: 1, tables: 0, hand: true },
  {"name": "Bier Bar Ethno", "sign": "Bier Bar Ethno", "sub": "", "at": [-169.7, -32.3], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#2a2320", "text": "#f0e0c0", "glass": ["#d8a560", "#a07a44", "#4a3822"], "tableCol": "#6a4a2c", "chairCol": "#3a2a20", "tables": 0},
  {"name": "Einfach Brot", "sign": "Einfach Brot", "sub": "", "at": [-58.5, 156.1], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#7a4a22", "text": "#fbefd6", "glass": ["#e8c690", "#c49a5c", "#6a4a2a"], "tableCol": "#b08a5a", "chairCol": "#5a3a1c", "tables": 0},
  { name: 'Sehne Familienbäcker (Mercedesstraße)', sign: 'sehne', sub: 'Ihr Familienbäcker', at: [-153.6, 284.4], len: 9, h: 3.6, fascia: '#3a3d40', text: '#c98a4a', textLit: '#f0b070', frame: '#2a2c2f', glassFrame: '#1f2124', pil2: '#4a4d50', stallriser: '#46494c', glass: ['#ffe2a8', '#d8a860', '#6a4a24'], glow: 0.9, signH: 1.35, bayW: 4.0, door: 0.5, weight: 'bold', fontFamily: 'Arial Rounded MT Bold, Arial, sans-serif', fontSize: 0.85, rows: 1, tables: 2, tableCol: '#2e2f31', chairCol: '#8a7864', hand: true },
  {"name": "Marktstüble", "sign": "Marktstüble", "sub": "", "at": [-90.4, 148.5], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#2a2320", "text": "#f0e0c0", "glass": ["#d8a560", "#a07a44", "#4a3822"], "tableCol": "#6a4a2c", "chairCol": "#3a2a20", "tables": 0},
  {"name": "Café Lagano", "sign": "Café Lagano", "sub": "", "at": [-69.4, -37.9], "len": 9, "h": 3.4, "frame": "#2b2f31", "glassFrame": "#2b2f31", "glow": 0.8, "signH": 0.7, "bayW": 2.8, "door": 0.5, "rows": 1, "weight": "bold", "fontFamily": "Georgia, serif", "fascia": "#2d3b34", "text": "#f4ecd8", "glass": ["#e0b980", "#b98f58", "#6a4e32"], "tableCol": "#b08a5a", "chairCol": "#2c4f4a", "tables": 0},
  // 5. Fráula Café, Vaihinger Str. 14: modern breakfast café, big glazing onto a warm wood/rattan interior (Maps photos, interior only; exterior colours are a guess).
  { name: 'Fráula', sign: 'Fráula Café', sub: '', at: [202.6, 75.3], len: 9, h: 3.4, fascia: '#1f3a38', text: '#f4ecd8', frame: '#23282a', glassFrame: '#2b2f31', glass: ['#e0b980', '#b98f58', '#6a4e32'], glow: 0.9, signH: 0.7, bayW: 3.0, door: 0.5, tables: 3, rows: 1, tableCol: '#b08a5a', chairCol: '#2c4f4a', weight: 'bold', fontFamily: 'Georgia, serif' },
  // 4. Wirtshaus Zum Erdinger, Wettbachstraße 1: Bavarian-style Wirtshaus (Erdinger Weißbräu blue/white, dark timber, small terrace). Colours from brand, not yet checked against Street View.
  { name: 'Erdinger', custom: 'erdinger', at: [-244.4, 97.2], len: 12 },
  // 3. 3 Mohren, Lange Straße 25 (Maps photo 06/2020): half-timbered house with a big shaded courtyard terrace (wicker chairs, wooden tables, white parasols).
  { name: '3 Mohren', sign: '3 MOHREN', sub: '', at: [-160.9, -108.1], len: 9, h: 3.6, fascia: '#8f908a', text: '#2a2220', fontSize: 0.3, frame: '#3b2e24', pil2: '#5b4636', glassFrame: '#6a4a2c', glass: ['#caa564', '#9a7a44', '#5a4528'], glow: 0.7, signH: 0.45, bayW: 2.2, door: 0.5, tables: 5, rows: 3, rowGap: 2.8, terraceW: 15, umbrellaR: 1.8, umbrella: '#f1eee2', tableCol: '#8a6a44', chairCol: '#6a5038', weight: '600', fontFamily: 'Georgia, serif' },
  // 2. Köz Restaurant & Cafe, Mercedesstraße 14 (Street View 04/2022): dark glass ground floor under the first-floor slab of a 1970s slab block,
  // light fascia with red "Köz Restaurant & Cafe" lettering (re-checked in Street View 04/2022), warm lit interior.
  { name: 'Köz', sign: 'Köz Restaurant & Cafe', sub: '', at: [-257.7, 466.2], len: 14, fascia: '#e6e1d3', text: '#c4262e', textLit: '#e03a42', frame: '#24272a', glass: ['#b9985a', '#8a6f40', '#4a3a22'], glow: 0.8, tables: 0, signH: 0.8, door: 0.5, bayW: 3.5, weight: 'bold', fontFamily: 'Georgia, serif' },
];

// ---- basic storefronts for every named shop/eatery in OpenStreetMap that stands on a loaded LGL building
import AUTO from './shops_auto.js?v=49';
import { registerShopProps, addProp } from './props.js?v=10';
const PAL = {
  bakery: ['#7a4a22', '#fbefd6', ['#e8c690', '#c49a5c', '#6a4a2a']], ice_cream: ['#d8587a', '#fffaf2', ['#f1d0bc', '#d7a88e', '#7a5a4a']], cafe: ['#2d3b34', '#f4ecd8', ['#e0b980', '#b98f58', '#6a4e32']],
  restaurant: ['#3a2a20', '#efe2c4', ['#d8b274', '#a98450', '#5c4630']], fast_food: ['#b32a1e', '#fff6e0', ['#f1d49a', '#c9a060', '#6a4a2a']], pub: ['#2a2320', '#f0e0c0', ['#d8a560', '#a07a44', '#4a3822']], bar: ['#2a2320', '#f0e0c0', ['#d8a560', '#a07a44', '#4a3822']],
  pharmacy: ['#16874a', '#ffffff', ['#eef3ee', '#c8d4c8', '#8a9a8a']], chemist: ['#e8671b', '#ffffff', ['#f4f0ea', '#d0c8bc', '#8a8478']], clothes: ['#3b3340', '#f6ecf2', ['#efe4da', '#cdbfae', '#8a7a68']], shoes: ['#3b3340', '#f6ecf2', ['#efe4da', '#cdbfae', '#8a7a68']],
  hairdresser: ['#222a30', '#f4f0e8', ['#e8e2d8', '#c4bcae', '#807a6c']], beauty: ['#7a4a5e', '#fff2f6', ['#f1dde4', '#d2b4c0', '#85666f']], jewelry: ['#1c1f2b', '#e9cf8a', ['#e8dcc0', '#bfae84', '#6a5e3e']], optician: ['#1f4a6a', '#ffffff', ['#e6eef4', '#b8c8d4', '#6e7e8a']],
  florist: ['#2f5a34', '#fff6e8', ['#dfe8d2', '#a9bd94', '#5e7650']], bank: ['#a01c1c', '#ffffff', ['#e8e4de', '#bcb4aa', '#7a746c']], butcher: ['#8a2a22', '#fff3e4', ['#f1e0cc', '#cbb08c', '#7a6446']], books: ['#3a2f22', '#f2e6cc', ['#e8d8b4', '#bfa878', '#6a5a3a']],
  electronics: ['#1c3a6a', '#ffffff', ['#e4ecf6', '#b4c4da', '#6a7a90']], mobile_phone: ['#c0392b', '#ffffff', ['#f2ece6', '#cfc4ba', '#8a8076']], convenience: ['#2a6a3a', '#ffffff', ['#f2ecd8', '#cfc4a0', '#8a8060']],
};
const PALD = ['#3a3a40', '#f2efe6', ['#e2dccc', '#bdb59e', '#7a7462']];
export const SHOPS_ALL = [];
const BUILT = [[-55, -67.6]];       // shop fronts buildShops makes by hand: the generic OSM entry there would be drawn over them ("Evren Kebap Haus")
const COVER = []; let planned = false;
export function shopCovers(x, z) {
  for (const c of COVER) { const dx = x - c.o[0], dz = z - c.o[1], du = dx * c.tx + dz * c.tz, dn = dx * c.nx + dz * c.nz; if (du > -0.4 && du < c.len + 0.4 && Math.abs(dn) < 1.0) return true; }
  return false;
}
export function planShops(env) {
  if (planned) return; planned = true;
  // two sessions built Hohl Optik and Mieder Müller separately: A = shop-facades branch, B = clever-lamarr branch.
  // 2026-12-07: B is the default - A (miedermueller / hohl) rendered nothing in the merged build, B is a full shopfront.
  // ?shopalt=A still shows the A entries.
  const ALT = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('shopalt')) || 'B';
  const nm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  // Oskar 2026-12-08: the Apotheke am Marktplatz stood there twice (old generic front + the hand-built one, z-fighting): of two
  // entries with the same name within 15 m only the hand-built (custom) one is kept
  const all0 = SHOPS.filter((s) => !s.alt || s.alt === ALT);
  const all = all0.filter((s) => !all0.some((o) => o !== s && nm(o.name) === nm(s.name) && Math.hypot(o.at[0] - s.at[0], o.at[1] - s.at[1]) < 15 && (o.custom && !s.custom || !!o.custom === !!s.custom && all0.indexOf(o) > all0.indexOf(s)))).map((s) => ({ ...s, hand: true }));
  for (const [name, kind, x, z] of AUTO) {
    if (SHOPS.some((s) => Math.hypot(s.at[0] - x, s.at[1] - z) < 14) || BUILT.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 14)) continue;   // BUILT: hand-made in buildShops (Evren Kebap)
    const p = PAL[kind] || PALD, long = name.length > 22;
    all.push({ name, sign: name, sub: '', at: [x, z], len: 8, h: 3.4, frame: '#2b2f31', glassFrame: '#2b2f31', glow: 0.8, signH: 0.7, bayW: 2.7, door: 0.5, rows: 1, tables: 0, weight: 'bold', fontFamily: 'Georgia, serif', fascia: p[0], text: p[1], glass: p[2], ppm: 32, fontSize: long ? 0.3 : undefined });
  }
  for (const sp of all) {
    const wl = pickWall(env, sp.at[0], sp.at[1]); if (!wl) { if (sp.free) SHOPS_ALL.push(sp); continue; }   // free: stand-alone kiosk, no wall needed
    const key = wl.id + ':' + Math.round(wl.ax) + ',' + Math.round(wl.az) + ':' + Math.round(wl.bx) + ',' + Math.round(wl.bz);
    const tx = wl.nz, tz = -wl.nx, same = ((wl.bx - wl.ax) * tx + (wl.bz - wl.az) * tz) > 0, s0 = same ? [wl.ax, wl.az] : [wl.bx, wl.bz];
    const len = Math.min(sp.len || 8, wl.L - 0.4), u0 = Math.max(0.2, Math.min(wl.L - len - 0.2, (sp.at[0] - s0[0]) * tx + (sp.at[1] - s0[1]) * tz - len / 2));
    const o = [s0[0] + tx * u0, s0[1] + tz * u0];
    if (!sp.hand) { if (len < 3) continue; if (COVER.some((c) => c.key === key && Math.hypot(c.o[0] - o[0], c.o[1] - o[1]) < (c.len + len) * 0.55)) continue; }
    if (!sp.custom || sp.cover) COVER.push({ o, tx, tz, nx: wl.nx, nz: wl.nz, len, key }); SHOPS_ALL.push(sp);
  }
  console.log('shops planned', SHOPS_ALL.length, 'of', all.length);
}
export function buildMoreShops(env) {
  planShops(env);
  const rec = [], e2 = env.circles ? { ...env, addCircle: (x, z, r) => { rec.push(env.circles.length); env.addCircle(x, z, r); } } : env, before = new Set(env.scene.children);
  for (const sp of SHOPS_ALL) { try { if (sp.custom) CUSTOM[sp.custom](e2, sp); else addShop(e2, sp); } catch (e) { console.warn('shop failed', sp.name, e); } }
  if (env.circles) { try { registerShopProps(env, env.scene.children.filter((c) => !before.has(c)), rec); } catch (e) { console.warn('props failed', e); } }   // street furniture physics, see props.js
  for (const c of env.scene.children) if (!before.has(c) && c.isGroup && !c.userData.prop) c.userData.batch = true;   // static shop fronts: city.html merges their meshes (draw calls)
}
