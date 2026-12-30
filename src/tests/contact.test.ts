import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PlayerAnimator, type AnimInput } from '@/game/animation/PlayerAnimator';
import { CLIPS, skillClip } from '@/game/animation/clips';
import { SKILL_IDS, SKILLS } from '@/systems/SkillSystem/skills';
import type { ActionName, ActionState } from '@/game/player/Player';
import { rig } from './gait.test';

const base: AnimInput = { speed: 2, forward: 2, lateral: 0, phase: 1, hasBall: true, shield: false, holding: false, charge: 0, action: null, style: 1 };
/** jarak pusat bola ke sepatu (ruas tumit-ujung), dikurangi jari-jari bola */
const gap = (r: ReturnType<typeof rig>, f: 'ftL' | 'ftR', b: THREE.Vector3) =>
  new THREE.Line3(r.at(f, -0.06, -0.035), r.at(f, 0.19, -0.045)).closestPointToPoint(b, true, new THREE.Vector3()).distanceTo(b) - 0.13;

describe('kontak kaki dan bola', () => {
  for (const id of SKILL_IDS) it(`${id}: kaki benar-benar menyentuh bola di setiap jendela`, () => {
    expect(CLIPS[id].touch?.length).toBeGreaterThan(0);
    for (const side of [1, -1] as const) for (const variant of [0, 1, 2]) {
      const d = SKILLS[id], a = new PlayerAnimator('ngocek'), r = rig();
      const s: ActionState = { name: id, t: 0, dur: d.dur, contact: 0, fired: false, variant, skill: { id, side, reach: 1, heading: 0, speed: 3, fumble: false, rolled: false } };
      for (let i = 0; i < 40; i++) a.update({ ...base, ball: [0, 0.13, 0.46] }, 1 / 60);
      const best = CLIPS[id].touch!.map(() => 9);
      for (; s.t < s.dur; s.t += 1 / 60) {
        const u = s.t / s.dur, b = d.ball(u, side, 1); a.update({ ...base, action: s, ball: [b.s, b.y, b.f] }, 1 / 60); r.pose(a);
        CLIPS[id].touch!.forEach((t, n) => { if (u >= t.a && u <= t.b) best[n] = Math.min(best[n], gap(r, (t.foot === 'L') === (side === 1) ? 'ftL' : 'ftR', new THREE.Vector3(b.s, b.y, b.f))); });
      }
      best.forEach((g, n) => expect(g, `${id} sisi ${side} variasi ${variant} sentuhan ${n}`).toBeLessThan(CLIPS[id].touch![n].part === 'over' ? 0.16 : 0.075));
    }
  });
  it('tiap trik punya tiga variasi gerak', () => {
    for (const id of SKILL_IDS) expect(new Set([0, 1, 2].map((v) => JSON.stringify(skillClip(id, v).keys))).size).toBe(3);
  });
  for (const [name, contact, dur] of [['pass', 0.09, 0.35], ['through', 0.09, 0.35], ['oneTouch', 0.05, 0.31], ['backheel', 0.09, 0.35], ['lob', 0.14, 0.54], ['shoot', 0.14, 0.54], ['finesse', 0.14, 0.54], ['outside', 0.14, 0.54], ['power', 0.2, 0.6], ['chip', 0.14, 0.54]] as [ActionName, number, number][])
    it(`${name}: kaki tepat di bola saat bola lepas`, () => {
      for (const speed of [0, 6]) {
        const a = new PlayerAnimator('striker'), r = rig(), s: ActionState = { name, t: 0, dur, contact, fired: false }, b: [number, number, number] = [-0.1, 0.13, 0.42], inp = { ...base, speed, forward: speed, ball: b };
        for (let i = 0; i < 40; i++) a.update(inp, 1 / 60);
        while (s.t < contact - 1e-6) { s.t += 1 / 60; a.update({ ...inp, action: s }, 1 / 60); }
        r.pose(a);
        expect(gap(r, 'ftR', new THREE.Vector3(...b)), `${name} v=${speed}`).toBeLessThan(0.09);
      }
    });
});
