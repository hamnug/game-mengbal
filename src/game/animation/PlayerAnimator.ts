import { damp, lerp } from '../math';
import type { ActionState } from '../player/Player';
import { CLIPS, skillClip, type Clip, type PartialPose, type Part, type Touch } from './clips';
import { ANKLE, HIP_DROP, J, JOINTS, SHIN, THIGH, type Joint } from './skeleton';
import { footAt, HIP_X, HIP_Y, legIK, reachDrop, STYLE, type Foot, type LegPose, type Style } from './gait';
import { animState, blendIn, blendOut, type AnimState } from './state';
import type { Archetype } from '@/data/players/types';

const N = JOINTS.length, RP = N * 3, RR = RP + 3, SIZE = RR + 3;
const D = Math.PI / 180;

/** Clip dikompilasi ke array rata supaya sampling tiap frame tanpa alokasi. */
interface Compiled { clip: Clip; times: number[]; vals: Float32Array[]; mask: Uint8Array; /** per keyframe: sendi yang ditulis; sisanya mengikuti lokomosi */ has: Uint8Array[] }
const cache = new Map<Clip, Compiled>(), mirrored = new Map<Clip, Compiled>();

/** Tukar kiri-kanan: sendi L <-> R, rotasi Y/Z dan geser X dibalik. */
function mirror(clip: Clip): Compiled {
  let c = mirrored.get(clip);
  if (c) return c;
  const swap = (k: string) => (/^[a-z]+L$/.test(k) ? k.slice(0, -1) + 'R' : /^[a-z]+R$/.test(k) ? k.slice(0, -1) + 'L' : k);
  c = compile({ ...clip, keys: clip.keys.map(([t, p]) => [t, Object.fromEntries(Object.entries(p).map(([k, v]) =>
    [swap(k), k === 'rp' ? [-v[0], v[1], v[2]] : [v[0], -v[1], -v[2]]])) as PartialPose]),
    touch: clip.touch?.map((t): Touch => ({ ...t, foot: t.foot === 'L' ? 'R' : 'L' })) });
  mirrored.set(clip, c);
  return c;
}

function compile(clip: Clip): Compiled {
  let c = cache.get(clip);
  if (c) return c;
  const mask = new Uint8Array(SIZE), used = new Set<string>();
  clip.keys.forEach(([, p]) => Object.keys(p).forEach((k) => used.add(k)));
  const off = (k: string) => (k === 'rp' ? RP : k === 'rr' ? RR : J[k as Joint] * 3);
  used.forEach((k) => { for (let i = 0; i < 3; i++) mask[off(k) + i] = 1; });
  const has = clip.keys.map(([, p]) => { const h = new Uint8Array(SIZE); for (const k of Object.keys(p)) for (let i = 0; i < 3; i++) h[off(k) + i] = 1; return h; });
  const vals = clip.keys.map(([, p]) => {
    const v = new Float32Array(SIZE);
    for (const k of Object.keys(p) as (keyof PartialPose)[]) {
      const s = k === 'rp' ? 1 : D;
      p[k]!.forEach((x, i) => { v[off(k) + i] = x * s; });
    }
    return v;
  });
  c = { clip, times: clip.keys.map((k) => k[0]), vals, mask, has };
  cache.set(clip, c);
  return c;
}

/** Letak pergelangan terhadap pusat bola untuk tiap bagian kaki; x positif = sisi luar kaki itu. */
const REACH: Record<Part, { x: number; y: number; z: number; pitch: number; yaw: number }> = {
  laces: { x: 0, y: 0, z: -0.24, pitch: 26, yaw: 0 },
  inside: { x: 0.15, y: -0.03, z: -0.09, pitch: 0, yaw: 28 },
  push: { x: 0.05, y: -0.03, z: -0.19, pitch: 0, yaw: 62 },
  outside: { x: -0.15, y: -0.03, z: -0.1, pitch: 6, yaw: -18 },
  sole: { x: 0, y: 0.21, z: -0.1, pitch: -8, yaw: 0 },
  heel: { x: 0, y: -0.02, z: 0.18, pitch: 0, yaw: 0 },
  under: { x: 0, y: -0.17, z: -0.13, pitch: -10, yaw: 0 },
  over: { x: 0, y: 0, z: 0, pitch: 6, yaw: 0 },
};

