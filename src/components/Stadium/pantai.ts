import * as THREE from 'three';
import { canvasTexture } from '../Player/textures';
import { MeshBuilder } from '../Player/meshBuilder';
import { Arena, C, drift, hills, kites, house, lam, leafMat, palmGeo, planks, tuftGeo } from './props';
import { speckle, sprayText } from './kit';

/** Perahu nelayan bercadik. */
function boat(color: string, trim: string) {
  const m = new MeshBuilder(), xf = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const hull = [[-2.6, 0.05, -0.75], [-2.0, 0.28, -0.35], [-1, 0.46, -0.12], [0.4, 0.5, -0.08], [1.6, 0.36, -0.25], [2.7, 0.04, -0.95]];
  m.loft(hull.map(([y, rx, cz]) => ({ y, rx, rz: 0.1 + rx * 0.62, cz: cz - 0.2, color: C(color) })), 10, { xf });
  m.loft(hull.map(([y, rx, cz]) => ({ y, rx: rx * 0.8, rz: 0.05, cz: cz - 0.35 - rx * 0.42, color: C(trim) })), 8, { xf });
  for (const s of [-1, 1]) m.loft([{ y: -1.7, rx: 0.05, rz: 0.05 }, { y: 1.7, rx: 0.05, rz: 0.05 }].map((q) => ({ ...q, cx: s * 1.5, cz: -0.1 })), 6, { xf, color: C('#e8dcb8') });
  for (const z of [-0.8, 0.8]) m.loft([{ y: -1.55, rx: 0.035, rz: 0.035 }, { y: 1.55, rx: 0.035, rz: 0.035 }], 5, { color: C('#c9b27c'), xf: new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 0.62, z) });
  m.loft([{ y: 0.4, rx: 0.04, rz: 0.04 }, { y: 2.6, rx: 0.03, rz: 0.03 }], 5, { color: C('#7a5a38') });
  return new THREE.Mesh(m.build(false), leafMat());
}

