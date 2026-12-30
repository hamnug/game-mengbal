import * as THREE from 'three';
import { canvasTexture } from '../Player/textures';
import { MeshBuilder } from '../Player/meshBuilder';
import { Arena, bunting, C, drift, hills, kites, house, lam, leafMat, planks, treeGeo, tuftGeo } from './props';
import { speckle, sprayText } from './kit';

/** Lapangan RW di siang hari, seluruh kampung datang menonton. */
export function buildKampung() {
  const a = new Arena(113), r = a.r;
  a.sky([[0, '#3a8ad6'], [0.6, '#8cc6ee'], [1, '#eef6f2']], (c, w, h, q) => {
    for (let i = 0; i < 18; i++) { const x = q() * w, y = h * (0.1 + q() * 0.3), s = 10 + q() * 24; for (let k = 0; k < 7; k++) { c.fillStyle = `rgba(255,255,255,${0.2 + q() * 0.3})`; c.beginPath(); c.ellipse(x + (k - 3) * s * 0.8, y - Math.sin((k / 6) * 3.14) * s * 0.6, s, s * 0.5, 0, 0, 7); c.fill(); } }
  });
  a.ground('#b59668', canvasTexture(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 800, 0.16); for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(110,130,60,.35)'; g.fillRect(r() * 128, r() * 128, 7, 3); } }), 34);
  a.court({
    base: '#b98a5c', blots: [['130,86,48', 0.3], ['214,176,126', 0.3]], line: '#ffffff', lineA: 0.85, wear: '176,132,88',
    under: (g, S) => { g.globalAlpha = 0.32; g.fillStyle = '#c8372d'; g.beginPath(); g.arc(768, 461, 3 * S, Math.PI, 0); g.fill(); g.fillStyle = '#f6f2ea'; g.beginPath(); g.arc(768, 461, 3 * S, 0, Math.PI); g.fill(); g.globalAlpha = 1; },
    over: (g) => { for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 40},50,.5)`; g.beginPath(); g.arc(r() * 1536, r() * 922, 1.5 + r() * 2.5, 0, 7); g.fill(); } },
  });
  const wood = lam('#8a5f3a');
  a.walls({
    draw: (g, w, h, len, q) => { planks(g, w, h, len, q, ['#a87848', '#94683c', '#b98a58', '#7f5a36', '#a5835c']); if (len > 12) ([['KARANG TARUNA', 0.16, '#c8372d'], ['RW 07', 0.39, '#22407a'], ['ULAH GELUT', 0.62, '#1f6a3a'], ['BAKSO MANG DUDI', 0.86, '#c8372d']] as [string, number, string][]).forEach(([t, x, c]) => { g.fillStyle = '#f4efe0'; g.fillRect(x * w - 205, 18, 410, 88); g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(x * w - 200, 23, 400, 78); sprayText(g, t, x * w, h * 0.5, t.length > 12 ? 48 : 64, c, '#f4efe0', 0, 'rgba(0,0,0,0)'); }); },
    cap: '#6e4a2c', post: wood, postR: 0.08, net: '#3f7a56',
  });
  a.goals(wood, 1.3, '#1f4f9a');
  a.stands(lam('#9a7148'), 3, 0.86, ['#c8372d', '#ffffff', '#22407a', '#f2c13c', '#2f8f5b', '#ef7fa8', '#7a4fb0', '#f08a3c', '#57b0c8', '#3a3a40'], false);

  // rumah warga
  const walls = ['#e6d9b8', '#a9cfc0', '#f0c9a0', '#b9cde0', '#ecdfd0', '#d9b0a0'], roofs = ['#b0522f', '#a34a2c', '#c0633a', '#8f4630'], trims = ['#2f6a5a', '#7a4524', '#2a4f8a', '#8a2f2a'];
  const at = (x: number, z: number, rot: number, i: number, w = 6.6) => { const m = house({ w, d: 5, h: 2.7 + (i % 3) * 0.25, wall: walls[i % 6], roof: roofs[i % 4], trim: trims[i % 4] }); m.rotation.y = rot; a.add(m, x, 0, z); };
  [-32, -23.6, -15, -6.4, 2.2, 10.8, 19.4, 28].forEach((x, i) => at(x, -19.5 - (i % 2) * 1.8, (r() - 0.5) * 0.12, i));
  [-27, -18, -9, 0, 9, 18, 27].forEach((x, i) => at(x, -28.5 - (i % 2) * 2, 0, i + 3));
  for (const s of [-1, 1]) [-9, -0.5, 8].forEach((z, i) => at(s * (24.5 + (i % 2)), z, -s * Math.PI / 2, i + (s > 0 ? 1 : 4)));

  a.scatter(treeGeo('#5f9a3c', '#2f6a30', 12), leafMat(), [[-19.5, -14.6, 1.15], [-10.6, -24, 1.4], [6.4, -24.5, 1.5], [15.4, -15.4, 1], [24, -14.5, 1.2], [-29, -13, 1.3], [-20.5, 4.5, 1.1], [20.8, 4, 1.1], [32, -24, 1.6], [-34, -25, 1.6]].map(([x, z, s], i) => ({ x, z, s, rot: i * 2.3 })), true);
  // pohon pisang
  a.scatter(tuftGeo(8, 3.1, 0.75, 1.15, '#4f8a34', '#94c04e'), leafMat(), [[-2.2, -17], [-1, -17.8], [6.8, -17], [-20, -10.4], [19.4, -9], [20.2, -10], [-11, -16.8]].map(([x, z], i) => ({ x, z, s: 0.85 + (i % 3) * 0.15, rot: i })), true);
  hills(a, { r0: 58, r1: 96, h: 11, low: '#6a9a4c', high: '#6f9a86', seed: 9 });

  // umbul-umbul dan untaian bendera
  const colors = ['#c8372d', '#ffffff', '#f2c13c', '#22407a', '#2f8f5b'];
  const poles: [number, number][] = [[-14, -13.9], [-4.6, -13.9], [4.6, -13.9], [13, -13.9]];
  poles.forEach(([x, z], i) => {
    a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 6.6, 6), wood), x, 3.3, z);
    const n = poles[i + 1]; if (n) { bunting(a, [x, 6.2, z], [n[0], 6.2, n[1]], colors); bunting(a, [x, 5.4, z], [n[0], 5.6, n[1]], colors, 1.3); }
  });
  bunting(a, [-14, 6.2, -13.9], [-15.2, 4.4, -9.2], colors, 0.4); bunting(a, [13, 6.2, -13.9], [15.2, 4.4, -9.2], colors, 0.4);
  // jemuran
  const m = new MeshBuilder(), cloth = ['#e2503a', '#f7f3e4', '#3f86c4', '#f2c13c', '#8fb89a', '#ef7fa8'];
  for (let i = 0; i < 9; i++) m.grid(3, 3, (u, v) => ({ p: new THREE.Vector3(i * 0.62 + u * 0.5, 1.9 - v * (0.6 + (i % 3) * 0.14), Math.sin(u * 6 + i) * 0.04 * v), c: C(cloth[i % 6]) }));
  const dry = new THREE.Mesh(m.build(false), leafMat()); dry.rotation.y = 0.2; a.add(dry, 14.8, 0, -17.2);
  for (const x of [14.6, 20.4]) a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 5), wood), x, 1, -17.2 - (x - 14.8) * 0.2);
  // pos ronda dengan kentongan
  const pos = house({ w: 3, d: 2.6, h: 2.2, wall: '#e6d9b8', roof: '#a34a2c', trim: '#2f6a5a', open: true }); a.add(pos, -17.2, 0, -14.2);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 8), lam('#5d3c20')); a.add(bell, -16.1, 1.6, -12.8);
  // gerobak bakso
  const cart = new THREE.Group(), putc = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); o.castShadow = true; cart.add(o); };
  putc(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.75, 0.8), lam('#2f7fc0')), 0, 0.85, 0); putc(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 0.7), new THREE.MeshLambertMaterial({ color: '#d8f0f4', transparent: true, opacity: 0.45 })), 0, 1.52, 0);
  putc(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1), lam('#c8372d')), 0, 1.88, 0); putc(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12), lam('#c2c7cc')), 0.4, 1.4, 0);
  for (const z of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 16), lam('#1c1c20')); putc(w, 0.35, 0.4, z); }
  cart.rotation.y = 0.3; a.add(cart, 12.6, 0, -11.9);
  a.people([[-22, -14], [-21.2, -14.4], [16.6, -12], [17.6, -12.4], [18.4, -11.4], [-18.3, -11.8], [22, -8], [-22, 0], [-21, 1], [21, -2], [21.4, -1]].map(([x, z]) => ({ x, z, rot: Math.atan2(-x, -z) })));
  drift(a, { n: 60, color: '#ffe9c0', size: 0.12, fall: -0.08, sway: 1.2, top: 5 });
  kites(a, [[-16, 16, -34, '#c8372d', '#ffffff'], [6, 20, -42, '#22407a', '#f2c13c'], [22, 17, -36, '#2f8f5b', '#ef7fa8']]);
  a.light({ sun: '#fff0d0', power: 3.2, from: [-10, 18, 8], sky: '#d2e6f6', earth: '#a8835a', fill: 1.8 });
  return a.done(new THREE.Fog('#d3e4e6', 45, 150));
}
