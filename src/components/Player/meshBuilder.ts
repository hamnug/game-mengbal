import * as THREE from 'three';

/** Sifat permukaan per titik: kekasaran, kekuatan lipatan kain, dan kelenturan (ikut mengayun). */
export type Surf = [rough: number, fabric: number, sway: number];
type Bones = [number, number][];

export interface Ring {
  y: number; rx: number; rz: number; cx?: number; cz?: number;
  color?: THREE.Color;
  /** pasangan [indeks tulang, bobot] */
  bones?: Bones;
  v?: number;
  s?: Surf;
}
export interface LoftOptions {
  color?: THREE.Color; bones?: Bones; xf?: THREE.Matrix4; capTop?: boolean; capBottom?: boolean;
  s?: Surf;
  /** jarak antar cincin hasil penghalusan (m); kosong = pakai cincin apa adanya */
  step?: number;
  /** pengali jari-jari menurut sudut (0 = depan) dan tinggi, untuk otot dan lipatan */
  shape?: (a: number, y: number) => number;
  /** memetakan ulang koordinat tekstur mendatar */
  u?: (u: number) => number;
  tint?: (a: number, y: number, c: THREE.Color) => THREE.Color;
}
interface Point { p: THREE.Vector3; c: THREE.Color; b?: Bones; s?: Surf; uv?: [number, number] }

const SKIN: Surf = [0.6, 0, 0];

const mixBones = (a: Bones | undefined, b: Bones | undefined, t: number): Bones | undefined => {
  if (!a || !b || a === b) return a ?? b;
  const m = new Map<number, number>();
  a.forEach(([i, w]) => m.set(i, w * (1 - t))); b.forEach(([i, w]) => m.set(i, (m.get(i) ?? 0) + w * t));
  return [...m].sort((x, y) => y[1] - x[1]).slice(0, 4);
};

/** Haluskan deret cincin dengan kurva Hermite supaya siluetnya tidak patah-patah. */
function smooth(rs: Ring[], step: number): Ring[] {
  const n = rs.length, at = [0];
  for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(rs[i].y - rs[i - 1].y, rs[i].rx - rs[i - 1].rx) + 1e-4);
  const get = (r: Ring) => [r.y, r.rx, r.rz, r.cx ?? 0, r.cz ?? 0];
  const P = rs.map(get);
  const tan = P.map((_, i) => P[i].map((_v, k) => {
    if (i === 0 || i === n - 1) return 0;
    const a = (P[i][k] - P[i - 1][k]) / (at[i] - at[i - 1]), b = (P[i + 1][k] - P[i][k]) / (at[i + 1] - at[i]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b); // monoton: tidak pernah melewati cincin asal
  }));
  const out: Ring[] = [];
  for (let i = 0; i < n - 1; i++) {
    const len = at[i + 1] - at[i], m = Math.max(1, Math.round(len / step));
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t;
      const q = P[i].map((v, k) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * len * tan[i][k] + (3 * t2 - 2 * t3) * P[i + 1][k] + (t3 - t2) * len * tan[i + 1][k]);
      const a = rs[i], b = rs[i + 1], near = t < 0.5 ? a : b;
      out.push({
        y: q[0], rx: q[1], rz: q[2], cx: q[3], cz: q[4], color: near.color, bones: mixBones(a.bones, b.bones, t),
        v: a.v === undefined || b.v === undefined ? undefined : a.v + (b.v - a.v) * t,
        s: a.s && b.s ? [near.s![0], near.s![1], a.s[2] + (b.s[2] - a.s[2]) * t] : near.s,
      });
    }
  }
  out.push(rs[n - 1]);
  return out;
}

/** Perakit geometri berkulit (skinned): loft elips halus, ellipsoid, dan grid bebas. */
export class MeshBuilder {
  private pos: number[] = []; private uv: number[] = []; private col: number[] = []; private surf: number[] = [];
  private si: number[] = []; private sw: number[] = []; private idx: number[] = [];

  private push(p: THREE.Vector3, u: number, v: number, c: THREE.Color, bones: Bones, s: Surf) {
    this.pos.push(p.x, p.y, p.z); this.uv.push(u, v); this.col.push(c.r, c.g, c.b); this.surf.push(s[0], s[1], s[2]);
    for (let i = 0; i < 4; i++) { this.si.push(bones[i]?.[0] ?? 0); this.sw.push(bones[i]?.[1] ?? 0); }
  }

