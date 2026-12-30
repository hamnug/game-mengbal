import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { noInput } from '@/game/controls/HumanInput';
import { dist } from '@/game/math';
import { kickedOff, run } from './helpers';

beforeAll(() => initPhysics());

describe('kontrol manusia', () => {
  it('bergerak, sprint lebih cepat, bola ikut digiring', () => {
    const e = kickedOff({ practice: true, duration: 0 });
    const p = e.controlled!;
    run(e, 0.8, { mz: -1 });
    const walk = p.speed;
    expect(p.pos.z).toBeLessThan(-2);
    expect(e.owner).toBe(p);
    expect(dist(p.pos, e.ballPos)).toBeLessThan(1.3);
    run(e, 0.6, { mx: -1, sprint: true });
    expect(p.speed).toBeGreaterThan(walk);
    expect(e.owner).toBe(p);
    run(e, 0.6);
    expect(p.speed).toBeLessThan(0.3);
  });

  it('operan sampai ke rekan dan kontrol berpindah', () => {
    let ok = 0;
    for (const key of ['pass', 'through', 'lob'] as const) for (let n = 0; n < 6; n++) {
      const e = kickedOff({ practice: true, duration: 0 });
      const p = e.controlled!;
      run(e, 0.3, { mz: 1 });
      e.step({ ...noInput(), [key]: true, mz: 1 });
      run(e, 2);
      if (e.stats.teams[0].passesOk === 1 && e.controlled !== p && e.owner === e.controlled) ok++;
    }
    expect(ok).toBeGreaterThanOrEqual(16);
  });

  it('tembakan ditahan lebih kencang, dan bisa mencetak gol', () => {
    const speed = (hold: number) => {
      const e = kickedOff({ practice: true, duration: 0 });
      run(e, hold, { shootHeld: true });
      e.step({ ...noInput(), shoot: true });
      let m = 0;
      for (let k = 0; k < 30; k++) { e.step(); m = Math.max(m, Math.hypot(e.ballVel.x, e.ballVel.z)); }
      return m;
    };
    expect(speed(0.7)).toBeGreaterThan(speed(0.03) + 5);
    let goals = 0;
    for (let n = 0; n < 24; n++) {
      const e = kickedOff({ practice: true, duration: 0, difficulty: 'easy' });
      run(e, 1.0, { mx: 1, sprint: true });
      run(e, 0.4, { mx: 0.6, mz: n % 2 ? 1 : -1, shootHeld: true });
      e.step({ ...noInput(), shoot: true, mz: n % 2 ? 1 : -1 });
      run(e, 1.6);
      goals += e.stats.teams[0].goals;
    }
    console.log('gol dari 24 tembakan', goals);
    expect(goals).toBeGreaterThan(3);
    expect(goals).toBeLessThan(23);
  });

  it('setelah gol skor bertambah dan laga lanjut dari tengah', () => {
    const e = kickedOff();
    e.owner = null;
    e.lastTouch = e.controlled;
    e.physics.ball.setTranslation({ x: 14.6, y: 0.5, z: 1.6 }, true);
    e.physics.ball.setLinvel({ x: 25, y: 0, z: 0 }, true);
    e.ballVel = { x: 25, y: 0, z: 0 };
    run(e, 0.2);
    expect(e.phase).toBe('goal');
    expect(e.stats.teams[0].goals).toBe(1);
    run(e, 6.5);
    expect(e.phase).toBe('playing');
    expect(e.kickoffTeam).toBe(1);
  });

  it('tekel bisa merebut bola, Q mengganti pemain', () => {
    let won = 0;
    for (let n = 0; n < 30; n++) {
      const e = kickedOff();
      const foe = e.team(1)[1], me = e.team(0)[1];
      e.controlled = me; e.gain(foe); foe.protect = 0; e.controlled = me;
      foe.body.setTranslation({ x: 3, y: 0.9, z: 0 }, true); foe.pos = { x: 3, z: 0 };
      e.physics.ball.setTranslation({ x: 2.5, y: 0.13, z: 0 }, true); e.ballPos = { x: 2.5, y: 0.13, z: 0 };
      me.body.setTranslation({ x: 1.4, y: 0.9, z: 0 }, true); me.pos = { x: 1.4, z: 0 };
      e.step({ ...noInput(), tackle: true });
      run(e, 0.35);
      if (e.stats.teams[0].tacklesOk) won++;
    }
    console.log('tekel menang', won, '/30');
    expect(won).toBeGreaterThan(4);
    expect(won).toBeLessThan(30);
    const e = kickedOff();
    e.owner = null; const c = e.controlled;
    e.switchPlayer();
    expect(e.controlled).not.toBe(c);
  });
});
