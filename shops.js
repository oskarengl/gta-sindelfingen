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
    const [tx, tz] = w.t, [nx, nz] = w.n, mx = cx + tx * w.len / 2 + nx * 0.1, mz = cz + tz * w.len / 2 + nz * 0.1;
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
  const { THREE, scene, terrH, addCircle, GLTFLoader } = env;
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
    const dg = new THREE.Group(); dg.add(doner); dg.scale.setScalar(1.35); dg.position.set(C[0] + ne[0] * 0.2 + nn[0] * 0.2, gy0 + 0.35 + 3.55, C[1] + ne[1] * 0.45 + nn[1] * 0.45); shade(dg); grp.add(dg); _doners.push(doner);
  }
  // cornice over the shop front
  {
    const e = new THREE.Mesh(new THREE.BoxGeometry(E_LEN, 0.1, 0.34), M(NAVY)); e.position.set(C[0] + ex[0] * (E_LEN / 2) + ne[0] * 0.22, gy0 + 0.35 + 3.78, C[1] + ex[1] * (E_LEN / 2) + ne[1] * 0.22); e.rotation.y = rot; grp.add(e);
    const n = new THREE.Mesh(new THREE.BoxGeometry(N_LEN, 0.1, 0.34), M(NAVY)); n.position.set(C[0] + wx[0] * (N_LEN / 2) + nn[0] * 0.22, gy0 + 0.35 + 3.78, C[1] + wx[1] * (N_LEN / 2) + nn[1] * 0.22); n.rotation.y = rot + Math.PI / 2; grp.add(n);
  }
  // --- terrace on the north face: white tables with the downloaded chair model (black), A-frame menu board by the entrance
  const tabMat = M('#e9e9e4'), legMat = M('#3a3c40'), chairBlack = M('#1a1b1d');
  const tableAt = (u, d) => {                                           // u along the north wall away from the corner, d out from the wall
    const p = [C[0] + wx[0] * u + nn[0] * d, C[1] + wx[1] * u + nn[1] * d], t = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 20), tabMat); top.position.y = 0.74; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.74, 8), legMat); leg.position.y = 0.37; const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14), legMat); foot.position.y = 0.01; t.add(top, leg, foot);
    shade(t); t.position.set(p[0], terrH(p[0], p[1]), p[1]); grp.add(t); addCircle(p[0], p[1], 0.5); return p;
  };
  const tables = [[1.8, 2.3], [3.9, 2.3], [6.0, 2.3], [2.9, 4.3]].map(([u, d]) => tableAt(u, d));
  new GLTFLoader().load('assets/shops/chair.glb', (gl) => {
    const proto = gl.scene; proto.traverse((m) => { if (m.isMesh) { m.material = chairBlack; m.castShadow = true; } });
    const bb = new THREE.Box3().setFromObject(proto), k = 0.88 / (bb.max.y - bb.min.y); proto.scale.setScalar(k); proto.position.y = -bb.min.y * k;
    const wrap = new THREE.Group(); wrap.add(proto);
    tables.forEach((p, ti) => { for (let c = 0; c < 2; c++) { const ch = wrap.clone(true), a = (c ? Math.PI : 0) + ti * 0.6; ch.position.set(p[0] + Math.sin(a) * 0.62, terrH(p[0], p[1]), p[1] + Math.cos(a) * 0.62); ch.rotation.y = a + Math.PI; grp.add(ch); } });
  }, undefined, (e) => console.warn('chair model failed', e));
  {
    const bd = new THREE.Group(), tex = canvasTex(THREE, 0.6, 0.95, 90, (g) => { R(g, 0, 0, 0.6, 0.95, '#1a2a1c'); R(g, 0.02, 0.02, 0.58, 0.93, '#2d4a30'); TEXT(g, 'Heute', 0.3, 0.84, 0.1, '#f4efd8'); for (let k = 0; k < 7; k++) R(g, 0.08, 0.7 - k * 0.09, 0.52 - (k % 3) * 0.08, 0.725 - k * 0.09, 'rgba(244,239,216,0.85)'); });
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    for (const sg of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.95), mat); pl.position.set(0, 0.48, sg * 0.12); pl.rotation.x = sg * -0.18; if (sg < 0) pl.rotation.y = Math.PI; bd.add(pl); }
    const p = [C[0] + wx[0] * 1.2 + nn[0] * 1.3, C[1] + wx[1] * 1.2 + nn[1] * 1.3]; bd.position.set(p[0], terrH(p[0], p[1]), p[1]); bd.rotation.y = Math.atan2(nn[0], nn[1]); shade(bd); grp.add(bd);
  }
  return grp;
}
