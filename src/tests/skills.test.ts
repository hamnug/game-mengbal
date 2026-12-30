import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { noInput, type HumanInput } from '@/game/controls/HumanInput';
import { dist } from '@/game/math';
import { Combo } from '@/systems/ScoreSystem/Combo';
import { SKILL_IDS, SKILLS, type SkillId } from '@/systems/SkillSystem/skills';
import type { MatchEngine } from '@/game/match/MatchEngine';
import { kickedOff, run } from './helpers';

beforeAll(() => initPhysics());

/** Pemain jago supaya trik tidak gagal acak. */
const solo = () => {
  const e = kickedOff({ practice: true, duration: 0 });
  e.controlled = e.team(0)[2]; e.gain(e.controlled);
  e.physics.ball.setTranslation({ x: e.controlled.pos.x + 0.5, y: 0.13, z: e.controlled.pos.z }, true);
  e.controlled.data.stats.skill = 94;
  run(e, 0.4);
  return e;
};
const press = (e: MatchEngine, i: Partial<HumanInput>) => e.step({ ...noInput(), ...i });

describe('skill moves', () => {
  // pemain menghadap +X, jadi maju = +X, kiri = -Z
  const combos: [SkillId, Partial<HumanInput>][] = [
    ['ballRoll', {}], ['stepovers', { mx: 1 }], ['elastico', { mz: 1 }], ['dragBack', { mx: -1 }],
    ['aroundWorld', { modifier: true }], ['rainbow', { modifier: true, mx: 1 }], ['roulette', { modifier: true, mz: -1 }],
    ['heelFlick', { modifier: true, mx: -1 }], ['juggling', { shield: true }], ['fakeShot', { shootHeld: true }],
    ['doubleStepovers', { sprint: true, mx: 1 }], ['reverseElastico', { shield: true, mz: 1 }], ['sombrero', { shield: true, mx: 1 }], ['heelToHeel', { shield: true, mx: -1 }],
  ];
  for (const [id, i] of combos) it(`${id}: input benar, bola kembali terkontrol, poin masuk`, () => {
    const e = solo(), p = e.controlled!;
    press(e, { ...i, skill: true });
    expect(p.action?.name).toBe(id);
    let top = 0, far = 0;
    for (let k = 0; k < SKILLS[id].dur * 60 + 2; k++) { e.step(); top = Math.max(top, e.ballPos.y); far = Math.max(far, dist(p.pos, e.ballPos)); }
    expect(e.owner).toBe(p);
    expect(far).toBeLessThan(1.9);
    if (id === 'rainbow') expect(top).toBeGreaterThan(1.9); // melewati kepala
    if (id === 'stepovers') expect(top).toBeLessThan(0.4);
    expect(e.stats.combos[0].pending).toBe(SKILLS[id].points);
    run(e, 0.6);
    expect(dist(p.pos, e.ballPos)).toBeLessThan(1);
    expect(e.ballPos.y).toBeLessThan(0.5);
  });

  it('nutmeg terpilih saat lawan di depan dan bisa mengecoh', () => {
    let beat = 0;
    for (let n = 0; n < 12; n++) {
      const e = solo(), p = e.controlled!, o = e.team(1)[1];
      o.body.setTranslation({ x: p.pos.x + 1.6, y: 0.9, z: p.pos.z }, true); o.pos = { x: p.pos.x + 1.6, z: p.pos.z };
      press(e, { mx: 1, skill: true });
      expect(p.action?.name).toBe('nutmeg');
      run(e, 0.7, { mx: 1 });
      expect(e.owner).toBe(p);
      beat += e.stats.teams[0].beaten;
    }
    expect(beat).toBeGreaterThan(5);
  });

  it('semua trik punya definisi, dan pemain kaku lebih sering gagal', () => {
    expect(SKILL_IDS).toHaveLength(15);
    const fails = (skill: number) => {
      let f = 0;
      for (let n = 0; n < 60; n++) {
        const e = solo(), p = e.controlled!; p.data.stats.skill = skill;
        e.startSkill(p, { id: 'rainbow', side: 1 }); if (p.action!.skill!.fumble) f++;
      }
      return f;
    };
    expect(fails(94)).toBe(0);
    expect(fails(45)).toBeGreaterThan(2);
  });

  it('fake shot membatalkan tembakan walau tombol dilepas belakangan', () => {
    const e = solo();
    run(e, 0.2, { shootHeld: true });
    press(e, { shootHeld: true, skill: true });
    run(e, 0.2, { shootHeld: true });
    press(e, { shoot: true });
    run(e, 0.6);
    expect(e.stats.teams[0].shots).toBe(0);
    expect(e.charge).toBe(0);
    // tembakan berikutnya normal lagi
    run(e, 0.3, { shootHeld: true }); press(e, { shoot: true }); run(e, 0.4);
    expect(e.stats.teams[0].shots).toBe(1);
  });

  it('rainbow lalu shoot + modifier jadi bicycle kick', () => {
    const e = solo();
    press(e, { modifier: true, mx: 1, skill: true });
    run(e, 0.55);
    expect(e.ballPos.y).toBeGreaterThan(1);
    press(e, { shoot: true, modifier: true });
    expect(e.controlled!.action?.name).toBe('bicycle');
    run(e, 0.45);
    expect(e.stats.teams[0].shots).toBe(1);
    expect(e.ballVel.x).toBeGreaterThan(8);
  });
});

describe('combo', () => {
  it('pengali naik, pengulangan dipotong, aman setelah waktu habis', () => {
    const c = new Combo();
    expect(c.add('A', 100)).toBe(100);
    expect(c.add('B', 200)).toBe(300);
    expect(c.add('A', 100)).toBe(100); // setengah nilai x2
    expect(c.tick(3, false)).toBe(false);
    expect(c.tick(9, true)).toBe(false);
    expect(c.tick(1, false)).toBe(true);
    expect(c.bank()).toBe(500);
    for (let i = 0; i < 20; i++) c.add(`x${i}`, 10);
    expect(c.mult).toBe(5);
  });

  it('trik beruntun menyambung; direbut lawan = hilang; gol = dobel', () => {
    const e = solo();
    press(e, { skill: true });
    run(e, 0.2); press(e, { mx: 1, skill: true }); // antre
    run(e, 1.2);
    expect(e.stats.combos[0].count).toBe(2);
    expect(e.stats.combos[0].pending).toBe(250);
    e.gain(e.team(1)[1]);
    expect(e.stats.combos[0].pending).toBe(0);
    expect(e.stats.combos[0].banked).toBe(0);

    const g = solo();
    press(g, { skill: true }); run(g, 0.6);
    g.owner = null; g.lastTouch = g.controlled;
    g.physics.ball.setTranslation({ x: 14.7, y: 0.5, z: 1.5 }, true);
    g.physics.ball.setLinvel({ x: 25, y: 0, z: 0 }, true); g.ballVel = { x: 25, y: 0, z: 0 };
    run(g, 0.2);
    expect(g.phase).toBe('goal');
    expect(g.stats.combos[0].banked).toBe(200);
  });
});
