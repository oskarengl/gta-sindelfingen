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
// Ziegelstraße 15 (LGL DEBW_001000spC4G, OSM building Ziegelstraße 15), 3-storey grey rough-plaster corner house.
// Reference: Google Maps photo (Christopher Ulmer, 03/2026; viewed only) and the interior photos from Maps:
// royal-blue and navy shopfront, frieze of blue/white ornamental plates, picture windows with a lit "EVREN-KEBAP"
// fascia, a vertical blue "EVREN-KEBAP" sign on the corner pillar with a red lantern, black chairs and white tables on
// the pavement, salad bar and doner spit visible inside.
export function buildShops(env) {
  const { THREE, scene, terrH, addCircle } = env;
  // frame at the corner C = north-east corner of the building: the long wall runs south (east face), the short one west (north face)
  const C = [-55, -67.6], ex = [0.354, 0.935], ne = [0.935, -0.354], wx = [-0.935, 0.354], nn = [-0.354, -0.935];
  const BLUE = '#2456bc', NAVY = '#17368a', GLASS_FR = '#0b1535', CREAM = '#efe4c8', GOLD = '#e8b73a';
  const stall = (g, x0, x1, ground) => { R(g, x0, 0, x1, ground + 0.62, NAVY); for (let x = x0 + 0.12; x < x1 - 0.1; x += 0.3) R(g, x, ground + 0.04, x + 0.014, ground + 0.58, '#25418a'); R(g, x0, ground + 0.6, x1, ground + 0.66, '#7d8fc0'); };
  // a picture window: frame, glowing interior (counter, salad bar, spit), glass sheen
  const win = (g, x0, y0, x1, y1, emis, kind) => {
    if (!emis) { R(g, x0 - 0.07, y0 - 0.07, x1 + 0.07, y1 + 0.07, GLASS_FR); }
    const gr = g.createLinearGradient(0, y1, 0, y0);
    if (emis) { gr.addColorStop(0, '#9c8658'); gr.addColorStop(0.5, '#8a7548'); gr.addColorStop(1, '#5e4c2c'); } else { gr.addColorStop(0, '#6b6a58'); gr.addColorStop(0.5, '#5a5545'); gr.addColorStop(1, '#2b2a25'); }
    R(g, x0, y0, x1, y1, gr);
    const w = x1 - x0, h = y1 - y0;
    // back wall tiles and a dark ceiling strip
    R(g, x0, y1 - 0.18, x1, y1, emis ? '#3a2d18' : '#1c1a15');
    if (kind === 'spit') {                                   // doner spit: a stack of brown meat cones on a stand, glowing grill behind
      const sx = x0 + w * 0.5;
      R(g, sx - 0.05, y0 + 0.5, sx + 0.05, y1 - 0.25, '#555');
      for (let i = 0; i < 9; i++) { const yy = y0 + 0.55 + i * ((h - 1.0) / 9), rr = 0.13 + 0.17 * Math.sin((i + 1) / 10 * Math.PI) * 0.9 + 0.02 * i; R(g, sx - rr, yy, sx + rr, yy + (h - 1.0) / 9 + 0.01, i % 2 ? (emis ? '#a5622c' : '#6d3f1c') : (emis ? '#c07a3a' : '#7d4a22')); }
      R(g, sx - 0.46, y0 + 0.4, sx + 0.46, y0 + 0.52, '#333');
      R(g, sx + 0.38, y0 + 0.55, sx + 0.44, y1 - 0.3, emis ? '#ff6a1a' : '#7a2f10');   // glowing grill element
    }
    if (kind === 'salad') {                                  // salad bar behind glass: containers in green/red/yellow
      const cols = ['#4a9a3a', '#d03a2a', '#e0b030', '#7ab648', '#c24a3a', '#e8d9a0'];
      for (let i = 0; i < 6; i++) R(g, x0 + 0.2 + i * (w - 0.4) / 6, y0 + 0.28, x0 + 0.2 + (i + 0.9) * (w - 0.4) / 6, y0 + 0.62, emis ? cols[i] : '#2a3a20');
      R(g, x0 + 0.1, y0 + 0.2, x1 - 0.1, y0 + 0.3, emis ? '#d8d8d0' : '#3a3a38');
    }
    // counter at the bottom, menu boards near the top
    R(g, x0, y0, x1, y0 + 0.2, emis ? '#7a5a30' : '#2d2418');
    if (kind !== 'door') for (let i = 0; i < 3; i++) { const bx = x0 + 0.25 + i * (w - 0.5) / 3; R(g, bx, y1 - 0.62, bx + (w - 0.6) / 3, y1 - 0.26, emis ? ['#ffcc33', '#ff5533', '#ffe9a0'][i] : '#222'); if (emis) for (let k = 0; k < 4; k++) R(g, bx + 0.06, y1 - 0.55 + k * 0.08, bx + (w - 0.6) / 3 - 0.06 - (k % 2) * 0.12, y1 - 0.5 + k * 0.08, '#6a2a10'); }
    // diagonal reflections
    g.fillStyle = emis ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(x0 + w * 0.15, y1); g.lineTo(x0 + w * 0.42, y1); g.lineTo(x0 + w * 0.12, y0); g.lineTo(x0, y0); g.lineTo(x0, y1 * 0.95); g.fill();
  };
  const plate = (g, cx0, cy, r, emis, i) => {                 // ornamental blue-white plate
    const rings = i % 2 ? [['#f4f4f0', 1], ['#2f6fd0', 0.8], ['#f4f4f0', 0.55], ['#1b3f9a', 0.32]] : [['#2f6fd0', 1], ['#f4f4f0', 0.78], ['#1b3f9a', 0.52], ['#f4f4f0', 0.24]];
    for (const [c, k] of rings) { g.fillStyle = emis ? '#303a58' : c; g.beginPath(); g.arc(cx0, cy, r * k, 0, 7); g.fill(); }
  };
  const E_LEN = 12.0, N_LEN = 5.6, H0 = 0.35;               // panel height drop (ground line in the canvas is at y = H0)
  const gnd = H0;
  const east = {
    t: ex, n: ne, len: E_LEN,
    draw: (g, w, h, emis) => {
      // x runs south->north along this panel (local +x = north); the corner is at x = w
      R(g, 0, 0, w, h, emis ? '#000' : NAVY);
      const bays = [[0.45, 3.85], [4.2, 7.6], [7.95, 11.15]];
      stall(g, 0, w, gnd);
      if (!emis) { for (const [a, b] of bays) { /* pillars drawn by background; blue pilasters */ } }
      // blue pilasters
      for (const x of [0, 3.85, 7.6, 11.15]) if (!emis) { R(g, x, gnd, x + 0.35, h, BLUE); R(g, x + 0.04, gnd, x + 0.07, h, '#3a66c8'); }
      bays.forEach(([a, b], i) => win(g, a, gnd + 0.6, b, gnd + 2.68, emis, i === 1 ? 'spit' : i === 0 ? 'salad' : 'plain'));
      // lit fascia over the windows: dark navy board with the name
      const fy0 = gnd + 2.75, fy1 = h - 0.05;
      R(g, 0, fy0, 8.0, fy1, emis ? '#0a1230' : '#1d4396');
      for (let k = 0, x = 0.2; x < 8.0; k++, x += 0.4) if (x < 1.2 || x > 6.4) plate(g, x, (fy0 + fy1) / 2, 0.17, emis, k);
      R(g, 1.3, fy0 + 0.08, 6.3, fy1 - 0.08, emis ? '#fff1c8' : '#efe6c9'); R(g, 1.3, fy0 + 0.08, 6.3, fy0 + 0.11, emis ? '#000' : '#b9ae8a');
      TEXT(g, 'EVREN-KEBAP', 3.8, fy0 + 0.62, 0.7, emis ? '#6a4a10' : '#17368a', { sx: 1.0 });
      TEXT(g, 'Döner · Pizza · Pasta · Lahmacun', 3.8, fy0 + 0.17, 0.17, emis ? '#6a4a10' : '#a2271f', { weight: '600' });
      R(g, 0, fy0 - 0.06, 8.0, fy0, emis ? '#000' : '#f1ece0');
      // plate frieze towards the corner
      R(g, 8.0, fy0, w, fy1, emis ? '#0a1230' : '#1d4396'); R(g, 8.0, fy0 - 0.06, w, fy0, emis ? '#000' : '#f1ece0');
      for (let k = 0, x = 8.3; x < w - 0.3; k++, x += 0.4) plate(g, x, (fy0 + fy1) / 2, 0.17, emis, k);
      // window stickers
      if (!emis) { TEXT(g, 'DÖNER', 2.1, gnd + 1.2, 0.3, 'rgba(255,255,255,0.85)'); TEXT(g, 'PIZZA', 5.9, gnd + 1.0, 0.3, 'rgba(255,255,255,0.85)'); TEXT(g, 'HALAL', 9.55, gnd + 1.1, 0.26, 'rgba(255,230,140,0.9)'); }
    },
  };
  const north = {
    t: wx, n: nn, len: N_LEN,
    draw: (g, w, h, emis) => {
      // local +x runs west; the corner is at x = 0
      R(g, 0, 0, w, h, emis ? '#000' : NAVY); stall(g, 0, w, gnd);
      if (!emis) for (const x of [0, 2.45, 5.25]) { R(g, x, gnd, x + 0.35, h, BLUE); R(g, x + 0.04, gnd, x + 0.07, h, '#3a66c8'); }
      // glazed entrance: double glass door with a handle bar and menu posters beside it
      win(g, 0.55, gnd + 0.6, 2.4, gnd + 2.68, emis, 'door');
      if (!emis) { R(g, 0.78, gnd + 0.05, 2.17, gnd + 2.5, '#0b1535'); }
      const dr = [[0.85, 1.48], [1.52, 2.12]];
      for (const [a, b] of dr) { const gr = g.createLinearGradient(0, gnd + 2.45, 0, gnd + 0.1); if (emis) { gr.addColorStop(0, '#f0d58a'); gr.addColorStop(1, '#a8803f'); } else { gr.addColorStop(0, '#79735c'); gr.addColorStop(1, '#30291f'); } R(g, a, gnd + 0.12, b, gnd + 2.45, gr); }
      if (!emis) { R(g, 1.46, gnd + 0.9, 1.54, gnd + 1.5, '#c9ccd0'); R(g, 1.5, gnd + 0.9, 1.56, gnd + 1.5, '#9aa0a6'); }
      win(g, 2.8, gnd + 0.6, 5.2, gnd + 2.68, emis, 'salad');
      // menu poster in the side window
      R(g, 4.3, gnd + 0.95, 5.05, gnd + 1.95, emis ? '#fff1c0' : '#d9cfa5'); if (!emis) { for (let k = 0; k < 8; k++) R(g, 4.38, gnd + 1.82 - k * 0.11, 4.95 - (k % 3) * 0.1, gnd + 1.85 - k * 0.11, '#6a2a1a'); }
      // fascia: plates
      const fy0 = gnd + 2.75, fy1 = h - 0.05; R(g, 0, fy0, w, fy1, emis ? '#0a1230' : '#1d4396');
      for (let k = 0, x = 0.6; x < w - 0.3; k++, x += 0.4) plate(g, x, (fy0 + fy1) / 2, 0.17, emis, k + 1);
      R(g, 0, fy0, w, fy0 + 0.05, emis ? '#000' : '#6f86c8'); R(g, 0, fy1 - 0.05, w, fy1, emis ? '#000' : '#6f86c8');
      if (!emis) TEXT(g, 'OFFEN', 3.9, gnd + 0.35, 0.2, 'rgba(255,255,255,0.0)');
    },
  };
  const grp = storefront(env, { corner: C, walls: [east, north], height: 4.1 });
  // --- 3D bits -------------------------------------------------------------------------------------------------------
  const rot = Math.atan2(ne[0], ne[1]), gy0 = east.gy;
  const place = (m, u, d, y, dir = 'e', ry = 0) => {                // u along the east wall from the corner (south), d out from the wall
    const base = dir === 'e' ? ex : wx, nrm = dir === 'e' ? ne : nn;
    m.position.set(C[0] + base[0] * u + nrm[0] * d, y, C[1] + base[1] * u + nrm[1] * d); m.rotation.y = rot + ry; m.castShadow = true; grp.add(m); return m;
  };
  const M = (col, o = {}) => new THREE.MeshLambertMaterial({ color: col, ...o });
  // corner sign box: vertical blue board "EVREN-KEBAP", with an emissive map
  { const tex = (emis) => canvasTex(THREE, 0.62, 3.3, 96, (g) => {
      R(g, 0, 0, 0.62, 3.3, emis ? '#000' : BLUE); if (!emis) { R(g, 0, 0, 0.04, 3.3, '#13338a'); R(g, 0.58, 0, 0.62, 3.3, '#13338a'); }
      g.save(); g.translate(0.31, 1.75); g.rotate(-Math.PI / 2); TEXT(g, 'EVREN-KEBAP', 0, 0, 0.36, emis ? '#fff6c8' : '#ffffff', { stroke: emis ? '#d9a000' : '#0e2a78', sw: 0.025 }); g.restore();
      g.save(); g.translate(0.31, 0.55); g.rotate(-Math.PI / 2); TEXT(g, 'Döner · Pizza', 0, 0, 0.13, emis ? '#ffd870' : '#ffe9a0', { weight: '600' }); g.restore();
      TEXT(g, '▲', 0.31, 3.08, 0.2, emis ? '#ffd870' : '#f4d57a');
    });
    const face = new THREE.MeshLambertMaterial({ map: tex(false), emissive: 0xffffff, emissiveMap: tex(true), emissiveIntensity: 0.85 });
    const sign = new THREE.Group();
    const east3 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.3), face), north3 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.3), face);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 3.3, 0.62), M('#17368a'));
    east3.position.z = 0.311; north3.position.x = -0.311; north3.rotation.y = -Math.PI / 2; sign.add(body, east3, north3);
    // yaw so that +z points east; the sign sits on the corner post
    sign.rotation.y = rot; sign.position.set(C[0] + ne[0] * 0.34 + nn[0] * 0.34 + ex[0] * 0.5 * 0, gy0 + 0.35 + 1.9, C[1] + ne[1] * 0.34 + nn[1] * 0.34); sign.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    grp.add(sign); }
  // red lantern on a short bracket below the corner sign
  { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.34, 12), new THREE.MeshLambertMaterial({ color: '#b3261e', emissive: 0xff3a1a, emissiveIntensity: 0.55 }));
    l.position.set(C[0] + ne[0] * 0.8 + nn[0] * 0.8, gy0 + 2.55, C[1] + ne[1] * 0.8 + nn[1] * 0.8); grp.add(l); }
  // cornice over the shop front (navy cap, 0.2 m projecting) on both walls
  { const e = new THREE.Mesh(new THREE.BoxGeometry(E_LEN, 0.1, 0.34), M(NAVY)); place(e, E_LEN / 2, 0.22, gy0 + 3.78); e.position.set(C[0] + ex[0] * (E_LEN / 2) + ne[0] * 0.22, gy0 + 3.78, C[1] + ex[1] * (E_LEN / 2) + ne[1] * 0.22);
    const n = new THREE.Mesh(new THREE.BoxGeometry(N_LEN, 0.1, 0.34), M(NAVY)); n.position.set(C[0] + wx[0] * (N_LEN / 2) + nn[0] * 0.22, gy0 + 3.78, C[1] + wx[1] * (N_LEN / 2) + nn[1] * 0.22); n.rotation.y = rot + Math.PI / 2; grp.add(n); }
  // pavement furniture: black chairs + white tables in front of the east windows, an A-frame menu board by the door
  const chairMat = M('#1a1b1d'), tabMat = M('#e9e9e4'), legMat = M('#3a3c40');
  const table = (u, d) => {
    const t = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.7), tabMat); top.position.y = 0.74; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.74, 8), legMat); leg.position.y = 0.37;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14), legMat); foot.position.y = 0.01; t.add(top, leg, foot);
    for (const s of [-1, 1]) { const c = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), chairMat); seat.position.y = 0.45; const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.04), chairMat); back.position.set(0, 0.7, s * 0.2);
      c.add(seat, back); for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.45, 0.03), chairMat); lg.position.set(lx, 0.225, lz); c.add(lg); }
      c.position.z = -s * 0.62; c.rotation.y = s > 0 ? 0 : 0; t.add(c); }
    t.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const p = [C[0] + ex[0] * u + ne[0] * d, C[1] + ex[1] * u + ne[1] * d]; t.position.set(p[0], terrH(p[0], p[1]), p[1]); t.rotation.y = rot + Math.PI / 2; grp.add(t); addCircle(p[0], p[1], 0.55);
  };
  for (const u of [1.6, 4.2, 6.8, 9.4]) table(u, 2.05);
  // A-frame menu board (Kundenstopper) near the door
  { const bd = new THREE.Group(), tex = canvasTex(THREE, 0.6, 0.95, 90, (g) => { R(g, 0, 0, 0.6, 0.95, '#1a2a1c'); R(g, 0.02, 0.02, 0.58, 0.93, '#2d4a30'); TEXT(g, 'Heute', 0.3, 0.84, 0.1, '#f4efd8'); for (let k = 0; k < 7; k++) R(g, 0.08, 0.7 - k * 0.09, 0.52 - (k % 3) * 0.08, 0.725 - k * 0.09, 'rgba(244,239,216,0.85)'); });
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.95), mat); pl.position.set(0, 0.48, s * 0.12); pl.rotation.x = s * -0.18; if (s < 0) pl.rotation.y = Math.PI; bd.add(pl); }
    const p = [C[0] + wx[0] * 1.5 + nn[0] * 1.2 + ne[0] * 0.0, C[1] + wx[1] * 1.5 + nn[1] * 1.2]; bd.position.set(p[0], terrH(p[0], p[1]), p[1]); bd.rotation.y = Math.atan2(nn[0], nn[1]); bd.traverse((o) => { if (o.isMesh) o.castShadow = true; }); grp.add(bd); }
  return grp;
}
