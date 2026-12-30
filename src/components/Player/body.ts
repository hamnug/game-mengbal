import * as THREE from 'three';
import type { TeamData } from '@/data/teams';
import type { Look, Stats } from '@/data/players/types';
import { J, restWorld, type Joint } from '@/game/animation/skeleton';
import { MeshBuilder, type LoftOptions, type Ring, type Surf } from './meshBuilder';

const col = (c: string) => new THREE.Color(c), V = THREE.Vector3;
type B = [number, number][];
const SKIN: Surf = [0.58, 0, 0], CLOTH: Surf = [0.88, 0.8, 0], KNIT: Surf = [0.95, 0.25, 0], SHOE: Surf = [0.38, 0, 0], RUBBER: Surf = [0.7, 0, 0];
const G = (d: number, s: number) => Math.exp(-(d * d) / (s * s));

/** Leher, celana, kaki, sepatu, lengan, dan tangan berjari: satu mesh skinned. */
export function bodyGeometry(team: TeamData, l: Look, stats: Stats, d: number) {
  const m = new MeshBuilder(), k = l.bulk, muscle = 0.9 + (stats.strength / 100) * 0.22, legs = 0.94 + (stats.speed + stats.strength) / 200 * 0.12;
  const skin = col(l.skin), ao = (q: number) => skin.clone().multiplyScalar(q);
  const shorts = col(l.bottomColor ?? team.colors.shorts), trim = col(team.colors.secondary), socks = col(l.sockColor ?? team.colors.socks);
  const seg = (n: number) => Math.max(6, Math.round(n * d)), stepAt = (s: number) => s / d;
  // leher dengan otot samping dan jakun; bahu tank memperlihatkan otot trapezius
  const nk = 0.45 + k * 0.55;
  m.loft([
    { y: 1.43, rx: 0.1 * nk, rz: 0.07, cz: -0.008, bones: [[J.chest, 1]], color: ao(0.7) },
    { y: 1.475, rx: 0.072 * nk, rz: 0.06, cz: -0.006, bones: [[J.chest, 0.9], [J.head, 0.1]], color: ao(0.74) },
    { y: 1.505, rx: 0.051 * nk, rz: 0.052, cz: -0.004, bones: [[J.chest, 0.5], [J.head, 0.5]], color: ao(0.8) },
    { y: 1.54, rx: 0.047 * nk, rz: 0.05, cz: -0.002, bones: [[J.chest, 0.1], [J.head, 0.9]], color: ao(0.7) },
    { y: 1.6, rx: 0.047 * nk, rz: 0.052, cz: 0, bones: [[J.head, 1]], color: ao(0.5) }], seg(18), {
    s: SKIN, step: stepAt(0.02), shape: (a, y) => 1 + 0.05 * G(Math.abs(a) - 0.55, 0.22) + (l.jaw > 0.95 ? 0.07 * G(a, 0.16) * G(y - 1.5, 0.018) : 0),
  });
  // panggul
  const wide = l.bottom === 'long' ? 1.07 : 1;
  m.loft([
    { y: 0.845, rx: 0.15 * k, rz: 0.115, bones: [[J.hips, 1]] },
    { y: 0.93, rx: 0.167 * k, rz: 0.126, cz: -0.006, bones: [[J.hips, 1]] },
    { y: 1.03, rx: 0.152 * k, rz: 0.11, bones: [[J.hips, 0.7], [J.spine, 0.3]] },
    { y: 1.045, rx: 0.15 * k, rz: 0.108, bones: [[J.hips, 0.6], [J.spine, 0.4]], color: trim }], seg(22), { color: shorts, capBottom: true, s: CLOTH, step: stepAt(0.04) });

  for (const s of [1, -1] as const) {
    const S = s > 0 ? 'L' : 'R';
    const [th, kn, ft, sh, el, ha] = ['th', 'kn', 'ft', 'sh', 'el', 'ha'].map((n) => J[(n + S) as Joint]);
    const [lx, ly] = restWorld(('th' + S) as Joint), [ax, ay] = restWorld(('sh' + S) as Joint);
    const ky = ly - 0.42, fy = ky - 0.41;
    const ring = (y: number, rx: number, rz: number, bones: B, color: THREE.Color, cz = 0, cx = 0, sf: Surf = CLOTH): Ring => ({ y, rx, rz, bones, color, cx: lx + cx * s, cz, s: sf });
    /** garis samping celana di sisi luar */
    const stripe: LoftOptions['tint'] = (a, _y, c) => (Math.sin(a) * s > 0.93 ? trim : c);
    const sway = (w: number): Surf => [CLOTH[0], CLOTH[1], w];
    if (l.bottom === 'joggers') {
      m.loft([
        ring(fy + 0.045, 0.044, 0.05, [[kn, 1]], trim, 0, 0, KNIT), ring(fy + 0.075, 0.046, 0.052, [[kn, 1]], trim, 0, 0, KNIT),
        ring(fy + 0.08, 0.05, 0.056, [[kn, 1]], shorts), ring(fy + 0.13, 0.066 * k, 0.072, [[kn, 1]], shorts, -0.004, 0, sway(0.25)),
        ring(fy + 0.27, 0.073 * k, 0.08, [[kn, 1]], shorts, -0.01, 0, sway(0.3)), ring(ky - 0.03, 0.071 * k, 0.078, [[kn, 0.7], [th, 0.3]], shorts, 0.002),
        ring(ky + 0.03, 0.074 * k, 0.082, [[kn, 0.35], [th, 0.65]], shorts, 0.006), ring(ky + 0.2, 0.089 * k, 0.1, [[th, 1]], shorts),
        ring(ly - 0.06, 0.093 * k, 0.114, [[th, 0.75], [J.hips, 0.25]], shorts), ring(ly + 0.02, 0.074 * k, 0.098, [[th, 0.1], [J.hips, 0.9]], shorts)],
      seg(18), { step: stepAt(0.032), tint: stripe });
    } else {
      const hem = l.bottom === 'long' ? ky - 0.035 : ky + 0.075, hw = l.bottom === 'long' ? 0.104 : 0.1;
      const hb: B = l.bottom === 'long' ? [[th, 0.8], [kn, 0.2]] : [[th, 1]];
      m.loft([
        ring(hem + 0.05, 0.074 * k, 0.08, [[th, 1]], shorts.clone().multiplyScalar(0.35), 0, 0, sway(0.4)), // sisi dalam
        ring(hem + 0.002, hw * k * 0.96, hw * 1.04, hb, trim, 0, 0.002, sway(1)),
        ring(hem, hw * k, hw * 1.08, hb, trim, 0, 0.002, sway(1)), ring(hem + 0.022, hw * k, hw * 1.08, hb, trim, 0, 0.002, sway(0.95)),
        ring(hem + 0.025, hw * k, hw * 1.08, hb, shorts, 0, 0.002, sway(0.95)),
        ring(ky + 0.24, 0.098 * k * wide, 0.112, [[th, 1]], shorts, 0, 0, sway(0.35)),
        ring(ly - 0.06, 0.093 * k * wide, 0.116, [[th, 0.75], [J.hips, 0.25]], shorts), ring(ly + 0.02, 0.074 * k, 0.098, [[th, 0.1], [J.hips, 0.9]], shorts)],
      seg(20), { step: stepAt(0.035), tint: stripe, shape: (a, y) => 1 + 0.022 * Math.sin(a * 5 + s) * Math.max(0, 1 - (y - hem) / 0.3) });
      // kaki: paha, lutut, dan betis berotot
      const high = l.sockStyle === 'high', top = high ? fy + 0.335 : fy + 0.13;
      const w = (y: number) => { // siluet kaki: [rx, rz, cz]
        const P: [number, number, number, number][] = [[0, 0.036, 0.042, 0], [0.08, 0.036, 0.041, 0], [0.17, 0.046, 0.051, -0.008], [0.26, 0.056, 0.062, -0.017], [0.33, 0.053, 0.058, -0.012], [0.385, 0.049, 0.054, -0.002], [0.42, 0.052, 0.058, 0.004], [0.47, 0.055, 0.061, 0.004], [0.55, 0.066, 0.071, 0.006], [0.65, 0.076, 0.082, 0.004]];
        let i = 0; while (i < P.length - 2 && y > P[i + 1][0]) i++;
        const t = (y - P[i][0]) / (P[i + 1][0] - P[i][0]); return [1, 2, 3].map((c) => P[i][c] + (P[i + 1][c] - P[i][c]) * t) as [number, number, number];
      };
      const bone = (y: number): B => (y < 0.03 ? [[ft, 0.55], [kn, 0.45]] : y < 0.36 ? [[kn, 1]] : y < 0.4 ? [[kn, 0.72], [th, 0.28]] : y < 0.45 ? [[kn, 0.35], [th, 0.65]] : [[th, 1]]);
      const leg = (y: number, c: THREE.Color, pad: number, sf: Surf) => { const [rx, rz, cz] = w(y); return ring(fy + y, (rx * k * legs + pad), rz * legs + pad, bone(y), c, cz, 0, sf); };
      const rows: Ring[] = [], t0 = top - fy;
      for (let y = 0; y < t0 - 0.045; y += 0.035) rows.push(leg(y, socks, 0.003, KNIT));
      rows.push(leg(t0 - 0.04, socks, 0.003, KNIT), leg(t0 - 0.036, trim, 0.0035, KNIT), leg(t0 - 0.018, trim, 0.0035, KNIT), leg(t0 - 0.015, socks, 0.0045, KNIT), leg(t0 - 0.001, socks, 0.0045, KNIT), leg(t0, ao(0.82), 0, SKIN));
      for (let y = t0 + 0.02; y < 0.63; y += 0.032) rows.push(leg(y, ao(Math.min(1, 1.05 - Math.max(0, y - 0.46) * 2.2)), 0, SKIN));
      m.loft(rows, seg(18), { shape: (a, y) => {
        const h = y - fy, back = Math.abs(Math.abs(a) - Math.PI);
        return 1 + 0.07 * G(a, 0.42) * G(h - 0.41, 0.028) - 0.05 * G(Math.abs(a) - 0.75, 0.25) * G(h - 0.415, 0.035) // tempurung lutut
          + 0.05 * G(back - 0.5, 0.35) * G(h - 0.27, 0.05) // dua kepala betis
          + 0.045 * G(Math.abs(a) - 0.6, 0.35) * G(h - 0.5, 0.05); // paha depan
      } });
    }
    shoe(m, l, team, s, lx, fy, ft, kn, seg);

    // lengan: bahu, bisep, siku, lengan bawah
    const arm = k * muscle;
    const cover = l.accessory === 'sleeve' && s > 0 ? col(l.accessoryColor) : null, band = l.accessory === 'wristband' || l.accessory === 'headband' ? col(l.accessoryColor) : null;
    const long = l.top === 'hoodie', sc = cover ?? skin, ss: Surf = cover ? KNIT : SKIN;
    const a = (y: number, rx: number, rz: number, bones: B, c = sc, cz = 0, sf = ss, dx = 0): Ring => ({ y: ay + y, rx: rx * arm, rz: rz * arm, cx: ax - dx * s, cz, bones, color: c, s: sf });
    const rows: Ring[] = [a(-0.55, 0.021, 0.028, [[ha, 0.5], [el, 0.5]], skin, 0, SKIN)];
    if (band && !long) rows.push(a(-0.527, 0.023, 0.029, [[el, 1]], skin, 0, SKIN), a(-0.525, 0.029, 0.035, [[el, 1]], band, 0, KNIT), a(-0.475, 0.03, 0.036, [[el, 1]], band, 0, KNIT), a(-0.473, 0.026, 0.031, [[el, 1]]));
    if (long) rows.push(a(-0.47, 0.024, 0.027, [[el, 1]]), a(-0.44, 0.02, 0.022, [[el, 1]]));
    else {
    rows.push(a(-0.46, 0.0265, 0.031, [[el, 1]]), a(-0.39, 0.036, 0.0385, [[el, 1]]), a(-0.33, 0.041, 0.0415, [[el, 0.95], [sh, 0.05]]), a(-0.28, 0.0355, 0.0385, [[el, 0.5], [sh, 0.5]], sc, -0.003),
      a(-0.235, 0.0385, 0.041, [[el, 0.1], [sh, 0.9]]), a(-0.16, 0.046, 0.0495, [[sh, 1]], sc, 0.004), a(-0.09, 0.0445, 0.049, [[sh, 1]]));
    if (l.top === 'tank') rows.push(a(-0.04, 0.051, 0.057, [[sh, 1]]), a(0.0, 0.05, 0.058, [[sh, 0.85], [J.chest, 0.15]], sc, 0, SKIN, 0.006), a(0.03, 0.039, 0.05, [[sh, 0.6], [J.chest, 0.4]], sc, 0, SKIN, 0.02), a(0.05, 0.012, 0.022, [[sh, 0.4], [J.chest, 0.6]], sc, 0, SKIN, 0.04));
    else rows.push(a(-0.03, 0.046, 0.05, [[sh, 1]], sc.clone().multiplyScalar(0.7)));
    }
    m.loft(rows, seg(16), { step: stepAt(0.026), shape: (q, y) => 1 + 0.06 * G(q, 0.6) * G(y - ay + 0.15, 0.05) + 0.05 * G(Math.abs(q) - Math.PI, 0.5) * G(y - ay + 0.19, 0.05) });
    hand(m, l, s, ax, ay - 0.54, ha, seg);
  }
  return m.build(true, true);
}

