import * as THREE from 'three';
import { Arena, bambooFence, bambooMat, drift, hills, house, lam, leafMat, pineGeo, treeGeo, tuftGeo, type Spot } from './props';
import { sprayText } from './kit';

/** Tepi hutan saat matahari terbenam. */
export function buildPegunungan() {
  const a = new Arena(61), r = a.r;
  a.sky([[0, '#2b2a5a'], [0.4, '#7b4a7d'], [0.68, '#d96b55'], [0.88, '#ffae5c'], [1, '#ffe0a0']], (c, w, h, q) => {
    const sx = w * 0.7, sy = h * 0.455, s = c.createRadialGradient(sx, sy, 0, sx, sy, 170);
    s.addColorStop(0, 'rgba(255,250,215,1)'); s.addColorStop(0.13, 'rgba(255,236,170,1)'); s.addColorStop(0.17, 'rgba(255,190,110,.55)'); s.addColorStop(1, 'rgba(255,150,80,0)');
    c.fillStyle = s; c.fillRect(sx - 180, sy - 180, 360, 360);
    for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(255,${150 + q() * 60},${120 + q() * 50},${0.1 + q() * 0.2})`; c.beginPath(); c.ellipse(q() * w, h * (0.22 + q() * 0.2), 50 + q() * 120, 2 + q() * 6, 0, 0, 7); c.fill(); }
    // gunung berlapis, makin dekat makin gelap
    for (const [top, amp, col, k] of [[0.4, 70, '#a5586a', 2], [0.44, 40, '#6d3d5c', 5], [0.475, 26, '#452a49', 9]] as [number, number, string, number][]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) { const u = (x / w) * Math.PI * 2 * k; c.lineTo(x, h * top + 30 - Math.abs(Math.sin(u * 0.5 + k)) ** 1.6 * amp - Math.sin(u * 3.0) * 4); }
      c.lineTo(w, h); c.fill();
    }
  });
  a.ground('#6d7442');
  a.court({
    base: '#8f7a58', blots: [['82,64,42', 0.24], ['190,166,122', 0.3], ['92,112,58', 0.3]], line: '#efe6d0', lineA: 0.72, wear: '136,114,80',
    under: (g, S) => { // rumput tersisa di pinggir
      for (let i = 0; i < 5200; i++) { const side = r() < 0.5, t = r() ** 2.4 * 2.6 * S, x = side ? r() * 1536 : (r() < 0.5 ? t : 1536 - t), y = side ? (r() < 0.5 ? t : 922 - t) : r() * 922; g.fillStyle = `rgba(${70 + r() * 40},${95 + r() * 45},${36 + r() * 20},.75)`; g.fillRect(x, y, 2, 4 + r() * 6); }
    },
    over: (g) => { for (let i = 0; i < 150; i++) { g.fillStyle = ['#b5622a', '#d08a34', '#7a3f20'][i % 3]; g.save(); g.translate(r() * 1536, r() * 922); g.rotate(r() * 6); g.beginPath(); g.ellipse(0, 0, 5, 2.4, 0, 0, 7); g.fill(); g.restore(); } },
  });
  const bamboo = bambooMat('#c4a452');
  a.walls({
    draw: (g, w, h, len, q) => { bambooFence(g, w, h, len, q, ['#b8984a', '#a5873c', '#8f8a3e', '#c7a95a']); if (len > 12) for (const [t, x] of [['LEUWEUNG', 0.18], ['MENGBAL', 0.5], ['GUNUNG', 0.82]] as [string, number][]) { g.fillStyle = '#5d3c20'; g.fillRect(x * w - 190, 14, 380, 98); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x * w - 190, 60, 380, 3); sprayText(g, t, x * w, h * 0.5, 70, '#f6e7c4', '#23160c'); } },
    cap: '#7f6630', post: bamboo, postR: 0.075, net: '#d8cfae',
  });
  a.goals(bamboo, 1.25);
  a.stands(lam('#6a4a2e'), 3, 0.5, ['#c0502c', '#e8dcc0', '#3f6d4e', '#30466e', '#d8a13a', '#6b3a4f', '#8a8f86', '#242428']);

  // hutan: pinus dan pohon rindang di sisi jauh dan samping
  const pines: Spot[] = [], trees: Spot[] = [];
  for (let i = 0; i < 150; i++) {
    const ang = Math.PI + (r() - 0.5) * 4.3, d = 25 + r() * 30, x = Math.sin(ang) * d * 1.15, z = Math.cos(ang) * d * 0.85;
    if (z > -16 && Math.abs(x) < 20) continue;
    (i % 4 ? pines : trees).push({ x, z, s: 0.95 + r() * 0.95, rot: r() * 6 });
  }
  a.scatter(pineGeo('#5f8450', '#355540'), leafMat(), pines); a.scatter(treeGeo('#98963e', '#5a6e36', 3), leafMat(), trees);
  a.scatter(tuftGeo(6, 0.55, 0.09, 0.3, '#3c4a24', '#8a8a44'), leafMat(), Array.from({ length: 320 }, () => {
    const s = r() < 0.5 ? -1 : 1, back = r() < 0.6; return back ? { x: (r() - 0.5) * 60, z: -13.6 - r() * 10, s: 0.7 + r(), rot: r() * 6 } : { x: s * (17.4 + r() * 12), z: (r() - 0.5) * 26, s: 0.7 + r(), rot: r() * 6 };
  }));
  hills(a, { r0: 48, r1: 92, h: 17, low: '#3a4a2e', high: '#6b4a50', seed: 4, z: (x) => (Math.cos(x) < -0.2 ? 1.15 : 0.7) });
  // batu besar
  const rock = new THREE.IcosahedronGeometry(1, 1); { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.62); rock.computeVertexNormals(); }
  a.scatter(rock, lam('#77706a'), [[-19, -11, 1.3], [18.6, -12.6, 1.7], [20.2, 3, 1], [-20, 5.5, 1.4], [-13.5, -16, 1.9], [15, -17, 1.2]].map(([x, z, s]) => ({ x, z, s, y: s * 0.2, rot: x })), true);
  const hut = house({ w: 5, d: 4, h: 2.2, wall: '#8a6a42', roof: '#5f4a2c', trim: '#4c3219', stilts: 1, thatch: true }); hut.rotation.y = -0.25; a.add(hut, 17, 0, -18);

  // obor bambu, apinya berkedip
  const flame = new THREE.MeshBasicMaterial({ color: '#ffb347' }), fires: THREE.Mesh[] = [];
  for (const [x, z] of [[-15.9, -10.2], [15.9, -10.2], [-7.5, -13.6], [7.5, -13.6]]) {
    a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 6), bamboo), x, 1.7, z);
    const grp = new THREE.Group(), f = new THREE.InstancedMesh(new THREE.ConeGeometry(0.15, 0.55, 7), flame, 1); f.setMatrixAt(0, new THREE.Matrix4()); grp.add(f); a.add(grp, x, 3.65, z); fires.push(f);
  }
  a.onTick((t) => fires.forEach((f, i) => { const k = 1 + Math.sin(t * 13 + i * 2) * 0.16 + Math.sin(t * 29 + i) * 0.1; f.scale.set(1 / k, k, 1 / k); f.rotation.z = Math.sin(t * 5 + i) * 0.12; }));

  drift(a, { n: 46, color: '#d98a3a', size: 0.26, fall: 0.55, sway: 1.1, top: 8, leaf: true });
  drift(a, { n: 40, color: '#ffe27a', size: 0.24, fall: 0.03, sway: 1.6, top: 3.2, glow: true, blink: true });
  a.light({ sun: '#ffd09a', power: 3.2, from: [-14, 13, 7], sky: '#d8b8d4', earth: '#86705a', fill: 2.3, rim: ['#ff8a4a', 1.5, [10, 6, -15]] });
  return a.done(new THREE.Fog('#a8635a', 34, 125));
}
