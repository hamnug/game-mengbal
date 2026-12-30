import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAGE } from '@/game/constants';
import { canvasTexture } from '../Player/textures';
import { MeshBuilder } from '../Player/meshBuilder';

/** Potongan yang dipakai ulang semua stadion: gawang, pagar, penonton, grafiti, langit. */
export const GRAFFITI = '"Sedgwick Ave Display", cursive';

export const rnd = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

export function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, seed = 7) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * a})` : `rgba(0,0,0,${r() * a * 1.5})`;
    const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
  }
}

export function sprayText(g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, fill: string, line: string, rot = 0, glow = 'rgba(0,0,0,.6)') {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.font = `${size}px ${GRAFFITI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * 0.34; g.strokeStyle = glow; g.strokeText(t, size * 0.05, size * 0.07);
  g.lineWidth = size * 0.2; g.strokeStyle = line; g.strokeText(t, 0, 0);
  g.fillStyle = fill; g.fillText(t, 0, 0);
  // tetesan cat
  g.fillStyle = line;
  for (let i = 0; i < 6; i++) g.fillRect((i - 2.6) * size * 0.4, size * 0.35, 2.5, size * (0.15 + ((i * 7) % 5) * 0.08));
  g.restore();
}

export function chainLinkTexture() {
  const t = canvasTexture(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64); g.strokeStyle = '#b9bdc2'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function fencePanel(tex: THREE.Texture, w: number, h: number, scale = 0.32) {
  const t = tex.clone(); t.repeat.set(w / scale, h / scale); t.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, color: '#9aa0a8' }));
  return m;
}

/** Jaring gawang yang tertarik bola: titik benturan (x, y, z) dan kekuatan yang meluruh. */
const netU = { uHit: { value: new THREE.Vector4(0, 0, 0, 0) }, uNet: { value: 0 } };
export const net = {
  hit(x: number, y: number, z: number, power: number) { netU.uHit.value.set(x, y, z, Math.min(0.75, power)); netU.uNet.value = 0; },
  tick(dt: number) { netU.uNet.value += dt; netU.uHit.value.w *= Math.exp(-dt * 1.9); },
};

