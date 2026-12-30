import * as THREE from 'three';
import { CAGE } from '@/game/constants';
import { canvasTexture } from '../Player/textures';
import { MeshBuilder } from '../Player/meshBuilder';
import { buildCrowd, buildGoal, disposeTree, mergeStatic, rnd, skyDome, speckle, type Crowd, type StadiumScene } from './kit';

const { halfL: L, halfW: W, boardH: BH, fenceH: FH, goalHalfW: GW, goalH: GH } = CAGE;
type Ctx = CanvasRenderingContext2D;
type Vec = [number, number, number];
export interface Spot { x: number; y?: number; z: number; s?: number; rot?: number; sy?: number }
export const C = (h: string) => new THREE.Color(h);
export const lam = (color: string) => new THREE.MeshLambertMaterial({ color });

/** Bahan rumah dipakai bersama dalam satu stadion supaya bisa digabung jadi sedikit draw call. */
const shared = new Map<string, THREE.Material>();
const once = (key: string, make: () => THREE.Material) => { let m = shared.get(key); if (!m) shared.set(key, (m = make())); return m; };

/** Kerangka stadion terbuka: tiap stadion mengisi tekstur, dinding, cahaya, dan pemandangannya sendiri. */
export class Arena {
  readonly g = new THREE.Group();
  readonly r: () => number;
  private spots: { x: number; y: number; z: number; rot: number }[] = [];
  private crowd: Crowd | null = null;
  sun!: THREE.DirectionalLight;
  private tick: ((t: number) => void)[] = [];
  constructor(private seed: number) { this.r = rnd(seed); shared.clear(); }

