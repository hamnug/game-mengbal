export interface V2 { x: number; z: number }
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
export const angleOf = (x: number, z: number) => Math.atan2(x, z);
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const turnTo = (a: number, b: number, max: number) => a + clamp(wrapAngle(b - a), -max, max);
/** Redaman eksponensial yang tidak tergantung frame rate. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

/** Jarak titik ke segmen a-b, beserta posisi relatif t (0..1) pada segmen. */
export function segDist(p: V2, a: V2, b: V2) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return { d: Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t), t };
}