export interface AnimInput {
  speed: number;
  /** kecepatan pada sumbu lokal pemain */
  forward: number; lateral: number;
  phase: number;
  hasBall: boolean;
  shield: boolean;
  holding: boolean;
  charge: number;
  action: ActionState | null;
  /** variasi gaya tiap karakter */
  style: number;
  /** laju belok (rad/detik); badan condong ke dalam tikungan */
  turn?: number;
  /** kiper siaga: jongkok, tangan terbuka */
  ready?: boolean;
  /** sedang menjaga lawan: badan rendah, lengan lebar */
  defend?: boolean;
  /** posisi bola relatif badan (kiri, atas, depan) dalam ukuran rangka; dipakai IK kontak kaki */
  ball?: readonly [number, number, number];
}

/** Menghasilkan pose dengan mencampur lokomosi prosedural dan clip aksi. */
export class PlayerAnimator {
  readonly pose = new Float32Array(SIZE);
  private base = new Float32Array(SIZE);
  private from = new Float32Array(SIZE);
  constructor(type: Archetype = 'biasa') { this.st = STYLE[type]; }
  private st: Style;
  state: AnimState = 'idle';
  private act: Compiled | null = null;
  private actRef: ActionState | null = null;
  private w = 0;
  private time = Math.random() * 10;
  private run = 0; private fwd = 0; private lat = 0; private lean = 0; private sh = 0; private hold = 0; private bank = 0; private alert = 0;
  private lastSpeed = 0; private brake = 0; private guard = 0; private spin = 0; private stepT = 0; private out = 0.16; private legs = false; private baseHip = 0.94;
  hipY = 0.94;

  update(i: AnimInput, dt: number) {
    this.time += dt;
    this.locomotion(i, dt);
    const a = i.action, was = this.state;
    this.state = animState(i);
    if (a && a !== this.actRef) { this.from.set(this.pose); const src = a.skill ? skillClip(a.name, a.variant ?? 0) : CLIPS[a.name]; this.act = a.skill?.side === -1 ? mirror(src) : compile(src); this.w = 0; this.legs = !!(this.act.mask[J.thL * 3] || this.act.mask[J.thR * 3]); }
    // putaran penuh (salto) disederhanakan supaya tidak berputar balik saat memudar
    else if (!a && this.actRef) for (let n = RR; n < SIZE; n++) this.sampled[n] = Math.atan2(Math.sin(this.sampled[n]), Math.cos(this.sampled[n]));
    if (!a && this.actRef) this.out = blendOut(was);
    this.actRef = a;
    const clip = this.act?.clip;
    if (a) this.w = Math.min(1, this.w + dt / (clip?.fadeIn ?? blendIn(this.state)));
    else this.w = Math.max(0, this.w - dt / (clip?.fadeOut ?? this.out));

    const c = this.act;
    this.pose.set(this.base);
    if (c && this.w > 0) {
      if (a) {
        const u = c.clip.loop ? a.t % c.clip.loop : Math.min(1, a.t / a.dur);
        let k = 0;
        while (k < c.times.length - 2 && u > c.times[k + 1]) k++;
        let f = (u - c.times[k]) / (c.times[k + 1] - c.times[k]);
        f = f < 0 ? 0 : f > 1 ? 1 : c.clip.linear ? f : f * f * (3 - 2 * f);
        const A = c.vals[k], B = c.vals[k + 1], hA = c.has[k], hB = c.has[k + 1];
        for (let n = 0; n < SIZE; n++) if (c.mask[n]) this.sampled[n] = lerp(hA[n] ? A[n] : this.base[n], hB[n] ? B[n] : this.base[n], f);
      }
      const w = this.w * this.w * (3 - 2 * this.w);
      for (let n = 0; n < SIZE; n++) {
        if (!c.mask[n]) continue;
        const src = a ? lerp(this.from[n], this.base[n], this.w) : this.base[n];
        this.pose[n] = lerp(src, this.sampled[n], w);
      }
    }
    this.ground(c && c.clip.free ? this.w : 0, c && this.legs ? this.w : 0);
    if (i.ball) this.contact(i, dt);
  }
  private sampled = new Float32Array(SIZE);

