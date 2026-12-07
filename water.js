// Water for city.html: lake beds carved into the terrain, an animated surface at the real water level,
// depth queries for physics, splash particles and ring ripples.
// The DGM (laser terrain) shows lakes as their flat surface, so the surface level = the terrain there before carving.
import * as THREE from 'three';

export const WATER = { polys: [], grid: null, gw: 0, gh: 0, gx0: 0, gz0: 0, time: { value: 0 }, rip: [], ripU: null };
const CELL = 2;                                                       // lookup grid: polygon index per 2 m cell

function pip(x, z, p) {                                               // point in polygon, p = [[x, z], ...]
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function edgeDist(x, z, p) {
  let d = 1e9;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[j], [bx, bz] = p[i], ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)), dx = x - ax - ex * t, dz = z - az - ez * t;
    d = Math.min(d, dx * dx + dz * dz);
  }
  return Math.sqrt(d);
}

// polys: arrays of [x, z] in game coordinates. TH is changed in place (lake beds).
export function setupWater(polys, TH, meta) {
  const W = meta.W, H = meta.H, ox = meta.E0 - meta.EMIN - 0.5, oz = meta.NMAX - meta.N0 - 0.5;   // pixel = x + ox
  const X0 = meta.EMIN - meta.E0, Z0 = meta.N0 - meta.NMAX;
  WATER.gw = Math.ceil(W / CELL); WATER.gh = Math.ceil(H / CELL); WATER.gx0 = X0; WATER.gz0 = Z0;
  WATER.grid = new Uint8Array(WATER.gw * WATER.gh);
  WATER.bedH = (x, z) => {                                            // carved lake bed height (bilinear, like terrH in city.html)
    const fx = Math.max(0, Math.min(W - 1.001, x + ox)), fy = Math.max(0, Math.min(H - 1.001, z + oz)), i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, k = j * W + i;
    return (TH[k] * (1 - tx) + TH[k + 1] * tx) * (1 - ty) + (TH[k + W] * (1 - tx) + TH[k + W + 1] * tx) * ty;
  };
  for (const p of polys) {
    if (p.length < 3 || WATER.polys.length >= 254) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, A = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) { x0 = Math.min(x0, p[i][0]); x1 = Math.max(x1, p[i][0]); z0 = Math.min(z0, p[i][1]); z1 = Math.max(z1, p[i][1]); A += p[j][0] * p[i][1] - p[i][0] * p[j][1]; }
    A = Math.abs(A / 2); if (A < 15) continue;
    const i0 = Math.max(0, Math.floor(x0 + ox)), i1 = Math.min(W - 1, Math.ceil(x1 + ox)), j0 = Math.max(0, Math.floor(z0 + oz)), j1 = Math.min(H - 1, Math.ceil(z1 + oz));
    if (i1 <= i0 || j1 <= j0) continue;
    const cells = [], hs = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i - ox, z = j - oz; if (pip(x, z, p)) { cells.push(j * W + i, x, z); hs.push(TH[j * W + i]); } }
    if (hs.length < 10) continue;
    hs.sort((a, b) => a - b);
    if (hs[Math.floor(hs.length * 0.9)] - hs[Math.floor(hs.length * 0.1)] > 1.6) continue;   // sloped (a stream drawn as an area): no flat surface
    const level = hs[Math.floor(hs.length * 0.5)], maxD = Math.max(0.7, Math.min(2.2, 0.5 + Math.sqrt(A) / 60));
    const idx = WATER.polys.length + 1;
    for (let c = 0; c < cells.length; c += 3) {
      const k = cells[c], d = edgeDist(cells[c + 1], cells[c + 2], p);
      const bed = level - Math.min(maxD, 0.08 + d * 0.32);
      TH[k] = Math.min(TH[k], bed);
    }
    for (let gz = Math.floor((z0 - Z0) / CELL); gz <= Math.floor((z1 - Z0) / CELL); gz++) for (let gx = Math.floor((x0 - X0) / CELL); gx <= Math.floor((x1 - X0) / CELL); gx++) {
      if (gx < 0 || gz < 0 || gx >= WATER.gw || gz >= WATER.gh) continue;
      if (pip(X0 + (gx + 0.5) * CELL, Z0 + (gz + 0.5) * CELL, p)) WATER.grid[gz * WATER.gw + gx] = idx;
    }
    WATER.polys.push({ pts: p, level, maxD, area: A, box: [x0, z0, x1, z1] });
  }
  return WATER;
}
// water surface height at a point, or null on dry land
export function waterLevel(x, z) {
  if (!WATER.grid) return null;
  const gx = Math.floor((x - WATER.gx0) / CELL), gz = Math.floor((z - WATER.gz0) / CELL);
  if (gx < 0 || gz < 0 || gx >= WATER.gw || gz >= WATER.gh) return null;
  const k = WATER.grid[gz * WATER.gw + gx]; return k ? WATER.polys[k - 1].level : null;
}
export function waterDepth(x, z, ground) { const l = waterLevel(x, z); return l === null ? 0 : Math.max(0, l - ground); }

