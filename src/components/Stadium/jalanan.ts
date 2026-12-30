import * as THREE from 'three';
import { CAGE } from '@/game/constants';
import { canvasTexture } from '../Player/textures';
import { drift } from './props';
import {
  buildCrowd, buildGoal, chainLinkTexture, disposeTree, fencePanel, halo, wallShade, mergeStatic, rnd, skyDome, speckle, sprayText, type StadiumScene,
} from './kit';

const { halfL: L, halfW: W, boardH: BH, fenceH: FH, goalHalfW: GW, goalH: GH } = CAGE;
const NEON = '#ff5a14';

function courtTexture() {
  return canvasTexture(2048, 1229, (g) => {
    const X = (x: number) => ((x + L) / (2 * L)) * 2048, Y = (z: number) => ((z + W) / (2 * W)) * 1229, S = 2048 / (2 * L);
    const r = rnd(5);
    g.fillStyle = '#74777b'; g.fillRect(0, 0, 2048, 1229);
    for (let i = 0; i < 70; i++) { // noda dan tambalan semen
      const x = r() * 2048, y = r() * 1229, R = 40 + r() * 170, k = r() > 0.5 ? '30,32,36' : '190,190,185';
      const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${k},.17)`); q.addColorStop(1, `rgba(${k},0)`);
      g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2);
    }
    g.fillStyle = 'rgba(48,50,55,.35)'; g.fillRect(X(3), Y(-7), 5 * S, 2.6 * S); g.fillRect(X(-11), Y(2.5), 3 * S, 4.2 * S);
    // cat lapangan: area gawang jingga, lingkaran tengah
    g.globalAlpha = 0.8; g.fillStyle = '#c04a17';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * L), Y(0), 5 * S, 0, 7); g.fill(); }
    g.fillStyle = '#23262b'; g.beginPath(); g.arc(X(0), Y(0), 3 * S, 0, 7); g.fill();
    g.globalAlpha = 0.95; g.strokeStyle = '#eceae2'; g.lineWidth = 0.1 * S;
    g.strokeRect(X(-L) + 14, Y(-W) + 14, 2048 - 28, 1229 - 28);
    g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), 1229); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 3 * S, 0, 7); g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath(); g.arc(X(s * L), Y(0), 5 * S, 0, 7); g.stroke();
      g.fillStyle = '#eceae2'; g.beginPath(); g.arc(X(s * (L - 6)), Y(0), 0.12 * S, 0, 7); g.fill();
    }
    g.globalAlpha = 0.9; sprayText(g, 'MENGBAL', X(0), Y(0), 98, '#f2f0ea', NEON);
    g.globalAlpha = 1;
    // cat terkelupas
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${108 + r() * 20},${110 + r() * 20},${114 + r() * 18},${r() * 0.75})`; g.fillRect(r() * 2048, r() * 1229, 2 + r() * 13, 1 + r() * 5); }
    // sambungan beton dan retakan
    g.strokeStyle = 'rgba(25,26,30,.55)'; g.lineWidth = 3;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo((i * 2048) / 6, 0); g.lineTo((i * 2048) / 6, 1229); g.stroke(); }
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, (i * 1229) / 4); g.lineTo(2048, (i * 1229) / 4); g.stroke(); }
    for (let i = 0; i < 16; i++) {
      let x = r() * 2048, y = r() * 1229, a = r() * 6; g.lineWidth = 1 + r() * 2.4; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 20; y += Math.sin(a) * 20; g.lineTo(x, y); } g.stroke();
    }
    speckle(g, 2048, 1229, 16000, 0.12);
  });
}