  /**
   * Tinggi pinggul. Lokomosi memakai pinggul dari IK; begitu clip menguasai kaki, telapak terendah
   * yang ditempelkan ke tanah dan telapaknya diratakan, supaya tidak melayang atau tembus.
   */
  private ground(free: number, legs: number) {
    const p = this.pose;
    let hip = this.baseHip;
    if (legs > 0) {
      const hx = p[0];
      const leg = (th: number, kn: number) => (THIGH * Math.cos(p[th] + hx) + SHIN * Math.cos(p[th] + p[kn] + hx)) * Math.cos(p[th + 2]);
      const l = leg(J.thL * 3, J.knL * 3), r = leg(J.thR * 3, J.knR * 3), low = Math.max(l, r), q = legs * (1 - free);
      hip = lerp(hip, low + ANKLE + HIP_DROP, legs);
      const flat = (h: number, th: number, kn: number, ft: number) => {
        const near = q * Math.max(0, 1 - (low - h) / 0.1);
        if (near > 0) p[ft] = lerp(p[ft], -(p[th] + p[kn] + hx), near);
      };
      flat(l, J.thL * 3, J.knL * 3, J.ftL * 3); flat(r, J.thR * 3, J.knR * 3, J.ftR * 3);
    }
    this.hipY = lerp(hip, 0.94, free) + p[RP + 1];
  }

  private last: [number, number, number] = [0, 0, 0];
  private rest = 0;
  /** Kaki dibawa tepat ke bola: jendela sentuhan trik, saat menendang, tiap dorongan giring, dan sol di atas bola saat diam. */
  private contact(i: AnimInput, dt: number) {
    const a = i.action, clip = this.act?.clip, b = i.ball!;
    const calm = !a && i.hasBall && !i.shield && !i.holding && i.charge <= 0 && i.speed < 0.3 && b[1] < 0.25;
    this.rest = calm ? this.rest + dt : 0;
    if (a && clip) {
      if (clip.touch) {
        const u = clip.loop ? (a.t % clip.loop) / clip.loop : a.t / a.dur, ramp = 0.055 / (clip.loop ?? a.dur);
        for (const t of clip.touch) {
          if (u < t.a - ramp || u > t.b + ramp) continue;
          const k = Math.min(1, Math.min((u - t.a + ramp) / ramp, (t.b + ramp - u) / ramp));
          this.reach(t.foot, t.part, b, k * k * (3 - 2 * k) * (a.skill || clip.loop ? 1 : 0.9), (u - t.a) / (t.b - t.a));
        }
      }
      if (clip.strike && a.contact > 0) {
        const lead = Math.min(0.09, a.contact), k = a.t < a.contact ? 1 - (a.contact - a.t) / lead : 1 - (a.t - a.contact) / 0.05;
        if (a.t <= a.contact && !a.fired) { this.last[0] = b[0]; this.last[1] = b[1]; this.last[2] = b[2]; }
        if (k > 0 && !i.holding) this.reach(clip.strike.foot, clip.strike.part, this.last, k * k * (3 - 2 * k), 0);
      }
      return;
    }
    if (!i.hasBall || i.holding || b[1] > 0.4) return;
    if (this.rest > 0.9) this.reach('R', 'sole', b, Math.min(1, (this.rest - 0.9) / 0.3), 0);
    else if (i.speed > 1.2 && this.fwd > 0.5 && !i.shield) {
      // kaki kanan mendorong bola tepat sebelum menapak, selaras dengan irama giring di engine
      const d = Math.atan2(Math.sin(i.phase + Math.PI / 2 + 0.35), Math.cos(i.phase + Math.PI / 2 + 0.35)), k = Math.max(0, 1 - Math.abs(d) / 0.55);
      if (k > 0) this.reach('R', 'laces', b, k * k * (3 - 2 * k) * 0.85, 0);
    }
  }

