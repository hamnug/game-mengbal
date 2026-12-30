import * as THREE from 'three';
import { canvasTexture } from '../Player/textures';
import { MeshBuilder } from '../Player/meshBuilder';
import { Arena, bambooMat, C, drift, hills, kites, house, lam, leafMat, palmGeo, treeGeo, tuftGeo, type Spot } from './props';
import { speckle, sprayText } from './kit';

function buffaloGeo() {
  const m = new MeshBuilder(), c = C('#4b464a'), d = C('#37333a'), horn = C('#cfc4a8');
  m.ellipsoid([0, 1.0, 0], [0.45, 0.5, 0.95], c, undefined, 10, 8); m.ellipsoid([0, 1.2, 0.5], [0.36, 0.4, 0.5], c, undefined, 8, 6);
  m.ellipsoid([0, 1.05, 1.25], [0.2, 0.24, 0.36], d, undefined, 8, 6); m.ellipsoid([0, 0.92, 1.52], [0.15, 0.14, 0.14], C('#6b6064'), undefined, 6, 5);
  for (const x of [-1, 1]) {
    for (const z of [-0.6, 0.55]) m.loft([{ y: 0, rx: 0.1, rz: 0.11 }, { y: 0.4, rx: 0.08, rz: 0.09 }, { y: 0.9, rx: 0.15, rz: 0.17 }].map((q) => ({ ...q, cx: x * 0.25, cz: z })), 6, { color: d });
    m.grid(5, 6, (u, v) => { const t = v * 1.9, R = 0.055 * (1 - v * 0.85), a = u * 6.283; return { p: new THREE.Vector3(x * (0.13 + Math.sin(t) * 0.42 + Math.cos(a) * R), 1.2 + (1 - Math.cos(t)) * 0.26 + Math.sin(a) * R, 1.12 - v * 0.22), c: horn }; }, x > 0);
    m.ellipsoid([x * 0.27, 1.1, 1.1], [0.12, 0.05, 0.07], c, undefined, 6, 4);
  }
  return m.build(false);
}