function wallTexture(words: [string, string, string][], len: number, seed: number) {
  const w = 2048, h = 128;
  return canvasTexture(w, h, (g) => {
    const r = rnd(seed);
    g.fillStyle = '#6a6662'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(${40 + r() * 140},${40 + r() * 90},${60 + r() * 120},.4)`; g.fillRect(r() * w, 0, 60 + r() * 220, h); }
    g.strokeStyle = 'rgba(20,20,24,.4)'; g.lineWidth = 2;
    for (let x = 0; x < w; x += w / Math.round(len / 2)) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    words.forEach(([t, f, l], i) => sprayText(g, t, ((i + 0.5) / words.length) * w, h * 0.5, 84, f, l, (r() - 0.5) * 0.08));
    speckle(g, w, h, 2400, 0.16, seed);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h - 10, w, 10);
  });
}

function facade(seed: number, base: string, cols: number, rows: number, mural?: string) {
  const r = rnd(seed), W = 512, H = 512, cw = W / cols, ch = H / rows, lit: [number, number, string][] = [];
  const map = canvasTexture(W, H, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    speckle(g, W, H, 2500, 0.1, seed);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (mural && j >= rows - 2) continue;
      const x = i * cw + cw * 0.2, y = j * ch + ch * 0.2, w = cw * 0.6, h = ch * 0.55;
      g.fillStyle = '#191b20'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
      const on = r() < 0.45; g.fillStyle = on ? '#e9b868' : '#2c333f'; g.fillRect(x, y, w, h);
      if (on) lit.push([x, y, r() > 0.75 ? '#9fd0e8' : '#ffb95c']);
      g.fillStyle = '#191b20'; g.fillRect(x + w / 2 - 2, y, 4, h);
      if (r() < 0.35) { g.fillStyle = '#a9aca9'; g.fillRect(x + w * 0.1, y + h + 6, w * 0.6, ch * 0.13); g.fillStyle = '#444'; g.fillRect(x + w * 0.2, y + h + 9, w * 0.25, ch * 0.08); }
    }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(15,12,10,.16)'; g.fillRect(r() * W, r() * H * 0.7, 5 + r() * 9, 60 + r() * 200); }
    if (mural) sprayText(g, mural, W / 2, H - ch, 118, '#f2f0ea', NEON, -0.05);
  });
  const emissiveMap = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.scale(0.5, 0.5);
    lit.forEach(([x, y, c]) => { g.fillStyle = c; g.fillRect(x, y, cw * 0.6, ch * 0.55); });
  });
  return new THREE.MeshLambertMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.85 });
}

/** Angkot: profil samping diekstrusi, bukan kotak. */
function angkot(color: string) {
  const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(-1.9, 0.35); s.lineTo(-1.95, 1.55); s.quadraticCurveTo(-1.9, 1.85, -1.5, 1.88); s.lineTo(0.75, 1.88);
  s.quadraticCurveTo(1.05, 1.86, 1.25, 1.5); s.lineTo(1.6, 1.0); s.quadraticCurveTo(1.98, 0.92, 2.0, 0.6); s.lineTo(1.98, 0.35); s.closePath();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.45, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 2 }),
    new THREE.MeshLambertMaterial({ color }));
  body.position.z = -0.72; body.castShadow = true; g.add(body);
  const glass = new THREE.MeshLambertMaterial({ color: '#10151c' });
  for (const z of [-0.82, 0.82]) {
    for (const [x, w] of [[-1.35, 0.8], [-0.35, 0.95], [0.6, 0.7]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5), glass); m.position.set(x, 1.45, z + Math.sign(z) * 0.005); if (z < 0) m.rotation.y = Math.PI; g.add(m); }
    const st = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.16), new THREE.MeshLambertMaterial({ color: '#f5d33c' })); st.position.set(0, 0.95, z + Math.sign(z) * 0.005); if (z < 0) st.rotation.y = Math.PI; g.add(st);
    for (const x of [-1.2, 1.25]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14), new THREE.MeshLambertMaterial({ color: '#141416' })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.33, z * 0.86); g.add(w); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10), new THREE.MeshLambertMaterial({ color: '#b8bcc2' })); h.rotation.x = Math.PI / 2; h.position.copy(w.position); g.add(h); }
  }
  return g;
}

export function buildJalanan(): StadiumScene {
  const g = new THREE.Group(), r = rnd(21);
  const add = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); g.add(o); return o; };
  const lam = (color: string) => new THREE.MeshLambertMaterial({ color });

  // langit senja kota
  g.add(skyDome((c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h * 0.56);
    q.addColorStop(0, '#0d1330'); q.addColorStop(0.45, '#33305c'); q.addColorStop(0.72, '#8c4a62'); q.addColorStop(0.9, '#dd7b4c'); q.addColorStop(1, '#f0a868');
    c.fillStyle = q; c.fillRect(0, 0, w, h);
    const s = rnd(3);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${s() * 0.7})`; c.fillRect(s() * w, s() * h * 0.24, 1.5, 1.5); }
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${200 + s() * 50},${100 + s() * 60},${100 + s() * 40},.13)`; c.beginPath(); c.ellipse(s() * w, h * (0.3 + s() * 0.18), 50 + s() * 130, 3 + s() * 7, 0, 0, 7); c.fill(); }
    c.fillStyle = '#2c2542'; for (let x = 0; x < w; x += 14 + s() * 20) { const b = 10 + s() * 38; c.fillRect(x, h * 0.53 - b, 13 + s() * 22, b + 30); }
    c.fillStyle = '#1b1a26'; c.fillRect(0, h * 0.53, w, h);
  }));

  // tanah dan lapangan
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), lam('#37393f')); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; add(ground, 0, -0.02, 0);
  const court = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * W), new THREE.MeshLambertMaterial({ map: courtTexture() }));
  court.rotation.x = -Math.PI / 2; court.receiveShadow = true; g.add(court);

  // tembok grafiti pembatas
  const cap = lam('#4a4846');
  const wall = (len: number, x: number, z: number, rot: number, words: [string, string, string][], seed: number) => {
    const t = wallTexture(words, len, seed), side = new THREE.MeshLambertMaterial({ map: t });
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, BH, 0.24), [cap, cap, cap, cap, side, side]);
    m.rotation.y = rot; m.receiveShadow = true; add(m, x, BH / 2, z);
  };
  wall(2 * L, 0, -W - 0.12, 0, [['GASPOL', '#ff5a14', '#111'], ['maen bal', '#f2f0ea', '#6a2fd0'], ['TARKAM', '#35e0c8', '#111'], ['ulin!', '#ff3b8a', '#f2f0ea'], ['GANG LAYANG', '#f5d33c', '#111'], ['ngocek', '#f2f0ea', '#c02828']], 5);
  wall(2 * L, 0, W + 0.12, Math.PI, [['MENGBAL', '#f2f0ea', NEON], ['HABEUK', '#35e0c8', '#111'], ['MENGBAL', '#ff5a14', '#111']], 9);
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const len = W - GW;
    wall(len, s * (L + 0.12), k * (GW + len / 2), -s * Math.PI / 2, [[s * k > 0 ? 'KIDUL' : 'KALER', s > 0 ? '#ff3b8a' : '#35e0c8', '#111']], 13 + s * 2 + k);
  }

  // pagar besi
  const link = chainLinkTexture(), steel = new THREE.MeshLambertMaterial({ color: '#767c85' });
  const posts: [number, number, number][] = [];
  const pole = (x: number, z: number, h = FH) => posts.push([x, z, h]);
  const rail = (len: number, x: number, y: number, z: number, alongX: boolean) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6), steel); m.rotation.set(alongX ? 0 : Math.PI / 2, 0, alongX ? Math.PI / 2 : 0); add(m, x, y, z);
  };
  add(fencePanel(link, 2 * L, FH - BH), 0, BH + (FH - BH) / 2, -W - 0.12);
  rail(2 * L, 0, FH, -W - 0.12, true); rail(2 * L, 0, (FH + BH) / 2, -W - 0.12, true);
  for (let x = -L; x <= L; x += 3.75) pole(x, -W - 0.12);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const f = fencePanel(link, W - GW, FH - BH); f.rotation.y = Math.PI / 2; add(f, s * (L + 0.12), BH + (FH - BH) / 2, k * (GW + (W - GW) / 2));
      pole(s * (L + 0.12), k * GW * 1.02); pole(s * (L + 0.12), k * (W / 2 + 1)); pole(s * (L + 0.12), k * W);
    }
    const top = fencePanel(link, GW * 2, FH - GH); top.rotation.y = Math.PI / 2; add(top, s * (L + 0.12), GH + (FH - GH) / 2, 0);
    rail(2 * W, s * (L + 0.12), FH, 0, false);
  }
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 7), steel, posts.length), o = new THREE.Object3D();
  posts.forEach(([x, z, h], i) => { o.position.set(x, h / 2, z); o.scale.set(1, h, 1); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); });
  pm.frustumCulled = false; g.add(pm);

  const frame = new THREE.MeshLambertMaterial({ color: '#f0ede4' });
  const goals = [buildGoal(1, frame), buildGoal(-1, frame)]; goals.forEach((x) => g.add(x));

  // tribun beton + penonton
  const step = lam('#5c5a5a');
  const spots: { x: number; y: number; z: number; rot: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(23, 0.45 * (k + 1), 1.1), step); m.receiveShadow = true; add(m, -2, 0.225 * (k + 1), -W - 1.9 - k * 1.1);
    for (let x = -13; x < 9; x += 0.72) if (r() < 0.62) spots.push({ x: x + r() * 0.3, y: 0.45 * (k + 1), z: -W - 1.9 - k * 1.1, rot: 0 });
  }
  for (const s of [-1, 1]) for (let z = -7.5; z < 8; z += 0.8) if (Math.abs(z) > 2.6 && r() < 0.6) spots.push({ x: s * (L + 1 + r() * 0.8), y: 0, z, rot: -s * Math.PI / 2 });
  const crowd = buildCrowd(spots, ['#ff5a14', '#f2f0ea', '#2a5bd0', '#c02828', '#f5d33c', '#1f2126', '#2f8f5b', '#8a4fd0', '#e08aa8', '#7f8790']);
  g.add(crowd.mesh);

  // deret bangunan
  const bases = ['#8a6a55', '#6f7f86', '#9a8a6c', '#7a5a5e', '#5f6f63', '#84807a'], concrete = lam('#5a5754');
  const building = (x: number, z: number, w: number, h: number, d: number, seed: number, mural?: string) => {
    const f = facade(seed, bases[seed % bases.length], Math.max(2, Math.round(w / 2.4)), Math.max(2, Math.round(h / 2.8)), mural);
    add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [f, f, concrete, concrete, f, f]), x, h / 2, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.35, d + 0.5), concrete), x, h, z);
    if (seed % 2) { // toren air
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.6, 14), lam('#d4702c')); add(c, x + w * 0.2, h + 1.6, z);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.75, 0.35, 14), lam('#b85c20')), x + w * 0.2, h + 2.57, z);
      for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5), steel), x + w * 0.2 + a, h + 0.45, z + b);
    } else { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 3, 5), steel); add(a, x - w * 0.2, h + 1.5, z); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2 - i * 0.25, 4), steel); b.rotation.z = Math.PI / 2; add(b, x - w * 0.2, h + 2.8 - i * 0.3, z); } }
  };
  let bx = -34; const hs = [9, 13, 8, 15, 10, 12, 8, 14], ws = [8, 7, 9, 8, 7.5, 9, 8, 8], mur = [, , 'SUNDA', , , 'BAL-BALAN'];
  hs.forEach((h, i) => { building(bx + ws[i] / 2, -21.5 - (i % 3), ws[i] - 0.4, h, 8, 31 + i, mur[i]); bx += ws[i]; });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) building(s * (26 + (i % 2) * 2), -11 + i * 10, 9, 8 + ((i * 5 + (s > 0 ? 3 : 0)) % 7), 9.4, 41 + i + (s > 0 ? 5 : 0), i === 1 ? (s > 0 ? 'GOL!' : 'MANG!') : undefined);

  // warung
  const wr = new THREE.Group(), wood = lam('#7a5232');
  const put = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); wr.add(m); return m; };
  put(new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 0.12), wood), 0, 1.25, -1); put(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.5), wood), 0, 0.48, 0.7);
  for (const x of [-1.75, 1.75]) put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 1.9), wood), x, 1.25, 0);
  put(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4), new THREE.MeshBasicMaterial({ color: '#ffc676', map: canvasTexture(128, 64, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 64); const q = rnd(4); for (let i = 0; i < 60; i++) { c.fillStyle = `hsl(${q() * 360},70%,50%)`; c.fillRect((i % 15) * 8.6, 6 + ((i / 15) | 0) * 15, 6, 11); } }) })), 0, 1.75, -0.9);
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.7), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvasTexture(128, 32, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f2f0ea' : '#c02828'; c.fillRect(i * 16, 0, 16, 32); } }) }));
  awn.rotation.x = -1.15; put(awn, 0, 2.55, 1.05);
  put(new THREE.Mesh(new THREE.PlaneGeometry(3, 0.6), new THREE.MeshBasicMaterial({ map: canvasTexture(256, 52, (c) => { c.fillStyle = '#15151a'; c.fillRect(0, 0, 256, 52); sprayText(c, 'WARUNG CEU ENTIN', 128, 27, 27, '#f5d33c', '#15151a'); }) })), 0, 3.2, 0.6);
  add(wr, 13, 0, -13);
  const a1 = angkot('#2f8f5b'); a1.rotation.y = 0.12; add(a1, -19.5, 0, -14.5);

  // lampu jalan natrium: kepala menyala + kerucut cahaya
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
  const cone = new THREE.MeshBasicMaterial({ color: '#ffb066', transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const [x, z, d] of [[-L - 1.2, -W - 1, 1], [L + 1.2, -W - 1, -1], [0, -W - 5.4, 0], [-L - 1.2, W + 1, 1], [L + 1.2, W + 1, -1]]) {
    const H = 8.5, dz = z < 0 ? 1 : -1;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, H, 8), steel), x, H / 2, z);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), steel); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d, 0.25, dz).normalize()); add(arm, x + d * 0.6, H + 0.2, z + dz * 0.6);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 6), glow); lamp.scale.y = 0.45; add(lamp, x + d * 1.3, H + 0.38, z + dz * 1.3); add(halo(3.6), x + d * 1.3, H + 0.3, z + dz * 1.35);
    if (z < 0) add(new THREE.Mesh(new THREE.ConeGeometry(3.4, H, 20, 1, true), cone), x + d * 1.3, H / 2 + 0.3, z + dz * 1.3);
  }
  // bayangan pojok di kaki tembok
  { const s = wallShade(2 * L, 1.1); s.position.z = -W + 0.55; g.add(s); }
  for (const s of [-1, 1]) { const m = wallShade(2 * W, 1.1); m.rotation.y = -s * Math.PI / 2; m.position.x = s * (L - 0.55); g.add(m); }

  // umbul-umbul segitiga melintang di atas penonton
  { const pos: number[] = [], col: number[] = [], c = new THREE.Color(), pal = ['#ff5a14', '#f5d33c', '#35e0c8', '#ff3b8a', '#f2f0ea', '#8a4fd0'];
    for (const [x0, y0, z0, x1, y1, z1, sag] of [[-17, 7.6, -13.4, 2, 6.6, -11.4, 1.3], [2, 6.6, -11.4, 19, 7.9, -13.6, 1.2], [-15, 5.6, -14.2, 12, 5.9, -14.4, 1.0]]) {
      const n = 26, at = (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * t * (1 - t) * sag, z0 + (z1 - z0) * t];
      for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 0.72) / n), m = at((i + 0.36) / n); c.set(pal[i % 6]); pos.push(...a, ...b, m[0], m[1] - 0.5, m[2] + 0.06); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.computeVertexNormals();
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.04 })); m.userData.live = true; g.add(m); }

  // barang jalanan di luar pagar: drum, tumpukan ban, peti, tong sampah
  const tin = [lam('#2f6fae'), lam('#b5452c'), lam('#3f7f4f')], tyre = lam('#1b1c20'), crate = lam('#8a6238'), dark = lam('#26282d');
  const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number) => add(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 14), m), x, y, z);
  [[10.2, -11.9], [10.95, -12.2], [-15.9, -11.4], [16.9, -9.6]].forEach(([x, z], i) => { cyl(0.3, 0.3, 0.9, tin[i % 3], x, 0.45, z); for (const y of [0.3, 0.62]) cyl(0.32, 0.32, 0.04, dark, x, y, z); cyl(0.27, 0.27, 0.02, dark, x, 0.905, z); });
  for (const [x, z, n] of [[-16.8, -12, 4], [17.8, -11.2, 3]]) for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.11, 7, 16), tyre); t.rotation.x = Math.PI / 2; add(t, x + (i % 2) * 0.05, 0.11 + i * 0.21, z); }
  for (const [x, y, z, a] of [[15.7, 0.26, -12.6, 0.2], [16.25, 0.26, -12.9, -0.1], [15.95, 0.78, -12.7, 0.5]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), crate); b.rotation.y = a; add(b, x, y, z); for (const k of [-0.18, 0.18]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.55), dark); e.rotation.y = a; add(e, x, y + k, z); } }

  // kabel listrik menjuntai
  const wire = new THREE.LineBasicMaterial({ color: '#0c0c10' });
  for (let i = 0; i < 6; i++) {
    const a = new THREE.Vector3(-30 + i * 9, 9 + (i % 3), -17.3), b = new THREE.Vector3(-20 + i * 10, 10 - (i % 2) * 2, -14);
    const mid = a.clone().lerp(b, 0.5); mid.y -= 1.4;
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(14)), wire));
  }

  // cahaya
  const sun = new THREE.DirectionalLight('#ffe2bd', 2.9);
  sun.position.set(-9, 17, 9); sun.target.position.set(0, 0, 0); g.add(sun, sun.target);
  const c = sun.shadow.camera; c.left = -18; c.right = 18; c.top = 13; c.bottom = -13; c.near = 2; c.far = 45;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  g.add(new THREE.HemisphereLight('#a9b0e6', '#8a6450', 1.9));
  const rim = new THREE.DirectionalLight('#ff8f52', 1.1); rim.position.set(12, 7, -14); g.add(rim);

  const ticks: ((t: number) => void)[] = [];
  drift({ g, r, onTick: (f) => ticks.push(f) }, { n: 60, color: '#ffc98a', size: 0.12, fall: 0.06, sway: 1.1, top: 7, glow: true });

  mergeStatic(g);
  return {
    group: g, background: '#33305c', fog: new THREE.Fog('#5b4058', 32, 105), sun,
    update(t, e) { crowd.update(t, e); ticks.forEach((f) => f(t)); },
    dispose() { disposeTree(g); link.dispose(); },
  };
}