  private reach(foot: 'L' | 'R', part: Part, b: readonly [number, number, number], w: number, u: number) {
    if (w <= 0) return;
    const m = foot === 'L' ? 1 : -1, p = this.pose, o = REACH[part], th = J[foot === 'L' ? 'thL' : 'thR'] * 3, kn = J[foot === 'L' ? 'knL' : 'knR'] * 3, an = J[foot === 'L' ? 'ftL' : 'ftR'] * 3;
    let ox = o.x * m, oy = o.y, oz = o.z;
    if (part === 'over') { const q = Math.max(0, Math.min(1, u)) * Math.PI; ox = -m * 0.19 * Math.cos(q); oy = 0.08 + 0.09 * Math.sin(q); oz = -0.12 + 0.13 * Math.sin(q); }
    let x = b[0] + ox - p[RP], y = Math.max(ANKLE, b[1] + oy) - this.hipY, z = b[2] + oz - p[RP + 2], t: number;
    const cx = Math.cos(p[0]), sx = Math.sin(p[0]), cy = Math.cos(p[1]), sy = Math.sin(p[1]), cz = Math.cos(p[2]), sz = Math.sin(p[2]);
    t = y * cx + z * sx; z = -y * sx + z * cx; y = t;
    t = x * cy - z * sy; z = x * sy + z * cy; x = t;
    t = x * cz + y * sz; y = -x * sz + y * cz; x = t;
    const l = legIK(x - m * HIP_X, y - HIP_Y, z, this.ik);
    p[th] = lerp(p[th], l.th, w); p[th + 1] = lerp(p[th + 1], 0, w); p[th + 2] = lerp(p[th + 2], l.side, w); p[kn] = lerp(p[kn], l.kn, w);
    p[an] = lerp(p[an], o.pitch * D - (l.th + l.kn + p[0]), w); p[an + 1] = lerp(p[an + 1], o.yaw * m * D - p[1], w); p[an + 2] = lerp(p[an + 2], -(l.side + p[2]) * 0.8, w);
  }

  private foot: Foot = { along: 0, y: 0, pitch: 0, down: 1 };
  private ik: LegPose = { th: 0, side: 0, kn: 0 };