export function buildGoal(side: 1 | -1, frame: THREE.Material, thick = 1, netColor = '#e8e8e8', field = CAGE) {
  const { halfL, goalHalfW: gw, goalH: gh, goalDepth: gd } = field;
  const g = new THREE.Group();
  const pipe = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r * thick, r * thick, d.length(), 8), frame);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true; g.add(m);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const s of [-1, 1]) {
    pipe(v(0, 0, s * gw), v(0, gh + 0.05, s * gw), 0.06);
    pipe(v(0, gh, s * gw), v(gd * 0.55, gh, s * gw), 0.03);
    pipe(v(gd * 0.55, gh, s * gw), v(gd, 0, s * gw), 0.03);
  }
  pipe(v(0, gh, -gw - 0.05), v(0, gh, gw + 0.05), 0.06);
  pipe(v(gd * 0.55, gh, -gw), v(gd * 0.55, gh, gw), 0.03);
  pipe(v(gd, 0.03, -gw), v(gd, 0.03, gw), 0.03);

  const net = canvasTexture(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(0, 0, 64, 64); });
  net.wrapS = net.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshLambertMaterial({ map: net, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: netColor, emissive: netColor, emissiveIntensity: 0.1 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, netU);
    s.vertexShader = 'uniform vec4 uHit; uniform float uNet;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if (uHit.w > 0.004 && position.x * uHit.x > 0.0) {
        float d = distance(position, uHit.xyz);
        float hold = clamp((abs(position.x) - ${halfL.toFixed(1)}) * 2.5, 0.0, 1.0) * clamp(position.y * 3.0, 0.0, 1.0);
        transformed.x += sign(uHit.x) * uHit.w * hold * (exp(-d * d * 0.9) * (0.35 + 0.65 * cos(uNet * 11.0)) + 0.1 * sin(uNet * 16.0 - d * 5.0));
      }`);
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u: number, w: number) => {
    const n = 8, geo = new THREE.PlaneGeometry(1, 1, n, n), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const s = p.getX(i) + 0.5, t = p.getY(i) + 0.5;
      const q = a.clone().lerp(b, s).lerp(d.clone().lerp(c, s), t);
      p.setXYZ(i, q.x, q.y, q.z); uv.setXY(i, s * u / 0.17, t * w / 0.17);
    }
    geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, mat));
  };
  const tx = gd * 0.55;
  quad(v(gd, 0, -gw), v(gd, 0, gw), v(tx, gh, gw), v(tx, gh, -gw), gw * 2, gh);
  quad(v(0, gh, -gw), v(0, gh, gw), v(tx, gh, gw), v(tx, gh, -gw), gw * 2, tx);
  for (const s of [-1, 1]) quad(v(0, 0, s * gw), v(gd, 0, s * gw), v(tx, gh, s * gw), v(0, gh, s * gw), gd, gh);
  g.position.x = side * halfL; g.scale.x = side;
  return g;
}

export interface Crowd { mesh: THREE.InstancedMesh; update(time: number, excite: number): void }

/** Penonton: satu geometri instanced; gerak badan dan angkat tangan dihitung di shader. */
export function buildCrowd(spots: { x: number; y: number; z: number; rot: number }[], palette: string[], seed = 11): Crowd {
  const c = (h: string) => new THREE.Color(h), skin = c('#8f6140'), white = c('#ffffff'), pants = c('#20232b');
  const m = new MeshBuilder();
  for (const s of [-1, 1]) {
    m.loft([{ y: 0.02, rx: 0.05, rz: 0.08 }, { y: 0.45, rx: 0.06, rz: 0.07 }, { y: 0.88, rx: 0.09, rz: 0.1 }].map((r) => ({ ...r, cx: s * 0.09 })), 6, { color: pants });
    m.loft([{ y: 0.86, rx: 0.028, rz: 0.03 }, { y: 1.1, rx: 0.035, rz: 0.035 }].map((r) => ({ ...r, cx: s * 0.255 })), 5, { color: skin, capBottom: true });
    m.loft([{ y: 1.1, rx: 0.05, rz: 0.055 }, { y: 1.38, rx: 0.045, rz: 0.06 }].map((r) => ({ ...r, cx: s * 0.255 })), 5, { color: white, capTop: true });
  }
  m.loft([{ y: 0.84, rx: 0.16, rz: 0.12 }, { y: 1.1, rx: 0.165, rz: 0.12 }, { y: 1.35, rx: 0.2, rz: 0.12 }, { y: 1.45, rx: 0.08, rz: 0.07 }], 8, { color: white, capTop: true });
  m.ellipsoid([0, 1.6, 0.01], [0.085, 0.125, 0.1], skin, undefined, 8, 6);
  m.ellipsoid([0, 1.645, -0.018], [0.094, 0.11, 0.1], c('#15110f'), undefined, 8, 5);
  const geo = m.build(false), r = rnd(seed), n = spots.length;
  const tint = new Float32Array(n * 3), rand = new Float32Array(n * 2), tone = new Float32Array(n);
  const uniforms = { uTime: { value: 0 }, uExcite: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute vec3 aTint; attribute vec2 aRand; attribute float aTone; uniform float uTime; uniform float uExcite;\n' + s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
        if (min(color.r, min(color.g, color.b)) > 0.99) vColor.rgb *= aTint; else if (color.r > 0.15) vColor.rgb *= aTone;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ex = clamp(uExcite * (0.55 + aRand.y * 0.8), 0.0, 1.0);
        if (abs(position.x) > 0.2 && position.y > 0.8) {
          float a = -(0.25 + ex * 2.5) - sin(uTime * 7.0 + aRand.x * 6.3) * 0.3 * ex;
          vec2 q = vec2(transformed.y - 1.36, transformed.z);
          transformed.y = 1.36 + q.x * cos(a) - q.y * sin(a);
          transformed.z = q.x * sin(a) + q.y * cos(a);
        }
        transformed.x += sin(uTime * (1.0 + aRand.y) + aRand.x * 6.3) * 0.03 * transformed.y;
        transformed.y += abs(sin(uTime * (4.5 + aRand.y * 2.0) + aRand.x * 6.3)) * 0.22 * ex;`);
  };
  const mesh = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), mix = rnd(seed + 1);
  mesh.userData.crowd = n;
  // urutan diacak supaya mengurangi jumlah (grafis Low) menipiskan tribun secara merata
  spots.map((s) => [mix(), s] as const).sort((a, b) => a[0] - b[0]).map((q) => q[1]).forEach((s, i) => {
    o.position.set(s.x, s.y, s.z); o.rotation.y = s.rot + (r() - 0.5) * 0.5; o.scale.setScalar(0.9 + r() * 0.16); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    const t = c(palette[(r() * palette.length) | 0]); tint.set([t.r, t.g, t.b], i * 3);
    rand.set([r(), r()], i * 2); tone[i] = 0.7 + r() * 0.8;
  });
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 2));
  geo.setAttribute('aTone', new THREE.InstancedBufferAttribute(tone, 1));
  mesh.frustumCulled = false;
  return { mesh, update(t, e) { uniforms.uTime.value = t; uniforms.uExcite.value = e; } };
}