  /** Permukaan parametrik nu x nv; f mengembalikan posisi, warna, tulang. */
  grid(nu: number, nv: number, f: (u: number, v: number, i: number, j: number) => Point, flip = false) {
    const start = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = f(i / nu, j / nv, i, j);
      this.push(q.p, q.uv?.[0] ?? i / nu, q.uv?.[1] ?? j / nv, q.c, q.b ?? [[0, 1]], q.s ?? SKIN);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = start + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1;
      if (flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    return this;
  }

  /** Tabung elips dari bawah ke atas. */
  loft(rings: Ring[], segs: number, opt: LoftOptions = {}) {
    const rs = opt.step ? smooth(rings, opt.step) : [...rings];
    if (opt.capBottom) rs.unshift({ ...rs[0], rx: 0.0001, rz: 0.0001 });
    if (opt.capTop) rs.push({ ...rs[rs.length - 1], rx: 0.0001, rz: 0.0001 });
    const white = new THREE.Color('#fff'), n = rs.length - 1;
    const y0 = rs[0].y, y1 = rs[n].y;
    return this.grid(segs, n, (u, _v, _i, j) => {
      const r = rs[j], a = (u - 0.5) * Math.PI * 2, k = opt.shape ? opt.shape(a, r.y) : 1;
      const p = new THREE.Vector3((r.cx ?? 0) + Math.sin(a) * r.rx * k, r.y, (r.cz ?? 0) + Math.cos(a) * r.rz * k);
      if (opt.xf) p.applyMatrix4(opt.xf);
      const c = r.color ?? opt.color ?? white;
      return { p, c: opt.tint ? opt.tint(a, r.y, c) : c, b: r.bones ?? opt.bones, s: r.s ?? opt.s, uv: [opt.u ? opt.u(u) : u, r.v ?? (r.y - y0) / (y1 - y0 || 1)] };
    });
  }

  ellipsoid(c: [number, number, number], r: [number, number, number], color: THREE.Color, bones?: Bones, nu = 8, nv = 6, s?: Surf) {
    return this.grid(nu, nv, (u, v) => {
      const a = (u - 0.5) * Math.PI * 2, t = (v - 0.5) * Math.PI;
      return { p: new THREE.Vector3(c[0] + Math.sin(a) * Math.cos(t) * r[0], c[1] + Math.sin(t) * r[1], c[2] + Math.cos(a) * Math.cos(t) * r[2]), c: color, b: bones, s };
    });
  }

  /** Untai meruncing dan melengkung di sepanjang titik kendali (helai rambut, jari, tali). */
  strand(pts: THREE.Vector3[], radii: number[], segs: number, color: (t: number) => THREE.Color, o: { flat?: number; bones?: Bones; s?: (t: number) => Surf; normal?: THREE.Vector3 } = {}) {
    const n = pts.length - 1, d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), ref = o.normal ?? new THREE.Vector3(0, 0, 1);
    return this.grid(segs, n, (u, v, _i, j) => {
      d.subVectors(pts[Math.min(n, j + 1)], pts[Math.max(0, j - 1)]).normalize();
      side.crossVectors(d, ref); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, d);
      const a = u * Math.PI * 2, r = radii[j];
      return { p: pts[j].clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * (o.flat ?? 1)), c: color(v), b: o.bones, s: o.s?.(v) };
    });
  }

  build(skinned: boolean, surf = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (surf) g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.surf, 3));
    if (skinned) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    }
    g.setIndex(this.idx);
    g.computeVertexNormals();
    // haluskan sambungan: rata-ratakan normal titik yang berimpit
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    const map = new Map<number, number[]>(), q = (v: number) => Math.round(v * 2e3) + 8192;
    for (let i = 0; i < this.pos.length / 3; i++) {
      const k = (q(this.pos[i * 3]) * 16384 + q(this.pos[i * 3 + 1])) * 16384 + q(this.pos[i * 3 + 2]);
      const l = map.get(k); if (l) l.push(i); else map.set(k, [i]);
    }
    const v = new THREE.Vector3();
    map.forEach((l) => {
      if (l.length < 2) return;
      v.set(0, 0, 0);
      l.forEach((i) => { v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); });
      v.normalize();
      l.forEach((i) => n.setXYZ(i, v.x, v.y, v.z));
    });
    return g;
  }
}