  add<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0) { o.position.set(x, y, z); this.g.add(o); return o; }
  onTick(f: (t: number) => void) { this.tick.push(f); }

  dome!: THREE.Mesh; hemi!: THREE.HemisphereLight;

  sky(stops: [number, string][], extra?: (c: Ctx, w: number, h: number, r: () => number) => void) {
    this.g.add(this.dome = skyDome((c, w, h) => {
      const q = c.createLinearGradient(0, 0, 0, h * 0.52);
      stops.forEach(([k, s]) => q.addColorStop(k, s));
      c.fillStyle = q; c.fillRect(0, 0, w, h); extra?.(c, w, h, rnd(this.seed + 1));
    }));
  }

  ground(color: string, tex?: THREE.Texture, repeat = 30) {
    if (tex) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat, repeat); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color, map: tex ?? null }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.add(m, 0, -0.03, 0);
  }

  /** Lapangan: warna dasar, noda, garis, lalu keausan. */
  court(o: { base: string; blots: [string, number][]; line: string; lineA: number; wear: string; under?: (g: Ctx, S: number) => void; over?: (g: Ctx, S: number) => void }) {
    const tw = 1536, th = 922, S = tw / (2 * L), X = (x: number) => (x + L) * S, Y = (z: number) => (z + W) * S, r = rnd(this.seed + 2);
    const map = canvasTexture(tw, th, (g) => {
      g.fillStyle = o.base; g.fillRect(0, 0, tw, th);
      for (const [rgb, a] of o.blots) for (let i = 0; i < 46; i++) {
        const x = r() * tw, y = r() * th, R = 30 + r() * 150, q = g.createRadialGradient(x, y, 0, x, y, R);
        q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2);
      }
      o.under?.(g, S);
      g.globalAlpha = o.lineA; g.strokeStyle = g.fillStyle = o.line; g.lineWidth = 0.12 * S;
      g.strokeRect(9, 9, tw - 18, th - 18);
      g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), th); g.stroke();
      g.beginPath(); g.arc(X(0), Y(0), 3 * S, 0, 7); g.stroke();
      for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * L), Y(0), 5 * S, 0, 7); g.stroke(); g.beginPath(); g.arc(X(s * (L - 6)), Y(0), 0.13 * S, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${o.wear},${r() * 0.5})`; g.fillRect(r() * tw, r() * th, 2 + r() * 9, 1 + r() * 4); }
      o.over?.(g, S);
      speckle(g, tw, th, 11000, 0.12, this.seed + 3);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * W), new THREE.MeshLambertMaterial({ map }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.g.add(m);
  }

  /** Dinding pembatas setinggi papan fisika, plus tiang dan jaring di atasnya. */
  walls(o: { draw: (g: Ctx, w: number, h: number, len: number, r: () => number) => void; cap: string; post: THREE.Material; postR: number; net: string }) {
    const cap = lam(o.cap);
    const wall = (len: number, x: number, z: number, rot: number, n: number) => {
      const w = len > 12 ? 2048 : 512, side = new THREE.MeshLambertMaterial({ map: canvasTexture(w, 128, (g) => { o.draw(g, w, 128, len, rnd(this.seed + n)); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 118, w, 10); }) });
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, BH, 0.2), [cap, cap, cap, cap, side, side]);
      m.rotation.y = rot; m.receiveShadow = true; this.add(m, x, BH / 2, z);
    };
    wall(2 * L, 0, -W - 0.1, 0, 11); wall(2 * L, 0, W + 0.1, Math.PI, 12);
    const netT = canvasTexture(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(0, 0, 64, 64); });
    netT.wrapS = netT.wrapT = THREE.RepeatWrapping;
    const nm = new THREE.MeshLambertMaterial({ map: netT, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, color: o.net });
    const net = (w: number, h: number, x: number, y: number, z: number, rot: number) => {
      const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.3, uv.getY(i) * h / 0.3);
      const m = new THREE.Mesh(geo, nm); m.rotation.y = rot; this.add(m, x, y, z);
    };
    const posts: Spot[] = [], top = FH - 0.8, mid = BH + (top - BH) / 2;
    net(2 * L, top - BH, 0, mid, -W - 0.1, 0);
    for (let x = -L; x <= L; x += 3.75) posts.push({ x, z: -W - 0.1, sy: top + this.r() * 0.25 });
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        const len = W - GW; wall(len, s * (L + 0.1), k * (GW + len / 2), -s * Math.PI / 2, 14 + s * 2 + k);
        net(len, top - BH, s * (L + 0.1), mid, k * (GW + len / 2), Math.PI / 2);
        for (const z of [GW * 1.06, W / 2 + 1, W]) posts.push({ x: s * (L + 0.1), z: k * z, sy: top + this.r() * 0.25 });
      }
      net(GW * 2, top - GH, s * (L + 0.1), GH + (top - GH) / 2, 0, Math.PI / 2);
    }
    const geo = new THREE.CylinderGeometry(o.postR * 0.85, o.postR, 1, 7); geo.translate(0, 0.5, 0);
    this.scatter(geo, o.post, posts, true);
    const rail = (len: number, x: number, z: number, alongX: boolean) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(o.postR * 0.6, o.postR * 0.6, len, 6), o.post);
      m.rotation.set(alongX ? 0 : Math.PI / 2, 0, alongX ? Math.PI / 2 : 0); this.add(m, x, top, z);
    };
    rail(2 * L, 0, -W - 0.1, true); for (const s of [-1, 1]) rail(2 * W, s * (L + 0.1), 0, false);
  }

  goals(frame: THREE.Material, thick = 1, net?: string) { for (const s of [1, -1] as const) this.g.add(buildGoal(s, frame, thick, net)); }

  /** Bangku bertingkat di belakang garis samping, plus penonton berdiri di kedua ujung. */
  stands(mat: THREE.Material, rows: number, fill: number, palette: string[], round = true) {
    for (let k = 0; k < rows; k++) {
      const y = 0.4 * k + 0.3, z = -W - 1.7 - k * 1.05;
      const m = round ? new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 24, 9), mat) : new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 0.8), mat);
      if (round) m.rotation.z = Math.PI / 2;
      m.castShadow = m.receiveShadow = true; this.add(m, -1, y - (round ? 0.22 : 0.05), z);
      if (!round || k) for (let x = -12; x <= 10; x += 5.5) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, y, 6), mat); this.add(leg, x, y / 2, z); }
      for (let x = -12.4; x < 10.6; x += 0.7) if (this.r() < fill) this.spots.push({ x: x + this.r() * 0.3, y, z, rot: 0 });
    }
    for (const s of [-1, 1]) for (let z = -7.6; z < 8; z += 0.75) if (Math.abs(z) > 2.5 && this.r() < fill) this.spots.push({ x: s * (L + 0.9 + this.r() * 1.1), y: 0, z, rot: -s * Math.PI / 2 });
    this.palette = palette;
  }
  private palette: string[] = [];
  people(list: { x: number; y?: number; z: number; rot?: number }[], palette?: string[]) { if (palette) this.palette = palette; list.forEach((p) => this.spots.push({ x: p.x, y: p.y ?? 0, z: p.z, rot: p.rot ?? 0 })); }

  scatter(geo: THREE.BufferGeometry, mat: THREE.Material, list: Spot[], cast = false) {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((s, i) => {
      const k = s.s ?? 1; o.position.set(s.x, s.y ?? 0, s.z); o.rotation.y = s.rot ?? 0; o.scale.set(k, s.sy ?? k, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = cast; m.frustumCulled = false; this.g.add(m); return m;
  }

  light(o: { sun: string; power: number; from: Vec; sky: string; earth: string; fill: number; rim?: [string, number, Vec] }) {
    const sun = (this.sun = new THREE.DirectionalLight(o.sun, o.power));
    sun.position.set(...o.from); this.g.add(sun, sun.target);
    const c = sun.shadow.camera; c.left = -18; c.right = 18; c.top = 14; c.bottom = -14; c.near = 2; c.far = 50;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    this.g.add(this.hemi = new THREE.HemisphereLight(o.sky, o.earth, o.fill));
    if (o.rim) { const m = new THREE.DirectionalLight(o.rim[0], o.rim[1]); m.position.set(...o.rim[2]); this.g.add(m); }
  }

  done(fog: THREE.Fog): StadiumScene {
    this.crowd = buildCrowd(this.spots, this.palette, this.seed); this.g.add(this.crowd.mesh);
    mergeStatic(this.g);
    return {
      group: this.g, background: '#' + fog.color.getHexString(), fog, sun: this.sun,
      update: (t, e) => { this.crowd!.update(t, e); this.tick.forEach((f) => f(t)); },
      dispose: () => disposeTree(this.g),
    };
  }
}

// ---------- tekstur ----------
export const bambooMat = (color = '#c9ad5e') => new THREE.MeshLambertMaterial({ color, map: canvasTexture(32, 256, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 256);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(70,50,20,.6)'; g.fillRect(0, i * 43 + 20, 32, 4); g.fillStyle = 'rgba(255,255,240,.7)'; g.fillRect(0, i * 43 + 24, 32, 3); }
  for (let x = 0; x < 32; x += 4) { g.fillStyle = `rgba(90,70,20,${(x % 3) * 0.06})`; g.fillRect(x, 0, 2, 256); }
}) });

/** Papan kayu tegak. */
export function planks(g: Ctx, w: number, h: number, len: number, r: () => number, colors: string[], width = 0.28) {
  const pw = (w / len) * width;
  for (let x = 0; x < w; x += pw) {
    g.fillStyle = colors[(r() * colors.length) | 0]; g.fillRect(x, 0, pw, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(30,18,8,${0.08 + r() * 0.16})`; g.fillRect(x + r() * pw, 0, 1.5, h); }
    g.fillStyle = 'rgba(20,12,6,.75)'; g.fillRect(x, 0, 2.5, h); g.fillStyle = 'rgba(25,20,18,.8)'; g.fillRect(x + pw / 2 - 2, 20, 4, 4); g.fillRect(x + pw / 2 - 2, h - 30, 4, 4);
  }
}
/** Deret bambu tegak dengan dua ikatan. */
export function bambooFence(g: Ctx, w: number, h: number, len: number, r: () => number, tones: string[]) {
  const pw = (w / len) * 0.12;
  g.fillStyle = '#2c2413'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += pw) {
    g.fillStyle = tones[(r() * tones.length) | 0]; const top = r() * 8; g.fillRect(x + 1, top, pw - 2, h);
    g.fillStyle = 'rgba(255,250,210,.28)'; g.fillRect(x + pw * 0.28, top, pw * 0.16, h); g.fillStyle = 'rgba(30,22,5,.4)'; g.fillRect(x + pw * 0.75, top, pw * 0.2, h);
    g.fillStyle = 'rgba(50,36,10,.7)'; for (let y = r() * 40; y < h; y += 38 + r() * 14) g.fillRect(x + 1, y, pw - 2, 2);
  }
  for (const y of [26, 88]) { g.fillStyle = '#4a3416'; g.fillRect(0, y, w, 8); g.fillStyle = 'rgba(255,230,170,.2)'; g.fillRect(0, y, w, 2); }
}

