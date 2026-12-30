import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PlayerAnimator, type AnimInput } from '@/game/animation/PlayerAnimator';
import { strideLength } from '@/game/animation/gait';
import { animState } from '@/game/animation/state';
import { J, JOINTS, REST } from '@/game/animation/skeleton';

/** Rangka tanpa mesh, dipose sama seperti createCharacter. */
export function rig() {
  const root = new THREE.Object3D(), b = JOINTS.map((n) => { const o = new THREE.Object3D(); o.position.set(...REST[n].pos); return o; });
  JOINTS.forEach((n, i) => { const p = REST[n].parent; if (p) b[J[p]].add(b[i]); else root.add(b[i]); });
  return { root, at: (j: 'ftL' | 'ftR', z = 0, y = 0) => b[J[j]].localToWorld(new THREE.Vector3(0, y, z)), pose(a: PlayerAnimator) {
    const p = a.pose, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(a.rootRot as unknown as [number, number, number])));
    for (let i = 1; i < b.length; i++) b[i].rotation.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    b[0].quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p[0], p[1], p[2])));
    b[0].position.set(a.rootPos[0], a.hipY, a.rootPos[2]); root.updateMatrixWorld(true);
  } };
}
const base: AnimInput = { speed: 0, forward: 0, lateral: 0, phase: 0, hasBall: false, shield: false, holding: false, charge: 0, action: null, style: 1 };

describe('langkah kaki', () => {
  for (const [name, v, dir] of [['jalan', 1.5, 0], ['jogging', 3.5, 0], ['lari', 5.5, 0], ['sprint', 8.4, 0], ['mundur', 3, Math.PI], ['menyamping', 3, Math.PI / 2]] as const)
    it(`${name}: telapak tidak meluncur, tembus, atau melayang`, () => {
      const a = new PlayerAnimator('biasa'), r = rig(), dt = 1 / 60;
      let phase = 0, slip = 0, stance = 0, low = 1, high = 0;
      const last: Record<string, THREE.Vector3 | null> = { ftL: null, ftR: null };
      for (let n = 0; n < 400; n++) {
        phase += (v / strideLength(v)) * Math.PI * 2 * dt;
        r.root.position.x += Math.sin(dir) * v * dt; r.root.position.z += Math.cos(dir) * v * dt;
        a.update({ ...base, speed: v, forward: Math.cos(dir) * v, lateral: Math.sin(dir) * v, phase }, dt); r.pose(a);
        if (n < 90) continue;
        let min = 1;
        for (const f of ['ftL', 'ftR'] as const) {
          const toe = r.at(f, 0.13, -0.07), heel = r.at(f, -0.05, -0.07), y = Math.min(toe.y, heel.y); min = Math.min(min, y);
          if (toe.y < 0.012 && last[f] && last[f]!.y < 0.012) { slip += Math.hypot(toe.x - last[f]!.x, toe.z - last[f]!.z); stance++; }
          last[f] = toe;
        }
        low = Math.min(low, min); high = Math.max(high, min);
      }
      const drift = slip / stance / dt; // m/s
      expect(stance).toBeGreaterThan(30); expect(drift).toBeLessThan(v * 0.22); expect(low).toBeGreaterThan(-0.035); expect(high).toBeLessThan(v > 7 ? 0.24 : 0.16); // sprint punya fase melayang dengan kedua kaki tertekuk
    });
  it('state machine mengenali keadaan utama', () => {
    const act = (name: never, t = 0) => ({ name, t, dur: 1, contact: 0, fired: false }), s = { speed: 0, hasBall: false, action: null };
    expect(animState(s)).toBe('idle'); expect(animState({ ...s, speed: 3 })).toBe('movement'); expect(animState({ ...s, speed: 8, hasBall: true })).toBe('sprint');
    expect(animState({ ...s, hasBall: true })).toBe('dribbling'); expect(animState({ ...s, defend: true })).toBe('defending');
    for (const [n, w] of [['pass', 'passing'], ['power', 'shooting'], ['elastico', 'skill'], ['slide', 'tackling'], ['fall', 'falling'], ['celDance', 'celebrating']]) expect(animState({ ...s, action: act(n as never) })).toBe(w);
    expect(animState({ ...s, action: act('fall' as never, 0.8) })).toBe('gettingUp');
  });
});