// ---------------------------------------------------------------- surface
const NR = 24;                                                        // ring ripples in flight
export function buildWaterMeshes(scene) {
  WATER.ripU = { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -100, 0)) }; WATER.ripN = 0;
  // The surface knows the water depth at every vertex (the mesh is subdivided to ~3.5 m): near the bank it is light,
  // clear and fades into the shore, further out dark green-blue. Reflections follow Schlick's Fresnel (little straight
  // down, a soft sky tint at grazing angles) and the sun only makes small sharp glints, not a broad milky glare.
  const mat = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x9aa4a8, shininess: 420, transparent: true, opacity: 1, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WATER.time; sh.uniforms.uRip = WATER.ripU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; attribute float aDepth; varying float vDepth;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vDepth = aDepth;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime; uniform vec4 uRip[${NR}]; varying float vDepth;
      // gentle wind ripples: broad slow swells (0.6-4 m) in different directions, so no regular stripes show
      float wv(vec2 p, vec2 d, float k, float w, float a) { return sin(dot(p, normalize(d)) * k + uTime * w) * a; }
      float wh(vec2 p) { return wv(p, vec2(1.0, 0.31), 1.6, 0.7, 0.34) + wv(p, vec2(-0.42, 1.0), 2.3, 0.9, 0.26) + wv(p, vec2(0.83, -0.66), 3.4, 1.1, 0.18)
        + wv(p, vec2(-1.0, -0.17), 5.1, 1.4, 0.12) + wv(p, vec2(0.21, 0.97), 7.3, 1.8, 0.08) + wv(p, vec2(0.93, 0.55), 10.4, 2.2, 0.04); }
      float rings(vec2 p) { float s = 0.0;
        for (int i = 0; i < ${NR}; i++) { vec4 r = uRip[i]; float age = uTime - r.z; if (age < 0.0 || age > 4.0) continue;
          float d = length(p - r.xy), front = age * 2.2; if (d > front + 0.6) continue;
          s += sin((d - front) * 7.0) * exp(-abs(d - front) * 1.6) * exp(-age * 0.9) * r.w / (1.0 + d * 0.6); }
        return s; }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { vec2 p = vWP.xz; float e = 0.12, A = 0.022 / (1.0 + length(cameraPosition - vWP) / 30.0);   // ripples calm down with distance
          float h0 = wh(p) * A + rings(p) * 0.3, hx = wh(p + vec2(e, 0.0)) * A + rings(p + vec2(e, 0.0)) * 0.3, hz = wh(p + vec2(0.0, e)) * A + rings(p + vec2(0.0, e)) * 0.3;
          vec3 nW = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float dk = smoothstep(0.05, 1.7, vDepth);
          diffuseColor.rgb = mix(vec3(0.048, 0.056, 0.028), vec3(0.042, 0.062, 0.038), dk);     // dark muddy shallows -> murky olive green
          diffuseColor.a = mix(0.82, 0.96, smoothstep(0.0, 1.0, vDepth)) * smoothstep(0.0, 0.16, vDepth); }   // murky; feathers out onto the mud at the rim`)
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition);
          float c = max(dot(V, normal), 0.0);                                                   // view-space: cos of the view angle
          float fr = 0.05 + 0.72 * pow(1.0 - c, 4.0);                                           // ~0.05 looking down (no grey sky sheen near you), ~0.75 at grazing angles
          // fake mirror image of the banks: the reflected ray's elevation (world space) decides what it sees. Low rays hit
          // the dark tree line on the far shore (ragged along its top), steeper ones the sky.
          vec3 R = (vec4(reflect(-V, normal), 0.0) * viewMatrix).xyz;
          float az = atan(R.z, R.x), top = 0.24 + 0.06 * sin(az * 9.0 + 1.3) + 0.035 * sin(az * 23.0) + 0.02 * sin(az * 51.0 + 2.0);
          vec3 sky = mix(vec3(0.34, 0.43, 0.54), vec3(0.20, 0.29, 0.42), smoothstep(0.25, 0.9, R.y));   // (dimmed: murky water)
          vec3 trees = vec3(0.018, 0.03, 0.016) * (0.8 + 0.4 * sin(az * 37.0 + R.y * 40.0));
          vec3 refl = mix(trees, sky, smoothstep(top - 0.03, top + 0.03, R.y));                 // (linear colours)
          outgoingLight = mix(outgoingLight, refl, fr);
          diffuseColor.a = mix(diffuseColor.a, 1.0, fr * 0.8 * smoothstep(0.0, 0.16, vDepth)); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'water-surface-4';
  const meshes = [];
  const bed = WATER.bedH || (() => -1e9);
  for (const w of WATER.polys) {
    // the surface reaches 1.5 m past the map outline: the aerial photo shows the lakes a little larger, and that rim of
    // photo-water read as a dark strip on the bank. Where the bank is higher than the water, the ground simply covers it.
    let A2 = 0; for (let i = 0, j = w.pts.length - 1; i < w.pts.length; j = i++) A2 += w.pts[j][0] * w.pts[i][1] - w.pts[i][0] * w.pts[j][1];
    const sg = A2 > 0 ? 1 : -1, n = w.pts.length;
    const grown = w.pts.map((p, i) => { const a = w.pts[(i + n - 1) % n], b = w.pts[(i + 1) % n];
      const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
      let nx = (e1[1] / l1 + e2[1] / l2) * sg, nz = (-e1[0] / l1 - e2[0] / l2) * sg; const l = Math.hypot(nx, nz) || 1;
      return [p[0] + nx / l * 1.5, p[1] + nz / l * 1.5]; });
    const v2 = grown.map(([x, z]) => new THREE.Vector2(x, z)), tris = THREE.ShapeUtils.triangulateShape(v2, []);
    // split every triangle along its longest edge until no edge is longer than 3.5 m, so depth varies across the lake
    const P = [], D = [], MAX2 = 3.5 * 3.5;
    const rim = (x, z) => { let m = 9; for (let i = 0; i < n; i++) { const [ax, az] = grown[i], [bx, bz] = grown[(i + 1) % n], ex = bx - ax, ez = bz - az;   // distance to the outer edge
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); m = Math.min(m, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return m; };
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const sub = (a, b, c, n) => {
      const ab = d2(a, b), bc = d2(b, c), ca = d2(c, a), m = Math.max(ab, bc, ca);
      if (m <= MAX2 || n > 14) { for (const p of [a, b, c]) { P.push(p[0], w.level, p[1]); D.push(Math.max(0, w.level - bed(p[0], p[1])) * Math.min(1, rim(p[0], p[1]) / 1.5)); } return; }   // (0 on the bank and at the outer edge: the rim fades out)
      if (m === ab) { const q = mid(a, b); sub(a, q, c, n + 1); sub(q, b, c, n + 1); }
      else if (m === bc) { const q = mid(b, c); sub(a, b, q, n + 1); sub(a, q, c, n + 1); }
      else { const q = mid(c, a); sub(a, b, q, n + 1); sub(q, b, c, n + 1); }
    };
    for (const t of tris) sub(grown[t[0]], grown[t[2]], grown[t[1]], 0);
    const pos = new Float32Array(P);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(D, 1));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.renderOrder = 2; m.receiveShadow = false; scene.add(m); meshes.push(m);   // tree shadows on murky water read as navy holes
  }
  buildReeds(scene, bed);
  buildSplash(scene);
  return meshes;
}
// reed beds: clumps of thin blades standing in the shallow water along stretches of the bank (not all round, in runs
// of 5-25 m), so the shore is not a clean cut. Instanced thin cones, olive green with lighter tips, swaying a little.
function buildReeds(scene, bed) {
  const blades = [];
  let s1 = 11; const r = () => ((s1 = (s1 * 16807) % 2147483647) / 2147483647);
  for (const w of WATER.polys) {
    if (w.area < 300) continue;
    const p = w.pts; let s = 0;
    const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cz = p.reduce((a, q) => a + q[1], 0) / p.length;
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az);
      for (let d = 0; d < L; d += 1.1, s += 1.1) {
        const run = Math.sin(s * 0.061 + w.level) + Math.sin(s * 0.17 + 1.3);
        if (run < 0.4) continue;                                                          // reeds in runs, open bank between
        const t = d / L, ex = ax + (bx - ax) * t, ez = az + (bz - az) * t;
        const ix = cx - ex, iz = cz - ez, il = Math.hypot(ix, iz) || 1;                  // step a little into the water
        for (let k = 0, nk = run > 1.1 ? 18 : 11; k < nk; k++) {                             // dense clumps in the middle of a run
          const o = 0.3 + r() * 1.3, x = ex + ix / il * o + (r() - 0.5) * 0.9, z = ez + iz / il * o + (r() - 0.5) * 0.9;
          const dep = w.level - bed(x, z); if (dep < 0.02 || dep > 0.7) continue;
          blades.push([x, w.level - Math.min(dep, 0.3), z, 1.0 + r() * 0.9, r()]);
        }
      }
    }
  }
  if (!blades.length) return;
  const geo = new THREE.ConeGeometry(0.022, 1, 3, 1, true); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {                                       // sway: the tip leans in the wind, a little out of step per blade
    sh.uniforms.uTime = WATER.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float k = position.y * position.y;
          transformed.x += sin(uTime * 1.3 + wp.x * 0.7 + wp.z * 0.4) * 0.06 * k; transformed.z += cos(uTime * 1.1 + wp.z * 0.6) * 0.04 * k; }`);
  };
  mat.customProgramCacheKey = () => 'water-reeds';
  const m = new THREE.InstancedMesh(geo, mat, blades.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  blades.forEach(([x, y, z, h, v], i) => {
    E.set((v - 0.5) * 0.25, v * 6.28, (r() - 0.5) * 0.25); Q.setFromEuler(E); M.compose(V.set(x, y, z), Q, S.set(1, h, 1)); m.setMatrixAt(i, M);
    C.setRGB(0.06 + v * 0.05, 0.09 + v * 0.05, 0.025 + v * 0.015); m.setColorAt(i, C);   // olive to straw (linear)
  });
  m.castShadow = true; m.receiveShadow = true; scene.add(m); WATER.reeds = { mesh: m, n: blades.length };
}
export function ripple(x, z, strength = 1) {
  if (!WATER.ripU) return; const r = WATER.ripU.value[WATER.ripN++ % NR]; r.set(x, z, WATER.time.value, strength);
}

// ---------------------------------------------------------------- splash particles
const NP = 1600;
let SP = null;
function buildSplash(scene) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(235,245,250,0.75)'); gr.addColorStop(1, 'rgba(220,235,245,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(NP * 3).fill(-9999), sz = new Float32Array(NP);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.26, transparent: true, depthWrite: false, color: 0xe8f2f6, sizeAttenuation: true, opacity: 0.8 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size;\nattribute float size2;').replace('gl_PointSize = size;', 'gl_PointSize = size * size2;')
      .replace('#include <fog_vertex>', 'gl_PointSize = min(gl_PointSize, 28.0) * smoothstep(1.5, 4.0, -mvPosition.z);\n#include <fog_vertex>');   // no giant drops right at the camera
  };
  mat.customProgramCacheKey = () => 'water-splash';
  geo.setAttribute('size2', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  SP = { pts, pos, sz, v: new Float32Array(NP * 3), life: new Float32Array(NP), lvl: new Float32Array(NP), n: 0 };
}
// spray n drops from (x, y, z) with base velocity (vx, vz) and upward speed up
export function splash(x, y, z, vx, vz, n = 8, up = 3, spread = 1.5, size = 1) {
  if (!SP) return;
  for (let k = 0; k < n; k++) {
    const i = SP.n++ % NP, a = Math.random() * 6.283, s = Math.random() * spread;
    SP.pos[i * 3] = x + (Math.random() - 0.5) * 0.4; SP.pos[i * 3 + 1] = y; SP.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
    SP.v[i * 3] = vx * (0.3 + Math.random() * 0.4) + Math.cos(a) * s; SP.v[i * 3 + 1] = up * (0.5 + Math.random() * 0.8); SP.v[i * 3 + 2] = vz * (0.3 + Math.random() * 0.4) + Math.sin(a) * s;
    SP.life[i] = 0.6 + Math.random() * 0.9; SP.lvl[i] = y - 0.05; SP.sz[i] = size * (0.6 + Math.random() * 0.9);
  }
}
export function waterTick(dt, t) {
  WATER.time.value = t;
  if (!SP) return;
  const P = SP.pos, V = SP.v;
  for (let i = 0; i < NP; i++) {
    if (SP.life[i] <= 0) continue;
    SP.life[i] -= dt; V[i * 3 + 1] -= 9.81 * dt; V[i * 3] *= 1 - dt * 0.8; V[i * 3 + 2] *= 1 - dt * 0.8;
    P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
    if (P[i * 3 + 1] < SP.lvl[i] && V[i * 3 + 1] < 0) { SP.life[i] = 0; if (Math.random() < 0.04) ripple(P[i * 3], P[i * 3 + 2], 0.25); }
    if (SP.life[i] <= 0) { P[i * 3 + 1] = -9999; SP.sz[i] = 0; }
  }
  SP.pts.geometry.attributes.position.needsUpdate = true; SP.pts.geometry.attributes.size2.needsUpdate = true;
}
