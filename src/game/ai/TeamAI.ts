import { attackSign, COURT, DIFFICULTY, type Difficulty, type TeamIdx } from '../constants';
import { clamp, dist, type V2 } from '../math';
import { interceptPoint } from '../ball/predict';
import type { MatchEngine } from '../match/MatchEngine';
import type { Player } from '../player/Player';
import { SKILLS, type SkillId } from '@/systems/SkillSystem/skills';

interface Memory {
  think: number;
  target: V2;
  sprint: boolean;
  /** arah giring saat membawa bola */
  dir: V2;
  /** lama membawa bola */
  hold: number;
}

/** Posisi dasar 2-1-2 di lapangan luas (depan positif), menurut slot. */
const SHAPE = [[-20, 0], [7, -7], [0, 0], [7, 7], [-9, -6], [-9, 6]];

/** Otak satu tim: membagi peran tiap tick, lalu tiap pemain bergerak sesuai perannya. */
export class TeamAI {
  private mem = new Map<number, Memory>();
  private s: number;

  constructor(private e: MatchEngine, readonly team: TeamIdx, readonly difficulty: Difficulty | 'mate') {
    this.s = attackSign(team);
  }
  /** Tempat seorang pemain dalam formasi, bergeser mengikuti bola. */
  anchor(p: Player, ball: V2): V2 {
    const [fx, fz] = SHAPE[p.slot], L = COURT.halfL - 2.5, W = COURT.halfW - 1.5;
    return { x: clamp(ball.x * 0.72 + fx * this.s, -L, L), z: clamp(fz * this.s + ball.z * 0.3, -W, W) };
  }
  private get d() { return DIFFICULTY[this.difficulty]; }

  private m(p: Player) {
    let m = this.mem.get(p.id);
    if (!m) { m = { think: Math.random() * 0.3, target: { ...p.pos }, sprint: false, dir: { x: this.s, z: 0 }, hold: 0 }; this.mem.set(p.id, m); }
    return m;
  }

  update(dt: number) {
    const e = this.e, squad = e.team(this.team);
    for (const p of squad) {
      const m = this.m(p);
      m.think -= dt;
      m.hold = e.owner === p ? m.hold + dt : 0;
      if (p === e.controlled) continue;
      Object.assign(p.intent, { mx: 0, mz: 0, sprint: false, shield: false, faceBall: false, tackle: false, slide: false, jockey: false, skill: null });
    }
    if (e.cfg.practice && this.team === 1) { this.dummy(squad); return; }
    const own = e.owner;
    if (own?.team === this.team) this.attack(squad, own);
    else if (own) this.defend(squad, own);
    else this.loose(squad);
    this.separate(squad);
  }

  /** Latihan: satu lawan berdiri sebagai sasaran trik, tanpa merebut bola. */
  private dummy(squad: Player[]) {
    for (const p of squad) {
      if (this.e.owner === p) this.carry(p);
      else if (p.isKeeper) { if (this.e.owner) this.guard(squad); else this.loose([p]); }
      else { this.go(p, { x: 4.2, z: -4.5 }, false, 0.4); p.intent.faceBall = true; }
    }
  }

