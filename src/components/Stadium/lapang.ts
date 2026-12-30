import * as THREE from 'three';
import { LAPANG } from '@/game/constants';
import { canvasTexture } from '../Player/textures';
import { MeshBuilder } from '../Player/meshBuilder';
import { Arena, bunting, C, drift, hills, house, kites, lam, leafMat, palmGeo, treeGeo, tuftGeo, type Spot } from './props';
import { buildGoal, rnd, speckle, sprayText } from './kit';

const { halfL: L, halfW: W, goalHalfW: GW } = LAPANG;
/** tanah merah meluas melewati garis sebelum menjadi rumput */
const MX = 6, MZ = 5.5, HX = L + MX, HZ = W + MZ;
const GRASS = '#5a8a30';

/** Petak rumput yang tumbuh di lapangan: x, z, jari-jari. Dipakai tekstur dan rumpun 3D. */
const patches = (() => {
  const r = rnd(77), l: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) { const s = r() < 0.5 ? -1 : 1; l.push([(r() - 0.5) * 2 * HX, s * (W * (0.62 + r() * 0.5)), 0.7 + r() * 1.7]); }
  for (let i = 0; i < 16; i++) { const s = r() < 0.5 ? -1 : 1; l.push([s * (L * (0.6 + r() * 0.5)), (r() - 0.5) * 2 * W, 0.6 + r() * 1.5]); }
  for (let i = 0; i < 9; i++) l.push([(r() - 0.5) * 1.5 * L, (r() - 0.5) * 1.3 * W, 0.3 + r() * 0.7]);
  return l;
})();