/** Tangan rileks: telapak menghadap paha, empat jari menekuk, ibu jari ke depan. */
function hand(m: MeshBuilder, l: Look, s: 1 | -1, x: number, y: number, bone: number, seg: (n: number) => number) {
  const k = 0.9 + l.bulk * 0.1, skin = col(l.skin), knuckle = skin.clone().multiplyScalar(0.86), nail = skin.clone().lerp(col('#e9c4ae'), 0.45), b: B = [[bone, 1]];
  m.loft([
    { y: y - 0.092, rx: 0.0125 * k, rz: 0.036 * k, cx: x - 0.004 * s, cz: 0.002 }, { y: y - 0.075, rx: 0.0155 * k, rz: 0.04 * k, cx: x - 0.002 * s, cz: 0.002 },
    { y: y - 0.04, rx: 0.0185 * k, rz: 0.038 * k, cx: x, cz: 0.002 }, { y: y - 0.012, rx: 0.021 * k, rz: 0.03 * k, cx: x }, { y: y + 0.004, rx: 0.021 * k, rz: 0.028 * k, cx: x }], seg(12), { color: skin, bones: b, s: SKIN, capBottom: true, step: 0.02 });
  const LEN = [0.066, 0.076, 0.071, 0.055];
  for (let i = 0; i < 4; i++) { // telunjuk (depan) sampai kelingking
    const z = (0.028 - i * 0.0185) * k, len = LEN[i], r = (i === 3 ? 0.0076 : 0.0089) * k, base = new V(x - 0.003 * s, y - 0.085, z), curl = 0.34 + i * 0.1;
    const pts = [base]; let a = 0.1;
    for (const f of [0.45, 0.3, 0.25]) { a += curl; pts.push(pts[pts.length - 1].clone().add(new V(-s * Math.sin(a) * len * f, -Math.cos(a) * len * f, z * 0.02))); }
    m.strand(pts, [r * 1.08, r, r * 0.92, r * 0.45], seg(7), (t) => (t > 0.9 ? nail : Math.abs(t - 0.34) < 0.05 ? knuckle : skin), { bones: b, s: () => SKIN });
  }
  const t = new V(x - 0.004 * s, y - 0.022, 0.028 * k);
  m.strand([t, t.clone().add(new V(-s * 0.006, -0.026, 0.018)), t.clone().add(new V(-s * 0.012, -0.05, 0.022)), t.clone().add(new V(-s * 0.015, -0.066, 0.018))], [0.0135 * k, 0.0115 * k, 0.0098 * k, 0.005 * k], seg(8), (q) => (q > 0.9 ? nail : skin), { bones: b, s: () => SKIN });
}

