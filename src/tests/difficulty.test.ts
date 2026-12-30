import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { DIFFICULTY } from '@/game/constants';
import { quickMatch } from '@/store/game';
import { useSettings } from '@/store/settings';
import { kickedOff } from './helpers';

beforeAll(() => initPhysics());

describe('tingkat kesulitan', () => {
  it('Hard dan Legendary tetap: angka lama, tanpa bantuan', () => {
    const none = { carry: 0.9, guard: 0.35, passHelp: 0, react: 0 };
    expect(DIFFICULTY.hard).toEqual({ think: 0.2, speed: 1.0, tackle: 0.55, shotError: 0.75, keeperReact: 0.13, keeperReach: 0.98, flair: 0.13, ...none });
    expect(DIFFICULTY.legendary).toEqual({ think: 0.12, speed: 1.06, tackle: 0.75, shotError: 0.6, keeperReact: 0.07, keeperReach: 1.1, flair: 0.1, ...none });
  });
  it('di Easy dan Normal pembawa bola lebih cepat dari pengejar dengan stat sama', () => {
    for (const difficulty of ['easy', 'normal'] as const) {
      const e = kickedOff({ difficulty }), me = e.controlled!, foe = e.team(1)[1];
      expect(e.owner).toBe(me);
      const pace = (p: typeof me) => e.maxSpeed(p, true) / (6.7 + p.stat('speed') * 2.1);
      expect(pace(me)).toBeGreaterThan(pace(foe));
    }
  });
  it('waktu aman setelah menerima bola hanya untuk pengguna di Easy dan Normal', () => {
    const guard = (difficulty: 'normal' | 'hard', t: 0 | 1) => { const e = kickedOff({ difficulty }), p = e.team(t)[1]; e.owner = null; e.gain(p); return p.protect; };
    expect(guard('normal', 0)).toBe(0.8);
    expect(guard('normal', 1)).toBe(0.35);
    expect(guard('hard', 0)).toBe(0.35);
  });
  it('operan memilih rekan yang bebas, tetapi arah analog tetap menentukan', () => {
    const pick = (difficulty: 'normal' | 'hard', dir: { x: number; z: number }) => {
      const e = kickedOff({ difficulty, size: 4 }), me = e.controlled!, [, , a, b] = e.team(0);
      me.pos = { x: 0, z: 0 }; a.pos = { x: 6, z: 1.4 }; b.pos = { x: 6, z: -2.6 };
      e.team(1).forEach((q) => { q.pos = { x: 14, z: 8 }; });
      e.team(1)[1].pos = { x: 4, z: 0.95 }; // menutup jalur ke a
      const t = e.pickPassTarget(me, dir); return t === a ? 'a' : t === b ? 'b' : 'lain';
    };
    expect(pick('normal', { x: 1, z: 0 })).toBe('b');
    const up = Math.hypot(6, 5);
    expect(pick('hard', { x: 6 / up, z: 5 / up })).toBe('a');
    expect(pick('normal', { x: -1, z: 0 })).toBe('lain');
  });
  it('Langsung Maen memakai tingkat pilihan, awalnya Easy', () => {
    expect(quickMatch().difficulty).toBe('easy');
    useSettings.getState().set({ quickLevel: 'hard' });
    expect(quickMatch().difficulty).toBe('hard');
    useSettings.getState().set({ quickLevel: 'easy' });
  });
});