function dirt() {
  const w = 2048, h = Math.round((w * HZ) / HX), S = w / (2 * HX), X = (x: number) => (x + HX) * S, Y = (z: number) => (z + HZ) * S;
  return canvasTexture(w, h, (g) => {
    const r = rnd(31);
    g.fillStyle = '#93593a'; g.fillRect(0, 0, w, h);
    const blot = (n: number, rgb: string, a: number, min: number, max: number) => {
      for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, R = (min + r() * (max - min)) * S, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    };
    blot(70, '176,116,78', 0.36, 1.5, 5.5); blot(60, '104,58,36', 0.32, 1, 4.5); blot(24, '196,146,104', 0.26, 0.8, 2.4);
    // jalur yang paling sering diinjak lebih pucat
    for (const [x, z, R] of [[0, 0, 6], [-L + 4, 0, 5], [L - 4, 0, 5]]) { const q = g.createRadialGradient(X(x), Y(z), 0, X(x), Y(z), R * S); q.addColorStop(0, 'rgba(206,132,82,.42)'); q.addColorStop(1, 'rgba(206,132,82,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    // garis kapur, dengan tepi tidak rapi
    g.strokeStyle = g.fillStyle = '#fbefdc'; g.lineWidth = 0.13 * S; g.globalAlpha = 0.9;
    const box = (x: number, z: number, bw: number, bh: number) => g.strokeRect(X(x), Y(z), bw * S, bh * S);
    box(-L, -W, 2 * L, 2 * W); box(-L, -7, 7.5, 14); box(L - 7.5, -7, 7.5, 14);
    g.beginPath(); g.moveTo(X(0), Y(-W)); g.lineTo(X(0), Y(W)); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 4.6 * S, 0, 7); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 0.16 * S, 0, 7); g.fill();
    for (const s of [-1, 1]) {
      g.beginPath(); g.arc(X(s * (L - 5.5)), Y(0), 0.14 * S, 0, 7); g.fill();
      for (const k of [-1, 1]) { g.beginPath(); g.arc(X(s * L), Y(k * W), 0.8 * S, 0, 7); g.save(); g.clip(); g.beginPath(); g.arc(X(s * L), Y(k * W), 0.72 * S, s > 0 ? Math.PI * (k > 0 ? 1 : 0.5) : Math.PI * (k > 0 ? 1.5 : 0), s > 0 ? Math.PI * (k > 0 ? 1.5 : 1) : Math.PI * (k > 0 ? 2 : 0.5)); g.stroke(); g.restore(); }
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${134 + r() * 30},${82 + r() * 24},${52 + r() * 18},${r() * 0.7})`; g.fillRect(r() * w, r() * h, 1 + r() * 6, 1 + r() * 3); }
    // rumput: ribuan helai pendek, rapat di tengah petak
    const tones = ['#4e7f2c', '#6a9c39', '#82b046', '#3f6d27', '#9abb52'];
    const turf = (x: number, z: number, R: number, dens: number) => {
      const n = R * R * dens;
      for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * R * (0.75 + 0.35 * Math.sin(a * 3 + x) * Math.sin(a * 5 + z)); g.strokeStyle = tones[(r() * 5) | 0]; g.lineWidth = 1.2 + r() * 1.6; const px = X(x + Math.sin(a) * d), py = Y(z + Math.cos(a) * d); g.beginPath(); g.moveTo(px, py); g.lineTo(px + (r() - 0.5) * 6, py - 3 - r() * 6); g.stroke(); }
    };
    patches.forEach(([x, z, R]) => turf(x, z, R, 210));
    // tepi lapangan larut ke rumput di sekelilingnya
    for (let i = 0; i < 760; i++) {
      const side = r() < 0.58, k = Math.pow(r(), 1.9) * 2.9, s = r() < 0.5 ? -1 : 1, x = side ? (r() - 0.5) * 2 * HX : s * (HX - k), z = side ? s * (HZ - k) : (r() - 0.5) * 2 * HZ;
      if (k < 1.5) { const R = 0.9 * S, q = g.createRadialGradient(X(x), Y(z), 0, X(x), Y(z), R); q.addColorStop(0, 'rgba(84,130,46,.55)'); q.addColorStop(1, 'rgba(84,130,46,0)'); g.fillStyle = q; g.fillRect(X(x) - R, Y(z) - R, 2 * R, 2 * R); }
      turf(x, z, 0.35 + r() * 0.65, 120);
    }
    g.globalAlpha = 1; g.strokeStyle = GRASS; g.lineWidth = 0.7 * S; g.strokeRect(0, 0, w, h);
    speckle(g, w, h, 15000, 0.1, 9);
  });
}

/** Warung kayu dengan terpal bergaris dan jajanan bergantung. */
function warung(a: Arena, x: number, z: number, rot: number, name: string, stripe: string) {
  const g = new THREE.Group(), wood = lam('#8a5a34'), put = (m: THREE.Mesh, px: number, py: number, pz: number) => { m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
  put(new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.5, 0.12), wood), 0, 1.25, -1.2); put(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.95, 0.5), wood), 0, 0.48, 0.8);
  for (const s of [-2.25, 2.25]) put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 2.1), wood), s, 1.3, -0.1);
  put(new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.4), new THREE.MeshLambertMaterial({ map: canvasTexture(256, 84, (c) => { c.fillStyle = '#5b3a22'; c.fillRect(0, 0, 256, 84); const q = rnd(4); for (let i = 0; i < 84; i++) { c.fillStyle = `hsl(${q() * 360},72%,56%)`; c.fillRect((i % 28) * 9.1 + 1, 6 + ((i / 28) | 0) * 27, 7, 18); } }) })), 0, 1.75, -1.1);
  const awn = put(new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.1), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvasTexture(256, 32, (c) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#fff4de' : stripe; c.fillRect(i * 21.4, 0, 21.4, 32); } }) })), 0, 2.75, 1.0); awn.rotation.x = -1.2;
  put(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.7), new THREE.MeshLambertMaterial({ map: canvasTexture(384, 74, (c) => { c.fillStyle = '#fff4de'; c.fillRect(0, 0, 384, 74); sprayText(c, name, 192, 39, 40, stripe, '#fff4de', 0, 'rgba(0,0,0,0)'); }) })), 0, 3.4, 0.4);
  g.rotation.y = rot; a.add(g, x, 0, z);
}

/** Lapang tarkam di tepi kebun: tanah merah terbuka, kampung dan pohon kelapa mengelilinginya. */
export function buildLapang() {
  const a = new Arena(141), r = a.r;
  a.sky([[0, '#1764c8'], [0.6, '#3f97e6'], [1, '#aed9f4']], (c, w, h, q) => {
    for (let i = 0; i < 16; i++) { const x = q() * w, y = h * (0.12 + q() * 0.26), s = 12 + q() * 26; for (let k = 0; k < 8; k++) { c.fillStyle = `rgba(255,255,255,${0.22 + q() * 0.3})`; c.beginPath(); c.ellipse(x + (k - 3.5) * s * 0.75, y - Math.sin((k / 7) * 3.14) * s * 0.65, s, s * 0.5, 0, 0, 7); c.fill(); } }
  });
  a.ground(GRASS, canvasTexture(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + r() * 60},${80 + r() * 60},20,${r() * 0.3})`; g.fillRect(r() * 128, r() * 128, 1.5, 3 + r() * 5); } }), 40);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(2 * HX, 2 * HZ), new THREE.MeshLambertMaterial({ map: dirt() }));
  field.rotation.x = -Math.PI / 2; field.receiveShadow = true; field.userData.turf = true; a.g.add(field);

  const pipe = lam('#ece6da');
  for (const s of [1, -1] as const) a.g.add(buildGoal(s, pipe, 1.15, '#f2f2ea', LAPANG));
  // bendera pojok
  const cloth = new MeshBuilder();
  for (const x of [-L, L]) for (const z of [-W, W]) {
    a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6), lam('#d8b45a')), x, 0.75, z);
    cloth.grid(3, 2, (u, v) => ({ p: new THREE.Vector3(x + u * 0.46, 1.48 - v * 0.32 * (1 - u * 0.5), z + Math.sin(u * 4) * 0.05), c: C('#e0402c') }));
  }

  // rumpun rumput
  const tufts: Spot[] = [];
  for (const [x, z, R] of patches) for (let i = 0; i < 2 + R * 3; i++) { const t = r() * 6.28, d = Math.sqrt(r()) * R * 0.9; tufts.push({ x: x + Math.sin(t) * d, z: z + Math.cos(t) * d, s: 0.35 + r() * 0.5, rot: r() * 6 }); }
  for (let i = 0; i < 170; i++) { const s = r() < 0.5 ? -1 : 1; tufts.push(r() < 0.6 ? { x: (r() - 0.5) * 2.3 * HX, z: s * (HZ - 1.5 + r() * 4), s: 0.7 + r() * 0.9, rot: r() * 6 } : { x: s * (HX - 1.5 + r() * 4), z: (r() - 0.5) * 2 * HZ, s: 0.7 + r() * 0.9, rot: r() * 6 }); }
  a.scatter(tuftGeo(6, 0.42, 0.09, 0.3, '#4a7a28', '#9ac04c'), leafMat(), tufts.filter((t) => Math.abs(t.x) < L - 2 || Math.abs(t.z) > GW + 1));

  // rumah genteng merah
  const walls = ['#e9e2cf', '#b8d0cb', '#f0d2a8', '#c5d3e2'], roofs = ['#d0562f', '#c24a2a', '#d9693a'], trims = ['#2f6a5a', '#7a4524', '#2a5a9a'];
  ([[-24, -27.5, 0.08], [-12.5, -28.5, -0.04], [4, -29.5, 0.02], [25, -28, -0.1], [-39, -15, 1.3], [-40.5, 3, 1.55], [40, -13, -1.35], [41, 5, -1.6]] as [number, number, number][]).forEach(([x, z, rot], i) => {
    const m = house({ w: 7.4 + (i % 3) * 0.6, d: 5.4, h: 2.8 + (i % 2) * 0.3, wall: walls[i % 4], roof: roofs[i % 3], trim: trims[i % 3] }); m.rotation.y = rot; a.add(m, x, 0, z);
  });
  warung(a, 14.6, -24.6, -0.05, 'WARUNG MANG EDI', '#d8392c'); warung(a, -3.6, -24.8, 0.04, 'ES CENDOL', '#2f8f5b');

  // kebun kelapa, pisang, dan pohon rindang
  const palms: Spot[] = [], trees: Spot[] = [], bananas: Spot[] = [], bush: Spot[] = [];
  for (let i = 0; i < 54; i++) { const x = -56 + i * 2.1 + r() * 1.6; palms.push({ x, z: -33 - r() * 11, s: 1.15 + r() * 0.75, rot: r() * 6 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) palms.push({ x: s * (36 + r() * 15), z: -26 + i * 2.7 + r() * 2, s: 1 + r() * 0.7, rot: r() * 6 });
  palms.push({ x: -18, z: -24.5, s: 1.05, rot: 1 }, { x: 20.5, z: -25.5, s: 1.2, rot: 4 }, { x: 33.6, z: -19, s: 1.1, rot: 2 }, { x: -33.5, z: -20.5, s: 1.15, rot: 5 }, { x: -34, z: 9, s: 1, rot: 2.8 });
  for (let i = 0; i < 30; i++) trees.push({ x: -58 + i * 4 + r() * 2, z: -40 - r() * 12, s: 1.5 + r() * 0.9, rot: r() * 6 });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) trees.push({ x: s * (47 + r() * 12), z: -28 + i * 6, s: 1.4 + r() * 0.7, rot: r() * 6 });
  for (let i = 0; i < 46; i++) { const back = i < 26, s = i % 2 ? 1 : -1; bananas.push(back ? { x: -34 + i * 2.7 + r(), z: -31 - r() * 2.5, s: 0.8 + r() * 0.5, rot: r() * 6 } : { x: s * (34.5 + r() * 3), z: -20 + (i - 26) * 2.1, s: 0.75 + r() * 0.45, rot: r() * 6 }); }
  for (let i = 0; i < 90; i++) { const back = i < 46, s = i % 2 ? 1 : -1; bush.push(back ? { x: -36 + i * 1.6 + r(), z: -30.5 - r() * 2, s: 1 + r(), rot: r() * 6 } : { x: s * (33.4 + r() * 2.4), z: -24 + (i - 46) * 1.1, s: 1 + r(), rot: r() * 6 }); }
  const close = (p: Spot) => p.z > -27 && Math.abs(p.x) < 40;
  a.scatter(palmGeo(4), leafMat(), palms.filter(close), true); a.scatter(palmGeo(4, true), leafMat(), palms.filter((p) => !close(p)));
  a.scatter(treeGeo('#5d9a38', '#26602a', 8, true), leafMat(), trees);
  a.scatter(tuftGeo(8, 3.1, 0.8, 1.15, '#3f8030', '#9ccb52'), leafMat(), bananas); a.scatter(tuftGeo(10, 1.1, 0.34, 0.8, '#3b7429', '#86b444'), leafMat(), bush);
  hills(a, { r0: 74, r1: 108, h: 17, low: '#5f9a4a', high: '#7fa9a0', seed: 5, z: (t) => (Math.cos(t) < 0 ? 1.25 : 0.5) });

  // bangku bambu dan penonton di dua sisi lapangan
  const bench = lam('#b98f4e'), kin: { x: number; y?: number; z: number; rot?: number }[] = [];
  for (const x of [-20, -10.5, 7.5, 20]) { const b = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.1, 0.5), bench); b.castShadow = true; a.add(b, x, 0.46, -W - 4.6); for (const k of [-2.3, 0, 2.3]) a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.46, 6), bench), x + k, 0.23, -W - 4.6); }
  for (let x = -24; x < 25; x += 0.85) if (r() < 0.6) kin.push({ x: x + r() * 0.4, z: -W - 3.6 - r() * 0.5, rot: (r() - 0.5) * 0.4 }); else if (r() < 0.55) kin.push({ x, z: -W - 5.4 - r() * 1.4, rot: 0 });
  for (const s of [-1, 1]) for (let z = -13; z < 13; z += 1.15) if (Math.abs(z) > 4 && r() < 0.55) kin.push({ x: s * (L + 4 + r() * 1.4), z, rot: -s * Math.PI / 2 });
  a.people(kin, ['#e0402c', '#fff4de', '#ffc22e', '#2a63b8', '#2f8f5b', '#7a4fb0', '#f08a3c', '#57b0c8', '#ef7fa8', '#3a3a40']);

  // tiang listrik, kabel, dan untaian bendera
  const pole = lam('#6d5236'), wire = new THREE.LineBasicMaterial({ color: '#3a322c' }), px = [-34, -17, 0.5, 18, 35];
  px.forEach((x, i) => {
    a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 7), pole), x, 3.8, -22.6); a.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), pole), x, 7.1, -22.6);
    if (i) for (const k of [-0.6, 0.6]) a.g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(new THREE.Vector3(px[i - 1] + k, 7.15, -22.6), new THREE.Vector3((px[i - 1] + x) / 2 + k, 6, -22.6), new THREE.Vector3(x + k, 7.15, -22.6)).getPoints(14)), wire));
  });
  const flags = ['#e0402c', '#fff4de', '#ffc22e', '#2a63b8', '#2f8f5b'];
  for (let i = 1; i < px.length; i++) bunting(a, [px[i - 1], 5.2, -22.5], [px[i], 5.2, -22.5], flags, 1.3);
  // jemuran di samping rumah
  for (let i = 0; i < 8; i++) cloth.grid(3, 3, (u, v) => ({ p: new THREE.Vector3(-20.4 + i * 0.66 + u * 0.52, 1.95 - v * (0.62 + (i % 3) * 0.14), -23.6 + Math.sin(u * 6 + i) * 0.04 * v), c: C(flags[i % 5]) }));
  for (const x of [-20.8, -14.9]) a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 5), pole), x, 1.05, -23.6);
  a.g.add(new THREE.Mesh(cloth.build(false), leafMat()));

  drift(a, { n: 70, color: '#ffe2b0', size: 0.12, fall: -0.08, sway: 1.4, top: 6 });
  kites(a, [[-20, 21, -46, '#e0402c', '#fff4de'], [9, 25, -52, '#2a63b8', '#ffc22e'], [28, 20, -44, '#2f8f5b', '#ef7fa8']]);
  a.light({ sun: '#ffedc4', power: 3.3, from: [-13, 18, 10], sky: '#cfe6fa', earth: '#b0703c', fill: 1.75, rim: ['#ffd9a0', 0.7, [10, 8, -14]] });
  // siang -> sore -> magrib
  const fog = new THREE.Fog('#cfe6ee', 62, 190), sun = a.sun, dome = a.dome.material as THREE.MeshBasicMaterial;
  const cam = sun.shadow.camera; cam.left = -24; cam.right = 24; cam.top = 19; cam.bottom = -19; cam.far = 70;
  const keys = [
    { sun: C('#ffedc4'), p: 3.1, from: [-11, 19, 9], sky: C('#cfe6fa'), earth: C('#a07050'), h: 1.7, dome: C('#ffffff'), fog: C('#c4e2f0') },
    { sun: C('#ffb45e'), p: 3.2, from: [-19, 11.5, 7], sky: C('#ffe0bc'), earth: C('#94604a'), h: 1.45, dome: C('#ffd2a4'), fog: C('#f2cfa2') },
    { sun: C('#ff7a4a'), p: 2.3, from: [-23, 7.6, 5], sky: C('#c9a6e6'), earth: C('#84485a'), h: 1.5, dome: C('#c983b8'), fog: C('#c78aa6') },
  ];
  sun.userData.from = new THREE.Vector3(-11, 19, 9);
  const day = (k: number) => {
    const i = k < 0.5 ? 0 : 1, t = k * 2 - i, A = keys[i], B = keys[i + 1];
    sun.color.lerpColors(A.sun, B.sun, t); sun.intensity = A.p + (B.p - A.p) * t;
    (sun.userData.from as THREE.Vector3).set(A.from[0] + (B.from[0] - A.from[0]) * t, A.from[1] + (B.from[1] - A.from[1]) * t, A.from[2] + (B.from[2] - A.from[2]) * t);
    a.hemi.color.lerpColors(A.sky, B.sky, t); a.hemi.groundColor.lerpColors(A.earth, B.earth, t); a.hemi.intensity = A.h + (B.h - A.h) * t;
    dome.color.lerpColors(A.dome, B.dome, t); fog.color.lerpColors(A.fog, B.fog, t);
  };
  return { ...a.done(fog), follow: true, day };
}