/** Sepatu: badan, sol, garis samping, ujung, lidah, tali, dan pul untuk sepatu bola. */
function shoe(m: MeshBuilder, l: Look, team: TeamData, s: 1 | -1, lx: number, fy: number, ft: number, kn: number, seg: (n: number) => number) {
  const main = col(l.shoes), lum = main.r * 0.3 + main.g * 0.6 + main.b * 0.1, pop = col(lum > 0.45 ? '#17171b' : '#f4f1ea');
  const accent = col(team.colors.secondary).getHex() === main.getHex() ? pop : col(team.colors.secondary), boots = l.shoeStyle === 'boots', high = l.shoeStyle === 'hightop';
  const xf = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(lx + 0.006 * s, fy - 0.07, 0), b: B = [[ft, 1]];
  const lift = boots ? 0.012 : 0.022, w = boots ? 0.95 : 1.07;
  const f = (z: number, rx: number, h: number): Ring => ({ y: z, rx: rx * w, rz: h / 2, cz: -h / 2 - lift + 0.004 });
  m.loft([f(-0.074, 0.029, 0.066), f(-0.064, 0.0375, 0.088), f(-0.03, 0.041, 0.092), f(0.01, 0.04, 0.092), f(0.05, 0.042, 0.078), f(0.09, 0.0465, 0.062), f(0.135, 0.048, 0.05), f(0.175, 0.041, 0.041), f(0.2, 0.026, 0.031), f(0.208, 0.012, 0.02)], seg(20), {
    bones: b, xf, capTop: true, capBottom: true, color: main, s: SHOE, step: 0.012 / Math.max(0.6, seg(20) / 20),
    tint: (a, z, c) => {
      const side = Math.abs(Math.sin(a)), up = -Math.cos(a);
      if (side > 0.75 && Math.abs(z - 0.025 - up * 0.05) < 0.011) return accent; // garis kilat
      if (side > 0.7 && Math.abs(z - 0.056 - up * 0.05) < 0.006) return accent;
      if (z > 0.165) return boots ? accent : pop.clone().lerp(main, 0.55);
      return up > 0.86 && z > 0 && z < 0.11 ? c.clone().multiplyScalar(0.55) : c; // lidah
    },
  });
  // sol
  const sole = boots ? accent : col('#f1ede2');
  const r = (z: number, rx: number, h: number): Ring => ({ y: z, rx: rx * w, rz: h, cz: -lift * 0.5 });
  m.loft([r(-0.079, 0.02, lift * 0.5), r(-0.066, 0.036, lift * 0.62), r(-0.02, 0.041, lift * 0.62), r(0.06, 0.044, lift * 0.62), r(0.13, 0.0515, lift * 0.62), r(0.18, 0.0445, lift * 0.62), r(0.207, 0.026, lift * 0.55), r(0.214, 0.012, lift * 0.4)], seg(18), { bones: b, xf, color: sole, s: RUBBER, capTop: true, capBottom: true, step: 0.02 });
  // tali
  for (let i = 0; i < 5; i++) {
    const z = 0.018 + i * 0.02, y = fy - 0.07 + lift - 0.004 + [0.092, 0.085, 0.076, 0.068, 0.061][i];
    m.strand([new V(lx + 0.006 * s - 0.021, y - 0.006, z), new V(lx + 0.006 * s, y + 0.003, z + 0.004), new V(lx + 0.006 * s + 0.021, y - 0.006, z)], [0.003, 0.0034, 0.003], 4, () => pop, { bones: b, s: () => RUBBER });
  }
  // kerah sepatu
  const top = high ? 0.085 : 0.012, cr = (y: number, q: number, c = main, bn: B = b): Ring => ({ y: fy + y, rx: q, rz: q * 1.16, cx: lx, cz: -0.004, color: c, bones: bn, s: SHOE });
  m.loft([cr(-0.02, 0.041), cr(0, 0.043), ...(high ? [cr(0.03, 0.0445, main, [[ft, 0.7], [kn, 0.3]]), cr(0.036, 0.046, accent, [[ft, 0.6], [kn, 0.4]]), cr(0.052, 0.046, accent, [[ft, 0.45], [kn, 0.55]])] : []),
    cr(top, high ? 0.047 : 0.0435, high ? main : accent, high ? [[ft, 0.3], [kn, 0.7]] : [[ft, 0.8], [kn, 0.2]]), cr(top + 0.004, 0.037, pop.clone().multiplyScalar(0.7), high ? [[ft, 0.3], [kn, 0.7]] : [[ft, 0.8], [kn, 0.2]])], seg(16), { step: 0.02 });
}

