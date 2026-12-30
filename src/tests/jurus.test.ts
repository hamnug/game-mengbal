import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { noInput } from '@/game/controls/HumanInput';
import { CAGE, COURT, LAPANG, type Difficulty, type TeamIdx } from '@/game/constants';
import { CLIPS } from '@/game/animation/clips';
import { TEAMS } from '@/data/teams';
import type { MatchConfig, MatchEngine } from '@/game/match/MatchEngine';
import type { MatchEvent } from '@/game/match/events';
import { accuracy, goalChance, JURUS, saveChance, verdict } from '@/systems/JurusSystem/jurus';
import { kickedOff, make } from './helpers';

beforeAll(() => initPhysics());
const priv = (e: MatchEngine) => e as unknown as { setBall(p: object): void };
/** Tim `t` membawa bola di daerah lawan dengan bilah penuh. */
const ready = (t: TeamIdx, o: Partial<MatchConfig> = {}, z = 2) => {
  const e = kickedOff({ jurus: true, ...o }), p = e.team(t)[1], s = t === 0 ? 1 : -1, x = s * COURT.halfL * 0.45;
  p.body.setTranslation({ x, y: 0.9, z }, true); p.pos = { x, z }; p.vel = { x: 0, z: 0 };
  priv(e).setBall({ x: x + s * 0.4, y: 0.13, z }); e.gain(p); p.protect = 9; e.hawa = [0, 0]; e.hawa[t] = 1;
  return { e, p };
};
/** Mainkan sampai adegan selesai; `at` = posisi penanda saat pengguna menekan. */
const play = (e: MatchEngine, at: number | null) => {
  const ev: MatchEvent[] = [], off = e.on((x) => ev.push(x)); let done = false, k = 0, prev = 0, wild = 0; const bad = new Set<string>();
  while (e.phase === 'jurus' && k++ < 900) {
    const j = e.jurus!, mine = j.team === 0 ? j.stage === 'aim' && j.t > 0.76 : j.stage === 'fly';
    const hit = at !== null && !done && mine && (j.team === 0 ? prev < at && j.mark >= at - 0.03 : j.mark >= at);
    prev = j.mark; if (hit) done = true;
    e.step({ ...noInput(), pass: hit });
    const b = e.ballPos; if (!Number.isFinite(b.x + b.y + b.z) || Math.abs(b.x) > COURT.halfL + 1 || Math.abs(b.z) > COURT.halfW + 0.1 || b.y < 0) wild++;
    for (const p of e.players) if (p.action && !CLIPS[p.action.name]) bad.add(p.action.name);
  }
  off(); return { ev, k, wild, bad: [...bad] };
};