export function buildPantai() {
  const a = new Arena(97), r = a.r;
  a.sky([[0, '#1583cf'], [0.5, '#5cc0ea'], [0.92, '#d2f2f2'], [1, '#fdf6df']], (c, w, h, q) => {
    for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + q() * 0.35})`; c.beginPath(); c.ellipse(q() * w, h * (0.16 + q() * 0.28), 30 + q() * 90, 3 + q() * 9, 0, 0, 7); c.fill(); }
    c.fillStyle = '#5f93a6'; for (const [x, s] of [[0.66, 60], [0.84, 95]]) { c.beginPath(); c.ellipse(w * x, h * 0.505, s, s * 0.24, 0, Math.PI, 0); c.fill(); }
  });
  a.ground('#ecd6a2', canvasTexture(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 900, 0.14); }), 40);
  a.court({
    base: '#e3c78c', blots: [['190,150,90', 0.28], ['255,240,200', 0.32]], line: '#2f6fae', lineA: 0.8, wear: '232,205,150',
    under: (g) => { g.lineWidth = 3; for (let i = 0; i < 70; i++) { const x = r() * 1536, y = r() * 922; g.strokeStyle = `rgba(${r() > 0.5 ? '255,245,215' : '176,136,80'},.3)`; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 40, y - 12, x + 80, y + 12, x + 130 + r() * 60, y); g.stroke(); } },
    over: (g) => { for (let i = 0; i < 420; i++) { const x = r() * 1536, y = r() * 922; g.fillStyle = 'rgba(150,110,60,.35)'; g.beginPath(); g.ellipse(x, y, 6, 3.4, r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,248,220,.4)'; g.beginPath(); g.ellipse(x + 2, y + 3, 6, 1.6, 0, 0, 7); g.fill(); } },
  });
  const logs = lam('#cdb48a');
  a.walls({
    draw: (g, w, h, len, q) => { planks(g, w, h, len, q, ['#2fa7a0', '#f3e9cf', '#ff8a5c', '#f3e9cf', '#3f86c4', '#f7cf5a'], 0.42); if (len > 12) ([['OMBAK', 0.2], ['MENGBAL', 0.5], ['BASISIR', 0.8]] as [string, number][]).forEach(([t, x]) => sprayText(g, t, x * w, h * 0.5, 88, '#ffffff', '#123c5a')); },
    cap: '#d9c294', post: logs, postR: 0.07, net: '#f4f7f7',
  });
  a.goals(lam('#fbfbf6'), 1, '#1f4f9a');
  a.stands(lam('#b99565'), 2, 0.48, ['#ff6a4a', '#ffffff', '#19a0a0', '#ffd23f', '#ff8fb0', '#2f6fae', '#7ed0b0', '#f29a3a'], false);

  // laut: tekstur bergeser, garis buih maju mundur
  const tex = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#2aa5bd'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) { g.strokeStyle = r() > 0.45 ? `rgba(200,250,250,${r() * 0.45})` : `rgba(10,90,140,${r() * 0.4})`; g.lineWidth = 1 + r() * 2.5; const x = r() * 256, y = r() * 256, l = 10 + r() * 34; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 5, x + l, y); g.stroke(); }
  }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(26, 11);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 90), new THREE.MeshLambertMaterial({ map: tex, emissive: '#0b4a5c', emissiveIntensity: 0.35 }));
  sea.rotation.x = -Math.PI / 2; a.add(sea, 0, 0.02, -65);
  const foamT = canvasTexture(512, 64, (g) => { g.clearRect(0, 0, 512, 64); for (let x = 0; x < 512; x += 3) { const y = 36 + Math.sin(x * 0.049) * 9 + Math.sin(x * 0.123) * 5; const q = g.createLinearGradient(0, 0, 0, y); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = q; g.fillRect(x, 0, 3, y + (x * 7) % 5); } });
  foamT.wrapS = THREE.RepeatWrapping; foamT.repeat.set(9, 1);
  const foams = [0, 1].map((i) => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(220, 3.4), new THREE.MeshBasicMaterial({ map: foamT, transparent: true, depthWrite: false }), 1);
    m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return a.add(m, i * 6, 0.05 + i * 0.01, -21);
  });
  a.onTick((t) => { tex.offset.set(t * 0.006, -t * 0.02); foams.forEach((f, i) => { const k = Math.sin(t * 0.55 + i * Math.PI); f.position.z = -21.2 + k * 1.3 - i * 1.2; (f.material as THREE.MeshBasicMaterial).opacity = 0.55 + k * 0.35; }); });

  a.scatter(palmGeo(2), leafMat(), [[-17.8, -13.5, 1, 0.4], [-20.5, -16, 1.2, 2.8], [18.2, -13.8, 1.1, 2.2], [21.5, -11, 0.95, 4], [-22, -6, 1.1, 1], [23, 2, 1.1, 3.5], [-24, 5, 1.2, 0], [13.5, -16.8, 0.9, 5.2]].map(([x, z, s, rot]) => ({ x, z, s, rot })), true);
  a.scatter(tuftGeo(7, 0.7, 0.1, 0.45, '#5f8a3c', '#b8c46a'), leafMat(), Array.from({ length: 70 }, () => ({ x: (r() < 0.5 ? -1 : 1) * (17.6 + r() * 14), z: -12 + r() * 24, s: 0.6 + r() * 0.8, rot: r() * 6 })));
  [['#e2503a', '#ffffff'], ['#2f6fae', '#ffd23f'], ['#f7f1e0', '#19a0a0']].forEach(([c, t], i) => { const b = boat(c, t); b.rotation.y = 0.5 + i * 0.9; b.castShadow = true; a.add(b, [-11, 3, 24][i], 0.1, [-17.4, -18, -16.5][i]); });
  const far = boat('#f7f1e0', '#e2503a'), seaBoat = new THREE.Group(); far.scale.setScalar(1.6); seaBoat.add(new THREE.InstancedMesh(far.geometry, far.material, 1)); (seaBoat.children[0] as THREE.InstancedMesh).setMatrixAt(0, new THREE.Matrix4().makeScale(1.6, 1.6, 1.6)); a.add(seaBoat, -8, 0, -40); a.onTick((t) => { seaBoat.position.x = -14 + Math.sin(t * 0.03) * 20; seaBoat.position.y = Math.sin(t * 1.1) * 0.12; seaBoat.rotation.set(0, 1.4, Math.sin(t * 0.9) * 0.05); });
  // payung pantai
  for (const [x, z, c] of [[-14.6, -14.6, '#ff6a4a'], [9.5, -14.8, '#ffd23f'], [18.8, -8, '#19a0a0'], [-19, -9.5, '#ff8fb0']] as [number, number, string][]) {
    const m = new MeshBuilder(); m.grid(16, 3, (u, v) => { const q = u * 6.283, R = 1.5 * (1 - v); return { p: new THREE.Vector3(Math.sin(q) * R, 2.05 + Math.sin(v * 1.57) * 0.55, Math.cos(q) * R), c: C(Math.floor(u * 15.99) % 4 < 2 ? c : '#ffffff') }; });
    m.loft([{ y: 0, rx: 0.035, rz: 0.035 }, { y: 2.6, rx: 0.03, rz: 0.03 }], 5, { color: C('#e8e0cc') });
    const u = new THREE.Mesh(m.build(false), leafMat()); u.castShadow = true; u.rotation.z = 0.12; a.add(u, x, 0, z);
  }
  const bar = house({ w: 4.6, d: 3, h: 2.2, wall: '#d8b87c', roof: '#b8954a', trim: '#2fa7a0', open: true, thatch: true }); bar.rotation.y = -0.3; a.add(bar, 18.5, 0, -17.5);
  hills(a, { r0: 60, r1: 96, h: 12, low: '#4f9a58', high: '#5a9a86', seed: 6, z: (x) => Math.max(0, Math.min(1, (Math.cos(x) + 0.45) * 2.5)) });
  drift(a, { n: 60, color: '#ffffff', size: 0.1, fall: -0.2, sway: 1.8, top: 5 });
  kites(a, [[10, 19, -46, '#19a0a0', '#ff8a5c']]);
  a.light({ sun: '#fff1cf', power: 3.1, from: [8, 19, 8], sky: '#c4ecff', earth: '#d9bf8a', fill: 1.75 });
  return a.done(new THREE.Fog('#cdeef0', 50, 160));
}
