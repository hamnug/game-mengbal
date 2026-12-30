import type { Archetype } from '@/data/players/types';
import { ANKLE, REST, SHIN, THIGH } from './skeleton';

/** Gaya bergerak khas tiap tipe. */
export interface Style { lean: number; pump: number; lift: number; low: number; stance: number; arms: number; bounce: number; sway: number }
export const STYLE: Record<Archetype, Style> = {
  pelari: { lean: 5, pump: 1.2, lift: 1.2, low: 0, stance: 0.95, arms: 0, bounce: 1, sway: 0.8 },
  ngocek: { lean: 0, pump: 0.85, lift: 0.95, low: 0.02, stance: 1.1, arms: 9, bounce: 1.35, sway: 1.7 },
  profesor: { lean: -3, pump: 0.75, lift: 0.85, low: -0.005, stance: 0.95, arms: 2, bounce: 0.7, sway: 0.6 },
  striker: { lean: 2, pump: 1.05, lift: 1, low: 0.01, stance: 1.2, arms: 10, bounce: 0.9, sway: 1 },
  benteng: { lean: 3, pump: 0.95, lift: 0.85, low: 0.035, stance: 1.4, arms: 13, bounce: 0.7, sway: 0.8 },
  biasa: { lean: 0, pump: 1, lift: 1, low: 0, stance: 1, arms: 3, bounce: 1, sway: 1 },
};

const LEG = THIGH + SHIN, BALL_Z = 0.13;
const frac = (x: number) => x - Math.floor(x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface Foot { along: number; y: number; pitch: number; /** 1 = menapak */ down: number }
/** Panjang satu siklus langkah (m); sama dengan rumus stridePhase di engine, jadi telapak tidak meluncur. */
export const strideLength = (v: number) => 1.3 + v * 0.3;

/**
 * Posisi satu kaki di sepanjang arah gerak. Saat menapak, kaki bergerak mundur tepat secepat badan maju;
 * saat mengayun, tumit naik lalu kaki dilempar ke depan.
 */
export function footAt(phase: number, v: number, right: boolean, lift: number, fwd: number, out: Foot): Foot {
  const r = Math.min(1, Math.max(0, (v - 1.6) / 6)), L = strideLength(v);
  const travel = Math.min(L * mix(0.52, 0.24, Math.min(1, v / 7)), 0.82), duty = travel / L, front = mix(0.5, 0.36, r);
  const u = frac(phase / (Math.PI * 2) - 0.25 + (right ? 0.5 : 0)), toe = mix(24, 50, r) * Math.max(0.25, fwd), heel = -mix(14, 2, r) * Math.max(0, fwd);
  const rad = Math.PI / 180;
  if (u < duty) {
    const s = u / duty;
    out.pitch = s < 0.18 ? heel * (1 - s / 0.18) : s > 0.55 ? toe * smooth((s - 0.55) / 0.45) : 0;
    out.along = travel * (front - s); out.y = 0; out.down = 1;
  } else {
    const s = (u - duty) / (1 - duty), e = smooth(s);
    out.along = travel * (front - 1 + e) + 0.1 * r * Math.sin(Math.PI * s);
    out.y = lift * mix(0.05, 0.36, r * r * 0.6 + r * 0.4) * Math.sin(Math.PI * Math.pow(s, 0.75));
    out.pitch = s < 0.4 ? mix(toe, toe + 22 * r, s / 0.4) : mix(toe + 22 * r, heel, smooth((s - 0.4) / 0.6));
    out.down = 0;
  }
  // tumit terangkat dengan bertumpu di bola kaki
  const p = Math.max(0, out.pitch) * rad;
  out.y += ANKLE * Math.cos(p) + BALL_Z * Math.sin(p);
  return out;
}

export interface LegPose { th: number; side: number; kn: number }
/** IK dua tulang analitik. (x,y,z) = pergelangan relatif ke pangkal paha dalam sumbu pinggul. */
export function legIK(x: number, y: number, z: number, out: LegPose): LegPose {
  let d = Math.hypot(x, y, z);
  const max = LEG * 0.998, min = 0.2;
  if (d > max || d < min) { const k = (d > max ? max : min) / (d || 1); x *= k; y *= k; z *= k; d = d > max ? max : min; }
  const c = (d * d - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN);
  out.kn = Math.acos(Math.max(-1, Math.min(1, c)));
  const a = THIGH + SHIN * Math.cos(out.kn), b = SHIN * Math.sin(out.kn);
  out.side = Math.asin(Math.max(-1, Math.min(1, x / a)));
  out.th = Math.atan2(-z, -y) - Math.atan2(b, a * Math.cos(out.side));
  return out;
}
export const HIP_X = REST.thL.pos[0], HIP_Y = REST.thL.pos[1];
/** Bungkuk pinggul terkecil supaya kedua kaki masih terjangkau. */
export const reachDrop = (half: number) => LEG - Math.sqrt(Math.max(0.2, LEG * LEG - half * half));
