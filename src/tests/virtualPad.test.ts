import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { noInput, type HumanInput, type Swipe } from '@/game/controls/HumanInput';
import { input } from '@/game/controls/InputManager';
import { dist } from '@/game/math';
import type { MatchEngine } from '@/game/match/MatchEngine';
import type { Player } from '@/game/player/Player';
import { kickedOff, run } from './helpers';

beforeAll(() => initPhysics());

const put = (p: Player, x: number, z: number) => { p.body.setTranslation({ x, y: 0.9, z }, true); p.pos = { x, z }; };
/** Lawan membawa bola di (3,0), pemain kita di titik yang diminta. */
const defending = (x: number, z: number) => {
  const e = kickedOff(), foe = e.team(1)[1], me = e.team(0)[1];
  e.gain(foe); foe.protect = 0; e.controlled = me;
  put(foe, 3, 0); put(me, x, z);
  e.physics.ball.setTranslation({ x: 2.5, y: 0.13, z: 0 }, true); e.ballPos = { x: 2.5, y: 0.13, z: 0 };
  return { e, foe, me };
};
const kick = (i: Partial<HumanInput>, hold = 0) => {
  const e = kickedOff({ practice: true, duration: 0 });
  run(e, 0.3, { mz: 1 });
  if (hold) run(e, hold, { mz: 1, shootHeld: true, swipe: 'tap' });
  e.step({ ...noInput(), mz: 1, ...i });
  const k = e.controlled!.action?.kick;
  let speed = 0, high = 0;
  for (let n = 0; n < 50; n++) { e.step(); if (!e.owner) { speed = Math.max(speed, Math.hypot(e.ballVel.x, e.ballVel.z)); high = Math.max(high, e.ballPos.y); } }
  return { k, speed, high };
};

describe('pad virtual: tombol dan geseran', () => {
  const tap = (a: Parameters<typeof input.padUp>[0], s: Swipe) => { input.reset(); input.enabled = true; input.padDownAt(a); if (s !== 'tap') input.padSwipe(a, s); };
  it('umpan baru jalan saat dilepas dan membawa geserannya', () => {
    tap('pass', 'up');
    expect(input.consume().pass).toBe(false);
    input.padUp('pass', 'up');
    const i = input.consume();
    expect([i.pass, i.swipe]).toEqual([true, 'up']);
    expect(input.consume().pass).toBe(false);
  });
  it('tembak ditahan lalu dilepas; dibatalkan sistem tidak menembak', () => {
    tap('shoot', 'down');
    expect(input.consume().shootHeld).toBe(true);
    input.padUp('shoot', 'down');
    const i = input.consume();
    expect([i.shoot, i.shootHeld, i.swipe]).toEqual([true, false, 'down']);
    tap('shoot', 'tap'); input.consume(); input.padUp('shoot', 'tap', true);
    expect(input.consume().shoot).toBe(false);
  });
  it('tekan dan bayangi aktif selama ditahan', () => {
    tap('press', 'up'); input.padDownAt('jockey');
    let i = input.consume();
    expect([i.press, i.teamPress, i.jockey]).toEqual([true, true, true]);
    input.padUp('press', 'up'); input.padUp('jockey', 'tap'); i = input.consume();
    expect([i.press, i.teamPress, i.jockey]).toEqual([false, false, false]);
  });
});

describe('pad virtual: menyerang', () => {
  it('geseran memilih jenis tendangan', () => {
    const type = (i: Partial<HumanInput>) => { const k = kick(i).k!; return [k.type, !!k.stunning, !!k.lofted]; };
    expect(type({ pass: true, swipe: 'tap' })).toEqual(['pass', false, false]);
    expect(type({ pass: true, swipe: 'up' })).toEqual(['lob', false, false]);
    expect(type({ pass: true, swipe: 'down' })).toEqual(['lob', false, false]);
    expect(type({ pass: true, swipe: 'side' })).toEqual(['pass', true, false]);
    expect(type({ through: true, swipe: 'up' })).toEqual(['through', false, true]);
    expect(type({ through: true, swipe: 'side' })).toEqual(['through', true, false]);
    expect(type({ shoot: true, swipe: 'tap' })).toEqual(['shot', false, false]);
    expect(type({ shoot: true, swipe: 'down' })).toEqual(['finesse', false, false]);
    expect(type({ shoot: true, swipe: 'up' })).toEqual(['chip', false, false]);
    expect(type({ shoot: true, swipe: 'side' })).toEqual(['shot', true, false]);
  });
  it('stunning lebih kencang, terobosan lambung melayang, ketukan tembak sudah keras', () => {
    expect(kick({ pass: true, swipe: 'side' }).speed).toBeGreaterThan(kick({ pass: true, swipe: 'tap' }).speed * 1.15);
    expect(kick({ through: true, swipe: 'up' }).high).toBeGreaterThan(kick({ through: true, swipe: 'tap' }).high + 0.5);
    const tap = kick({ shoot: true, swipe: 'tap' });
    expect(tap.k!.power).toBeGreaterThanOrEqual(0.55);
    expect(kick({ shoot: true, swipe: 'tap' }, 0.5).k!.power).toBeGreaterThan(tap.k!.power + 0.2);
    expect(kick({ shoot: true, swipe: 'side' }).speed).toBeGreaterThan(tap.speed);
  });
});

