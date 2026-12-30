import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, PhysicsWorld } from '@/game/physics/PhysicsWorld';
import { STADIUMS } from '@/data/stadiums';
import { awayKit, kitGap, teamById, TEAMS } from '@/data/teams';
import { overall } from '@/data/players/types';
import { applyResult, createTournament, currentTie, roundDifficulty, simulate, winnerOf, type Tournament } from '@/systems/TournamentSystem/tournament';
import { CHALLENGES, ChallengeTracker } from '@/systems/ChallengeSystem/challenges';
import type { MatchEvent } from '@/game/match/events';
import { kickedOff, make, run } from './helpers';

beforeAll(() => initPhysics());

describe('data', () => {
  it('8 tim, id dan nomor unik, kekuatan seimbang', () => {
    expect(TEAMS).toHaveLength(8);
    const ids = TEAMS.flatMap((t) => t.players.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TEAMS) {
      expect(t.players.length).toBeGreaterThanOrEqual(4);
      expect(new Set(t.players.map((p) => p.number)).size).toBe(t.players.length);
      const o = t.players.reduce((a, p) => a + overall(p.stats), 0) / t.players.length;
      expect(o).toBeGreaterThan(64); expect(o).toBeLessThan(80);
    }
  });
  it('kostum dua tim selalu bisa dibedakan', () => {
    for (const h of TEAMS) for (const a of TEAMS) if (h !== a) expect(kitGap(h, awayKit(h, a)), `${h.id}-${a.id}`).toBeGreaterThanOrEqual(95);
  });
  it('semua misi menunjuk tim dan stadion yang ada', () => {
    for (const c of CHALLENGES) { expect(teamById(c.away).id).toBe(c.away); expect(STADIUMS.some((s) => s.id === c.cfg.stadium)).toBe(true); }
  });
});

describe('stadion', () => {
  it('permukaan mengubah jarak gelinding dan pantulan', () => {
    const roll = (stadium: 'jalanan' | 'pantai') => {
      const e = kickedOff({ practice: true, duration: 0, stadium });
      e.owner = null; e.players.forEach((p) => { p.body.setTranslation({ x: -14, y: 0.9, z: 8 }, true); p.pos = { x: -14, z: 8 }; });
      e.physics.ball.setTranslation({ x: -5, y: 0.13, z: -5 }, true); e.physics.ball.setLinvel({ x: 7, y: 0, z: 0 }, true); e.ballVel = { x: 7, y: 0, z: 0 };
      const x0 = -5; for (let k = 0; k < 50; k++) e.step(); return e.ballPos.x - x0;
    };
    expect(roll('jalanan')).toBeGreaterThan(roll('pantai') + 0.4);
  });
  for (const s of STADIUMS) it(`laga AI penuh di ${s.name}`, () => {
    const e = make({ human: false, stadium: s.id, away: TEAMS[4], duration: s.open ? 150 : 60 }); // lapangan luas: peluang lebih jarang
    let longest = 0;
    for (let k = 0; k < 60 * 400 && e.phase !== 'finished'; k++) { e.step(); longest = Math.max(longest, e.looseT); }
    expect(e.phase).toBe('finished'); expect(longest).toBeLessThan(8); expect(e.stats.teams[0].shots + e.stats.teams[1].shots).toBeGreaterThan(2);
  });
});

describe('turnamen', () => {
  const play = (t: Tournament, win: boolean) => (win ? applyResult(t, 3, 1) : applyResult(t, 0, 2));
  it('tiga kemenangan = juara, bagan konsisten', () => {
    let t = createTournament('ombak', 'normal', 120, 4);
    expect(new Set(t.rounds[0].flatMap((x) => [x.a, x.b])).size).toBe(8);
    expect(t.size).toBe(4); expect(roundDifficulty(t)).toBe('normal');
    t = play(t, true); expect(t.round).toBe(1); expect(t.rounds[1]).toHaveLength(2);
    for (const [i, x] of t.rounds[1].entries()) expect([x.a, x.b]).toEqual([winnerOf(t.rounds[0][i * 2]), winnerOf(t.rounds[0][i * 2 + 1])]);
    t = play(t, true); expect(roundDifficulty(t)).toBe('hard'); expect(currentTie(t)).toBeTruthy();
    t = play(t, true); expect(t.status).toBe('won'); expect(t.champion).toBe('ombak');
    expect(play(t, true)).toBe(t);
  });
  it('kalah = tersingkir, juara tetap ditentukan', () => {
    for (const wins of [0, 1, 2]) {
      let t = createTournament('kujang', 'easy', 120);
      for (let i = 0; i < wins; i++) t = play(t, true);
      t = play(t, false);
      expect(t.status).toBe('lost'); expect(t.champion).toBeTruthy(); expect(t.champion).not.toBe('kujang');
      expect(t.rounds.map((r) => r.length)).toEqual([4, 2, 1]);
    }
  });
  it('simulasi tidak pernah seri; seri dari pengguna ditolak', () => {
    for (let i = 0; i < 300; i++) { const x = simulate({ a: 'badak', b: 'layang' }); expect(x.ga).not.toBe(x.gb); }
    const t = createTournament('kujang', 'easy', 120); expect(applyResult(t, 2, 2)).toBe(t);
  });
  it('seri berlanjut ke gol emas dan selesai pada gol pertama', () => {
    const e = kickedOff({ golden: true, human: false, duration: 60 });
    const seen: string[] = []; e.on((v) => seen.push(v.type));
    e.clock = 0.05;
    for (let k = 0; k < 60 * 300 && e.phase !== 'finished'; k++) e.step();
    expect(seen).toContain('overtime'); expect(e.phase).toBe('finished'); expect(e.winner).not.toBeNull();
    expect(e.stats.goals).toHaveLength(1);
  });
  it('tanpa aturan gol emas, seri tetap seri', () => {
    const e = kickedOff({ human: false }); e.clock = 0.05; run(e, 1); expect(e.phase).toBe('finished'); expect(e.winner).toBeNull();
  });
});

