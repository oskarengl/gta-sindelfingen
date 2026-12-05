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
  const mat = new THREE.MeshPhongMaterial({ color: 0x2d4b4e, specular: 0xb8c8cc, shininess: 90, transparent: true, opacity: 0.86, depthWrite: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WATER.time; sh.uniforms.uRip = WATER.ripU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime; uniform vec4 uRip[${NR}];
      float wh(vec2 p) { return sin(p.x * 1.7 + uTime * 1.3) * 0.5 + sin(p.y * 2.3 - uTime * 1.1 + p.x * 0.6) * 0.35 + sin((p.x + p.y) * 4.1 + uTime * 2.2) * 0.15; }
      float rings(vec2 p) { float s = 0.0;
        for (int i = 0; i < ${NR}; i++) { vec4 r = uRip[i]; float age = uTime - r.z; if (age < 0.0 || age > 4.0) continue;
          float d = length(p - r.xy), front = age * 2.2; if (d > front + 0.6) continue;
          s += sin((d - front) * 7.0) * exp(-abs(d - front) * 1.6) * exp(-age * 0.9) * r.w / (1.0 + d * 0.6); }
        return s; }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { vec2 p = vWP.xz; float e = 0.12;
          float h0 = wh(p) * 0.04 + rings(p) * 0.3, hx = wh(p + vec2(e, 0.0)) * 0.04 + rings(p + vec2(e, 0.0)) * 0.3, hz = wh(p + vec2(0.0, e)) * 0.04 + rings(p + vec2(0.0, e)) * 0.3;
          vec3 nW = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`)
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(cameraPosition - vWP); float fr = pow(1.0 - max(dot(V, vec3(0.0, 1.0, 0.0)), 0.0), 4.0);
          outgoingLight = mix(outgoingLight, vec3(0.62, 0.74, 0.86), fr * 0.7);
          diffuseColor.a = mix(diffuseColor.a, 1.0, fr); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'water-surface';
  const meshes = [];
  for (const w of WATER.polys) {
    const v2 = w.pts.map(([x, z]) => new THREE.Vector2(x, z)), tris = THREE.ShapeUtils.triangulateShape(v2, []);
    const pos = new Float32Array(tris.length * 9); let k = 0;
    for (const t of tris) for (const q of [t[0], t[2], t[1]]) { pos[k++] = w.pts[q][0]; pos[k++] = w.level; pos[k++] = w.pts[q][1]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.renderOrder = 2; m.receiveShadow = true; scene.add(m); meshes.push(m);
  }
  buildSplash(scene);
  return meshes;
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