describe('pad virtual: bertahan', () => {
  const closest = (e: MatchEngine, me: Player, i: Partial<HumanInput>) => { let d = 99; for (let n = 0; n < 120 && e.owner?.team === 1; n++) { e.step({ ...noInput(), ...i }); d = Math.min(d, dist(me.pos, e.ballPos)); } return d; };
  it('tekan mengejar pembawa bola tanpa analog', () => {
    let near = 0;
    for (let n = 0; n < 8; n++) { const { e, me } = defending(-3, 3); if (closest(e, me, { press: true }) < 1.6) near++; }
    expect(near).toBeGreaterThanOrEqual(6);
  });
  it('tekanan ganda mengirim rekan, tekan biasa tidak', () => {
    // lawan dibuat diam supaya yang diukur hanya keputusan rekan
    // jarak saat berdua menyebar lebar (sekitar 1,1 ± 0,5 m; tekan biasa 1,6 ± 0,03 m), jadi sampelnya lebih banyak
    const mate = (teamPress: boolean, runs: number) => {
      let sum = 0;
      for (let n = 0; n < runs; n++) {
        const { e, foe } = defending(1.2, 0), m = e.team(0)[2]; put(m, -3, 4);
        e.ai[1].update = () => {};
        for (let k = 0; k < 60; k++) e.step({ ...noInput(), press: true, teamPress });
        sum += dist(m.pos, foe.pos);
      }
      return sum / runs;
    };
    const solo = mate(false, 40), both = mate(true, 240);
    console.log('jarak rekan ke lawan setelah 1 detik: tekan', solo.toFixed(2), 'berdua', both.toFixed(2));
    expect(both).toBeLessThan(solo - 0.2);
  });
  it('bayangi menjaga sisi gawang dan menghadap bola', () => {
    let ok = 0;
    for (let n = 0; n < 8; n++) {
      const { e, me } = defending(0, 0);
      for (let k = 0; k < 40 && e.owner?.team === 1; k++) e.step({ ...noInput(), jockey: true });
      const dx = e.ballPos.x - me.pos.x, dz = e.ballPos.z - me.pos.z, d = Math.hypot(dx, dz);
      if (e.owner?.team !== 1 || (me.pos.x < e.ballPos.x && (dx * me.fx + dz * me.fz) / d > 0.7)) ok++;
    }
    expect(ok).toBeGreaterThanOrEqual(6);
  });
  it('tekel: jauh jadi sliding, sejajar jadi adu pundak yang bisa menang', () => {
    const far = defending(-0.3, 0); far.me.speed = 5; far.me.body.setLinvel({ x: 5, y: 0, z: 0 }, true);
    far.e.step({ ...noInput(), mx: 1, tackle: true, touchTackle: true });
    expect(far.me.action?.name).toBe('slide');
    let won = 0;
    for (let n = 0; n < 30; n++) {
      const { e, foe, me } = defending(3, 0.8);
      foe.facing = me.facing = -Math.PI / 2;
      for (const p of [foe, me]) { p.speed = 5; p.vel = { x: -5, z: 0 }; p.body.setLinvel({ x: -5, y: 0, z: 0 }, true); }
      e.step({ ...noInput(), mx: -1, tackle: true, touchTackle: true });
      expect(me.action?.name).toMatch(/^shoulder/);
      run(e, 0.35, { mx: -1 });
      if (e.stats.teams[0].tacklesOk) won++;
    }
    console.log('adu pundak menang', won, '/30');
    expect(won).toBeGreaterThan(5); expect(won).toBeLessThan(30);
  });
  it('tombol berganti sesuai pemilik bola', () => {
    const { e } = defending(0, 0);
    expect(e.attacking).toBe(false);
    e.gain(e.team(0)[1]);
    expect(e.attacking).toBe(true);
  });
});