/** Atasan: jersey, oversized, hoodie, atau tank. UV mengikuti peta jersey. */
export function topGeometry(l: Look, d: number) {
  const m = new MeshBuilder(), k = l.bulk, big = l.top === 'oversized', hood = l.top === 'hoodie', tank = l.top === 'tank';
  const w = big ? 1.13 : hood ? 1.09 : tank ? 0.97 : 1, hem = big ? 0.765 : hood ? 0.85 : 0.82;
  const seg = (n: number) => Math.max(8, Math.round(n * d)), st = 0.034 / d;
  const r = (y: number, rx: number, rz: number, bones: B, cz = 0, sway = 0, grow = w): Ring => ({ y, rx: rx * k * grow, rz: rz * (0.5 + k * 0.5) * grow, bones, cz, v: Math.max(0, Math.min(1, (y - 0.86) / 0.635)), s: [hood ? 0.95 : 0.8, hood ? 0.7 : 1, sway] });
  const H = (y: number): B => (y < 0.95 ? [[J.hips, 1]] : [[J.hips, 0.75], [J.spine, 0.25]]);
  const hemR = hood ? [0.176, 0.14] : [0.2, 0.166];
  m.loft([
    r(hem + 0.03, hemR[0] * 0.93, hemR[1] * 0.93, H(hem), 0, 0.8), r(hem, hemR[0] * 0.985, hemR[1] * 0.985, H(hem), 0, 1), r(hem + 0.004, hemR[0], hemR[1], H(hem), 0, 1),
    r(hood ? 0.9 : hem + 0.03, hemR[0] * (hood ? 1.0 : 0.995), hemR[1], H(hem), 0, 0.9), r(0.95, 0.192, 0.152, [[J.hips, 0.8], [J.spine, 0.2]], 0, 0.55),
    r(1.06, 0.17, 0.126, [[J.spine, 1]], 0, 0.25), r(1.16, 0.177, 0.129, [[J.spine, 0.6], [J.chest, 0.4]], 0, 0.1),
    r(1.27, 0.194, 0.137, [[J.chest, 1]], 0.005), r(1.355, tank ? 0.18 : 0.2, 0.129, [[J.chest, 1]], 0.002, 0, tank ? 1 : 1 + (w - 1) * 0.5),
    r(1.415, tank ? 0.158 : 0.192, 0.112, [[J.chest, 1]], -0.004, 0, 1), r(1.45, tank ? 0.132 : 0.163, 0.098, [[J.chest, 1]], -0.008, 0, 1),
    r(1.474, tank ? 0.104 : 0.118, 0.084, [[J.chest, 1]], -0.008, 0, 1), r(1.488, 0.077, 0.07, [[J.chest, 1]], -0.004, 0, 1), r(1.497, 0.069, 0.066, [[J.chest, 1]], -0.003, 0, 1), r(1.486, 0.06, 0.058, [[J.chest, 1]], -0.003, 0, 1)], seg(32), {
    step: st, shape: (a, y) => {
      const f = Math.cos(a) > 0 ? 1 : 0;
      return 1 + 0.028 * f * G(Math.abs(a) - 0.5, 0.32) * G(y - 1.3, 0.06) // dada
        + 0.025 * (1 - f) * G(Math.abs(Math.abs(a) - Math.PI) - 0.55, 0.3) * G(y - 1.31, 0.08) - 0.02 * G(Math.abs(Math.abs(a) - Math.PI), 0.2) * G(y - 1.2, 0.15) // belikat, tulang belakang
        + (y < 1.1 ? 0.018 * Math.sin(a * 6 + 0.7) * Math.min(1, (1.1 - y) / 0.2) : 0);
    },
  });
  for (const s of [1, -1] as const) {
    const S = s > 0 ? 'L' : 'R', sh = J[('sh' + S) as Joint], el = J[('el' + S) as Joint], [ax, ay] = restWorld(('sh' + S) as Joint);
    if (tank) continue;
    const sleeve = (u: number) => 0.285 + 0.12 * Math.abs(u - 0.5); // panel samping: tanpa nomor dan logo
    const q = (y: number, rr: number, bones: B, dx = 0, sway = 0, v = 0.72 + Math.max(-0.3, y)): Ring => ({ y: ay + y, rx: rr * k, rz: rr * 1.1, cx: ax - dx * s, bones, v, s: [hood ? 0.95 : 0.8, hood ? 0.7 : 1, sway] });
    const cap: Ring[] = [q(-0.02, 0.0685, [[sh, 0.95], [J.chest, 0.05]], 0), q(0.01, 0.062, [[sh, 0.78], [J.chest, 0.22]], 0.008), q(0.034, 0.047, [[sh, 0.55], [J.chest, 0.45]], 0.024), q(0.05, 0.012, [[sh, 0.3], [J.chest, 0.7]], 0.045)];
    if (hood) m.loft([q(-0.535, 0.03, [[el, 1]], 0, 0, 0.99), q(-0.5, 0.034, [[el, 1]], 0, 0, 0.99), q(-0.495, 0.044, [[el, 1]], 0, 0.2), q(-0.4, 0.052, [[el, 1]], 0, 0.2), q(-0.3, 0.052, [[el, 0.65], [sh, 0.35]]), q(-0.24, 0.054, [[el, 0.2], [sh, 0.8]]), q(-0.12, 0.062, [[sh, 1]]), ...cap], seg(18), { step: st, u: sleeve, shape: (a, y) => 1 + 0.03 * Math.sin(y * 95 + a) });
    else {
      const e = big ? -0.265 : -0.2, R = big ? 0.086 : 0.075, eb: B = big ? [[sh, 0.85], [el, 0.15]] : [[sh, 1]];
      m.loft([q(e + 0.03, R * 0.8, eb, -0.01, 0.4), q(e, R * 0.97, eb, -0.013, 0.8, 0.985), q(e + 0.003, R, eb, -0.013, 0.8, 0.985), q(e + 0.02, R, eb, -0.012, 0.7, 0.985), q(e + 0.023, R, eb, -0.012, 0.7), q(-0.1, big ? 0.078 : 0.071, [[sh, 1]], -0.005, 0.2), ...cap], seg(18), { step: st, u: sleeve, shape: (a, y) => 1 + 0.02 * Math.sin(a * 4 + y * 30) });
    }
  }
  if (hood) { // tudung terlipat di tengkuk
    m.grid(seg(24), 8, (u, v) => {
      const a = (u - 0.5) * 3.9 + Math.PI, t = v * Math.PI * 1.1, R = 0.085 + 0.034 * Math.sin(t), back = Math.max(0, -Math.cos(a));
      return { p: new V(Math.sin(a) * R * 1.12 * (0.9 + k * 0.1), 1.445 + 0.052 * (0.5 - Math.cos(t) * 0.5) * (0.55 + back * 0.6) - back * 0.02, Math.cos(a) * R - 0.012 - back * 0.03 * Math.sin(t)), c: col('#ffffff'), b: [[J.chest, 1]] as B, uv: [0.97, 0.62 + v * 0.1], s: [0.95, 0.6, back * 0.15] as Surf };
    });
  }
  return m.build(true, true);
}