// ---------- tanaman ----------
export const leafMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const jitter = (g: THREE.BufferGeometry, k: number, seed: number, above = 0) => {
  const p = g.attributes.position, h = (x: number, y: number, z: number) => { const s = Math.sin(x * 91.7 + y * 47.3 + z * 73.1 + seed) * 43758.5; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > above) p.setXYZ(i, x + h(x, y, z) * k, y + h(y, z, x) * k, z + h(z, x, y) * k); }
  g.computeVertexNormals(); return g;
};
/** `lite` = versi ringan untuk pohon di kejauhan. */
export function treeGeo(leaf: string, dark: string, seed = 1, lite = false) {
  const m = new MeshBuilder(), bark = C('#5b4128'), r = rnd(seed + 5);
  m.loft([{ y: -0.1, rx: 0.3, rz: 0.3 }, { y: 0.6, rx: 0.19, rz: 0.19 }, { y: 2.8, rx: 0.14, rz: 0.14, cx: 0.12 }], 7, { color: bark });
  for (let i = 0; i < 6; i++) { const a = i * 1.05, d = i ? 1.05 : 0; m.ellipsoid([Math.sin(a) * d, 3.5 + r() * 1.1 + (i ? 0 : 0.9), Math.cos(a) * d], [1.25 + r() * 0.35, 0.95 + r() * 0.3, 1.25 + r() * 0.35], C(leaf).lerp(C(dark), r()), undefined, lite ? 6 : 8, lite ? 4 : 6); }
  return jitter(m.build(false), 0.28, seed, 2.4);
}
export function pineGeo(leaf: string, dark: string) {
  const m = new MeshBuilder();
  m.loft([{ y: -0.2, rx: 0.2, rz: 0.2 }, { y: 1.8, rx: 0.13, rz: 0.13 }], 6, { color: C('#4a3020') });
  for (let i = 0; i < 4; i++) { const y = 1.1 + i * 1.25, s = 1.75 - i * 0.38; m.loft([{ y, rx: s, rz: s, color: C(dark) }, { y: y + 0.8, rx: s * 0.52, rz: s * 0.52, color: C(leaf) }, { y: y + 1.9, rx: 0.02, rz: 0.02, color: C(leaf) }], 8, { capBottom: true }); }
  return m.build(false);
}
export function palmGeo(seed = 1, lite = false) {
  const cuts = lite ? 3 : 8;
  const m = new MeshBuilder(), r = rnd(seed + 3), bend = 1.5, H = 6.2, at = (t: number) => bend * t * t;
  m.loft(Array.from({ length: cuts + 1 }, (_, i) => { const t = i / cuts; return { y: t * H - 0.1, rx: 0.2 - t * 0.09 + (i % 2) * 0.012, rz: 0.2 - t * 0.09, cx: at(t), color: C(i % 2 ? '#8a7050' : '#a0855f') }; }), lite ? 5 : 8);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + r() * 0.3, len = 2.5 + r() * 0.5, up = 0.35 + (i % 3) * 0.35, c = C('#3f8f3a').lerp(C('#7fae3c'), r());
    m.grid(2, lite ? 3 : 7, (u, v) => {
      const d = v * len, w = Math.sin(Math.min(1, v * 1.15 + 0.08) * Math.PI) * 0.34 * (u - 0.5) * 2, y = H + up * d - 0.42 * d * d - Math.abs(w) * 0.55;
      return { p: new THREE.Vector3(at(1) + Math.sin(a) * d + Math.cos(a) * w, y, Math.cos(a) * d - Math.sin(a) * w), c: u === 0.5 ? c.clone().multiplyScalar(1.25) : c };
    });
  }
  if (!lite) for (let i = 0; i < 4; i++) m.ellipsoid([at(1) + Math.sin(i * 1.6) * 0.2, H - 0.22, Math.cos(i * 1.6) * 0.2], [0.14, 0.17, 0.14], C('#6f7a2c'), undefined, 6, 5);
  return m.build(false);
}
/** Rumpun daun: padi, rumput, atau pisang tergantung ukuran. */
export function tuftGeo(blades: number, h: number, w: number, lean: number, a: string, b: string) {
  const m = new MeshBuilder();
  for (let i = 0; i < blades; i++) {
    const t = i * 2.4, k = 0.75 + ((i * 7) % 5) * 0.08;
    m.grid(1, 3, (u, v) => { const s = (u - 0.5) * w * Math.sin((0.25 + v * 0.75) * Math.PI) , d = lean * v * v; return { p: new THREE.Vector3(Math.sin(t) * d + Math.cos(t) * s, h * k * (v - 0.25 * v * v * lean), Math.cos(t) * d - Math.sin(t) * s), c: C(a).lerp(C(b), v) }; });
  }
  return m.build(false);
}

