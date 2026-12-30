import * as THREE from 'three';
import type { Look } from '@/data/players/types';

/** Bentuk kepala dihitung dari azimut dan elevasi, jadi mesh, rambut, dan ekspresi memakai rumus yang sama. */
export interface Face extends Look { f: { eye: number; tilt: number; lip: number; mouth: number; cheek: number; brow: number; chin: number; wide: number; iris: string } }
export const EXPRESSIONS = ['smile', 'open', 'brow', 'angry', 'blink'] as const;
export type Expression = (typeof EXPRESSIONS)[number];

const seedOf = (id: string) => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Ciri wajah tetap untuk tiap pemain, diturunkan dari id-nya. */
export function faceOf(l: Look, id: string): Face {
  let s = seedOf(id) || 1;
  const r = (a: number, b: number) => { s = (Math.imul(s, 48271) >>> 0) % 2147483647 || 7; return a + (b - a) * ((s % 10007) / 10007); };
  return { ...l, f: { eye: r(-0.025, 0.025), tilt: r(-0.02, 0.05), lip: r(0.75, 1.35), mouth: r(0.88, 1.14), cheek: r(0.6, 1.5), brow: r(0.5, 1.4), chin: r(0.6, 1.4), wide: r(0.96, 1.05), iris: ['#2b170c', '#3a2110', '#1d110a', '#4a2f17'][s % 4] } };
}

const G = (d: number, s: number) => Math.exp(-(d * d) / (s * s));
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const EYE = { az: 0.375, el: 0.1 }, MOUTH = -0.507;

export function headPoint(l: Face, az: number, el: number, grow = 0, ex?: Partial<Record<Expression, number>>) {
  const nx = Math.sin(az) * Math.cos(el), ny = Math.sin(el), nz = Math.cos(az) * Math.cos(el), f = l.f, side = Math.abs(az);
  let x = nx * 0.077 * f.wide, y = ny * 0.118, z = nz * 0.096;
  if (ny < 0) { // rahang menyempit ke dagu, dengan sudut rahang
    x *= 1 - Math.pow(-ny, 1.35) * (0.35 - (l.jaw - 1) * 0.85);
    x += Math.sign(nx) * 0.0075 * l.jaw * G(side - 1.15, 0.45) * G(el + 0.62, 0.24);
  }
  x *= 1 - 0.035 * G(side - 1.1, 0.4) * G(el - 0.2, 0.2); // pelipis
  if (nz < 0) { z *= 1.07; if (ny < -0.3) z *= 0.8; }
  const front = step(0.1, 0.4, nz);
  if (front > 0) {
    const eye = side - EYE.az - f.eye, ey = el - EYE.el - Math.sign(eye) * 0;
    let d = 0.0055 * f.brow * G(el - 0.27, 0.075) * G(side - 0.3, 0.34); // tulang alis
    d -= 0.0115 * G(eye, 0.2) * G(ey - 0.01, 0.1); // rongga mata
    d += 0.0068 * G(eye, 0.115) * G(ey, 0.062); // bola mata
    // hidung: batang naik ke ujung lalu jatuh ke bibir atas
    const len = 0.2 + (l.nose - 1) * 0.08, t = (0.17 - el) / (0.17 + len);
    if (t > 0 && el > -0.46) {
      const h = t < 1 ? 0.005 + 0.0165 * Math.pow(t, 1.25) : 0.0215 * Math.max(0, 1 - (t - 1) * 3.6);
      d += h * (0.75 + l.nose * 0.32) * G(az, 0.078 + 0.055 * Math.min(1, t) * l.nose);
      d += 0.0085 * l.nose * G(side - 0.135 * (0.8 + l.nose * 0.2), 0.055) * G(el + len + 0.035, 0.055); // cuping
    }
    d += f.lip * (0.0062 * G(az, 0.21 * f.mouth) * G(el + 0.455, 0.036) + 0.0072 * G(az, 0.18 * f.mouth) * G(el + 0.56, 0.036));
    d -= 0.0045 * G(az, 0.25 * f.mouth) * G(el - MOUTH, 0.02);
    d -= 0.004 * G(az, 0.3) * G(el + 0.69, 0.06);
    d += 0.0085 * f.chin * G(az, 0.4) * G(el + 0.9, 0.15);
    d -= 0.004 * G(side - 0.72, 0.22) * G(el + 0.46, 0.18); // pipi cekung
    z += d * front;
    x += Math.sign(nx) * 0.005 * f.cheek * G(side - 0.8, 0.28) * G(el + 0.12, 0.17) * front;
  }
  if (ex && front > 0) {
    const eye = side - EYE.az - f.eye;
    if (ex.open) { const w = step(MOUTH + 0.012, MOUTH - 0.012, el) * step(1.5, 0.5, side); y -= 0.019 * ex.open * w; z -= 0.005 * ex.open * w; }
    if (ex.smile) {
      const c = G(side - 0.25 * f.mouth, 0.1) * G(el - MOUTH, 0.09);
      y += ex.smile * (0.0085 * c + 0.003 * G(side - 0.5, 0.2) * G(el + 0.22, 0.13)); x += Math.sign(nx) * ex.smile * 0.0055 * c;
      z += ex.smile * (0.0035 * G(side - 0.52, 0.17) * G(el + 0.2, 0.12) - 0.002 * c);
    }
    if (ex.brow) y += ex.brow * 0.0068 * G(side - 0.33, 0.3) * G(el - 0.31, 0.085);
    if (ex.angry) y -= ex.angry * (0.0075 * G(side - 0.17, 0.14) - 0.0015) * G(el - 0.3, 0.09);
    if (ex.blink) { const low = 0.052, w = step(low, low + 0.02, el) * step(0.27, 0.16, el) * G(eye, 0.16); y -= ex.blink * w * (Math.sin(Math.min(el, 0.165)) - Math.sin(low)) * 0.118; z += ex.blink * 0.0015 * w; }
  }
  return new THREE.Vector3(x + nx * grow, 0.115 + y + ny * grow, 0.012 + z + nz * grow);
}