/** Siluet sederhana (di bawah seribu segitiga) khusus untuk peta bayangan. */
export function shadowGeometry(l: Look) {
  const m = new MeshBuilder(), k = l.bulk, c = col('#000'), big = l.top === 'oversized' || l.top === 'hoodie' ? 1.08 : 1, o = { color: c, capTop: true, capBottom: true };
  const long = l.bottom === 'long' ? 0.095 : l.bottom === 'joggers' ? 0.07 : 0.085, low = l.bottom === 'joggers' ? 0.062 : 0.05;
  m.loft([[0.84, 0.18, 0.14, J.hips], [1.05, 0.155, 0.115, J.spine], [1.3, 0.185, 0.125, J.chest], [1.43, 0.16, 0.09, J.chest], [1.49, 0.05, 0.05, J.chest]].map(([y, x, z, b]) => ({ y, rx: x * k * big, rz: z * big, bones: [[b, 1]] as B })), 10, o);
  for (const s of ['L', 'R']) {
    const [lx, ly] = restWorld(('th' + s) as Joint), [ax, ay] = restWorld(('sh' + s) as Joint), b = (n: string): B => [[J[(n + s) as Joint], 1]];
    m.loft([{ y: ly - 0.83, rx: 0.036, rz: 0.04, bones: b('kn') }, { y: ly - 0.56, rx: low * k, rz: low, bones: b('kn') }, { y: ly - 0.42, rx: long * 0.75 * k, rz: long * 0.8, bones: b('kn') }, { y: ly - 0.3, rx: long * k, rz: long, bones: b('th') }, { y: ly + 0.02, rx: 0.08 * k, rz: 0.1, bones: b('th') }].map((r) => ({ ...r, cx: lx })), 7, o);
    m.loft([{ y: ay - 0.64, rx: 0.018, rz: 0.03, bones: b('ha') }, { y: ay - 0.52, rx: 0.024, rz: 0.028, bones: b('el') }, { y: ay - 0.28, rx: 0.036 * k * big, rz: 0.038, bones: b('el') }, { y: ay - 0.2, rx: 0.055 * k * big, rz: 0.058, bones: b('sh') }, { y: ay + 0.04, rx: 0.045 * k, rz: 0.05, bones: b('sh') }].map((r) => ({ ...r, cx: ax })), 6, o);
    const [, fy] = restWorld(('ft' + s) as Joint); m.ellipsoid([lx, fy - 0.03, 0.06], [0.045, 0.04, 0.14], c, b('ft'), 6, 4);
  }
  const [, hy] = restWorld('head'), hair = l.hair === 'afro' ? 0.045 : l.hair === 'bald' || l.hair === 'buzz' || l.hair === 'cornrows' ? 0.002 : 0.014, hb: B = [[J.head, 1]];
  m.ellipsoid([0, hy + 0.115, 0.015], [0.075, 0.118, 0.1], c, hb, 9, 6);
  m.ellipsoid([0, hy + 0.14, -0.002], [0.076 + hair, 0.095 + hair, 0.09 + hair], c, hb, 9, 6);
  if (l.hair === 'mohawk') m.ellipsoid([0, hy + 0.22, 0], [0.018, 0.075, 0.09], c, hb, 6, 5);
  if (l.hair === 'long' || l.hair === 'dreads') m.ellipsoid([0, hy, -0.075], [0.095, 0.13, 0.035], c, hb, 7, 5);
  return m.build(true);
}
