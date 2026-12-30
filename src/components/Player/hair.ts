import * as THREE from 'three';
import { hairline, headPoint, type Face } from './head';
import type { MeshBuilder, Surf } from './meshBuilder';

const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
const V = THREE.Vector3;
const col = (c: string) => new THREE.Color(c);
const HAIR: Surf = [0.7, 0, 0];

/** Lapisan dasar yang menutup kulit kepala, bergaris searah helai. */
function shell(m: MeshBuilder, l: Face, c: THREE.Color, thick: (az: number, el: number) => number, d: number, line = 0, grain = 1) {
  const nu = Math.round(40 * d), nv = Math.round(18 * d);
  m.grid(nu, nv, (u, v) => {
    const az = (u - 0.5) * Math.PI * 2, hl = hairline(az, line), el = hl - 0.05 + v * (Math.PI / 2 - hl + 0.05);
    const edge = Math.min(1, v * 6), i = Math.round((u % 1) * nu), t = thick(az, el);
    const n = 1 + (hash(i, Math.round(v * nv * 0.5)) - 0.5) * 0.35 * grain;
    return { p: headPoint(l, az, el, v === 0 ? -0.004 : t * edge * (v > 0.97 ? 1 : n)), c: c.clone().multiplyScalar(0.62 + hash(i + 7, 3) * 0.5 + v * 0.15), s: HAIR };
  });
}
/** Satu gumpal rambut: dari akar mengikuti `dir`, jatuh oleh `drop`, meruncing. */
function lock(m: MeshBuilder, root: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, drop: number, c: THREE.Color, o: { sway?: number; flat?: number; curl?: number; tip?: number; n?: number; segs?: number } = {}) {
  const n = o.n ?? 4, pts: THREE.Vector3[] = [], rad: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = root.clone().addScaledVector(dir, len * t); p.y -= drop * t * t;
    if (o.curl) { p.x += Math.sin(t * 9 + root.x * 80) * o.curl * t; p.z += Math.cos(t * 9 + root.x * 80) * o.curl * t; }
    pts.push(p); rad.push(r * (i === 0 ? 0.8 : 1 - (1 - (o.tip ?? 0.12)) * t ** 1.6));
  }
  m.strand(pts, rad, o.segs ?? 4, (t) => c.clone().multiplyScalar(0.7 + t * 0.55), { flat: o.flat ?? 0.5, normal: root.clone().sub(new V(0, 0.115, 0)).normalize(), s: (t) => [0.62, 0, (o.sway ?? 0) * t * t] });
}
const normalAt = (l: Face, az: number, el: number) => headPoint(l, az, el, 0.05).sub(headPoint(l, az, el)).normalize();

