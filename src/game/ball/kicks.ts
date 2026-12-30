import { BALL_R, COURT, GRAVITY } from '../constants';
import { clamp, type V2 } from '../math';

export type KickType = 'pass' | 'through' | 'lob' | 'shot' | 'finesse' | 'chip' | 'clear';
export interface KickRequest {
  type: KickType;
  /** 0..1 */
  power: number;
  /** id rekan tujuan operan */
  target?: number;
  /** titik bidik z pada bidang gawang */
  aimZ?: number;
  /** tinggi bidik */
  aimY?: number;
  /** arah bebas untuk operan/sapuan tanpa target */
  dir?: V2;
  /** tendangan bertenaga: lebih cepat dan akurat, tetapi ayunannya lebih lama */
  stunning?: boolean;
  /** terobosan melambung */
  lofted?: boolean;
}
export interface V3 { x: number; y: number; z: number }

/** Kecepatan awal agar bola tiba di target dalam waktu `t` dengan gravitasi permainan. */
export function ballistic(from: V3, to: V3, t: number): V3 {
  return {
    x: (to.x - from.x) / t,
    y: (to.y - from.y + 0.5 * GRAVITY * t * t) / t,
    z: (to.z - from.z) / t,
  };
}

export const shotSpeed = (power: number, shooting: number) => 14 + power * 13 + shooting * 5;

/** Prediksi titik potong bola dengan bidang gawang (abaikan drag kecil). */
export function goalCrossing(pos: V3, vel: V3, planeX: number) {
  const t = (planeX - pos.x) / vel.x;
  if (!isFinite(t) || t < 0 || t > 3) return null;
  let y = pos.y + vel.y * t - 0.5 * GRAVITY * t * t;
  if (y < BALL_R) y = BALL_R;
  return { t, y, z: pos.z + vel.z * t };
}

export const isOnTarget = (c: { y: number; z: number } | null) =>
  !!c && Math.abs(c.z) < COURT.goalHalfW - BALL_R * 0.5 && c.y < COURT.goalH - BALL_R * 0.5;

/** Kecepatan awal operan datar supaya masih berbobot saat sampai. */
export const passSpeed = (d: number) => clamp(7.5 + d * 0.85, 9, 20);
