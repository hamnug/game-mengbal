import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { CAGE, COURT, LAPANG } from '@/game/constants';
import { CLIPS } from '@/game/animation/clips';
import { TEAMS } from '@/data/teams';
import { kickedOff, make, run } from './helpers';

beforeAll(() => initPhysics());
const open = () => kickedOff({ stadium: 'lapang', duration: 180 });
/** taruh bola di dekat garis lalu dorong keluar, disentuh terakhir oleh tim `last` */
const shove = (last: 0 | 1, x: number, z: number, vx: number, vz: number) => {
  const e = open(), out: { kind: string; team: number }[] = [];
  e.on((v) => { if (v.type === 'out') out.push(v); });
  e.players.forEach((p, i) => { p.body.setTranslation({ x: -10 + i * 1.6, y: 0.9, z: 0 }, true); p.pos = { x: -10 + i * 1.6, z: 0 }; });
  e.owner = null; e.lastTouch = e.team(last)[1];
  e.physics.ball.setTranslation({ x, y: 0.3, z }, true); e.physics.ball.setLinvel({ x: vx, y: 0, z: vz }, true); e.ballPos = { x, y: 0.3, z }; e.ballVel = { x: vx, y: 0, z: vz };
  for (let k = 0; k < 60 && !out.length; k++) e.step();
  return { e, out };
};

describe('lapang tarkam', () => {
  it('selalu 6 lawan 6, dan stadion lama kembali ke ukuran kandang', () => {
    expect(make({ stadium: 'lapang', size: 3 }).players).toHaveLength(12);
    expect(COURT).toEqual(LAPANG);
    expect(make({ stadium: 'kampung', size: 4 }).players).toHaveLength(8);
    expect(COURT).toEqual(CAGE);
    for (const t of TEAMS) expect(t.players.length).toBeGreaterThanOrEqual(6);
  });
  it('bola samping, sepak pojok, dan tendangan gawang diberikan ke tim yang benar', () => {
    expect(shove(0, 3, 15, 0, 9).out[0]).toMatchObject({ kind: 'in', team: 1 });
    expect(shove(1, 24.5, 9, 9, 0).out[0]).toMatchObject({ kind: 'corner', team: 0 });
    expect(shove(0, 24.5, 9, 9, 0).out[0]).toMatchObject({ kind: 'goalkick', team: 1 });
    expect(shove(0, -24.5, -9, -9, 0).out[0]).toMatchObject({ kind: 'corner', team: 1 });
  });
  it('setelah bola mati, laga berlanjut dengan bola di kaki pengambil dan lawan menjauh', () => {
    const { e } = shove(1, 3, 15, 0, 9), taker = e.restart!.taker;
    for (let k = 0; k < 60 * 4 && e.phase === 'out'; k++) e.step();
    expect(e.phase).toBe('playing'); expect(e.owner).toBe(taker); expect(taker.team).toBe(0); expect(e.controlled).toBe(taker);
    expect(Math.min(...e.team(1).map((p) => Math.hypot(p.pos.x - taker.pos.x, p.pos.z - taker.pos.z)))).toBeGreaterThan(2.5);
  });
  it('jam berhenti selama bola mati', () => {
    const { e } = shove(1, 3, 15, 0, 9), c = e.clock; run(e, 0.8); expect(e.clock).toBe(c);
  });
  it('gol tetap gol, bukan bola keluar', () => {
    const e = open(); e.owner = null; e.lastTouch = e.players[1];
    Object.assign(e.ballPos, { x: LAPANG.halfL + 0.6, y: 1, z: 0.5 }); (e as unknown as { checkGoal(): void }).checkGoal();
    expect(e.phase).toBe('goal'); expect(e.stats.teams[0].goals + e.stats.teams[1].goals).toBe(1);
  });
  it('lari menguras tenaga di lapangan luas saja', () => {
    const drain = (stadium: 'lapang' | 'kampung') => { const e = kickedOff({ stadium }); run(e, 2.5, { mx: 1, mz: 0.4, sprint: true }); return Math.min(...e.players.map((p) => p.energy)); };
    expect(drain('lapang')).toBeLessThan(0.95); expect(drain('kampung')).toBe(1);
  });
  it('semua pemain punya gerakan yang sah selama laga, gol, dan akhir laga', () => {
    const e = make({ stadium: 'lapang', skipIntro: false, human: false, duration: 60 }), bad = new Set<string>(); let goals = 0;
    for (let k = 0; k < 60 * 200 && e.phase !== 'finished'; k++) {
      if (k % 900 === 899 && e.phase === 'playing') { goals++; e.owner = null; e.lastTouch = e.players[1 + (goals % 5)]; Object.assign(e.ballPos, { x: LAPANG.halfL + 0.6, y: 1, z: 0.5 }); (e as unknown as { checkGoal(): void }).checkGoal(); }
      e.step(); for (const p of e.players) if (p.action && !CLIPS[p.action.name]) bad.add(`${p.action.name} ${p.data.id}`);
    }
    for (let k = 0; k < 60; k++) { e.step(); for (const p of e.players) if (p.action && !CLIPS[p.action.name]) bad.add(`${p.action.name} ${p.data.id}`); }
    expect(goals).toBeGreaterThan(1); expect(e.phase).toBe('finished'); expect([...bad]).toEqual([]);
  });
  it('perkenalan bisa dilewati', () => {
    const e = make({ stadium: 'lapang', skipIntro: false }); expect(e.phase).toBe('intro');
    run(e, 0.5); e.skip(); expect(e.phase).toBe('countdown'); expect(e.players[0].pos.x).toBeLessThan(-20);
  });
});