export function addHair(m: MeshBuilder, l: Face, d: number) {
  const wide = d < 0.45 ? 1.45 : 1, few = (n: number) => Math.round(n * (d < 0.45 ? 0.5 : 1)); // jauh: helai lebih sedikit tapi lebih gemuk
  const c = col(l.hairColor), covered = l.accessory === 'cap' || l.accessory === 'beanie';
  const tone = (i: number) => c.clone().multiplyScalar(0.8 + hash(i, 5) * 0.45);
  const flat = (t: number) => () => (covered ? Math.min(t, 0.005) : t);
  /** sebar gumpal merata di atas garis rambut */
  const scatter = (n: number, min: number, f: (az: number, el: number, i: number) => void, line = 0) => {
    n = Math.round(n * Math.min(1, 0.12 + d * 0.88));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * (1 - Math.sin(min)), el = Math.asin(y), az = wrap(i * 2.39996);
      if (el > hairline(az, line) + 0.04) f(az, el, i);
    }
  };
  switch (l.hair) {
    case 'bald': break;
    case 'buzz': shell(m, l, c, flat(0.0035), d, 0, 0.4); break;
    case 'fade': // samping tipis, atas bertekstur jatuh ke depan
      shell(m, l, c, (_a, el) => (covered ? 0.004 : 0.003 + Math.max(0, el - 0.55) * 0.022), d, 0, 0.6);
      if (!covered) scatter(130, 0.62, (az, el, i) => {
        const n = normalAt(l, az, el), dir = n.clone().multiplyScalar(0.55).add(new V((hash(i, 1) - 0.5) * 0.7, 0.25, 0.75)).normalize();
        lock(m, headPoint(l, az, el, 0.002), dir, 0.036 + hash(i, 2) * 0.022, 0.0105 * wide, 0.012, tone(i));
      });
      break;
    case 'short':
      shell(m, l, c, (_a, el) => (covered ? 0.005 : 0.008 + Math.max(0, el) * 0.007), d);
      if (!covered) scatter(150, 0.05, (az, el, i) => {
        const n = normalAt(l, az, el), part = Math.sin(az) > -0.25 ? 1 : -1;
        const dir = n.clone().multiplyScalar(0.32).add(new V(part * 0.55 * Math.max(0.2, el), -0.35 + el * 0.35, Math.cos(az) * 0.6 * Math.max(0, el))).normalize();
        lock(m, headPoint(l, az, el, 0.005), dir, 0.034 + Math.max(0, el) * 0.014, 0.011 * wide, 0.004, tone(i), { flat: 0.4 });
      });
      break;
    case 'spiky':
      shell(m, l, c, flat(0.008), d);
      if (!covered) scatter(130, 0.3, (az, el, i) => {
        const dir = normalAt(l, az, el).multiplyScalar(0.42).add(new V((hash(i, 6) - 0.5) * 0.35, 0.8, 0.2)).normalize();
        lock(m, headPoint(l, az, el, 0.002), dir, 0.034 + Math.max(0, el) * 0.022 + hash(i, 2) * 0.016, 0.0185 * wide, -0.004, tone(i), { flat: 0.8, tip: 0.02, segs: 5 });
      });
      break;
    case 'afro':
    case 'curly': {
      const R = l.hair === 'afro' ? 0.056 : 0.024;
      shell(m, l, c, (az, el) => (covered ? 0.005 : R * (0.55 + 0.45 * Math.max(0, Math.sin(el + 0.35))) + 0.004 * Math.sin(az * 17) * Math.sin(el * 19)), d, l.hair === 'afro' ? -0.06 : 0, 0.7);
      if (!covered) scatter(l.hair === 'afro' ? 190 : 150, l.hair === 'afro' ? -0.1 : 0.08, (az, el, i) => {
        const n = normalAt(l, az, el), p = headPoint(l, az, el, R * (0.55 + 0.45 * Math.max(0, Math.sin(el + 0.35))) - 0.003), r = (l.hair === 'afro' ? 0.0125 : 0.0115) * (0.8 + hash(i, 4) * 0.5) * wide;
        m.ellipsoid([p.x + n.x * 0.002, p.y, p.z], [r, r, r], tone(i), undefined, 5, 4, [0.75, 0, 0]);
      });
      break;
    }
    case 'cornrows': {
      shell(m, l, c.clone().lerp(col(l.skin), 0.35), flat(0.002), d, 0, 0.2);
      if (!covered) for (let k = 0; k < 9; k++) { // baris kepang dari dahi ke tengkuk
        const x = (k - 4) * 0.0165, pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 13; i++) {
          const th = 0.62 + (i / 13) * 2.45, y = Math.sin(th) * Math.cos(Math.abs(k - 4) * 0.21), el = Math.asin(Math.min(1, y)), az = Math.atan2(x / 0.077 * 1.05, Math.cos(th));
          pts.push(headPoint(l, az, el, 0.004 + (i % 2) * 0.0022));
        }
        pts.push(pts[13].clone().add(new V(0, -0.045, -0.006)), pts[13].clone().add(new V(0, -0.085, -0.004)));
        m.strand(pts, pts.map((_, i) => (i > 14 ? 0.004 : 0.0078)), 5, (t) => c.clone().multiplyScalar(0.75 + (Math.round(t * 15) % 2) * 0.35), { s: (t) => [0.55, 0, t > 0.88 ? 0.5 : 0] });
      }
      break;
    }
    case 'mohawk':
      shell(m, l, c.clone().lerp(col('#120c08'), 0.72), flat(0.0025), d, 0, 0.3);
      if (!covered) for (let i = 0, N = few(46); i < N; i++) {
        const a = 0.55 + (i / (N - 1)) * 2.15, az = a < Math.PI / 2 ? 0 : Math.PI, el = a < Math.PI / 2 ? a : Math.PI - a, off = ((i % 3) - 1) * 0.0105;
        const p = headPoint(l, az, el, -0.002); p.x += off;
        lock(m, p, normalAt(l, az, el).add(new V(off * 9, 0.2, -0.2)).normalize(), 0.062 + hash(i, 1) * 0.022, 0.0125 * wide, 0, tone(i), { flat: 0.7, tip: 0.1, segs: 5 });
      }
      break;
    case 'long':
      shell(m, l, c, flat(0.011), d, -0.04);
      for (let i = 0, N = few(46); i < N; i++) { // helai jatuh melewati tengkuk
        const az = Math.PI + (i / (N - 1) - 0.5) * 4.0, side = Math.abs(wrap(az)), p = headPoint(l, az, covered ? 0.12 : 0.34 + (i % 3) * 0.1, 0.007);
        lock(m, p, new V(Math.sin(az) * 0.2, -1, Math.cos(az) * 0.2 - 0.05).normalize(), 0.2 + hash(i, 2) * 0.05 + (side > 2 ? 0.03 : 0), 0.0165 * wide, 0, tone(i), { sway: 1, n: d < 0.45 ? 3 : 6, flat: 0.45, tip: 0.35 });
      }
      break;
    case 'dreads':
      shell(m, l, c, flat(0.012), d, 0, 1.4);
      for (let i = 0, N = few(34); i < N; i++) {
        const az = Math.PI + (i / (N - 1) - 0.5) * 4.3, p = headPoint(l, az, covered ? 0.05 : 0.2 + (i % 3) * 0.24, 0.006);
        lock(m, p, new V(Math.sin(az) * 0.42, -0.8, Math.cos(az) * 0.42).normalize(), 0.17 + hash(i, 2) * 0.07, 0.0105 * wide, 0.035, tone(i), { sway: 1, n: d < 0.45 ? 3 : 6, flat: 1, tip: 0.7, curl: 0.006, segs: d < 0.45 ? 4 : 5 });
      }
      break;
    case 'bun':
      shell(m, l, c, (_a, el) => (covered ? 0.005 : 0.007 + Math.max(0, el) * 0.002), d, 0, 0.7);
      if (!covered) {
        for (let i = 0; i < 30; i++) { // helai ditarik ke cepol
          const az = (i / 30) * Math.PI * 2, a = headPoint(l, az, hairline(az) + 0.1, 0.004), e = new V(0, 0.225, -0.058), mid = headPoint(l, az, 0.95, 0.007);
          m.strand([a, a.clone().lerp(mid, 0.55).addScaledVector(normalAt(l, az, 0.6), 0.004), mid, e], [0.007, 0.0095, 0.0085, 0.005], 4, () => tone(i), { flat: 0.45, normal: normalAt(l, az, 0.6), s: () => HAIR });
        }
        m.ellipsoid([0, 0.243, -0.064], [0.037, 0.034, 0.037], c, undefined, 12, 8, HAIR);
        for (let i = 0; i < 9; i++) { const q = i * 0.7; m.ellipsoid([Math.sin(q) * 0.026, 0.243 + Math.cos(q * 2) * 0.012, -0.064 + Math.cos(q) * 0.026], [0.014, 0.012, 0.014], tone(i), undefined, 6, 4, HAIR); }
        m.ellipsoid([0, 0.222, -0.058], [0.026, 0.008, 0.026], col(l.accessory === 'headband' ? l.accessoryColor : '#17171b'), undefined, 10, 4, [0.8, 0, 0]);
      }
      break;
  }
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Telinga dan aksesori kepala, satu mesh dengan rambut. */
export function addEars(m: MeshBuilder, l: Face, d = 1) {
  const skin = col(l.skin), dark = skin.clone().multiplyScalar(0.55);
  for (const s of [-1, 1]) {
    m.grid(Math.max(6, Math.round(14 * d)), Math.max(4, Math.round(10 * d)), (u, v) => {
      const a = (u - 0.5) * Math.PI * 2, t = (v - 0.5) * Math.PI, ca = Math.cos(t);
      const out = Math.sin(a) * ca * s, y = Math.sin(t), z = Math.cos(a) * ca, rim = Math.hypot(y * 0.95, z);
      const dent = out * s > 0 ? 0.9 * Math.exp(-((rim / 0.55) ** 2)) : 0; // cekungan daun telinga
      const lobe = y < -0.4 ? 0.72 : 1;
      return { p: new V(s * 0.0775 + out * 0.009 * (1 - dent * 1.3) + s * (z < 0 ? -z * 0.008 : 0), 0.113 + y * 0.0285, -0.006 + z * 0.016 * lobe - y * 0.004), c: skin.clone().lerp(dark, dent * 0.75), s: [0.6, 0, 0] as Surf };
    }, s < 0 && false);
  }
}
export function addHeadgear(m: MeshBuilder, l: Face, d: number) {
  const c = col(l.accessoryColor), dark = c.clone().multiplyScalar(0.62), nu = Math.round(36 * d), CLOTH: Surf = [0.9, 0.25, 0];
  if (l.accessory === 'headband') {
    m.grid(nu, 5, (u, v) => ({ p: headPoint(l, (u - 0.5) * Math.PI * 2, 0.4 + v * 0.28, 0.0135 + 0.003 * Math.sin(v * Math.PI)), c: v < 0.15 || v > 0.85 ? dark : c, s: CLOTH }));
    for (const s of [-1, 1]) { // ujung ikatan di belakang, ikut berkibar
      const p = headPoint(l, Math.PI, 0.5, 0.016);
      m.strand([p, p.clone().add(new V(s * 0.014, -0.04, -0.016)), p.clone().add(new V(s * 0.03, -0.09, -0.016)), p.clone().add(new V(s * 0.036, -0.13, -0.008))], [0.007, 0.012, 0.013, 0.012], 6, () => c, { flat: 0.25, s: (t) => [0.9, 0.25, t * 1.3] });
    }
  } else if (l.accessory === 'cap' || l.accessory === 'beanie') {
    const beanie = l.accessory === 'beanie', low = beanie ? 0.24 : 0.36;
    m.grid(nu, 12, (u, v) => {
      const az = (u - 0.5) * Math.PI * 2, el = low + v * (Math.PI / 2 - low), rib = beanie ? 0.0016 * Math.sin(u * Math.PI * 2 * 22) : 0;
      const cuff = beanie && v < 0.26 ? 0.008 : 0, seam = !beanie && Math.abs(Math.sin(u * Math.PI * 6)) < 0.12;
      return { p: headPoint(l, az, el, (beanie ? 0.0165 + 0.016 * Math.sin(v * 2.6) : 0.012 + 0.009 * Math.sin(v * 3)) + rib + cuff), c: seam ? dark : beanie && v < 0.26 ? dark : c, s: CLOTH };
    });
    if (beanie) m.ellipsoid([0, 0.279, 0.0], [0.024, 0.022, 0.024], c, undefined, 8, 6, CLOTH);
    else {
      m.ellipsoid([0, 0.258, 0.01], [0.007, 0.005, 0.007], dark, undefined, 6, 4, CLOTH);
      m.grid(16, 6, (u, v) => { // lidah topi melengkung
        const a = (u - 0.5) * 2, r = 0.066 + v * 0.072 * Math.sqrt(Math.max(0, 1 - a * a * 0.8));
        return { p: new V(Math.sin(a * 1.15) * r * 0.98, 0.176 - a * a * 0.026 - v * 0.01, 0.03 + Math.cos(a * 1.15) * r + 0.008), c: v > 0.9 ? dark : c, s: CLOTH };
      });
      m.grid(16, 6, (u, v) => { const a = (u - 0.5) * 2, r = 0.066 + v * 0.072 * Math.sqrt(Math.max(0, 1 - a * a * 0.8)); return { p: new V(Math.sin(a * 1.15) * r * 0.98, 0.1725 - a * a * 0.026 - v * 0.01, 0.03 + Math.cos(a * 1.15) * r + 0.008), c: dark, s: CLOTH }; }, true);
    }
  }
}