  // ---------- gerak ----------
  private go(p: Player, t: V2, sprint: boolean, stop = 0.3) {
    const dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d < stop) return;
    const k = Math.min(1, 0.25 + d * 0.6);
    p.intent.mx = (dx / d) * k; p.intent.mz = (dz / d) * k;
    p.intent.sprint = sprint && d > 1.5;
  }

  /** Rekan setim tidak saling menumpuk. */
  private separate(squad: Player[]) {
    for (const p of squad) {
      if (p === this.e.controlled || p === this.e.owner || p === this.e.passTarget) continue;
      for (const q of squad) {
        if (q === p) continue;
        const d = dist(p.pos, q.pos);
        if (d < 1.8 && d > 0.01) {
          p.intent.mx += ((p.pos.x - q.pos.x) / d) * (1.8 - d) * 0.6;
          p.intent.mz += ((p.pos.z - q.pos.z) / d) * (1.8 - d) * 0.6;
        }
      }
    }
  }

  // ---------- menyerang ----------
  private attack(squad: Player[], own: Player) {
    for (const p of squad) {
      if (p === this.e.controlled) continue;
      if (p === own) this.carry(p);
      else if (p.isKeeper) this.keeperSupport(p);
      else this.support(p, squad, own);
    }
  }

  private carry(p: Player) {
    const e = this.e, m = this.m(p), foes = e.opponents(this.team);
    const mates = e.team(this.team).filter((q) => q !== p);
    if (p.action?.kick || p.action?.skill || p.action?.name === 'bicycle') return;
    if (e.handHold > 0.25) return;

    if (m.think <= 0) {
      m.think = this.d.think * (0.7 + Math.random() * 0.6);
      const gx = this.s * COURT.halfL;
      const dg = Math.hypot(gx - p.pos.x, p.pos.z);
      const near = e.nearest(foes, p.pos), press = near ? dist(near.pos, p.pos) : 9;

      // 1. Peluang menembak
      if (e.cfg.practice && this.team === 1) { // kiper latihan: kembalikan bola ke pemain
        const h = e.controlled ?? foes[0]; p.act('pass', 0.35);
        const d = dist(h.pos, p.pos) || 1;
        p.intent.kick = { type: 'pass', power: 0.4, dir: { x: (h.pos.x - p.pos.x) / d, z: (h.pos.z - p.pos.z) / d } };
        return;
      }
      const range = COURT.open ? 16.5 : 12.5;
      if (dg < range && !p.isKeeper) {
        const k = foes.find((f) => f.isKeeper);
        const aim = (k && Math.abs(k.pos.z) > 0.15 ? -Math.sign(k.pos.z) : Math.random() < 0.5 ? 1 : -1) * (COURT.goalHalfW - 0.4);
        const block = e.laneBlock(p.pos, { x: gx, z: aim }, this.team, true);
        const angle = Math.abs(gx - p.pos.x) / dg;
        const score = (range - dg) / (COURT.open ? 14 : 11) + p.stat('shooting') * 0.25 + (angle - 0.7) * 0.5 - block * 0.55 + (press < 1.5 ? 0.1 : 0);
        if (score > 0.6 + Math.random() * 0.25) {
          const finesse = Math.random() < 0.22 && dg > 5;
          p.intent.kick = {
            type: finesse ? 'finesse' : 'shot', power: clamp(0.25 + dg * 0.05 + Math.random() * 0.25, 0.2, 0.9),
            aimZ: aim, aimY: 0.3 + Math.random() * 1.3,
          };
          return;
        }
      }

      // Trik: sesekali saat ditekan, lebih sering bila jago dan tingkat lawan tinggi
      if (!p.isKeeper && press < 2.4 && m.hold > 0.35 && Math.random() < p.stat('skill') * this.d.flair) {
        const foe = e.foeAhead(p), side = e.openSide(p);
        const pool: SkillId[] = foe ? ['nutmeg', 'elastico', 'roulette', 'stepovers', 'rainbow', 'fakeShot'] : ['ballRoll', 'stepovers', 'dragBack', 'heelFlick', 'roulette'];
        const able = pool.filter((id) => SKILLS[id].hard <= p.stat('skill') + 0.1);
        if (able.length) { p.intent.skill = { id: able[Math.floor(Math.random() * able.length)], side, reach: foe?.d }; return; }
      }

      // 2. Operan
      let best: Player | null = null, bs = -9;
      for (const q of mates) {
        const s = this.passScore(p, q);
        if (s > bs) { bs = s; best = q; }
      }
      const need = p.isKeeper ? -0.6 : press < 1.8 ? 0.42 : 0.95 - Math.min(0.35, m.hold * 0.1);
      if (best && (bs > need || (p.isKeeper && m.hold > 2))) {
        const blocked = e.laneBlock(p.pos, best.pos, this.team);
        const space = e.nearest(foes, { x: best.pos.x + this.s * 3, z: best.pos.z });
        const through = best.speed > 3 && best.vel.x * this.s > 1.5 && space && dist(space.pos, best.pos) > 2.6;
        p.intent.kick = {
          type: blocked > 0.4 && dist(p.pos, best.pos) > 4 ? 'lob' : through ? 'through' : 'pass',
          power: 0.5, target: best.id,
        };
        return;
      }

      // 3. Giring: pilih arah dengan skor terbaik dari 12 sampel
      let bd = -Infinity;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
        const x = p.pos.x + dx * 2.6, z = p.pos.z + dz * 2.6;
        const tgx = (gx - p.pos.x) / dg, tgz = -p.pos.z / dg;
        let s = (dx * tgx + dz * tgz) * (p.isKeeper ? 0.3 : 1) + (dx * m.dir.x + dz * m.dir.z) * 0.25;
        for (const f of foes) {
          const c = Math.min(Math.hypot(f.pos.x - x, f.pos.z - z), Math.hypot(f.pos.x - (p.pos.x + x) / 2, f.pos.z - (p.pos.z + z) / 2) + 0.4);
          if (c < 2.6) s -= (2.6 - c) * 0.75;
        }
        s -= Math.max(0, Math.abs(x) - COURT.halfL + 1.2) * 1.2 + Math.max(0, Math.abs(z) - COURT.halfW + 1.2) * 1.2;
        if (COURT.open) s -= (Math.max(0, Math.abs(x) - COURT.halfL + 2.4) + Math.max(0, Math.abs(z) - COURT.halfW + 2.4)) * 0.8; // jangan sampai keluar
        if (s > bd) { bd = s; m.dir = { x: dx, z: dz }; }
      }
      const ahead = e.nearest(foes, { x: p.pos.x + m.dir.x * 3, z: p.pos.z + m.dir.z * 3 });
      m.sprint = !!ahead && dist(ahead.pos, { x: p.pos.x + m.dir.x * 3, z: p.pos.z + m.dir.z * 3 }) > 3;
      p.intent.shield = press < 1.3 && bd < 0;
    }
    p.intent.mx = m.dir.x; p.intent.mz = m.dir.z; p.intent.sprint = m.sprint;
  }

  passScore(p: Player, q: Player) {
    const e = this.e, d = dist(p.pos, q.pos);
    const near = e.nearest(e.opponents(this.team), q.pos);
    const open = clamp((near ? dist(near.pos, q.pos) : 6) / 4, 0, 1);
    const fwd = clamp(((q.pos.x - p.pos.x) * this.s) / 8, -1, 1);
    const block = e.laneBlock(p.pos, q.pos, this.team);
    return open * 0.75 + fwd * 0.35 - block * 1.05 - (d < 2.5 ? 0.5 : 0) - Math.max(0, d - 14) * 0.08 - (q.isKeeper ? 0.35 : 0) + p.stat('passing') * 0.15;
  }

  /** Mencari ruang kosong: nilai beberapa kandidat posisi, ambil yang terbaik. */
  private support(p: Player, squad: Player[], own: Player) {
    const e = this.e, m = this.m(p);
    if (m.think <= 0) {
      m.think = 0.35 + Math.random() * 0.3;
      let bs = -Infinity;
      const open = COURT.open, lim = COURT.halfL - 2.5, home = open ? this.anchor(p, own.pos) : null;
      for (const ox of open ? [-7, 0, 6, 11] : [-4, 0, 4, 7.5]) for (const z of open ? [-12, -6, 0, 6, 12] : [-6.5, -3, 0, 3, 6.5]) {
        const c = { x: clamp(own.pos.x + ox * this.s, -lim, lim), z };
        const near = e.nearest(e.opponents(this.team), c);
        const db = dist(c, own.pos);
        let s = clamp((near ? dist(near.pos, c) : 5) / 4, 0, 1.2)
          - e.laneBlock(own.pos, c, this.team) * 0.8 + (ox / 7.5) * 0.5
          - Math.abs(db - (open ? 9 : 6.5)) * (open ? 0.05 : 0.09) - dist(c, p.pos) * 0.07 - dist(c, m.target) * 0.03;
        for (const q of squad) if (q !== p && q !== own && !q.isKeeper) s -= Math.max(0, 4.5 - dist(q.pos, c)) * 0.3;
        if (home) s -= dist(c, home) * 0.07;
        // depan gawang adalah posisi berharga
        if (Math.abs(this.s * COURT.halfL - c.x) < 6 && Math.abs(z) < 4) s += 0.25;
        if (s > bs) { bs = s; m.target = c; }
      }
      m.sprint = dist(p.pos, m.target) > 3;
    }
    this.go(p, m.target, m.sprint, 0.5);
    p.intent.faceBall = !p.intent.sprint;
  }

  private keeperSupport(p: Player) {
    const b = this.e.ballPos;
    // kiper terbang ikut naik, tetapi selalu di belakang bola
    const prog = clamp((b.x * this.s + COURT.halfL) / (2 * COURT.halfL), 0, 1);
    this.go(p, { x: this.s * (2 - COURT.halfL + prog * 9), z: clamp(b.z * 0.35, -3, 3) }, false, 0.6);
    p.intent.faceBall = true;
  }

  // ---------- bertahan ----------
  private defend(squad: Player[], own: Player) {
    const e = this.e, ball = e.ballPos, gx = -this.s * COURT.halfL;
    const field = squad.filter((p) => !p.isKeeper && p !== e.controlled && !p.locked)
      .sort((a, b) => dist(a.pos, ball) - dist(b.pos, ball));
    const humanPress = e.controlled?.team === this.team && !e.controlled.isKeeper
      && field[0] && dist(e.controlled.pos, ball) < dist(field[0].pos, ball) + 0.8;

    let presser: Player | undefined;
    // tekanan ganda: rekan terdekat ikut mengejar walau pengguna sudah menekan
    if (!humanPress || (this.team === 0 && e.teamPress)) presser = field.shift();
    if (presser) this.press(presser, own, gx);

    // sisanya menjaga lawan paling berbahaya
    const threats = e.opponents(this.team).filter((o) => o !== own && !o.isKeeper)
      .sort((a, b) => Math.abs(gx - a.pos.x) - Math.abs(gx - b.pos.x));
    // lapangan luas: tiap lawan dijaga pemain terdekat, supaya tidak berlari menyilang
    for (const p of field) {
      const o = COURT.open ? e.nearest(threats, p.pos) : threats.shift();
      if (o && COURT.open) threats.splice(threats.indexOf(o), 1);
      if (o) {
        // berdiri di antara lawan dan gawang, condong ke jalur operan
        const t = {
          x: o.pos.x + (gx - o.pos.x) * 0.16 + (ball.x - o.pos.x) * 0.12,
          z: o.pos.z + (0 - o.pos.z) * 0.16 + (ball.z - o.pos.z) * 0.12,
        };
        this.go(p, t, dist(p.pos, t) > 2.5, 0.35);
      } else this.go(p, { x: (ball.x + gx) / 2, z: ball.z * 0.5 }, dist(p.pos, ball) > 7, 0.5);
      p.intent.faceBall = !p.intent.sprint;
    }
    this.guard(squad);
  }

  private press(p: Player, own: Player, gx: number) {
    const e = this.e, b = e.ballPos, m = this.m(p);
    const dx = gx - b.x, dz = -b.z, d = Math.hypot(dx, dz) || 1;
    const gap = dist(p.pos, b);
    if (e.handHold > 0) { this.go(p, { x: b.x + (dx / d) * 5, z: b.z + (dz / d) * 5 }, false); p.intent.faceBall = true; return; }
    // antisipasi arah lari pembawa bola, tetap di sisi gawang
    const t = { x: b.x + own.vel.x * 0.18 + (dx / d) * 0.7, z: b.z + own.vel.z * 0.18 + (dz / d) * 0.7 };
    this.go(p, t, gap > 2, 0.1);
    p.intent.faceBall = gap < 2.5;
    if (gap < 1.5 && m.think <= 0) {
      m.think = Math.max(0.22, this.d.think);
      if (Math.random() < this.d.tackle) p.intent.tackle = true;
    } else if (gap > 1.6 && gap < 2.8 && p.speed > 6 && m.think <= 0) {
      m.think = 0.5;
      if (Math.random() < this.d.tackle * 0.25) { p.intent.tackle = true; p.intent.slide = true; }
    }
  }

  private guard(squad: Player[]) {
    const e = this.e, k = squad[0], gx = -this.s * COURT.halfL;
    if (!k || k === e.controlled) return;
    const b = e.ballPos, dx = b.x - gx, d = Math.hypot(dx, b.z) || 1;
    const out = clamp(d * 0.16, 0.7, 2.2);
    const t = { x: gx + (dx / d) * out, z: clamp((b.z / d) * out, -1.6, 1.6) };
    // satu lawan satu: keluar mempersempit sudut
    const own = e.owner;
    if (own && own.team !== this.team && d < 4.2 && !e.team(this.team).some((q) => q !== k && dist(q.pos, b) < 1.8)) {
      this.go(k, b, true, 0.1);
      if (dist(k.pos, b) < 1.4 && this.m(k).think <= 0) { this.m(k).think = 0.4; k.intent.tackle = Math.random() < 0.3 + this.d.tackle * 0.6; }
    } else this.go(k, t, dist(k.pos, t) > 2, 0.12);
    k.intent.faceBall = true;
  }

  // ---------- bola lepas ----------
  private loose(squad: Player[]) {
    const e = this.e;
    const receiver = e.passTarget?.team === this.team ? e.passTarget : null;
    // lawan butuh sekejap untuk membaca operan pengguna
    const late = this.team === 1 && e.passTarget?.team === 0 && e.sinceKick < e.help.react;
    let chaser: Player | null = receiver, bt = Infinity;
    let point = e.ballPos as V2;
    for (const p of squad) {
      if (p.locked || p.noPickup > 0.3 || (receiver && p !== receiver) || (late && !p.isKeeper)) continue;
      const ip = interceptPoint(e.ballPos, e.ballVel, p.pos.x, p.pos.z, e.maxSpeed(p, true), e.surface.drag);
      const eta = ip.t + dist(ip, p.pos) * 0.02 + (p.isKeeper ? (Math.abs(ip.x + this.s * COURT.halfL) > 5 ? 3 : 0.25) : 0);
      if (eta < bt) { bt = eta; chaser = p; point = ip; }
    }
    const weLast = e.lastTouch?.team === this.team;
    for (const p of squad) {
      if (p === e.controlled) continue;
      if (p === chaser) { this.go(p, point, dist(p.pos, point) > 1, 0.05); p.intent.faceBall = dist(p.pos, e.ballPos) < 1.5; continue; }
      if (p.isKeeper) { if (weLast && Math.abs(e.ballPos.x + this.s * COURT.halfL) > 10) this.keeperSupport(p); else this.guard(squad); continue; }
      if (receiver && e.lastTouch) this.support(p, squad, receiver);
      else if (COURT.open) { this.go(p, this.anchor(p, e.ballPos), dist(p.pos, e.ballPos) > 8, 0.6); p.intent.faceBall = !p.intent.sprint; }
      else {
        const m = this.m(p), foe = e.nearest(e.opponents(this.team).filter((o) => !o.isKeeper), p.pos);
        // pemain kedua: menutup sisi gawang sendiri, siap untuk bola pantul
        const back = weLast ? 0.15 : 0.4;
        m.target = {
          x: e.ballPos.x * (1 - back) - this.s * COURT.halfL * back + (weLast ? this.s * 3 : 0),
          z: clamp(-Math.sign(e.ballPos.z || p.pos.z || 1) * 2.5 + (foe ? foe.pos.z * 0.3 : 0), -6, 6),
        };
        this.go(p, m.target, dist(p.pos, m.target) > 4, 0.5);
        p.intent.faceBall = !p.intent.sprint;
      }
    }
  }
}