  private locomotion(i: AnimInput, dt: number) {
    const b = this.base, k = 14, st = this.st;
    this.run = damp(this.run, i.speed, k, dt);
    this.fwd = damp(this.fwd, i.speed > 0.3 ? i.forward / Math.max(i.speed, 0.3) : 0, 10, dt);
    this.lat = damp(this.lat, i.speed > 0.3 ? i.lateral / Math.max(i.speed, 0.3) : 0, 10, dt);
    this.sh = damp(this.sh, i.shield ? 1 : 0, 10, dt);
    this.hold = damp(this.hold, i.holding ? 1 : 0, 12, dt);
    this.bank = damp(this.bank, Math.max(-20, Math.min(20, (i.turn ?? 0) * Math.min(i.speed, 8) * 0.6)), 9, dt);
    this.alert = damp(this.alert, i.ready ? 1 : 0, 7, dt);
    this.guard = damp(this.guard, i.defend && !i.ready ? 1 : 0, 6, dt);
    const accel = (i.speed - this.lastSpeed) / Math.max(dt, 0.001);
    this.lastSpeed = i.speed;
    this.lean = damp(this.lean, Math.max(-20, Math.min(16, accel * 0.7)), 7, dt);
    this.brake = damp(this.brake, Math.max(0, Math.min(1, (-accel - 7) / 14)), accel < -7 ? 14 : 5, dt);
    // berputar di tempat: kaki melangkah kecil mengikuti badan
    this.spin = damp(this.spin, i.speed < 1 ? Math.min(1, Math.abs(i.turn ?? 0) / 5) : 0, 10, dt);
    this.stepT += dt * (6 + 8 * this.spin);

    const v = this.run, go = Math.min(1, v / 1.4), r = Math.min(1, Math.max(0, (v - 1.6) / 6)), idle = 1 - go;
    const s = Math.sin(i.phase), g = this.guard, q = this.alert, ball = i.hasBall ? 1 : 0;
    const breathe = Math.sin(this.time * 2.1 + i.style) * idle, slow = Math.sin(this.time * 0.8 + i.style * 2);
    b.fill(0);
    const set = (j: Joint, x: number, y = 0, z = 0) => { const o = J[j] * 3; b[o] = x * D; b[o + 1] = y * D; b[o + 2] = z * D; };

    // ---- badan
    const tw = go * (5 + r * 10), f = Math.max(-0.5, this.fwd), sway = slow * idle * st.sway * (1 - q);
    const tilt = r * 7 * f + this.lean * 0.45 + st.lean * go * 0.5 + this.sh * 6 + (g + q) * 5;
    set('hips', tilt, -s * tw * 0.8, this.lat * -4 - this.bank * 0.8 + sway * 2.5 + go * (1 - r) * Math.cos(i.phase) * 3);
    set('spine', 3 + r * 5 * f + st.lean * 0.5 + this.lean * 0.5 + this.sh * 10 + breathe + (g + q) * 7 - this.brake * 8, s * tw * 1.1, this.lat * -4 - this.bank * 0.3 - sway * 2.2);
    set('chest', 2 + r * 3 + breathe * 0.9, s * tw * 0.7, -sway * 0.8);
    // kepala menstabilkan pandangan; sesekali menoleh saat diam
    const glance = idle * (1 - q) * Math.sin(this.time * 0.7 + i.style * 3) * 14 * (Math.sin(this.time * 0.23 + i.style) > -0.2 ? 1 : 0.2);
    set('head', -(4 + r * 9 * f) - tilt * 0.7 + ball * 11 - this.lean * 0.3 - (g + q) * 5, -s * tw * 1.0 + glance, this.bank * 0.5);

    // ---- pinggul dan kaki lewat IK
    const lift = st.lift * (1 + 0.1 * ball), bob = Math.cos(2 * (i.phase - Math.PI / 2) - Math.PI * 0.5 * (1 - r * 0.5));
    const travel = go * Math.min(0.82, 0.3 + v * 0.1), dance = this.spin * 0.05;
    const drop = 0.012 + st.low * (0.5 + go * 0.5) + ball * (0.03 + go * 0.01) + this.sh * 0.09 + q * (0.1 + Math.sin(this.time * 7) * 0.012) + g * 0.07 + this.brake * 0.1
      + Math.abs(this.bank) * 0.0022 + Math.max(reachDrop(travel * 0.5) * 0.75, r * 0.05) + (breathe * 0.5 + 0.5) * 0.004 + this.spin * 0.02;
    this.baseHip = 0.94 - drop + go * bob * st.bounce * (r > 0.12 ? -0.028 * r - 0.004 : 0.01);
    const shift = sway * 0.022, half = HIP_X * st.stance + idle * 0.012 + g * 0.05 + q * 0.1 + this.sh * 0.05 + this.brake * 0.05 - r * 0.035;
    b[RP] = shift;
    const hx = b[0], hy = b[1], hz = b[2], cx = Math.cos(hx), sx = Math.sin(hx), cy = Math.cos(hy), sy = Math.sin(hy), cz = Math.cos(hz), sz = Math.sin(hz);
    for (let n = 0; n < 2; n++) {
      const right = n === 1, m = right ? -1 : 1, ft = footAt(i.phase, Math.max(v, 0.4), right, lift, this.fwd, this.foot), w = go;
      const tap = Math.max(0, Math.sin(this.stepT + n * Math.PI)) * dance;
      // sikap diam: satu kaki sedikit di depan
      const restZ = (right ? -0.05 : 0.05) * (1 + ball * 0.6 + g + this.sh) * (1 - q * 0.7);
      let x = m * half + this.lat * ft.along * w - shift, z = lerp(restZ, this.fwd * ft.along, w) + this.brake * (right ? 0.05 : 0.2), y = lerp(ANKLE + tap, ft.y, w) - this.baseHip;
      if (this.lat * m * ft.along < 0) z += Math.abs(this.lat) * 0.06 * m * w; // kaki menyilang tidak saling tembus
      // pindahkan ke sumbu pinggul (kebalikan rotasi XYZ)
      let t = y * cx + z * sx; z = -y * sx + z * cx; y = t;
      t = x * cy - z * sy; z = x * sy + z * cy; x = t;
      t = x * cz + y * sz; y = -x * sz + y * cz; x = t;
      const l = legIK(x - m * HIP_X, y - HIP_Y, z, this.ik), th = J[right ? 'thR' : 'thL'] * 3, kn = J[right ? 'knR' : 'knL'] * 3, an = J[right ? 'ftR' : 'ftL'] * 3;
      b[th] = l.th; b[th + 2] = l.side; b[kn] = l.kn;
      b[an] = ft.pitch * D * w - (l.th + l.kn + hx); b[an + 1] = m * (7 * idle + 3) * D; b[an + 2] = -(l.side + hz) * 0.8;
    }

    // ---- lengan
    const pump = go * (18 + r * 36) * st.pump, bend = -(13 + go * (22 + r * 58)), open = st.arms * (0.45 + 0.55 * go);
    const spread = 7 + open + ball * (9 + go * 7) + idle * (i.style % 3) * 1.2 + Math.abs(this.bank) * 0.7 + this.brake * 26 + g * 22;
    set('shL', s * pump - 4 + breathe * 2 - this.brake * 18 - g * 14, 0, spread + this.sh * 48 + Math.max(0, this.bank) * 0.8);
    set('shR', -s * pump - 4 + breathe * 2 - this.brake * 18 - g * 14, 0, -spread - this.sh * 48 + Math.min(0, this.bank) * 0.8);
    set('elL', bend - this.sh * 18 - g * 25 + s * go * 14); set('elR', bend - this.sh * 18 - g * 25 - s * go * 14);
    set('haL', -6 - go * 8, 0, -4 - s * go * 8); set('haR', -6 - go * 8, 0, 4 - s * go * 8);
    if (idle > 0.5 && !ball && q < 0.1 && g < 0.1) this.fidget(idle, i.style);

    if (q > 0.01) {
      const m = (j: Joint, x: number, z: number) => { const o = J[j] * 3; b[o] = lerp(b[o], x * D, q); b[o + 2] = lerp(b[o + 2], z * D, q); };
      m('shL', -34, 42); m('shR', -34, -42); m('elL', -48, 0); m('elR', -48, 0); m('haL', -30, 0); m('haR', -30, 0);
    }
    if (i.charge > 0) { // ancang-ancang saat tombol tembak ditahan
      const c = i.charge;
      b[J.spine * 3 + 1] += 14 * c * D; b[J.shL * 3] -= 30 * c * D; b[J.shL * 3 + 2] += 25 * c * D;
    }
    if (this.hold > 0.01) {
      const h = this.hold, m = (j: Joint, x: number, z: number) => { const o = J[j] * 3; b[o] = lerp(b[o], x * D, h); b[o + 2] = lerp(b[o + 2], z * D, h); };
      m('shL', -38, -2); m('shR', -38, 2); m('elL', -88, 0); m('elR', -88, 0);
    }
  }

