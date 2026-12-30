import { BALL_R, COURT, GRAVITY, ROLL_DRAG } from '../constants';
import type { V3 } from './kicks';

/** Simulasi ringan lintasan bola lepas; dipakai AI dan bantuan penerima operan. */
export function predictBall(pos: V3, vel: V3, visit: (t: number, x: number, y: number, z: number) => boolean, drag = ROLL_DRAG) {
  let { x, y, z } = pos;
  let { x: vx, y: vy, z: vz } = vel;
  const h = 0.08;
  for (let t = 0; t < 2.6; t += h) {
    if (visit(t, x, y, z)) return true;
    x += vx * h; z += vz * h; y += vy * h;
    if (y > BALL_R + 0.02 || vy > 0) vy -= GRAVITY * h;
    else { const f = Math.exp(-drag * h); vx *= f; vz *= f; }
    if (y < BALL_R) { y = BALL_R; vy = vy < -1.5 ? -vy * 0.6 : 0; }
    if (COURT.open) continue; // tidak ada dinding untuk memantul
    if (Math.abs(x) > COURT.halfL) { x = Math.sign(x) * COURT.halfL; vx *= -0.6; }
    if (Math.abs(z) > COURT.halfW) { z = Math.sign(z) * COURT.halfW; vz *= -0.6; }
  }
  return false;
}

/** Titik paling cepat di mana pelari dengan kecepatan `speed` bisa mencegat bola. */
export function interceptPoint(pos: V3, vel: V3, px: number, pz: number, speed: number, drag = ROLL_DRAG) {
  const out = { x: pos.x, z: pos.z, t: 2.6 };
  predictBall(pos, vel, (t, x, y, z) => {
    if (y > 1.25) return false;
    if (Math.max(0, Math.hypot(x - px, z - pz) - 0.5) / speed > t + 0.05) { out.x = x; out.z = z; return false; }
    out.x = x; out.z = z; out.t = t;
    return true;
  }, drag);
  return out;
}