export function skyDome(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const t = canvasTexture(1024, 512, (g) => draw(g, 1024, 512));
  return new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
}

/** Peta normal tanah yang bisa diulang: butiran beton atau rumput dan pasir yang lebih kasar. */
const grounds = new Map<string, THREE.DataTexture>();
export function groundNormal(rough: boolean) {
  const key = rough ? 'soft' : 'hard', old = grounds.get(key);
  if (old) return old;
  const N = 256, r = rnd(17), h = new Float32Array(N * N), out = new Uint8Array(N * N * 4);
  const blot = (n: number, R: number, amp: number) => { // gundukan kecil yang menyambung di tepi
    for (let i = 0; i < n; i++) {
      const cx = r() * N, cy = r() * N, q = R * (0.4 + r()), a = (r() - 0.5) * amp, m = Math.ceil(q);
      for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) { const d = Math.hypot(x, y) / q; if (d < 1) h[((Math.round(cy) + y + N) % N) * N + ((Math.round(cx) + x + N) % N)] += a * (1 - d * d) ** 2; }
    }
  };
  blot(60, 34, rough ? 1.6 : 0.7); blot(700, 7, rough ? 1.3 : 0.5); blot(5200, 2.2, rough ? 1.1 : 0.9);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = h[j * N + ((i + N - 1) % N)] - h[j * N + ((i + 1) % N)], dy = h[((j + N - 1) % N) * N + i] - h[((j + 1) % N) * N + i], l = 1 / Math.hypot(dx, dy, 1), o = (j * N + i) * 4;
    out[o] = (dx * l * 0.5 + 0.5) * 255; out[o + 1] = (dy * l * 0.5 + 0.5) * 255; out[o + 2] = (l * 0.5 + 0.5) * 255; out[o + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 6);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  grounds.set(key, t); return t;
}

/** Halo lampu: sprite aditif, jadi berpendar di semua tingkat grafis tanpa pasca-render. */
export function halo(size: number, color = '#ffb866', opacity = 0.55) {
  const map = canvasTexture(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.18, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size); return s;
}

/** Bayangan pojok di kaki tembok: gradasi gelap di atas tanah, pengganti AO di semua tingkat grafis. */
export function wallShade(w: number, d: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: 'varying float k; void main(){ k = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(0.03, 0.02, 0.05, 0.55 * k * k); }',
  }));
  m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.position.y = 0.006; m.renderOrder = 1; return m;
}

export interface StadiumScene {
  group: THREE.Group;
  background: string;
  fog: THREE.Fog;
  sun: THREE.DirectionalLight;
  /** lapangan terlalu luas untuk satu peta bayangan: bayangan mengikuti bola */
  follow?: boolean;
  /** ubah cahaya menurut waktu, 0 siang sampai 1 magrib */
  day?: (k: number) => void;
  update(time: number, excite: number): void;
  dispose(): void;
}
export function disposeTree(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if ((o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.Light).isLight) (o as THREE.InstancedMesh).dispose();
    m.geometry?.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    mats.forEach((k) => { for (const v of Object.values(k)) if (v instanceof THREE.Texture && ![...grounds.values()].includes(v as THREE.DataTexture)) v.dispose(); k.dispose(); });
  });
}

/** Gabungkan mesh diam yang bahannya setara (warna polos sama atau material sama) jadi satu draw call. */
export function mergeStatic(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const sets = new Map<string, THREE.Mesh[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.live || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return;
    const k = m.material as THREE.MeshLambertMaterial;
    const plain = k.type === 'MeshLambertMaterial' && !k.map && !k.transparent;
    const key = `${plain ? `${k.color.getHexString()}${k.vertexColors}${k.side}` : k.uuid}|${m.castShadow}|${m.receiveShadow}`;
    const l = sets.get(key); if (l) l.push(m); else sets.set(key, [m]);
  });
  sets.forEach((l) => {
    if (l.length < 2) return;
    const geos = l.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.clearGroups(); g.applyMatrix4(m.matrixWorld);
      if (m.matrixWorld.determinant() < 0) { // gawang yang dicerminkan: balik arah segitiga
        for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) {
          const v = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, v);
        }
      }
      return g;
    });
    const out = new THREE.Mesh(mergeGeometries(geos), l[0].material);
    out.castShadow = l[0].castShadow; out.receiveShadow = l[0].receiveShadow;
    geos.forEach((g) => g.dispose());
    l.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); if (m.material !== out.material) (m.material as THREE.Material).dispose(); });
    root.add(out);
  });
}