  /** Gerak iseng saat menunggu: meregangkan bahu, berkacak pinggang, menyeka dahi. Bergantian tiap 7 detik. */
  private fidget(idle: number, style: number) {
    const T = 7, t = this.time + style * 3.1, n = Math.floor(t / T), u = (t % T) / 2.6;
    if (u >= 1) return;
    const w = Math.sin(Math.PI * u) ** 0.6 * (idle - 0.5) * 2, b = this.base, kind = (n * 7 + Math.floor(style)) % 4;
    const m = (j: Joint, x: number, y: number, z: number) => { const o = J[j] * 3; b[o] = lerp(b[o], x * D, w); b[o + 1] = lerp(b[o + 1], y * D, w); b[o + 2] = lerp(b[o + 2], z * D, w); };
    if (kind === 0) { m('shL', 20, 0, 42); m('elL', -100, 0, 0); m('shR', 20, 0, -42); m('elR', -100, 0, 0); } // berkacak pinggang
    else if (kind === 1) { const c = Math.sin(this.time * 9) * 14; m('shL', -10 + c, 0, 16); m('shR', -10 - c, 0, -16); m('elL', -30, 0, 0); m('elR', -30, 0, 0); } // melemaskan lengan
    else if (kind === 2) { m('shR', -112, 0, 18); m('elR', -118, 0, 0); m('head', 6, -10, 0); } // menyeka dahi
    else { m('shL', -62, 0, -34); m('elL', -28, 0, 0); m('shR', -52, 0, 26); m('elR', -96, 0, 0); m('spine', 2, -14, 0); } // tarik lengan menyilang
  }

  joint(j: Joint, axis: number) { return this.pose[J[j] * 3 + axis]; }
  get rootPos() { return this.pose.subarray(RP, RP + 3); }
  get rootRot() { return this.pose.subarray(RR, RR + 3); }
}
