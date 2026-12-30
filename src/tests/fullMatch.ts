import { beforeAll, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { COURT, type Difficulty } from '@/game/constants';
import { dist } from '@/game/math';
import { make } from './helpers';

/** Laga penuh AI vs AI. Tiap kombinasi dibagi dua file (a/b, 2 laga) supaya vitest menjalankannya paralel. */
export function fullMatchSuite(size: 3 | 4 | 6, difficulty: Difficulty) {
  beforeAll(() => initPhysics());
    it(`${size}v${size} ${difficulty} selesai tanpa macet`, () => {
      let trik = 0, escaped = 0, goals = 0, longest = 0, clump = 0, live = 0, minSpeed = 0;
      const N = 2;
      const sum = { shots: 0, onT: 0, pass: 0, ok: 0, tk: 0, tkok: 0, saves: 0 };
      for (let n = 0; n < N; n++) {
        const e = make({ size, difficulty, human: false, stadium: size === 6 ? 'lapang' : undefined });
        for (let k = 0; k < 60 * 400 && e.phase !== 'finished'; k++) {
          e.step();
          longest = Math.max(longest, e.looseT);
          // expect() per langkah sangat lambat; kumpulkan dulu, tegaskan di akhir
          const b = e.ballPos;
          if (!Number.isFinite(b.x + b.y + b.z) || Math.abs(b.x) >= COURT.halfL + Math.max(2, COURT.run + 0.5) || Math.abs(b.z) >= COURT.halfW + COURT.run + 0.5) escaped++;
          if (e.phase === 'playing') {
            live++;
            clump += e.players.filter((p) => dist(p.pos, e.ballPos) < 2).length;
            minSpeed += e.players.reduce((a, p) => a + p.speed, 0) / e.players.length;
          }
        }
        expect(e.phase).toBe('finished');
        const s = e.stats.teams;
        expect(e.stats.goals.length).toBe(s[0].goals + s[1].goals);
        goals += s[0].goals + s[1].goals;
        trik += e.stats.combos[0].skills + e.stats.combos[1].skills;
        for (const t of s) { sum.shots += t.shots; sum.onT += t.onTarget; sum.pass += t.passes; sum.ok += t.passesOk; sum.tk += t.tackles; sum.tkok += t.tacklesOk; sum.saves += t.saves; }
        e.dispose();
      }
      console.log(size, difficulty, 'gol/laga', goals / N, JSON.stringify(sum), 'loose max', longest.toFixed(1),
        'dekat bola', (clump / live).toFixed(2), 'trik', trik / N, 'speed', (minSpeed / live).toFixed(2));
      expect(escaped).toBe(0);
      expect(trik).toBeGreaterThan(0);
      expect(goals).toBeGreaterThan(0);
      expect(longest).toBeLessThan(8);
      expect(clump / live).toBeLessThan(size + 0.5);
      expect(minSpeed / live).toBeGreaterThan(1);
    });
}