describe('tarkam challenge', () => {
  const of = (id: string) => new ChallengeTracker(CHALLENGES.find((c) => c.id === id)!);
  const trick = (name: string, mult: number, strike = false): MatchEvent => ({ type: 'trick', name, team: 0, points: 1, mult, count: 1, special: false, strike, human: true, x: 0, z: 0 });
  it('menghitung statistik laga', () => {
    for (const [id, set] of [['gol5', 'goals'], ['oper', 'passesOk'], ['rebut', 'tacklesOk'], ['lewat3', 'beaten']] as const) {
      const c = of(id), e = kickedOff(); expect(c.update(e)).toBe('running');
      e.stats.teams[0][set] = c.def.target; expect(c.update(e)).toBe('done');
    }
  });
  it('trik, pengali, salto, dan gol bergaya', () => {
    const e = kickedOff(), t = of('trik10'), m = of('kali3'), b = of('salto'), g = of('gaya');
    for (let i = 0; i < 10; i++) t.onEvent(trick('Elastico', 1)); t.onEvent(trick('Voli', 1, true));
    expect(t.progress).toBe(10); expect(t.update(e)).toBe('done');
    m.onEvent(trick('A', 2.5)); expect(m.update(e)).toBe('running'); m.onEvent(trick('B', 3)); expect(m.update(e)).toBe('done');
    b.onEvent(trick('Bicycle Kick', 1, true)); expect(b.update(e)).toBe('done');
    g.onEvent({ type: 'bank', team: 0, points: 9, mult: 1, goal: false }); expect(g.update(e)).toBe('running');
    g.onEvent({ type: 'bank', team: 0, points: 9, mult: 1, goal: true }); expect(g.update(e)).toBe('done');
  });
  it('gawang suci gagal saat kebobolan; mengejar 0-2 butuh menang', () => {
    const e = kickedOff(), c = of('bersih'); e.stats.teams[1].goals = 1; expect(c.update(e)).toBe('failed');
    const k = of('kejar'), f = kickedOff({ start: [0, 2] }); expect(f.stats.teams[1].goals).toBe(2);
    f.stats.teams[0].goals = 3; expect(k.update(f)).toBe('running'); f.finish(); expect(k.update(f)).toBe('done');
    const l = of('kejar'), h = kickedOff({ start: [0, 2] }); h.finish(); expect(l.update(h)).toBe('failed');
  });
});

describe('gawang', () => {
  it('bola dari dalam gawang tidak pernah lolos ke luar arena', () => {
    let out = 0, seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const w = new PhysicsWorld();
    for (let i = 0; i < 2000; i++) {
      const a = r() * 6.28, up = r() * 1.5, v = 12 + r() * 18, s = i % 2 ? 1 : -1;
      w.ball.setTranslation({ x: s * 15.6, y: 0.4 + r() * 1.4, z: (r() - 0.5) * 3.4 }, true);
      w.ball.setLinvel({ x: Math.cos(a) * Math.cos(up) * v, y: Math.sin(up) * v, z: Math.sin(a) * Math.cos(up) * v }, true);
      for (let k = 0; k < 50; k++) w.step();
      const b = w.ball.translation(); if (Math.abs(b.x) > 16.4 || Math.abs(b.z) > 9.1) out++;
    }
    w.dispose(); expect(out).toBe(0);
  });
});