// ---------- pemetaan tekstur: wajah depan mendapat piksel terbanyak ----------
const A = 0.45;
const azOf = (t: number) => Math.PI * (A * t + (1 - A) * t * t * t);
function tOf(az: number) { let t = az / Math.PI; for (let i = 0; i < 6; i++) t -= (azOf(t) - az) / (Math.PI * (A + 3 * (1 - A) * t * t)); return t; }
const KNOTS: [number, number][] = [[-Math.PI / 2, 0], [-1, 0.1], [-0.525, 0.33], [-0.49, 0.37], [0, 0.57], [0.22, 0.73], [0.6, 0.87], [Math.PI / 2, 1]];
const vOf = (el: number) => { let i = 0; while (i < KNOTS.length - 2 && el > KNOTS[i + 1][0]) i++; const [a, va] = KNOTS[i], [b, vb] = KNOTS[i + 1]; return va + ((el - a) / (b - a)) * (vb - va); };
/** Piksel kanvas untuk titik (azimut, elevasi). */
export const facePixel = (az: number, el: number, w: number, h: number): [number, number] => [(tOf(az) * 0.5 + 0.5) * w, (1 - vOf(el)) * h];

const elRows = (n: number) => {
  const rows: number[] = [], seg = (a: number, b: number, k: number) => { const m = Math.max(1, Math.round(k * n)); for (let i = 0; i < m; i++) rows.push(a + ((b - a) * i) / m); };
  seg(-Math.PI / 2, -1, 5); seg(-1, -0.525, 10); seg(-0.525, -0.49, 1); seg(-0.49, 0, 13); seg(0, 0.22, 8); seg(0.22, 0.6, 7); seg(0.6, Math.PI / 2, 7);
  rows.push(Math.PI / 2); return rows;
};

/** Mesh kepala dengan morph target untuk ekspresi. */
export function headGeometry(l: Face, detail: number, faces = true) {
  const nu = Math.round(28 * detail) * 2, rows = elRows(detail), nv = rows.length - 1;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], morph = EXPRESSIONS.map(() => [] as number[]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const az = azOf((i / nu) * 2 - 1), el = rows[j], p = headPoint(l, az, el);
    pos.push(p.x, p.y, p.z); uv.push(i / nu, vOf(el));
    if (faces) EXPRESSIONS.forEach((e, k) => { const q = headPoint(l, az, el, 0, { [e]: 1 }).sub(p); morph[k].push(q.x, q.y, q.z); });
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; idx.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute('normal'); // jahitan belakang
  for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), m = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / m, y / m, z / m); n.setXYZ(b, x / m, y / m, z / m); }
  if (faces) g.morphAttributes.position = morph.map((m) => new THREE.Float32BufferAttribute(m, 3)); g.morphTargetsRelative = faces;
  return g;
}

/** Garis rambut: elevasi terendah yang ditumbuhi rambut pada azimut ini. */
export const hairline = (az: number, line = 0) => { const c = Math.cos(az), s = Math.abs(az); return (c > 0 ? 0.6 * c ** 1.3 - 0.07 * G(az, 0.3) + 0.05 * G(s - 0.62, 0.2) : c * 0.72) + 0.05 - 0.2 * G(s - 1.32, 0.12) + line; };