/** Cincin bukit di kejauhan. */
export function hills(a: Arena, o: { r0: number; r1: number; h: number; low: string; high: string; seed: number; z?: (ang: number) => number }) {
  const m = new MeshBuilder(), n = 72, f = (x: number) => Math.sin(x * 3 + o.seed) * 0.35 + Math.sin(x * 7 + o.seed * 2) * 0.22 + Math.sin(x * 17 + o.seed) * 0.1;
  m.grid(n, 5, (u, v) => {
    const ang = u * Math.PI * 2, R = o.r0 + (o.r1 - o.r0) * v, y = o.h * Math.sin(v * Math.PI * 0.5) * Math.max(0.08, 0.6 + f(ang)) * (o.z?.(ang) ?? 1) + Math.sin(ang * 29 + v * 9) * 0.5 * v;
    return { p: new THREE.Vector3(Math.sin(ang) * R, y - 0.2, Math.cos(ang) * R), c: C(o.low).lerp(C(o.high), v) };
  }, true);
  const mesh = new THREE.Mesh(m.build(false), leafMat()); a.g.add(mesh);
}

/** Rumah beratap pelana: dinding bertekstur dengan pintu dan jendela. */
export function house(o: { w: number; d: number; h: number; wall: string; roof: string; trim: string; stilts?: number; open?: boolean; thatch?: boolean }) {
  const g = new THREE.Group(), st = o.stilts ?? 0, put = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (!o.open) {
    const f = once(`f${o.wall}${o.trim}`, () => new THREE.MeshLambertMaterial({ map: canvasTexture(256, 128, (c) => {
      c.fillStyle = o.wall; c.fillRect(0, 0, 256, 128); speckle(c, 256, 128, 500, 0.12);
      c.fillStyle = 'rgba(60,45,30,.35)'; c.fillRect(0, 104, 256, 24);
      c.fillStyle = o.trim; c.fillRect(106, 34, 44, 94); for (const x of [26, 178]) { c.fillRect(x, 34, 52, 46); }
      c.fillStyle = '#26323a'; for (const x of [31, 183]) { c.fillRect(x, 39, 19, 36); c.fillRect(x + 23, 39, 19, 36); }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(126, 38, 3, 90); c.fillRect(0, 0, 256, 8);
    }) })), side = lam(o.wall);
    // muka rumah dipisah dari badannya: mesh berbahan banyak tidak bisa digabung
    put(new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), side), 0, st + o.h / 2, 0);
    put(new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), f), 0, st + o.h / 2, o.d / 2 + 0.01);
  }
  const wood = lam('#6b4a2c');
  if (st || o.open) {
    put(new THREE.Mesh(new THREE.BoxGeometry(o.w, 0.14, o.d), wood), 0, st || 0.5, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, st + o.h, 6), wood), x * (o.w / 2 - 0.12), (st + o.h) / 2, z * (o.d / 2 - 0.12));
  }
  // atap pelana sebagai prisma, genteng atau rumbia lewat tekstur
  const s = new THREE.Shape(), rw = o.d / 2 + 0.6, rh = o.d * 0.42; s.moveTo(-rw, 0); s.lineTo(0, rh); s.lineTo(rw, 0); s.lineTo(rw - 0.12, -0.08); s.lineTo(0, rh - 0.18); s.lineTo(-rw + 0.12, -0.08); s.closePath();
  const roofMat = once(`r${o.roof}${o.thatch}`, () => {
  const tex = canvasTexture(64, 64, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64);
    if (o.thatch) for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(40,25,8,${0.1 + (i % 5) * 0.07})`; c.fillRect((i * 37) % 64, (i * 23) % 64, 1.5, 14); }
    else for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = `rgba(30,8,0,${0.1 + ((x * 5 + y * 3) % 4) * 0.06})`; c.fillRect(x * 16, y * 16, 15, 16); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x * 16, y * 16 + 13, 16, 3); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshLambertMaterial({ color: o.roof, map: tex, side: THREE.DoubleSide });
  });
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: o.w + 1, bevelEnabled: false }), roofMat);
  roof.rotation.y = Math.PI / 2; put(roof, -(o.w + 1) / 2, st + o.h, 0);
  if (!o.open) { // dinding segitiga di bawah atap
    const t = new THREE.Shape(); t.moveTo(-o.d / 2, 0); t.lineTo(0, rh * 0.82); t.lineTo(o.d / 2, 0); t.closePath();
    for (const x of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(t), new THREE.MeshLambertMaterial({ color: o.wall, side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; put(m, x * o.w / 2, st + o.h, 0); }
  }
  return g;
}

/** Untaian bendera kecil di antara dua titik. */
export function bunting(a: Arena, p: Vec, q: Vec, colors: string[], sag = 0.9) {
  const v = new THREE.Vector3(...p), w = new THREE.Vector3(...q), mid = v.clone().lerp(w, 0.5); mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(v, mid, w), n = Math.round(v.distanceTo(w) / 0.55), m = new MeshBuilder();
  for (let i = 0; i < n; i++) {
    const c = curve.getPoint((i + 0.5) / n), d = curve.getTangent((i + 0.5) / n).multiplyScalar(0.17), col = C(colors[i % colors.length]);
    m.grid(1, 1, (u, k) => ({ p: new THREE.Vector3(c.x + d.x * (u * 2 - 1) * (1 - k), c.y - k * 0.36 + d.y * (u * 2 - 1) * (1 - k), c.z + d.z * (u * 2 - 1) * (1 - k)), c: col }));
  }
  a.g.add(new THREE.Mesh(m.build(false), leafMat()));
  a.g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(16)), new THREE.LineBasicMaterial({ color: '#2a2622' })));
}

/** Partikel suasana (daun, kunang-kunang, serbuk). Seluruh geraknya di shader, jadi nyaris gratis. */
export function drift(a: { g: THREE.Group; onTick(f: (t: number) => void): void; r(): number }, o: { n: number; color: string; size: number; fall: number; sway: number; top: number; glow?: boolean; blink?: boolean; leaf?: boolean }) {
  const pos = new Float32Array(o.n * 3), seed = new Float32Array(o.n);
  for (let i = 0; i < o.n; i++) { pos.set([(a.r() - 0.5) * 44, a.r() * o.top, -20 + a.r() * 32], i * 3); seed[i] = a.r(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const map = canvasTexture(32, 32, (g) => {
    if (o.leaf) { g.fillStyle = '#fff'; g.translate(16, 16); g.rotate(0.7); g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, 7); g.fill(); return; }
    const q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32);
  });
  const mat = new THREE.PointsMaterial({ color: o.color, size: o.size, map, transparent: true, depthWrite: false, alphaTest: o.leaf ? 0.4 : 0, blending: o.glow ? THREE.AdditiveBlending : THREE.NormalBlending });
  const time = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = 'uniform float uT; attribute float aSeed;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y = mod(position.y - uT * ${o.fall.toFixed(3)} * (0.6 + aSeed * 0.8), ${o.top.toFixed(1)});
        transformed.x += sin(uT * (0.4 + aSeed) + aSeed * 40.0) * ${o.sway.toFixed(2)};
        transformed.z += cos(uT * (0.3 + aSeed * 0.7) + aSeed * 23.0) * ${(o.sway * 0.7).toFixed(2)};`)
      .replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>
        gl_PointSize *= ${o.blink ? 'max(0.0, sin(uT * (1.0 + aSeed) + aSeed * 60.0))' : '(0.6 + aSeed * 0.8)'};`);
  };
  const m = new THREE.Points(geo, mat); m.frustumCulled = false; a.g.add(m); a.onTick((t) => { time.value = t; });
}

/** Layang-layang di langit, menarik ekor. */
export function kites(a: Arena, list: [number, number, number, string, string][]) {
  list.forEach(([x, y, z, c, d], i) => {
    const m = new MeshBuilder(), v = (p: number, q: number) => new THREE.Vector3(p, q, 0);
    for (const s of [-1, 1]) m.grid(1, 1, (u, k) => ({ p: v(s * u * (k < 0.5 ? 0 : 1) * 0.8, k < 0.5 ? (u < 0.5 ? 1 : 1) : (u < 0.5 ? -1.1 : 0.2)), c: C(s > 0 ? c : d) }));
    for (let k = 0; k < 7; k++) m.grid(1, 1, (u, w) => ({ p: v(Math.sin(k * 0.9) * 0.18 + (u - 0.5) * 0.16, -1.1 - k * 0.42 - w * 0.34), c: C(k % 2 ? c : d) }));
    const o = new THREE.Mesh(m.build(false), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); o.userData.live = true; o.scale.setScalar(1.5); a.add(o, x, y, z);
    a.onTick((t) => { o.position.set(x + Math.sin(t * 0.35 + i * 2) * 2.2, y + Math.sin(t * 0.6 + i) * 0.8, z); o.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.35; });
  });
}