describe('jurus', () => {
  it('semua tim punya jurus sendiri yang berangkat dan tiba di titik yang benar', () => {
    expect(new Set(TEAMS.map((t) => JURUS[t.id].name)).size).toBe(TEAMS.length);
    for (const d of Object.values(JURUS)) for (const [u, g] of [[0, 0], [1, 1]]) { expect(d.go(u)).toBeCloseTo(g, 5); expect(d.side(u)).toBeCloseTo(0, 5); expect(d.lift(u)).toBeCloseTo(0, 5); }
  });
  it('ditolak bila bilah belum penuh, tanpa bola, atau di daerah sendiri', () => {
    const { e, p } = ready(0); expect(e.jurusBlock(p)).toBeNull();
    e.hawa[0] = 0.9; expect(e.jurusBlock(p)).toBe('heat'); e.hawa[0] = 1;
    p.pos = { x: -5, z: 0 }; expect(e.jurusBlock(p)).toBe('zone');
    e.owner = null; expect(e.jurusBlock(p)).toBe('ball');
  });
  it('tombol Jurus memulai adegan; jam berhenti dan bilah kosong lagi', () => {
    const { e } = ready(0), c = e.clock; e.step({ ...noInput(), jurus: true });
    expect(e.phase).toBe('jurus'); const t = e.clock; play(e, 0.5);
    expect(t).toBeLessThanOrEqual(c); expect(Math.abs(e.clock - t)).toBeLessThan(0.05); expect(e.hawa[0]).toBeLessThan(0.3);
  });
  it('dimatikan: tombolnya tidak berbuat apa-apa dan bilah tetap kosong', () => {
    const { e } = ready(0, { jurus: false }); e.step({ ...noInput(), jurus: true }); expect(e.phase).toBe('playing');
    const f = kickedOff({ human: false }); for (let k = 0; k < 600; k++) f.step(); expect(f.hawa).toEqual([0, 0]);
  });
  for (const stadium of ['lapang', 'kampung'] as const) it(`${stadium}: delapan jurus selalu berakhir gol atau tepisan, bola tetap di lapangan`, () => {
    for (const home of TEAMS) for (const z of [-6, 0, 6]) {
      const { e } = ready(0, { stadium, home, away: TEAMS.find((t) => t !== home)! }, z), before = e.stats.teams[0].goals;
      expect(COURT.halfL).toBe(stadium === 'lapang' ? LAPANG.halfL : CAGE.halfL);
      e.step({ ...noInput(), jurus: true, mz: z ? Math.sign(z) : 0 }); const r = play(e, 0.5);
      expect(r.wild).toBe(0); expect(r.bad).toEqual([]); expect(r.k).toBeLessThan(400); expect(e.jurus).toBeNull();
      const end = r.ev.find((x) => x.type === 'jurus' && x.stage === 'end') as { goal: boolean };
      expect(e.stats.teams[0].goals - before).toBe(end.goal ? 1 : 0); expect(e.phase).toBe(end.goal ? 'goal' : 'playing');
      if (!end.goal) expect(e.stats.teams[1].saves).toBe(1);
      for (let k = 0; k < 400; k++) e.step(); // laga berlanjut normal
      expect(e.phase).not.toBe('jurus'); expect(Number.isFinite(e.ballPos.x)).toBe(true); e.dispose();
    }
  });
  it('menekan di tengah dinilai sempurna; tanpa menekan tetap menendang lemah', () => {
    const word = (at: number | null) => { const { e } = ready(0); e.step({ ...noInput(), jurus: true }); return (play(e, at).ev.find((x) => x.type === 'jurus' && x.stage === 'lock') as { verdict: string }).verdict; };
    expect(word(0.5)).toBe('perfect'); expect(word(0.05)).toBe('weak'); expect(word(null)).toBe('weak');
  });
  it('lawan memakai jurus sendiri dan tepisan tepat waktu jauh lebih sering berhasil', () => {
    const saved = (at: number | null) => { let n = 0; for (let k = 0; k < 40; k++) { const { e, p } = ready(1, { difficulty: 'normal' }); e.startJurus(p); play(e, at); n += e.stats.teams[1].goals ? 0 : 1; e.dispose(); } return n / 40; };
    expect(saved(0.8)).toBeGreaterThan(0.8); expect(saved(null)).toBeLessThan(0.45);
    // tanpa gangguan, komputer mengeluarkannya sendiri begitu bilah penuh di daerah lawan
    const { e } = ready(1); let started = false; e.on((x) => { if (x.type === 'jurus' && x.stage === 'start' && x.team === 1) started = true; });
    for (let k = 0; k < 60 * 60 && !started; k++) { if (e.phase === 'playing') e.hawa[1] = 1; e.step(); }
    expect(started).toBe(true);
  });
  it('peluang masuk akal di semua tingkat', () => {
    expect(verdict(accuracy(0.5, 0.5))).toBe('perfect');
    expect(goalChance(1, 0.8, 0.86, 10)).toBeGreaterThan(0.8); expect(goalChance(0.2, 0.8, 0.86, 10)).toBeLessThan(0.45);
    expect(goalChance(1, 0.8, 1.1, 10)).toBeLessThan(goalChance(1, 0.8, 0.7, 10));
    expect(saveChance(0.95, 1, 0.75, 0)).toBeGreaterThan(0.8); expect(saveChance(null, 0.7, 0.75, 0)).toBeLessThan(0.15);
  });
  it('sulitnya: zona dan sapuan mengikuti pilihan, atau tingkat lawan bila "ikut"', () => {
    const run = (o: Partial<MatchConfig>) => { const { e } = ready(0, o); e.step({ ...noInput(), jurus: true }); const { zone, one } = e.jurus!; e.dispose(); return { zone, one }; };
    const g = run({ jurusLevel: 'easy', difficulty: 'legendary' }), s = run({ jurusLevel: 'hard', difficulty: 'easy' });
    expect(g.zone).toBeGreaterThan(s.zone); expect(g.one).toBeGreaterThan(s.one);
    expect(run({ jurusLevel: 'ikut', difficulty: 'hard' })).toEqual(s); expect(run({ difficulty: 'easy' })).toEqual(g);
    // tekan yang sama melesetnya: sempurna di Gampang, tidak di Susah
    expect(verdict(accuracy(0.61, 0.5, g.zone))).toBe('perfect'); expect(verdict(accuracy(0.61, 0.5, s.zone))).toBe('good');
  });
  it('seringnya: bilah terisi sebanding dengan pilihan, latihan tidak terpengaruh', () => {
    const fill = (o: Partial<MatchConfig>) => { const e = kickedOff({ jurus: true, ...o }); (e as unknown as { warm(t: number, v: number): void }).warm(0, 0.2); const h = e.hawa[0]; e.dispose(); return h; };
    expect(fill({ jurusRate: 'jarang' })).toBeLessThan(fill({ jurusRate: 'sedang' })); expect(fill({ jurusRate: 'sering' })).toBeGreaterThan(fill({ jurusRate: 'sedang' }) * 1.5);
    expect(fill({ practice: true, duration: 0, jurusRate: 'jarang' })).toBeCloseTo(fill({ practice: true, duration: 0, jurusRate: 'sering' }), 5);
  });
  it('tombol yang masih ditahan saat adegan selesai tidak ikut menendang', () => {
    const { e } = ready(0); e.step({ ...noInput(), jurus: true }); while (e.phase === 'jurus') e.step({ ...noInput(), shootHeld: true });
    if (e.phase === 'playing') { const shots = e.stats.teams[0].shots; for (let k = 0; k < 20; k++) e.step({ ...noInput(), shootHeld: k < 5, shoot: k === 5 }); expect(e.stats.teams[0].shots).toBe(shots); }
  });
  for (const [size, difficulty] of [[3, 'normal'], [6, 'legendary']] as [3 | 6, Difficulty][]) it(`laga penuh ${size} lawan ${size} ${difficulty} dengan jurus`, () => {
    const e = make({ jurus: true, human: false, size, difficulty, duration: 180, stadium: size === 6 ? 'lapang' : 'kampung' }); let n = 0, gol = 0; const by = [0, 0];
    e.on((x) => { if (x.type === 'jurus' && x.stage === 'start') { n++; by[x.team]++; } if (x.type === 'jurus' && x.goal) gol++; });
    for (let k = 0; k < 60 * 500 && e.phase !== 'finished'; k++) e.step();
    const s = e.stats.teams; console.log(size, difficulty, 'jurus', by, 'gol jurus', gol, 'skor', s[0].goals, s[1].goals);
    expect(e.phase).toBe('finished'); expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(14); expect(e.stats.goals.length).toBe(s[0].goals + s[1].goals);
  });
});
