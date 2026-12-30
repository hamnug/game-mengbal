import { describe, expect, it } from 'vitest';
import { CLIPS } from '@/game/animation/clips';
import { PlayerAnimator, type AnimInput } from '@/game/animation/PlayerAnimator';
import type { ActionName, ActionState } from '@/game/player/Player';
import { STADIUMS } from '@/data/stadiums';
import { TEAMS } from '@/data/teams';

const idle: AnimInput = { speed: 0, forward: 0, lateral: 0, phase: 0, hasBall: false, shield: false, holding: false, charge: 0, action: null, style: 1 };
const act = (name: ActionName, dur: number): ActionState => ({ name, t: 0, dur, contact: 0, fired: false });

describe('animasi', () => {
  it('semua clip menghasilkan pose wajar dari awal sampai kembali diam', () => {
    for (const name of Object.keys(CLIPS) as ActionName[]) {
      const a = new PlayerAnimator(), s = act(name, 1.6);
      for (let i = 0; i < 20; i++) a.update(idle, 1 / 60);
      for (; s.t < s.dur; s.t += 1 / 60) { a.update({ ...idle, action: s }, 1 / 60); expect(a.pose.every(Number.isFinite), name).toBe(true); expect(a.hipY, name).toBeGreaterThan(0); expect(a.hipY, name).toBeLessThan(2.6); }
      for (let i = 0; i < 60; i++) a.update(idle, 1 / 60);
      expect(Math.abs(a.rootRot[0]), name).toBeLessThan(0.05);
    }
  });
  it('salto berputar penuh dan tidak berputar balik saat selesai', () => {
    const a = new PlayerAnimator(), s = act('celFlip', 3.2); let min = 0;
    for (; s.t < s.dur; s.t += 1 / 60) { a.update({ ...idle, action: s }, 1 / 60); min = Math.min(min, a.rootRot[0]); }
    expect(min).toBeLessThan(-6.2);
    for (let i = 0; i < 40; i++) { a.update(idle, 1 / 60); expect(Math.abs(a.rootRot[0])).toBeLessThan(0.3); }
  });
  it('setiap selebrasi dipakai setidaknya satu pemain', () => {
    const used = new Set(TEAMS.flatMap((t) => t.players.map((p) => p.celebration)));
    expect([...used].sort()).toEqual(['bow', 'dance', 'drum', 'flex', 'flip', 'jump', 'plane', 'robot', 'shimmy', 'sky', 'slide']);
    expect(STADIUMS.length).toBe(6);
  });
});