/** Sawah yang sudah dipanen, siang terik. */
export function buildPesawahan() {
  const a = new Arena(83), r = a.r;
  a.sky([[0, '#2f7fd0'], [0.55, '#76b6ea'], [1, '#dff0f6']], (c, w, h, q) => {
    for (let i = 0; i < 16; i++) { const x = q() * w, y = h * (0.12 + q() * 0.28), s = 14 + q() * 26; for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(255,255,255,${0.2 + q() * 0.3})`; c.beginPath(); c.ellipse(x + (k - 4) * s * 0.7, y - Math.sin((k / 8) * Math.PI) * s * 0.5, s * (0.6 + q() * 0.5), s * 0.42, 0, 0, 7); c.fill(); } }
    c.fillStyle = '#7fa6bf'; c.beginPath(); c.moveTo(w * 0.55, h); c.lineTo(w * 0.55, h * 0.5); c.quadraticCurveTo(w * 0.72, h * 0.47, w * 0.775, h * 0.33); c.lineTo(w * 0.795, h * 0.335); c.quadraticCurveTo(w * 0.84, h * 0.47, w, h * 0.5); c.lineTo(w, h); c.fill();
  });
  // petak sawah: lumpur berair dan pematang
  a.ground('#ffffff', canvasTexture(256, 256, (g) => {
    g.fillStyle = '#6f8f3c'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) for (let k = 0; k < 26; k++) { g.fillStyle = (i + k) % 3 ? '#86ad45' : '#5c8232'; g.fillRect(14 + i * 9, 14 + k * 9, 5, 5); }
    g.fillStyle = '#7d6a40'; g.fillRect(0, 0, 256, 9); g.fillRect(0, 0, 9, 256); g.fillStyle = '#8fa552'; g.fillRect(0, 7, 256, 3); g.fillRect(7, 0, 3, 256);
    speckle(g, 256, 256, 900, 0.12);
  }), 18);
  a.court({
    base: '#9c7f52', blots: [['96,70,38', 0.32], ['190,164,108', 0.28], ['120,132,66', 0.22]], line: '#f4efdd', lineA: 0.75, wear: '140,112,68',
    under: (g) => { // tunggul jerami berbaris
      for (let y = 14; y < 922; y += 17) for (let x = 10; x < 1536; x += 15) if (r() < 0.5) { g.fillStyle = `rgba(${200 + r() * 35},${172 + r() * 30},${92 + r() * 30},${0.25 + r() * 0.45})`; g.fillRect(x + r() * 6, y + r() * 5, 2 + r() * 3, 5 + r() * 5); }
    },
    over: (g) => { g.strokeStyle = 'rgba(66,46,24,.4)'; for (let i = 0; i < 34; i++) { let x = r() * 1536, y = r() * 922, t = r() * 6; g.lineWidth = 1 + r() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { t += (r() - 0.5) * 1.7; x += Math.cos(t) * 13; y += Math.sin(t) * 13; g.lineTo(x, y); } g.stroke(); } },
  });
  const bamboo = bambooMat('#b9bf62');
  a.walls({ // gedek: anyaman bambu
    draw: (g, w, h, len) => {
      const s = (w / len) * 0.13;
      for (let y = 0, j = 0; y < h; y += s, j++) for (let x = 0, i = 0; x < w; x += s, i++) { const o = (i + j) % 4 < 2; g.fillStyle = o ? '#d8bd7a' : '#b08f4c'; g.fillRect(x, y, s, s); g.fillStyle = 'rgba(60,40,10,.35)'; if (o) g.fillRect(x, y + s - 1.5, s, 1.5); else g.fillRect(x + s - 1.5, y, 1.5, s); }
      g.fillStyle = '#7a8a3a'; g.fillRect(0, 0, w, 9);
      if (len > 12) ([['PANEN GOL', 0.17, '#c23b22'], ['SAWAH MANG KARTA', 0.5, '#1f5a2c'], ['HAYU TANDING', 0.83, '#24508a']] as [string, number, string][]).forEach(([t, x, c]) => sprayText(g, t, x * w, h * 0.54, 66, c, '#fbf3d8', 0, 'rgba(0,0,0,.25)'));
    }, cap: '#8f9a48', post: bamboo, postR: 0.075, net: '#f2efe0',
  });
  a.goals(bamboo, 1.25);
  a.stands(lam('#a78a55'), 2, 0.55, ['#e0562c', '#f7f3e4', '#2b6fb0', '#e6b93a', '#3b8a53', '#b23a5a', '#6c5a48', '#7fb0c8']);

  // padi yang belum dipanen, bergoyang bersama-sama
  const rice: Spot[] = [];
  for (let i = 0; i < 620; i++) { const back = i % 5 < 3, x = back ? (r() - 0.5) * 72 : (r() < 0.5 ? -1 : 1) * (18.6 + r() * 15), z = back ? -15.2 - Math.round(r() * 12) * 0.95 : (r() - 0.5) * 28; rice.push({ x, z, s: 0.85 + r() * 0.5, rot: r() * 6 }); }
  const mat = leafMat(), sway = { value: 0 };
  mat.onBeforeCompile = (s) => { s.uniforms.uT = sway; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(uT * 1.7 + instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.3) * 0.13 * position.y * position.y;'); };
  a.scatter(tuftGeo(7, 0.95, 0.07, 0.36, '#5b8a2e', '#d9c04e'), mat, rice); a.onTick((t) => { sway.value = t; });

  a.scatter(palmGeo(4), leafMat(), [[-24, -21, 1], [-21.5, -23, 1.2], [25, -20, 1.15], [30, -25, 1], [-31, -13, 1.1], [31, -6, 1]].map(([x, z, s], i) => ({ x, z, s, rot: i * 1.9 })));
  a.scatter(treeGeo('#6fa23e', '#3d7030', 8), leafMat(), Array.from({ length: 26 }, () => { const t = Math.PI + (r() - 0.5) * 3.8, d = 36 + r() * 12; return { x: Math.sin(t) * d * 1.15, z: Math.cos(t) * d, s: 1.1 + r() * 0.8, rot: r() * 6 }; }));
  hills(a, { r0: 56, r1: 96, h: 9, low: '#76a04a', high: '#5f8f6a', seed: 2 });
  const saung = house({ w: 4.2, d: 3.2, h: 1.9, wall: '#c9a968', roof: '#a98a4c', trim: '#6b4a2c', stilts: 0.9, open: true, thatch: true }); saung.rotation.y = 0.2; a.add(saung, 14.8, 0, -16.2);
  a.people([{ x: 14.2, y: 0.97, z: -15.8 }, { x: 15.4, y: 0.97, z: -15.9 }]);
  a.scatter(buffaloGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), [{ x: -17.6, z: -14.5, rot: 0.7, s: 1.15 }, { x: -20.5, z: -13, rot: 1.4, s: 1 }, { x: 20, z: -11, rot: -1.1, s: 1.1 }], true);
  // orang-orangan sawah
  for (const [x, z, col] of [[-9, -18.5, '#c23b22'], [5.5, -20, '#24508a']] as [number, number, string][]) {
    const m = new MeshBuilder(), straw = C('#d8bd6a');
    m.loft([{ y: 0, rx: 0.05, rz: 0.05 }, { y: 1.2, rx: 0.05, rz: 0.05 }], 5, { color: C('#6b4a2c') }); m.loft([{ y: 1.0, rx: 0.34, rz: 0.2 }, { y: 1.7, rx: 0.2, rz: 0.14 }], 8, { color: C(col) });
    m.loft([{ y: -0.95, rx: 0.07, rz: 0.07, color: straw }, { y: -0.7, rx: 0.1, rz: 0.1 }, { y: 0.7, rx: 0.1, rz: 0.1 }, { y: 0.95, rx: 0.07, rz: 0.07, color: straw }], 7, { color: C(col), xf: new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 1.6, 0) });
    m.ellipsoid([0, 1.9, 0], [0.16, 0.18, 0.16], straw); m.loft([{ y: 1.97, rx: 0.42, rz: 0.42 }, { y: 2.3, rx: 0.02, rz: 0.02 }], 10, { color: C('#b8954a') });
    a.add(new THREE.Mesh(m.build(false), leafMat()), x, 0, z);
  }
  drift(a, { n: 70, color: '#fff3c0', size: 0.12, fall: -0.12, sway: 1.4, top: 6 });
  kites(a, [[-12, 17, -38, '#e2503a', '#ffffff'], [14, 20, -44, '#ffd23f', '#2f6fae']]);
  a.light({ sun: '#fff3d6', power: 3.2, from: [-7, 20, 7], sky: '#cfe6f7', earth: '#93854e', fill: 1.9 });
  return a.done(new THREE.Fog('#c9e2ea', 45, 150));
}
