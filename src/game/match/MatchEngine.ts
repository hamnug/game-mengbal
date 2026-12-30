import {
  attackSign, BALL_R, CAGE, COURT, DIFFICULTY, DT, LAPANG, setCourt,
  type Difficulty, type TeamIdx,
} from '../constants';
import { angleOf, clamp, dist, lerp, segDist, turnTo, wrapAngle, type V2 } from '../math';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { emptyIntent, Player, type ActionName, type SkillRun } from '../player/Player';
import {
  ballistic, goalCrossing, isOnTarget, passSpeed, shotSpeed, type KickRequest, type V3,
} from '../ball/kicks';
import { interceptPoint } from '../ball/predict';
import { TeamAI } from '../ai/TeamAI';
import { MatchStats } from '@/systems/ScoreSystem/MatchStats';
import type { TeamData } from '@/data/teams';
import { stadiumById, type StadiumId, type Surface } from '@/data/stadiums';
import type { MatchEvent } from './events';
import { chooseSkill, SKILLS, isSkill, type SkillHeading, type SkillRequest } from '@/systems/SkillSystem/skills';
import { noInput, type HumanInput } from '../controls/HumanInput';
import { accuracy, goalChance, jurusOf, saveChance, SWEET, sweep, RATE, TUNE, verdict, type JurusDef, type JurusLevel, type JurusRate, type JurusStage } from '@/systems/JurusSystem/jurus';

/** Adegan jurus yang sedang berjalan. */
export interface JurusRun {
  team: TeamIdx; shooter: Player; keeper: Player; def: JurusDef;
  stage: JurusStage; t: number;
  /** ketepatan penembak dan penepis; null = belum menekan */
  q: number | null; save: number | null;
  /** posisi penanda di bilah 0..1 */
  mark: number;
  /** lebar zona hijau */
  zone: number;
  /** detik sekali sapuan penanda */
  one: number;
  from: V3; to: V3; dir: V2; dur: number; goal: boolean;
}

export type Phase = 'intro' | 'countdown' | 'playing' | 'out' | 'jurus' | 'goal' | 'finished';

export interface MatchConfig {
  home: TeamData;
  away: TeamData;
  /** jumlah pemain per tim; lapangan luas selalu 6 */
  size: 3 | 4 | 6;
  /** detik; 0 = tanpa batas (latihan) */
  duration: number;
  difficulty: Difficulty;
  practice?: boolean;
  /** false = AI vs AI (untuk pengujian) */
  human?: boolean;
  autoSwitch?: boolean;
  skipIntro?: boolean;
  stadium?: StadiumId;
  /** seri dilanjutkan sampai ada gol emas (turnamen) */
  golden?: boolean;
  /** skor awal, mis. misi mengejar ketertinggalan */
  start?: [number, number];
  /** tendangan jurus sinematik; mati = laga persis seperti tanpa fitur ini */
  jurus?: boolean;
  jurusRate?: JurusRate;
  jurusLevel?: JurusLevel;
  mode?: 'friendly' | 'tournament' | 'challenge';
  challenge?: string;
}

const isShoulder = (n: string) => n === 'shoulderL' || n === 'shoulderR';
const HOME_SPOTS = [[-12.5, 0], [-1.2, 0], [-4, 4.5], [-4, -4.5]];
/** 2-1-2 di lapangan luas: kiper, penyerang, gelandang, penyerang, dua bek */
const LAPANG_SPOTS = [[-23.6, 0], [-1.2, 0], [-9, 0], [-5, 7], [-16, -6], [-16, 6]];

export class MatchEngine {
  readonly physics: PhysicsWorld;
  readonly surface: Surface;
  readonly players: Player[] = [];
  readonly stats = new MatchStats();
  readonly ai: TeamAI[] = [];

  phase: Phase = 'intro';
  phaseT = 0;
  clock: number;
  elapsed = 0;
  /** detik babak gol emas; null = waktu normal */
  overtime: number | null = null;
  best: Player | null = null;
  /** gerak lambat dramatis; dipakai loop render, bukan simulasi */
  timeScale = 1;

  ballPos: V3 = { x: 0, y: BALL_R, z: 0 };
  ballPrev: V3 = { x: 0, y: BALL_R, z: 0 };
  ballVel: V3 = { x: 0, y: 0, z: 0 };
  /** lengkung finesse: percepatan lateral */
  private curl = 0;

  owner: Player | null = null;
  lastTouch: Player | null = null;
  controlled: Player | null = null;
  passTarget: Player | null = null;
  private pendingPass: { team: TeamIdx; target: number; kind: 'pass' | 'through' | 'lob'; from: number } | null = null;
  /** kiper memegang bola dengan tangan (detik tersisa) */
  handHold = 0;
  charge = 0;
  /** pengguna meminta rekan ikut menekan */
  teamPress = false;
  looseT = 0;
  /** nomor urut tendangan, supaya tiap tembakan hanya diuji sekali oleh kiper */
  shotId = 0;
  shotBy: TeamIdx | null = null;
  sinceKick = 0;
  scorer: Player | null = null;
  /** bola mati setelah keluar lapangan luas */
  restart: { kind: 'in' | 'corner' | 'goalkick'; team: TeamIdx; x: number; z: number; taker: Player; placed: boolean } | null = null;
  jurus: JurusRun | null = null;
  /** bilah HAWA tiap tim, 0..1; penuh = jurus siap */
  hawa: [number, number] = [0, 0];
  private tapHeld = false;
  kickoffTeam: TeamIdx = 0;
  winner: TeamIdx | null = null;
  private keeperRolled = [-1, -1];
  private lastCount = 0;
  /** sisa gerak lambat singkat untuk trik spesial */
  private slow = 0;
  /** cara tembakan terakhir, untuk bonus gaya saat gol */
  private strike: 'volley' | 'header' | 'bicycle' | null = null;
  private listeners = new Set<(e: MatchEvent) => void>();

  constructor(readonly cfg: MatchConfig) {
    const field = stadiumById(cfg.stadium);
    setCourt(field.open ? LAPANG : CAGE);
    this.surface = field.surface;
    this.physics = new PhysicsWorld(this.surface.bounce);
    this.clock = cfg.duration;
    if (cfg.start) cfg.start.forEach((g, t) => { this.stats.teams[t].goals = g; });
    ([cfg.home, cfg.away] as const).forEach((team, ti) => {
      const n = cfg.practice && ti === 1 ? 2 : field.open ? 6 : cfg.size;
      team.players.slice(0, n).forEach((data, slot) => {
        const [x, z] = this.spot(ti as TeamIdx, slot, false);
        const body = this.physics.addPlayer(x, z, data.stats.strength);
        this.players.push(new Player(this.players.length, ti as TeamIdx, slot, data, body));
      });
    });
    this.ai = [new TeamAI(this, 0, cfg.human === false ? cfg.difficulty : 'mate'), new TeamAI(this, 1, cfg.difficulty)];
    this.resetPositions(0);
    if (cfg.skipIntro) this.setPhase('countdown'); else if (COURT.open) this.lineUp();
  }

  // ---------- util ----------
  on(fn: (e: MatchEvent) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  emit(e: MatchEvent) {
    if (this.cfg.jurus) {
      if (e.type === 'passOk') this.warm(e.team, 0.03);
      else if (e.type === 'beat') this.warm(e.team, 0.04);
      else if (e.type === 'trick' && !e.strike) this.warm(e.team, Math.min(0.06, e.points / 4000));
      else if (e.type === 'save') this.warm(e.team, 0.08);
      else if (e.type === 'goal') this.warm(e.team === 0 ? 1 : 0, 0.2); // yang kebobolan dapat semangat
    }
    this.listeners.forEach((f) => f(e));
  }
  team(t: TeamIdx) { return this.players.filter((p) => p.team === t); }
  opponents(t: TeamIdx) { return this.players.filter((p) => p.team !== t); }
  /** Pad virtual: tombol menyerang bila bola milik kita, sedang kita operkan, atau liar di depan gawang lawan. */
  get attacking() {
    if (this.restart) return this.restart.team === 0;
    if (this.owner) return this.owner.team === 0;
    return this.lastTouch?.team !== 1 || this.ballPos.x > COURT.halfL - 7;
  }
  goalX(attacker: TeamIdx) { return attackSign(attacker) * COURT.halfL; }
  difficultyOf(t: TeamIdx) { return DIFFICULTY[this.ai[t].difficulty]; }
  /** bantuan untuk pengguna sesuai tingkat; tanpa pengguna, tidak ada bantuan */
  get help() { return DIFFICULTY[this.cfg.human === false ? 'mate' : this.cfg.difficulty]; }
  maxSpeed(p: Player, sprint: boolean) {
    const s = p.stat('speed');
    let v = sprint ? 6.7 + s * 2.1 : 4.9 + s * 1.1;
    v *= this.surface.speed;
    if (COURT.open) v *= 0.85 + 0.15 * Math.min(1, p.energy / 0.3);
    if (p !== this.controlled) v *= this.difficultyOf(p.team).speed;
    if (this.owner === p) v *= p === this.controlled ? this.help.carry : 0.9;
    return v;
  }

  private spot(team: TeamIdx, slot: number, kicking: boolean): [number, number] {
    let [x, z] = (COURT.open ? LAPANG_SPOTS : HOME_SPOTS)[slot];
    if (slot === 1 && !kicking) { x = -4.2; if (COURT.open) z = -5; }
    if (this.cfg.practice && team === 1 && slot === 1) z = 4.5; // boneka latihan, tidak menghalangi gawang
    return [x * attackSign(team), z * attackSign(team)];
  }

  private setPhase(p: Phase) { this.phase = p; this.phaseT = 0; }

  private setBall(pos: V3, vel: V3 = { x: 0, y: 0, z: 0 }) {
    this.physics.ball.setTranslation(pos, true);
    this.physics.ball.setLinvel(vel, true);
    this.physics.ball.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.ballPos = { ...pos }; this.ballPrev = { ...pos }; this.ballVel = { ...vel };
    this.curl = 0;
  }

  private resetPositions(kick: TeamIdx) {
    this.kickoffTeam = kick;
    for (const p of this.players) {
      const [x, z] = this.spot(p.team, p.slot, p.team === kick);
      p.body.setTranslation({ x, y: 0.9, z }, true);
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      p.pos = { x, z }; p.vel = { x: 0, z: 0 }; p.speed = 0;
      p.facing = angleOf(attackSign(p.team), 0);
      p.prev = { x, z, facing: p.facing };
      p.action = null; p.stun = p.noPickup = p.tackleCd = 0;
      p.buffered = null; p.queued = null; p.slowFacing = p.facing; p.intent = emptyIntent(); p.shielding = false;
    }
    this.setBall({ x: 0, y: BALL_R, z: 0 });
    this.passTarget = null; this.pendingPass = null;
    this.handHold = 0; this.charge = 0; this.shotBy = null; this.looseT = 0;
    const taker = this.team(kick)[Math.min(1, this.team(kick).length - 1)];
    this.owner = taker; this.lastTouch = taker; taker.protect = 1;
    this.controlled = this.cfg.human === false ? null
      : kick === 0 ? taker : this.team(0)[1];
  }

  /** Lewati perkenalan atau selebrasi. */
  skip() {
    if (this.phase === 'intro' && this.phaseT > 0.4) { if (COURT.open) this.resetPositions(this.kickoffTeam); this.setPhase('countdown'); }
    else if (this.phase === 'goal' && this.phaseT > 1) this.phaseT = 5.1;
  }

  /** Perkenalan: tim tuan rumah berbaris menghadap kamera. */
  private lineUp() {
    const acts = ['hips', 'cheer', 'clap', 'celFlex', 'hips', 'celShimmy'] as const, mine = this.team(0);
    mine.forEach((p, i) => {
      const x = (i - (mine.length - 1) / 2) * 1.55, z = 3;
      p.body.setTranslation({ x, y: 0.9, z }, true); p.pos = { x, z }; p.facing = p.slowFacing = 0; p.prev = { x, z, facing: 0 };
      p.act(acts[i], 6);
    });
    this.owner = null; this.setBall({ x: 0.8, y: BALL_R, z: 4.1 });
  }

  // ---------- loop ----------
  /** Satu langkah tetap 1/60 detik. */
  step(input: HumanInput = noInput()) {
    this.phaseT += DT;
    this.elapsed += DT;
    this.ballPrev = { ...this.ballPos };
    for (const p of this.players) p.prev = { x: p.pos.x, z: p.pos.z, facing: p.facing };

    switch (this.phase) {
      case 'intro':
        if (COURT.open) {
          if (this.phaseT > 4.2 || input.pass) this.skip();
        } else if (this.phaseT > 3) this.setPhase('countdown');
        break;
      case 'countdown': {
        const len = this.elapsed < 8 ? 3 : 1;
        const n = Math.max(0, Math.ceil(len - this.phaseT));
        if (n !== this.lastCount && n > 0 && len === 3) this.emit({ type: 'count', n });
        this.lastCount = n;
        if (this.phaseT >= len) { this.setPhase('playing'); this.emit({ type: 'whistle', kind: 'start' }); }
        break;
      }
      case 'playing':
        this.slow = Math.max(0, this.slow - DT);
        this.timeScale = this.slow > 0 ? 0.55 : 1;
        this.tickCombos();
        if (this.cfg.jurus) { const v = this.cfg.practice ? DT / 7 : DT / 100; this.warm(0, v); this.warm(1, this.cfg.practice ? 0 : v); }
        if (this.overtime !== null) this.overtime += DT;
        else if (this.cfg.duration > 0) {
          this.clock -= DT;
          if (this.clock <= 0) { 
            this.clock = 0;
            const [x, y] = this.stats.teams;
            if (this.cfg.golden && x.goals === y.goals) { this.overtime = 0; this.emit({ type: 'overtime' }); } else this.finish();
          }
        }
        break;
      case 'jurus': this.timeScale = 1; break;
      case 'goal':
        if (input.pass && this.phaseT > 1.6) this.skip();
        this.timeScale = this.phaseT < 0.5 ? 0.35 : 1;
        if (this.overtime !== null && this.phaseT > 4) { this.timeScale = 1; this.finish(); }
        else if (this.phaseT > 5) {
          this.timeScale = 1;
          this.resetPositions(this.cfg.practice ? 0 : this.kickoffTeam);
          this.setPhase('countdown');
        }
        break;
    }

    const live = this.phase === 'playing';
    if (live) {
      this.sinceKick += DT;
      if (this.owner) this.stats.teams[this.owner.team].possession += DT;
      this.looseT = this.owner ? 0 : this.looseT + DT;
      this.ai[0].update(DT);
      this.ai[1].update(DT);
      if (this.controlled) this.applyHuman(this.controlled, input);
      this.updateKeepers();
      if (this.cfg.jurus) this.foeJurus();
    } else {
      for (const p of this.players) p.intent = emptyIntent();
      if (this.phase === 'goal') this.celebrate();
      else if (this.phase === 'out') this.deadBall();
      else if (this.phase === 'jurus') this.runJurus(input);
    }

    for (const p of this.players) this.updatePlayer(p, live);
    if (this.phase === 'jurus') { /* bola digerakkan adegan jurus */ } else if (this.owner) this.dribble(this.owner);
    else this.freeBallForces();

    const before = { ...this.ballVel };
    this.physics.step();
    this.readBack(before);
    if (this.phase === 'jurus') { const p = this.ballPrev, d = 1 / DT; this.ballVel = { x: (this.ballPos.x - p.x) * d, y: (this.ballPos.y - p.y) * d, z: (this.ballPos.z - p.z) * d }; }
    if (live) { this.checkGoal(); if (COURT.open) this.checkOut(); }
    if (this.phase === 'playing') this.checkPickup();
  }

  private readBack(before: V3) {
    for (const p of this.players) {
      const t = p.body.translation(), v = p.body.linvel();
      p.pos.x = t.x; p.pos.z = t.z; p.vel.x = v.x; p.vel.z = v.z;
      p.speed = Math.hypot(v.x, v.z);
      const old = p.stridePhase;
      p.stridePhase += (p.speed / (1.3 + p.speed * 0.3)) * Math.PI * 2 * DT;
      if (p.speed > 1 && Math.floor(old / Math.PI) !== Math.floor(p.stridePhase / Math.PI) && !p.locked) {
        this.emit({ type: 'step', x: p.pos.x, z: p.pos.z, speed: p.speed, human: p === this.controlled });
      }
    }
    const b = this.physics.ball.translation(), v = this.physics.ball.linvel();
    this.ballPos = { x: b.x, y: b.y, z: b.z };
    this.ballVel = { x: v.x, y: v.y, z: v.z };
    if (this.owner) return;
    if (before.y < -1.6 && v.y > 0.4) this.emit({ type: 'bounce', speed: -before.y, x: b.x, y: b.y, z: b.z });
    const hx = Math.abs(before.x) > 3 && before.x * v.x < 0, hz = Math.abs(before.z) > 3 && before.z * v.z < 0;
    if (hx || hz) {
      const nearPost = Math.abs(Math.abs(b.x) - COURT.halfL) < 0.45
        && ((Math.abs(Math.abs(b.z) - COURT.goalHalfW) < 0.3 && b.y < COURT.goalH + 0.2)
          || (Math.abs(b.y - COURT.goalH) < 0.3 && Math.abs(b.z) < COURT.goalHalfW));
      if (nearPost) this.emit({ type: 'post' });
      else if (!COURT.open) this.emit({ type: 'wall', speed: Math.hypot(before.x, before.z) });
      if (this.shotBy !== null && Math.abs(b.x) > COURT.halfL - 1 && Math.abs(b.z) < COURT.goalHalfW + 1.2) {
        this.emit({ type: 'nearMiss', team: this.shotBy });
      }
      this.curl = 0; this.shotBy = null;
    }
  }

  // ---------- input manusia ----------
  private applyHuman(p: Player, i: HumanInput) {
    const it = p.intent;
    const mag = Math.min(1, Math.hypot(i.mx, i.mz));
    it.mx = i.mx; it.mz = i.mz;
    it.sprint = i.sprint; it.shield = i.shield && this.owner === p;
    const hasBall = this.owner === p;
    it.faceBall = !hasBall && !i.sprint && dist(p.pos, this.ballPos) < 5;

    // Bantuan menerima operan: pemain menyongsong bola, stik tetap bisa mengoreksi.
    if (!hasBall && this.passTarget === p && !this.owner) {
      const ip = interceptPoint(this.ballPos, this.ballVel, p.pos.x, p.pos.z, this.maxSpeed(p, true), this.surface.drag);
      const dx = ip.x - p.pos.x, dz = ip.z - p.pos.z, d = Math.hypot(dx, dz);
      const w = mag > 0.2 ? 0.55 : 1;
      if (d > 0.35) {
        const k = Math.min(1, d);
        it.mx = i.mx * (1 - w) + (dx / d) * k * w;
        it.mz = i.mz * (1 - w) + (dz / d) * k * w;
        it.sprint = i.sprint || d > 2.5;
      }
      it.faceBall = !it.sprint;
    }

    it.jockey = i.jockey && !hasBall;
    this.teamPress = i.press && i.teamPress && !hasBall;
    if ((i.press || it.jockey) && !hasBall && this.passTarget !== p) this.defendAssist(p, i, mag);

    if (i.jurus && this.cfg.jurus) {
      const no = this.jurusBlock(p);
      if (!no) { this.startJurus(p, i); return; }
      this.emit({ type: 'jurusNo', why: no });
    }

    if (i.switchPlayer && !hasBall) this.switchPlayer();

    if (i.skill && hasBall && this.handHold <= 0) { it.skill = this.humanSkill(p, i); if (i.shootHeld) this.fakedShot = true; }
    if (this.fakedShot) { // tombol shoot yang dilepas setelah fake shot tidak menendang
      this.charge = 0;
      if (i.shoot || !i.shootHeld) this.fakedShot = false;
      i = { ...i, shoot: false, shootHeld: false };
    }
    // ketukan di pad virtual sudah keras; ditahan menambah tenaga dari sana
    const floor = i.swipe ? 0.55 : 0;
    if (i.shootHeld) this.charge = Math.min(1, Math.max(floor, this.charge) + (DT / 0.75) * (1 - floor));
    else if (!i.shoot) this.charge = 0; // sentuhan dibatalkan sistem
    const stunning = i.swipe === 'side', loft = i.swipe === 'up' || i.swipe === 'down';
    let kick: KickRequest | null = null;
    if (i.shoot) {
      const power = Math.max(stunning ? 0.8 : floor, this.charge);
      this.charge = 0;
      const type = i.swipe === 'down' ? 'finesse' : i.swipe === 'up' ? 'chip'
        : i.modifier ? (power > 0.3 ? 'finesse' : 'chip') : 'shot';
      kick = { type, power, aimZ: this.humanAim(p, i.mz), aimY: stunning ? 0.75 : 0.35 + power * 1.35, stunning };
    } else if (i.pass || i.through || i.lob) {
      const type = i.pass ? (loft ? 'lob' : 'pass') : i.through ? 'through' : 'lob';
      const dir = mag > 0.25 ? { x: i.mx / mag, z: i.mz / mag } : { x: p.fx, z: p.fz };
      const lofted = type === 'through' && loft;
      const target = this.pickPassTarget(p, dir, type === 'lob' || lofted);
      kick = { type, power: 0.5, target: target?.id, dir, stunning, lofted };
    }
    if (kick) {
      const fancy = i.modifier || i.swipe === 'up';
      if (hasBall && i.shoot && isSkill(p.action?.name) && this.airReach(p)) this.airStrike(p, kick, fancy);
      else if (hasBall) it.kick = kick;
      else if (!this.owner && (i.shoot || i.modifier) && this.airReach(p)) this.airStrike(p, kick, fancy);
      else p.buffered = { req: kick, t: 0.55 };
    }
    if (i.tackle && !hasBall) {
      it.tackle = true;
      const gap = dist(p.pos, this.ballPos);
      // pad virtual: satu jempol tidak bisa menahan Lari sambil menekan Tekel, jadi jarak yang menentukan
      it.slide = i.touchTackle ? gap > 1.6 && gap < 3.6 && p.speed > 2.5 : i.sprint && p.speed > 5;
    }
  }

  /** Tekan = mengejar bola sendiri. Bayangi = menjaga jarak di sisi gawang; stik tetap mengoreksi. */
  private defendAssist(p: Player, i: HumanInput, mag: number) {
    const it = p.intent, b = this.ballPos, own = this.owner;
    let t: V2, sprintAt: number;
    if (!own) {
      it.faceBall = i.jockey || it.faceBall;
      if (!i.press) return;
      t = interceptPoint(b, this.ballVel, p.pos.x, p.pos.z, this.maxSpeed(p, true), this.surface.drag); sprintAt = 1;
    } else {
      const gx = -this.goalX(0), dx = gx - b.x, dz = -b.z, d = Math.hypot(dx, dz) || 1;
      const off = i.press ? (this.handHold > 0 ? 3 : 0.55) : 1.9;
      t = { x: b.x + own.vel.x * 0.18 + (dx / d) * off, z: b.z + own.vel.z * 0.18 + (dz / d) * off };
      sprintAt = i.press ? 1.6 : 3;
    }
    const dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
    const w = mag > 0.2 ? (i.press ? 0.65 : 0.35) : 1, k = Math.min(1, d);
    it.mx = i.mx * (1 - w) + (dx / d) * k * w;
    it.mz = i.mz * (1 - w) + (dz / d) * k * w;
    if (i.press || mag <= 0.2) it.sprint = i.sprint || d > sprintAt;
    it.faceBall = i.jockey || (!it.sprint && dist(p.pos, b) < 2.5);
  }

  private fakedShot = false;
  private humanSkill(p: Player, i: HumanInput): SkillRequest {
    const d = i.skillDir ?? { x: i.mx, z: i.mz };
    let head: SkillHeading = 'none', side: 1 | -1 = this.openSide(p);
    if (Math.hypot(d.x, d.z) > 0.3) {
      const a = wrapAngle(angleOf(d.x, d.z) - p.slowFacing);
      head = Math.abs(a) < 0.8 ? 'forward' : Math.abs(a) < 2.3 ? 'side' : 'back';
      if (head === 'side') side = a > 0 ? 1 : -1;
    }
    const foe = this.foeAhead(p);
    return { id: chooseSkill(head, i.skillMod || i.modifier, (i.shield && !i.skillDir) || i.skillAlt, i.shootHeld, !!foe, i.sprint), side, reach: foe?.d };
  }

  /** Lawan terdekat di depan pemain, dalam jangkauan nutmeg. */
  foeAhead(p: Player) {
    let best: { o: Player; d: number } | null = null;
    for (const o of this.opponents(p.team)) {
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d < 2.6 && (dx * p.fx + dz * p.fz) / d > 0.6 && !o.locked && (!best || d < best.d)) best = { o, d };
    }
    return best;
  }
  /** Sisi yang lebih kosong: +1 kiri, -1 kanan. */
  openSide(p: Player): 1 | -1 {
    const o = this.nearest(this.opponents(p.team), p.pos);
    if (!o || dist(o.pos, p.pos) > 5) return p.pos.z * -p.fx > 0 ? -1 : 1; // menjauhi dinding
    const left = (o.pos.x - p.pos.x) * p.fz - (o.pos.z - p.pos.z) * p.fx;
    return left > 0 ? -1 : 1;
  }

  private humanAim(p: Player, mz: number) {
    if (Math.abs(mz) > 0.25) return Math.sign(mz) * (COURT.goalHalfW - 0.45);
    // tanpa arah: bidik sisi yang lebih kosong dari kiper
    const k = this.opponents(p.team)[0];
    return (k && k.pos.z > 0 ? -1 : 1) * (COURT.goalHalfW - 0.7);
  }

  switchPlayer() {
    const c = this.team(0).filter((q) => q !== this.controlled && !q.locked)
      .filter((q) => !q.isKeeper || dist(q.pos, this.ballPos) < 5)
      .sort((a, b) => dist(a.pos, this.ballPos) - dist(b.pos, this.ballPos));
    if (c[0]) { this.controlled = c[0]; this.charge = 0; }
  }

  /** Pilih rekan terbaik berdasarkan arah, jarak, dan jalur operan. */
  pickPassTarget(p: Player, dir: V2, lob = false) {
    const help = p === this.controlled ? this.help.passHelp : 0;
    let best: Player | null = null, bs = -Infinity;
    for (const q of this.team(p.team)) {
      if (q === p) continue;
      const d = dist(p.pos, q.pos) || 1;
      const dot = ((q.pos.x - p.pos.x) * dir.x + (q.pos.z - p.pos.z) * dir.z) / d;
      let s = dot * 2 - d * 0.03 - (lob ? 0 : this.laneBlock(p.pos, q.pos, p.team) * (0.35 + help)) - (q.isKeeper ? 0.25 : 0);
      if (help) { // rekan yang bebas didahulukan, tetapi arah analog tetap paling menentukan
        const foe = this.nearest(this.opponents(p.team), q.pos);
        s += help * 0.5 * clamp((foe ? dist(foe.pos, q.pos) : 4) / 4, 0, 1);
      }
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }

  /** 0 = jalur bersih, 1 = tertutup lawan. */
  laneBlock(a: V2, b: V2, team: TeamIdx, skipKeeper = false) {
    let block = 0;
    for (const o of this.opponents(team)) {
      if (skipKeeper && o.isKeeper) continue;
      const { d, t } = segDist(o.pos, a, b);
      if (t > 0.05 && t < 0.97) block = Math.max(block, 1 - clamp((d - 0.4) / (0.7 + t * 1.1), 0, 1));
    }
    return block;
  }

  // ---------- pemain ----------
  private updatePlayer(p: Player, live: boolean) {
    p.protect = Math.max(0, p.protect - DT);
    p.noPickup = Math.max(0, p.noPickup - DT);
    p.stun = Math.max(0, p.stun - DT);
    p.tackleCd = Math.max(0, p.tackleCd - DT);
    if (COURT.open) p.energy = clamp(p.energy + (live && p.intent.sprint && p.speed > 5.2 ? -DT / 13 : DT / 15), 0, 1);
    if (p.buffered && (p.buffered.t -= DT) <= 0) p.buffered = null;

    const it = p.intent;
    if (live) {
      const busy = isSkill(p.action?.name) && p.action!.t < p.action!.dur * 0.8;
      if (busy && this.owner === p && (it.kick || it.skill)) p.queued = { kick: it.kick ?? undefined, skill: it.skill ?? undefined };
      else if (it.kick && this.owner === p && !p.action?.kick) { this.finishSkill(p); this.startKick(p, it.kick); }
      else if (it.skill && this.owner === p && !p.action?.kick && !p.locked) { this.finishSkill(p); this.startSkill(p, it.skill); }
      if (it.tackle && this.owner !== p && p.tackleCd <= 0 && !p.locked && p.action?.name !== 'tackle') this.startTackle(p, it.slide);
    }
    it.kick = null; it.skill = null; it.tackle = false;
    this.updateAction(p, live);

    p.shielding = it.shield && this.owner === p && !p.locked;
    let mag = Math.min(1, Math.hypot(it.mx, it.mz));
    if (mag < 0.12 || p.locked) mag = 0;
    const act = p.action?.name;
    let vmax = this.maxSpeed(p, it.sprint && mag > 0.5) * mag;
    if (p.shielding) vmax *= 0.42;
    if (it.jockey) vmax *= 0.85;
    if (act === 'shoot' || act === 'power' || act === 'finesse' || act === 'outside' || act === 'stumble') vmax *= 0.45;
    if (this.owner === p && this.handHold > 0) vmax *= 0.3;

    const len = Math.hypot(it.mx, it.mz) || 1;
    const tx = (it.mx / len) * vmax, tz = (it.mz / len) * vmax;
    const run = p.action?.skill;
    if (run) this.skillMove(p, run);
    else if (act === 'slide' || act === 'diveL' || act === 'diveR') {
      // momentum dipertahankan, gesekan pelan
      const f = Math.exp(-(act === 'slide' ? 1.7 : 2.2) * DT);
      p.vel.x *= f; p.vel.z *= f;
    } else {
      const dvx = tx - p.vel.x, dvz = tz - p.vel.z;
      const braking = tx * p.vel.x + tz * p.vel.z < p.speed * p.speed * 0.6;
      const acc = (braking ? 30 : 17 + p.stat('acceleration') * 17) * DT;
      const m = Math.hypot(dvx, dvz) || 1;
      const k = Math.min(1, acc / m);
      p.vel.x += dvx * k; p.vel.z += dvz * k;
    }
    p.body.setLinvel({ x: p.vel.x, y: 0, z: p.vel.z }, true);

    p.slowFacing = turnTo(p.slowFacing, p.facing, 5 * DT);
    if (p.locked || run) return;
    let want = p.facing;
    if (p.action?.kick && !p.action.fired && act !== 'backheel') want = this.kickFacing(p, p.action.kick);
    else if (p.shielding) {
      const o = this.nearest(this.opponents(p.team), p.pos);
      if (o) want = angleOf(p.pos.x - o.pos.x, p.pos.z - o.pos.z);
    } else if (it.faceBall || (mag === 0 && this.owner !== p && live)) want = angleOf(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
    else if (mag > 0) want = angleOf(it.mx, it.mz);
    p.facing = turnTo(p.facing, want, (this.owner === p ? 8 + p.stat('dribbling') * 5 : 13) * DT);
  }

  nearest(list: Player[], to: V2, not?: Player) {
    let best: Player | null = null, bd = Infinity;
    for (const q of list) { const d = dist(q.pos, to); if (q !== not && d < bd) { bd = d; best = q; } }
    return best;
  }

  private kickFacing(p: Player, k: KickRequest) {
    if (k.type === 'shot' || k.type === 'finesse' || k.type === 'chip') {
      return angleOf(this.goalX(p.team) - p.pos.x, (k.aimZ ?? 0) - p.pos.z);
    }
    const t = k.target !== undefined ? this.players[k.target] : null;
    if (t) return angleOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
    return k.dir ? angleOf(k.dir.x, k.dir.z) : p.facing;
  }

  startKick(p: Player, k: KickRequest, oneTouch = false) {
    const big = k.type === 'shot' && (k.power > 0.55 || k.stunning);
    const name: ActionName = k.type === 'pass' || k.type === 'through' ? 'pass'
      : k.type === 'lob' || k.type === 'clear' ? 'lob' : k.type === 'chip' ? 'chip' : big ? 'power' : 'shoot';
    const contact = oneTouch ? (k.stunning ? 0.1 : 0.05) : k.stunning ? 0.3 : name === 'power' ? 0.2 : name === 'pass' ? 0.09 : 0.14;
    p.act(this.kickClip(p, k, name, oneTouch), contact + (name === 'pass' ? 0.26 : 0.4), contact, k);
    if (oneTouch) p.action!.t = 0;
    this.emit({ type: 'action', name, player: p.id });
  }

  /** Pilihan gerak untuk tendangan yang sama; waktu dan lintasannya tetap. */
  private kickClip(p: Player, k: KickRequest, name: ActionName, oneTouch: boolean): ActionName {
    const turn = wrapAngle(this.kickFacing(p, k) - p.facing);
    if (name === 'pass') {
      if (p === this.controlled && this.handHold <= 0 && Math.abs(turn) > 2.2) return 'backheel';
      return oneTouch ? 'oneTouch' : k.type === 'through' ? 'through' : 'pass';
    }
    if (name === 'shoot') return k.type === 'finesse' ? 'finesse' : turn < -0.7 ? 'outside' : 'shoot';
    return name;
  }

  private startTackle(p: Player, slide: boolean) {
    const b = this.ballPos, dx = b.x - p.pos.x, dz = b.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
    this.stats.teams[p.team].tackles++;
    // adu pundak: pengguna berlari di samping pembawa bola
    const v = this.owner, rx = v ? v.pos.x - p.pos.x : 0, rz = v ? v.pos.z - p.pos.z : 0, rd = Math.hypot(rx, rz) || 1;
    const beside = !slide && !!v && p === this.controlled && v.team !== p.team && rd < 1.35 && v.speed > 2
      && Math.abs(rx * v.fx + rz * v.fz) / rd < 0.7;
    if (beside) {
      p.act((rx * v.fz - rz * v.fx) > 0 ? 'shoulderL' : 'shoulderR', 0.42); p.tackleCd = 0.6;
      p.facing = v.facing;
      p.vel.x = v.vel.x + (rx / rd) * 3; p.vel.z = v.vel.z + (rz / rd) * 3;
    } else if (slide) {
      p.act('slide', 0.85); p.tackleCd = 1.3;
      const sp = Math.max(p.speed, 7) * 1.12;
      // sedikit bantuan arah ke bola bila cukup dekat
      const aim = d < 4 ? { x: dx / d, z: dz / d } : { x: p.fx, z: p.fz };
      p.facing = angleOf(aim.x, aim.z);
      p.vel.x = aim.x * sp; p.vel.z = aim.z * sp;
    } else {
      p.act('tackle', 0.4); p.tackleCd = 0.55;
      if (d < 2.4) { p.facing = angleOf(dx, dz); p.vel.x = (dx / d) * 6.5; p.vel.z = (dz / d) * 6.5; }
    }
    this.emit({ type: 'action', name: p.action!.name, player: p.id });
  }

  private updateAction(p: Player, live: boolean) {
    const a = p.action;
    if (!a) return;
    a.t += DT;
    if (live && a.kick && !a.fired && a.t >= a.contact) {
      a.fired = true;
      if (this.owner === p) this.executeKick(p, a.kick);
    }
    if (live && !a.fired && (a.name === 'tackle' || a.name === 'slide' || isShoulder(a.name)) && a.t > 0.07 && a.t < (a.name === 'slide' ? 0.55 : 0.28)) {
      this.tryTackle(p, a.name === 'slide');
    }
    if (live && a.skill) { this.updateSkill(p); if (p.action !== a) return; }
    if (a.t >= a.dur) p.action = null;
  }

  // ---------- skill moves ----------
  startSkill(p: Player, r: SkillRequest) {
    const d = SKILLS[r.id];
    p.queued = null;
    p.act(r.id, d.dur);
    // makin sulit triknya dibanding stat Skill pemain, makin besar risiko bola lepas
    const risk = clamp((d.hard - p.stat('skill')) * 0.7, 0, 0.35);
    p.action!.skill = {
      ...r, reach: r.reach ?? 1, heading: p.facing, speed: Math.min(p.speed, 7.5),
      fumble: Math.random() < risk, rolled: false,
    };
    this.emit({ type: 'skill', id: r.id, team: p.team, human: p.team === 0, x: p.pos.x, z: p.pos.z });
    this.emit({ type: 'action', name: r.id, player: p.id });
  }

  private skillMove(p: Player, r: SkillRun) {
    const d = SKILLS[r.id], u = clamp(p.action!.t / d.dur, 0, 1), m = d.move(u, r.side);
    const turn = d.turn ? d.turn(r.side) * (u * u * (3 - 2 * u)) : 0;
    p.facing = r.heading + turn;
    // roulette tetap melaju lurus; trik berbelok mengikuti arah badan
    const h = r.id === 'roulette' ? r.heading : p.facing, sx = Math.sin(h), cz = Math.cos(h);
    const f = Math.min(8, r.speed * m.keep + m.add), k = Math.min(1, 16 * DT);
    p.vel.x += (sx * f + cz * m.s - p.vel.x) * k;
    p.vel.z += (cz * f - sx * m.s - p.vel.z) * k;
  }

  private updateSkill(p: Player) {
    const a = p.action!, r = a.skill!, d = SKILLS[r.id], u = a.t / a.dur;
    if (this.owner !== p) { p.action = null; p.queued = null; return; }
    if (!r.rolled && u > 0.35) { // saat menentukan: lawan terkecoh atau bola lepas
      r.rolled = true;
      if (r.fumble) {
        p.action = null; p.queued = null; p.noPickup = 0.35;
        this.release(p);
        this.setBallVel({ x: p.fx * 4 + (Math.random() - 0.5) * 4, y: 1.5, z: p.fz * 4 + (Math.random() - 0.5) * 4 });
        this.loseCombo(p.team);
        return;
      }
      for (const o of this.opponents(p.team)) {
        const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, dd = Math.hypot(dx, dz) || 1;
        if (dd > 2.3 || (dx * p.fx + dz * p.fz) / dd < -0.3 || o.locked || o.isKeeper) continue;
        if (Math.random() > d.beat + (p.stat('skill') - o.stat('defense')) * 0.45) continue;
        o.action = null; o.act('stumble', 0.6); o.stun = 0.5; o.tackleCd = 0.8;
        p.protect = Math.max(p.protect, 0.35);
        this.stats.teams[p.team].beaten++; p.merit += 1;
        this.emit({ type: 'beat', team: p.team, x: o.pos.x, z: o.pos.z });
        if (d.special) this.slow = 0.28;
      }
    }
    if (u >= 0.98) this.finishSkill(p);
  }

  /** Trik tuntas: beri poin, lalu jalankan input yang sudah antre. */
  private finishSkill(p: Player) {
    const r = p.action?.skill;
    if (!r) return;
    const d = SKILLS[r.id], q = p.queued, done = p.action!.t / p.action!.dur;
    p.action = null; p.queued = null;
    p.protect = Math.max(p.protect, 0.15);
    if (done > 0.5) this.trick(p, d.name, d.points, !!d.special);
    if (q?.kick) this.startKick(p, q.kick); else if (q?.skill) this.startSkill(p, q.skill);
  }

  private trick(p: Player, name: string, points: number, special: boolean, strike = false) {
    const c = this.stats.combos[p.team], got = c.add(name, points);
    this.emit({ type: 'trick', name, team: p.team, points: got, mult: c.mult, count: c.count, special, strike, human: p.team === 0, x: p.pos.x, z: p.pos.z });
  }
  private tickCombos() {
    for (const t of [0, 1] as TeamIdx[]) {
      const busy = this.owner?.team === t && isSkill(this.owner.action?.name);
      if (this.stats.combos[t].tick(DT, busy)) this.bankCombo(t);
    }
  }
  private bankCombo(t: TeamIdx, goal = false) {
    const c = this.stats.combos[t], mult = c.mult, points = c.bank(goal ? 2 : 1);
    if (points) this.emit({ type: 'bank', team: t, points, mult, goal });
  }
  private loseCombo(t: TeamIdx) {
    const points = this.stats.combos[t].lose();
    if (points) this.emit({ type: 'comboLost', team: t, points });
  }

  private tryTackle(p: Player, slide: boolean) {
    if (this.handHold > 0) return;
    const foot = { x: p.pos.x + p.fx * 0.5, z: p.pos.z + p.fz * 0.5 };
    const v = this.owner, shoulder = isShoulder(p.action!.name);
    if (shoulder && v ? dist(p.pos, v.pos) > 1.15 : dist(foot, this.ballPos) > (slide ? 1.15 : 1.0) || this.ballPos.y > 0.9) return;
    p.action!.fired = true;
    const team = this.stats.teams[p.team];
    if (!v) { team.tacklesOk++; this.gain(p); return; }
    if (v.team === p.team) return;
    let chance = v.protect > 0 ? 0 : 0.62 + (p.stat('defense') - v.stat('dribbling')) * 0.6
      + (slide ? 0.12 : 0) + (p.stat('strength') - v.stat('strength')) * 0.15 - (v.shielding ? 0.38 : 0) + (p.intent.jockey ? 0.08 : 0);
    // adu pundak ditentukan kekuatan badan
    if (shoulder && v.protect <= 0) chance = 0.58 + (p.stat('strength') - v.stat('strength')) * 1.1 - (v.shielding ? 0.2 : 0);
    if (isSkill(v.action?.name)) chance *= SKILLS[v.action.name].guard;
    if (v.action?.name === 'bicycle') chance = 0;
    const won = Math.random() < chance;
    this.emit({ type: 'tackle', won, x: p.pos.x, z: p.pos.z });
    if (!won) { p.stun = slide ? 0.5 : 0.32; return; }
    team.tacklesOk++; p.merit += 1;
    if (this.cfg.jurus) this.warm(p.team, 0.05);
    v.action = null; v.queued = null;
    this.loseCombo(v.team);
    if (slide) { v.act('fall', 1.15); v.stun = 1.05; } else { v.act('stumble', 0.5); v.stun = 0.3; }
    v.noPickup = slide ? 1.1 : 0.6;
    if (!slide && Math.random() < 0.65) this.gain(p);
    else {
      this.release(p);
      const a = Math.atan2(p.fx, p.fz) + (Math.random() - 0.5) * 1.2, sp = slide ? 7 : 5;
      this.setBallVel({ x: Math.sin(a) * sp, y: 1.8, z: Math.cos(a) * sp });
    }
  }

  // ---------- bola ----------
  private setBallVel(v: V3) { this.physics.ball.setLinvel(v, true); this.ballVel = { ...v }; }

  private release(by: Player) {
    this.owner = null; this.lastTouch = by; this.handHold = 0;
    this.passTarget = null; this.pendingPass = null; this.shotBy = null; this.curl = 0;
    this.sinceKick = 0; this.looseT = 0;
  }

  gain(p: Player) {
    const prev = this.owner;
    const incoming = Math.hypot(this.ballVel.x, this.ballVel.z);
    if (this.pendingPass) {
      const pp = this.pendingPass;
      if (pp.team === p.team && p.id !== pp.from) {
        this.stats.teams[p.team].passesOk++;
        const from = this.players.find((q) => q.id === pp.from); if (from) from.merit += 0.4;
        this.emit({ type: 'passOk', team: p.team, kind: pp.kind });
      }
      this.pendingPass = null;
    }
    this.loseCombo(p.team === 0 ? 1 : 0);
    this.strike = null;
    this.owner = p; this.lastTouch = p; this.passTarget = null; this.shotBy = null; this.curl = 0;
    p.protect = p.team === 0 ? this.help.guard : 0.35;
    if (prev !== p) this.emit({ type: 'gain', team: p.team, name: p.data.name, human: p.team === 0 });
    if (this.controlled) {
      if (p.team === 0) { if (this.controlled !== p) { this.controlled = p; this.charge = this.charge > 0 ? this.charge : 0; } }
      else if (this.cfg.autoSwitch !== false && prev?.team !== 1) {
        const near = this.nearest(this.team(0).filter((q) => !q.isKeeper && !q.locked), this.ballPos);
        if (near && dist(near.pos, this.ballPos) + 1.5 < dist(this.controlled.pos, this.ballPos)) this.controlled = near;
      }
    }
    if (p.buffered) { const b = p.buffered.req; p.buffered = null; this.startKick(p, b, true); }
    else if (incoming > 5 && !p.action) p.act(this.ballPos.y > 0.95 ? 'chest' : this.ballPos.y > 0.55 ? 'thigh' : 'trap', 0.3);
  }

  private airReach(p: Player) {
    return this.ballPos.y > 0.5 && this.ballPos.y < 2.6 && dist(p.pos, this.ballPos) < 1.35 && !p.locked;
  }

  /** Voli atau sundulan pada bola yang masih di udara. */
  airStrike(p: Player, k: KickRequest, fancy = false) {
    p.queued = null;
    this.finishSkill(p);
    if (this.owner && this.owner !== p) return;
    // salto: bola setinggi dada ke atas, membelakangi gawang (atau diminta lewat modifier)
    const gd = angleOf(this.goalX(p.team) - p.pos.x, -p.pos.z), away = Math.abs(wrapAngle(gd - p.facing)) > 1.7;
    if (this.ballPos.y > 0.85 && (away || fancy) && Math.abs(this.goalX(p.team) - p.pos.x) < (fancy ? 22 : 13)) {
      this.owner = p; this.passTarget = null; this.pendingPass = null; this.shotBy = null; this.curl = 0;
      p.act('bicycle', 1.1, 0.31, { ...k, type: 'shot', power: Math.max(0.7, k.power) });
      p.facing = gd + Math.PI; p.vel.x *= 0.3; p.vel.z *= 0.3;
      this.slow = 0.45; this.strike = 'bicycle';
      this.emit({ type: 'action', name: 'bicycle', player: p.id });
      return;
    }
    const name = this.ballPos.y > 1.45 ? 'header' : 'volley';
    k = { ...k, type: 'shot' };
    p.act(name === 'volley' && this.ballPos.y < 0.72 ? 'halfVolley' : name, 0.5);
    p.facing = this.kickFacing(p, k);
    this.owner = p;
    this.executeKick(p, { ...k, power: Math.max(0.55, k.power) * (name === 'header' ? 0.6 : 1) });
    this.strike = name;
    this.emit({ type: 'action', name, player: p.id });
  }

  private executeKick(p: Player, k: KickRequest) {
    const from = { ...this.ballPos };
    if (this.handHold > 0) from.y = 1.1;
    this.release(p);
    p.noPickup = 0.4;
    if (p.action?.name !== 'bicycle') this.strike = null;
    const st = this.stats.teams[p.team];
    const n = () => (Math.random() + Math.random() - 1); // galat segitiga -1..1

    if (k.type === 'shot' || k.type === 'finesse' || k.type === 'chip') {
      const gx = this.goalX(p.team);
      const err = p === this.controlled ? 0.55 : this.difficultyOf(p.team).shotError;
      const d = Math.hypot(gx - from.x, from.z);
      const over = k.stunning ? 0.75 : k.power > 0.92 ? 1.7 : 1;
      const spread = err * over * (1.35 - p.stat('shooting')) * (0.35 + d * 0.075);
      const to = {
        x: gx,
        y: Math.max(BALL_R, (k.type === 'chip' ? 1.5 : k.aimY ?? 0.8) + n() * spread),
        z: (k.aimZ ?? 0) + n() * spread * 1.6,
      };
      let sp = shotSpeed(k.power, p.stat('shooting'));
      if (k.type === 'finesse') sp *= 0.78;
      if (k.stunning) sp *= 1.1;
      let t = d / sp;
      if (k.type === 'chip') t = clamp(0.55 + d * 0.045, 0.6, 1.2);
      const v = ballistic(from, to, t);
      if (k.type === 'finesse') {
        // bola berangkat lebih ke tengah lalu melengkung ke sudut bidik
        const side = Math.sign(k.aimZ || 1), a = 9;
        this.curl = side * a;
        v.z -= 0.5 * this.curl * t;
      }
      this.setBallVel(v);
      const s = Math.hypot(v.x, v.z);
      this.physics.ball.setAngvel({ x: (v.z / BALL_R) * 0.5, y: this.curl * 2, z: (-v.x / BALL_R) * 0.5 }, true);
      this.shotId++; this.shotBy = p.team;
      st.shots++;
      if (isOnTarget({ y: to.y, z: to.z })) st.onTarget++;
      this.emit({ type: 'kick', power: clamp(s / 30, 0.3, 1), shot: true, x: from.x, z: from.z });
      return;
    }

    const err = (1.15 - p.stat('passing')) * (k.stunning ? 0.45 : 0.9), air = k.type === 'lob' || !!k.lofted;
    const mate = k.target !== undefined ? this.players[k.target] : null;
    if (!mate) {
      const dir = k.dir ?? { x: p.fx, z: p.fz };
      const s = k.type === 'pass' ? 13 : 12;
      this.setBallVel({ x: dir.x * s, y: k.type === 'pass' ? 0.4 : 7, z: dir.z * s });
      this.emit({ type: 'kick', power: 0.5, shot: false, x: from.x, z: from.z });
      return;
    }
    const kind = k.type === 'through' ? 'through' : k.type === 'lob' ? 'lob' : 'pass';
    st.passes++;
    const d0 = dist(from, mate.pos);
    const pace = (d: number) => k.stunning ? Math.min(23, passSpeed(d) * 1.35) : passSpeed(d);
    const lead = air ? 0.55 + d0 * 0.03 : d0 / pace(d0);
    let tx = mate.pos.x + mate.vel.x * lead * 0.8, tz = mate.pos.z + mate.vel.z * lead * 0.8;
    if (kind === 'through') {
      const moving = mate.speed > 2.5;
      tx += moving ? (mate.vel.x / mate.speed) * 3 + attackSign(p.team) : attackSign(p.team) * 4;
      tz += moving ? (mate.vel.z / mate.speed) * 2.4 : 0;
    }
    tx = clamp(tx + n() * err, -COURT.halfL + 0.8, COURT.halfL - 0.8);
    tz = clamp(tz + n() * err, -COURT.halfW + 0.7, COURT.halfW - 0.7);
    const help = p === this.controlled ? this.help.passHelp : 0;
    let push = 1;
    if (help && !air) { // cari celah di sekitar penerima bila jalur lurusnya tertutup
      let bx = tx, bz = tz, bs = this.laneBlock(from, { x: tx, z: tz }, p.team);
      push = 1 + bs * 0.25 * help;
      for (let a = 0; a < 8; a++) for (const r of [0.9, 1.8]) {
        const c = {
          x: clamp(tx + Math.cos(a * Math.PI / 4) * r * help, -COURT.halfL + 0.8, COURT.halfL - 0.8),
          z: clamp(tz + Math.sin(a * Math.PI / 4) * r * help, -COURT.halfW + 0.7, COURT.halfW - 0.7),
        };
        const s = this.laneBlock(from, c, p.team) + r * 0.12;
        if (s < bs) { bs = s; bx = c.x; bz = c.z; }
      }
      tx = bx; tz = bz;
    }
    const d = Math.hypot(tx - from.x, tz - from.z) || 1;
    if (air) this.setBallVel(ballistic(from, { x: tx, y: 0.5, z: tz }, clamp(0.5 + d * 0.045, 0.6, 1.25)));
    else {
      const s = Math.min(23, pace(d) * push) * (kind === 'through' ? 0.95 : 1);
      this.setBallVel({ x: ((tx - from.x) / d) * s, y: 0.3, z: ((tz - from.z) / d) * s });
    }
    this.pendingPass = { team: p.team, target: mate.id, kind, from: p.id };
    this.passTarget = mate;
    if (p.team === 0 && this.controlled) this.controlled = mate;
    this.emit({ type: 'kick', power: k.stunning ? 0.75 : air ? 0.55 : 0.4, shot: false, x: from.x, z: from.z });
  }

  /** Bola digiring: disentuh ke depan tiap langkah lalu menggelinding, bukan ditempel di kaki. */
  private dribble(p: Player) {
    if (this.handHold > 0) {
      this.handHold = Math.max(0, this.handHold - DT);
      const c = { x: p.pos.x + p.fx * 0.34, y: 1.12, z: p.pos.z + p.fz * 0.34 };
      this.physics.ball.setTranslation(c, true);
      this.setBallVel({ x: p.vel.x, y: 0, z: p.vel.z });
      return;
    }
    const run = p.action?.skill;
    if (run || p.action?.name === 'bicycle') {
      // bola mengikuti lintasan trik lewat kecepatan, jadi tetap bertabrakan dengan dinding
      const b = run ? SKILLS[run.id].ball(clamp(p.action!.t / p.action!.dur, 0, 1), run.side, run.reach) : { f: 0.05, s: 0, y: 1.85 };
      const h = run && (run.id === 'nutmeg') ? run.heading : p.facing, sx = Math.sin(h), cz = Math.cos(h);
      const ex = p.pos.x + sx * b.f + cz * b.s - this.ballPos.x, ez = p.pos.z + cz * b.f - sx * b.s - this.ballPos.z, ey = b.y - this.ballPos.y;
      if (Math.hypot(ex, ez) > 2) { this.release(p); this.loseCombo(p.team); return; }
      const k = 26, cap = 24;
      let vx = p.vel.x + ex * k, vz = p.vel.z + ez * k;
      const m = Math.hypot(vx, vz); if (m > cap) { vx *= cap / m; vz *= cap / m; }
      this.setBallVel({ x: vx, y: clamp(ey * k, -14, 14), z: vz });
      this.physics.ball.setAngvel({ x: vz / BALL_R, y: 0, z: -vx / BALL_R }, true);
      return;
    }
    const winding = p.action?.kick && !p.action.fired;
    const f = clamp(p.speed / 8, 0, 1);
    const touch = 0.5 + 0.5 * Math.sin(p.stridePhase); // 0..1 tiap siklus langkah
    const loose = 0.16 + (1 - p.stat('dribbling')) * 0.4;
    let ahead = 0.44 + f * (0.22 + loose * touch);
    let side = 0.11 * Math.cos(p.stridePhase) * (0.4 + f);
    if (p.shielding) { ahead = 0.42; side = 0; }
    if (winding) { ahead = 0.42; side = -0.1; }
    const tx = p.pos.x + p.fx * ahead + p.fz * side;
    const tz = p.pos.z + p.fz * ahead - p.fx * side;
    const ex = tx - this.ballPos.x, ez = tz - this.ballPos.z;
    if (Math.hypot(ex, ez) > 1.7) { this.release(p); return; }
    const k = 15;
    let vx = p.vel.x + ex * k, vz = p.vel.z + ez * k;
    const m = Math.hypot(vx, vz), cap = p.speed + 7;
    if (m > cap) { vx *= cap / m; vz *= cap / m; }
    const vy = Math.min(this.ballVel.y, 1.2);
    this.setBallVel({ x: vx, y: vy, z: vz });
    this.physics.ball.setAngvel({ x: vz / BALL_R, y: 0, z: -vx / BALL_R }, true);
  }

  private freeBallForces() {
    const v = this.ballVel, grounded = this.ballPos.y < BALL_R + 0.03 && Math.abs(v.y) < 0.6;
    if (grounded) {
      const s = Math.hypot(v.x, v.z);
      const f = s < 0.05 ? 0 : Math.max(0, 1 - this.surface.drag * DT - (0.6 * DT) / s);
      v.x *= f; v.z *= f;
    }
    if (this.curl) v.z += this.curl * DT;
    if (grounded || this.curl) this.setBallVel(v);
  }

  private checkPickup() {
    if (this.owner) return;
    const b = this.ballPos, v = this.ballVel;
    // operan pengguna lebih sulit dipotong di tingkat yang memberi bantuan
    const slip = this.pendingPass?.team === 0 ? this.help.passHelp * 0.22 : 0;
    let best: Player | null = null, bd = Infinity;
    for (const p of this.players) {
      if (p.noPickup > 0 || p.stun > 0 || p.locked) continue;
      const d = Math.hypot(b.x - p.pos.x - p.fx * 0.22, b.z - p.pos.z - p.fz * 0.22);
      const target = p === this.passTarget;
      if (b.y > (target ? 1.7 : 1.25) || d > (target || p.intent.jockey ? 0.95 : 0.72) - (p.team === 1 ? slip : 0)) continue;
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    const p = best;
    // penyerang AI menyambar bola udara di depan gawang
    if (p !== this.controlled && b.y > 0.6 && !p.isKeeper
      && Math.abs(this.goalX(p.team) - p.pos.x) < 7 && Math.random() < 0.5) {
      this.airStrike(p, { type: 'shot', power: 0.6, aimZ: (Math.random() - 0.5) * 3, aimY: 0.7 });
      return;
    }
    const rel = Math.hypot(v.x - p.vel.x, v.z - p.vel.z);
    const limit = 12.5 + p.stat('dribbling') * 7 + (p === this.passTarget ? 9 : 0);
    const saved = p.isKeeper && this.shotBy !== null && this.shotBy !== p.team;
    if (saved) {
      this.stats.teams[p.team].saves++; p.merit += 1.2;
      this.emit({ type: 'save', team: p.team, x: p.pos.x, z: p.pos.z });
    }
    if (rel < limit) {
      this.gain(p);
      if (saved) { this.handHold = 1; p.protect = 1.5; p.act('catch', 0.5); }
      return;
    }
    // Terlalu keras: bola membentur badan dan mental.
    const nx = b.x - p.pos.x, nz = b.z - p.pos.z, m = Math.hypot(nx, nz) || 1;
    const dot = (v.x * nx + v.z * nz) / m;
    if (dot < 0) {
      this.release(p);
      this.setBallVel({ x: (v.x - 2 * dot * (nx / m)) * 0.4, y: 1.5 + Math.random() * 2.5, z: (v.z - 2 * dot * (nz / m)) * 0.4 });
      this.emit({ type: 'wall', speed: 8 });
    }
    p.noPickup = 0.3;
  }

  // ---------- kiper ----------
  private updateKeepers() {
    if (this.owner) return;
    for (const t of [0, 1] as TeamIdx[]) {
      const k = this.team(t)[0];
      if (!k || k.stun > 0 || this.lastTouch === k) continue;
      const planeX = -this.goalX(t);
      const c = goalCrossing(this.ballPos, this.ballVel, k.pos.x);
      const atGoal = goalCrossing(this.ballPos, this.ballVel, planeX);
      const speed = Math.hypot(this.ballVel.x, this.ballVel.z);
      if (!c || !atGoal || speed < 7) continue;
      if (Math.abs(atGoal.z) > COURT.goalHalfW + 0.5 || atGoal.y > COURT.goalH + 0.35) continue;
      if (Math.abs(k.pos.x - planeX) > 4.5) continue;
      const diff = this.difficultyOf(t);
      const human = this.controlled && t === 0;
      const react = human ? 0.16 : diff.keeperReact;
      const reach = human ? 0.92 : diff.keeperReach;
      const cz = c.z + 0.5 * this.curl * c.t * c.t;
      const dz = cz - k.pos.z;
      if (this.sinceKick > react && c.t < 0.55 && Math.abs(dz) > 0.45 && !k.action?.name.startsWith('dive')) {
        // sisi +X lokal pemain (kiri) di dunia = (cos f, -sin f)
        const left = -Math.sin(k.facing) * dz > 0;
        k.act(left ? 'diveL' : 'diveR', 0.95);
        k.vel.z = clamp(dz / Math.max(0.12, c.t), -7.5, 7.5) * reach;
        k.vel.x *= 0.2;
      }
      const diving = k.action?.name.startsWith('dive');
      const dx = this.ballPos.x - k.pos.x, bz = this.ballPos.z - k.pos.z;
      if (Math.abs(dx) < 0.6 && Math.abs(bz) < (diving ? 0.95 : 0.55) * reach && this.ballPos.y < 2.15
        && this.keeperRolled[t] !== this.shotId) {
        this.keeperRolled[t] = this.shotId;
        const p = clamp(1.06 - (speed - 15) * 0.022 + (k.stat('defense') - 0.8) * 0.4, 0.3, 0.97) * clamp(reach + 0.08, 0, 1);
        if (Math.random() > p) continue;
        this.stats.teams[t].saves += this.shotBy !== null && this.shotBy !== t ? 1 : 0;
        this.emit({ type: 'save', team: t, x: k.pos.x, z: k.pos.z });
        if (speed < 17 || Math.random() < 0.35) {
          this.gain(k); k.buffered = null;
          this.handHold = 1.1;
          if (diving) { k.action!.t = Math.max(k.action!.t, 0.3); } else k.act('catch', 0.5);
          k.protect = 1.6;
        } else {
          this.release(k); k.noPickup = 0.5;
          this.setBallVel({
            x: attackSign(t) * (3 + Math.random() * 4), y: 2 + Math.random() * 3,
            z: (Math.sign(bz) || 1) * (4 + Math.random() * 5),
          });
        }
      }
    }
  }

  // ---------- jurus ----------
  /** Aturan bilah ketepatan: pilihan pengguna, atau mengikuti tingkat lawan. */
  private get jurusTune() { const l = this.cfg.jurusLevel ?? 'ikut'; return TUNE[l === 'ikut' ? this.cfg.difficulty : l]; }
  private warm(t: TeamIdx, v: number) {
    this.hawa[t] = Math.min(1, this.hawa[t] + v * (this.cfg.practice ? 1 : RATE[this.cfg.jurusRate ?? 'sedang']) * (t === 1 || this.cfg.human === false ? TUNE[this.cfg.difficulty].heat : 1));
  }
  /** Alasan jurus belum bisa keluar, atau null bila siap. */
  jurusBlock(p: Player): 'heat' | 'ball' | 'zone' | null {
    if (this.hawa[p.team] < 1) return 'heat';
    if (this.owner !== p || this.handHold > 0 || p.locked) return 'ball';
    return p.isKeeper || p.pos.x * attackSign(p.team) < 1 || Math.abs(this.goalX(p.team) - p.pos.x) < 3 ? 'zone' : null;
  }
  private foeJurus() {
    const p = this.owner;
    if (!p || (p.team === 0 && this.cfg.human !== false) || this.cfg.practice || this.hawa[p.team] < 1) return;
    if (p.action?.kick || p.action?.skill || this.jurusBlock(p)) return;
    const d = Math.hypot(this.goalX(p.team) - p.pos.x, p.pos.z);
    if (d < (COURT.open ? 19 : 11.5) && Math.random() < DT * 1.6) this.startJurus(p);
  }

  startJurus(p: Player, i?: HumanInput) {
    const s = attackSign(p.team), human = this.cfg.human !== false, keeper = this.opponents(p.team)[0], def = jurusOf(this.cfg[p.team === 0 ? 'home' : 'away'].id);
    const aim = i ? this.humanAim(p, i.mz) : (Math.random() < 0.5 ? -1 : 1) * (COURT.goalHalfW - 0.6);
    this.hawa[p.team] = 0;
    this.finishSkill(p); this.release(p); this.lastTouch = p;
    this.charge = 0; this.slow = 0; this.timeScale = 1; this.strike = null;
    for (const q of this.players) { q.buffered = null; q.queued = null; q.stun = 0; if (q !== p) q.action = null; }
    p.facing = p.slowFacing = angleOf(s * COURT.halfL - p.pos.x, aim * 0.4 - p.pos.z);
    p.vel = { x: 0, z: 0 }; p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    p.act('jurus', 6);
    const to = { x: s * (COURT.halfL - 0.9), y: 0.85, z: aim };
    this.jurus = {
      team: p.team, shooter: p, keeper, def, stage: 'aim', t: 0, q: null, save: null, mark: 0,
      one: human ? this.jurusTune.sweep : TUNE.mate.sweep, zone: human ? this.jurusTune.zone : 1, from: { ...this.ballPos }, to, dir: { x: s, z: 0 }, dur: 1, goal: false,
    };
    this.tapHeld = !!i?.shootHeld;
    this.physics.ball.setEnabled(false);
    // gelombang tenaga mendorong lawan yang menempel
    for (const o of this.opponents(p.team)) {
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d < 2.6 && !o.isKeeper) { o.act('stumble', 0.7); o.vel.x = (dx / d) * 5; o.vel.z = (dz / d) * 5; }
    }
    this.setPhase('jurus');
    this.emit({ type: 'jurus', stage: 'start', team: p.team, x: p.pos.x, z: p.pos.z });
  }

  private runJurus(i: HumanInput) {
    const j = this.jurus!, { shooter: p, keeper: k } = j, human = this.cfg.human !== false, s = attackSign(j.team);
    const tap = i.jurus || i.pass || i.tackle || (i.shootHeld && !this.tapHeld);
    this.tapHeld = i.shootHeld;
    j.t += DT;
    const place = (b: V3) => { this.physics.ball.setTranslation(b, true); this.ballPos = b; };
    // kiper bersiap di depan garis, lalu menyambar titik adu
    const kx = j.to.x, dive = j.stage === 'fly' ? clamp((j.t / j.dur - 0.76) / 0.24, 0, 1) : j.stage === 'clash' ? 1 : 0;
    const kz = dive * (j.to.z - Math.sign(j.to.z || 1) * 0.55), ex = kx - k.pos.x, ez = kz - k.pos.z, ed = Math.hypot(ex, ez);
    const move = dive ? 1 : Math.min(1, (j.stage === 'fly' ? 12 : 6.5) * DT / (ed || 1));
    k.body.setTranslation({ x: k.pos.x + ex * move, y: 0.9, z: k.pos.z + ez * move }, true);
    if (!k.locked) k.facing = turnTo(k.facing, angleOf(p.pos.x - k.pos.x, p.pos.z - k.pos.z), 9 * DT);

    if (j.stage === 'aim') {
      const h = Math.min(1, j.t / 0.8), y = lerp(j.from.y, 0.62, h * h * (3 - 2 * h)) + Math.sin(j.t * 7) * 0.03 * h;
      place({ x: lerp(j.from.x, p.pos.x + p.fx * 0.5, h), y, z: lerp(j.from.z, p.pos.z + p.fz * 0.5, h) });
      const mine = human && j.team === 0, t = j.t - 0.75;
      j.mark = sweep(t, j.one);
      if (mine) {
        if (Math.abs(i.mz) > 0.3) j.to.z = this.humanAim(p, i.mz);
        if (t > 0 && tap) j.q = accuracy(j.mark, SWEET.shoot, j.zone);
        else if (t > j.one * 4) j.q = 0.2; // terlalu lama menunggu
      } else if (j.t > 1.5) { const [a, r] = (j.team === 0 ? TUNE.mate : this.jurusTune).foe; j.q = a + Math.random() * r; }
      if (j.q === null) return;
      j.stage = 'strike'; j.t = 0; j.from = { ...this.ballPos };
      p.act('power', 0.9, 0.3); p.action!.fired = true;
      this.emit({ type: 'jurus', stage: 'lock', team: j.team, x: p.pos.x, z: p.pos.z, verdict: verdict(j.q), human: mine });
    } else if (j.stage === 'strike') {
      const h = Math.min(1, j.t / 0.28), at = { x: p.pos.x + p.fx * 0.46 - p.fz * 0.1, y: 0.3, z: p.pos.z + p.fz * 0.46 + p.fx * 0.1 };
      place({ x: lerp(j.from.x, at.x, h), y: lerp(j.from.y, at.y, h), z: lerp(j.from.z, at.z, h) });
      if (j.t < 0.3) return;
      const dx = j.to.x - at.x, dz = j.to.z - at.z, d = Math.hypot(dx, dz) || 1;
      j.stage = 'fly'; j.t = 0; j.mark = 0; j.from = at; j.dir = { x: dx / d, z: dz / d }; j.dur = clamp(0.75 + d / 24, 1.05, 1.6);
      this.shotId++; this.stats.teams[j.team].shots++; this.stats.teams[j.team].onTarget++;
      this.emit({ type: 'jurus', stage: 'launch', team: j.team, x: at.x, z: at.z });
    } else if (j.stage === 'fly') {
      const u = clamp(j.t / j.dur, 0, 1), b = this.jurusPath(j, u);
      place(b); j.mark = u;
      if (human && j.team === 1 && tap && j.save === null && u > 0.2) {
        j.save = accuracy(u, SWEET.save, j.zone);
        this.emit({ type: 'jurus', stage: 'lock', team: j.team, x: b.x, z: b.z, verdict: verdict(j.save), human: true });
      }
      if (u > 0.76 && !k.action?.name.startsWith('dive')) k.act(-Math.sin(k.facing) * (j.to.z - k.pos.z) > 0 ? 'diveL' : 'diveR', 1.1);
      for (const o of this.players) { // yang dilewati bola terhuyung
        if (o === p || o.isKeeper || o.action || Math.hypot(o.pos.x - b.x, o.pos.z - b.z) > 1.1 || b.y > 2) continue;
        const side = Math.sign((o.pos.x - b.x) * -j.dir.z + (o.pos.z - b.z) * j.dir.x) || 1;
        o.act('stumble', 0.6); o.vel.x = -j.dir.z * side * 4; o.vel.z = j.dir.x * side * 4;
      }
      if (u < 1) return;
      const q = j.q!, dist0 = Math.hypot(j.to.x - j.from.x, j.to.z - j.from.z);
      const reach = this.difficultyOf(j.team === 0 ? 1 : 0).keeperReach;
      j.goal = Math.random() < (human && j.team === 1 ? 1 - saveChance(j.save, q, k.stat('defense'), this.jurusTune.mercy) : goalChance(q, p.stat('shooting'), reach, dist0));
      j.stage = 'clash'; j.t = 0;
      this.emit({ type: 'jurus', stage: 'clash', team: j.team, x: b.x, z: b.z });
    } else {
      if (k.action?.name.startsWith('dive')) k.action.t = 0.33 + j.t * 0.08; // tertahan di udara selama adu
      const f = Math.sin(j.t * 60) * 0.03;
      place({ x: j.to.x - s * 0.04 * j.t, y: j.to.y + f, z: j.to.z + f });
      if (j.t >= 0.5) this.endJurus(j);
    }
  }

  /** Titik lintasan jurus; simpangan dikecilkan untuk jarak dekat dan ditahan di dalam lapangan. */
  private jurusPath(j: JurusRun, u: number): V3 {
    const { from: a, to: b, dir: d, def } = j, g = def.go(u), k = Math.min(1, Math.hypot(b.x - a.x, b.z - a.z) / 13), o = def.side(u) * k * (b.z >= 0 ? 1 : -1);
    return {
      x: clamp(lerp(a.x, b.x, g) - d.z * o, -COURT.halfL + 0.4, COURT.halfL - 0.4),
      y: Math.max(BALL_R, lerp(a.y, b.y, g) + def.lift(u) * (0.4 + 0.6 * k)),
      z: clamp(lerp(a.z, b.z, g) + d.x * o, -COURT.halfW + 0.4, COURT.halfW - 0.4),
    };
  }

  private endJurus(j: JurusRun) {
    const s = attackSign(j.team), { shooter: p, keeper: k } = j;
    this.jurus = null; this.physics.ball.setEnabled(true);
    this.fakedShot = this.tapHeld; // tombol yang masih ditahan tidak ikut menendang
    if (p.action?.name === 'jurus') p.action = null;
    this.shotBy = j.team; this.sinceKick = 0; this.looseT = 0; this.lastTouch = p;
    this.setPhase('playing');
    this.emit({ type: 'jurus', stage: 'end', team: j.team, x: j.to.x, z: j.to.z, goal: j.goal });
    if (j.goal) {
      k.act('fall', 1.4); k.vel = { x: s * 3, z: 0 };
      this.setBall({ x: s * (COURT.halfL + BALL_R + 0.05), y: j.to.y, z: clamp(j.to.z, 0.2 - COURT.goalHalfW, COURT.goalHalfW - 0.2) }, { x: s * 17, y: 2, z: 0 });
      this.trick(p, j.def.name, 400, true, true);
      this.checkGoal();
      return;
    }
    const foe = this.stats.teams[k.team]; foe.saves++; k.merit += 1.6;
    this.keeperRolled[k.team] = this.shotId;
    const hold = Math.random() < 0.5;
    this.setBall({ ...j.to }, { x: 0, y: 0, z: 0 });
    this.emit({ type: 'save', team: k.team, x: k.pos.x, z: k.pos.z });
    if (hold) { this.gain(k); this.handHold = 1.1; k.act('catch', 0.5); k.protect = 1.6; return; }
    this.release(k); k.noPickup = 0.5;
    this.setBallVel({ x: -s * (5 + Math.random() * 4), y: 3 + Math.random() * 2, z: (Math.sign(j.to.z) || 1) * (3 + Math.random() * 4) });
  }

  // ---------- gol & akhir ----------
  private checkGoal() {
    const b = this.ballPos;
    if (Math.abs(b.x) < COURT.halfL + BALL_R || Math.abs(b.z) > COURT.goalHalfW || b.y > COURT.goalH) return;
    const team: TeamIdx = b.x > 0 ? 0 : 1;
    const by = this.lastTouch;
    const own = !!by && by.team !== team;
    this.owner = null; this.handHold = 0; this.charge = 0; this.passTarget = null; this.pendingPass = null;
    this.stats.teams[team].goals++;
    // bola pantul dari bek tetap dihitung untuk penyerang bila ia yang menembak
    const scorer = own ? this.nearest(this.team(team).filter((p) => !p.isKeeper), b) ?? this.team(team)[0] : by!;
    if (!own) {
      scorer.goals++; scorer.merit += 3;
      const bonus = { bicycle: ['Bicycle Kick', 500], volley: ['Voli', 200], header: ['Sundulan', 150] } as const;
      if (this.strike) { const [n, pts] = bonus[this.strike]; this.trick(scorer, n, pts, this.strike === 'bicycle', true); }
    }
    this.bankCombo(team, true); this.loseCombo(team === 0 ? 1 : 0); this.strike = null; this.slow = 0;
    this.scorer = scorer;
    this.stats.goals.push({ team, scorer: own ? `${by!.data.name} (bunuh diri)` : scorer.data.name, time: this.cfg.duration ? this.cfg.duration - this.clock + (this.overtime ?? 0) : this.elapsed, own });
    this.kickoffTeam = team === 0 ? 1 : 0;
    this.setPhase('goal');
    this.emit({ type: 'goal', team, scorer: own ? by!.data.name : scorer.data.name, own, x: b.x, z: b.z });
  }

  /** Lapangan luas: bola melewati garis menjadi bola mati untuk tim lain. */
  private checkOut() {
    if (this.phase !== 'playing' || this.handHold > 0) return;
    const b = this.ballPos, { halfL: L, halfW: W } = COURT, side = Math.abs(b.z) > W + BALL_R, end = Math.abs(b.x) > L + BALL_R;
    if (!side && !end) return;
    const last: TeamIdx = (this.owner ?? this.lastTouch)?.team ?? 0, other: TeamIdx = last === 0 ? 1 : 0;
    const sx = Math.sign(b.x) || 1, sz = Math.sign(b.z) || 1, attacker: TeamIdx = attackSign(0) === sx ? 0 : 1;
    const kind = !end ? 'in' : last === attacker ? 'goalkick' : 'corner', team = other;
    if (end && this.shotBy !== null && Math.abs(b.z) < COURT.goalHalfW + 2.5) this.emit({ type: 'nearMiss', team: this.shotBy });
    const [x, z] = kind === 'in' ? [clamp(b.x, -L + 1, L - 1), sz * (W - 0.15)] : kind === 'corner' ? [sx * (L - 0.25), sz * (W - 0.25)] : [sx * (L - 3.6), sz * 1.6];
    const squad = this.team(team), taker = kind === 'goalkick' ? squad[0] : this.nearest(squad.filter((p) => !p.isKeeper), { x, z }) ?? squad[0];
    if (this.owner) { this.owner.queued = null; if (this.owner.action?.skill || this.owner.action?.kick) this.owner.action = null; }
    this.loseCombo(last);
    this.owner = null; this.pendingPass = null; this.passTarget = null; this.shotBy = null; this.curl = 0; this.charge = 0; this.strike = null; this.slow = 0; this.timeScale = 1;
    for (const p of this.players) p.buffered = null;
    this.restart = { kind, team, x, z, taker, placed: false };
    if (team === 0 && this.controlled) this.controlled = taker;
    this.setPhase('out'); this.emit({ type: 'out', kind, team, x, z });
  }

  /** Pengambil mendatangi bola, yang lain kembali ke posisi dan lawan memberi jarak. */
  private deadBall() {
    const r = this.restart!, k = r.taker, inX = r.kind === 'in' ? 0 : -Math.sign(r.x), inZ = r.kind === 'goalkick' ? 0 : -Math.sign(r.z), n = Math.hypot(inX, inZ) || 1;
    const spot = { x: r.x - (inX / n) * 0.45, z: r.z - (inZ / n) * 0.45 };
    if (!r.placed && this.phaseT > 0.6) { r.placed = true; this.setBall({ x: r.x, y: BALL_R, z: r.z }); }
    const go = (p: Player, t: V2, sprint: boolean) => {
      const dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.2) return;
      const m = Math.min(1, 0.2 + d * 0.5); p.intent.mx = (dx / d) * m; p.intent.mz = (dz / d) * m; p.intent.sprint = sprint && d > 3;
    };
    for (const p of this.players) {
      if (p === k) { go(p, spot, true); continue; }
      p.intent.faceBall = true;
      const dx = p.pos.x - r.x, dz = p.pos.z - r.z, d = Math.hypot(dx, dz) || 1;
      if (p.team !== r.team && d < 4.5) go(p, { x: r.x + (dx / d) * 5 + inX * 2, z: r.z + (dz / d) * 5 + inZ * 2 }, false);
      else go(p, p.isKeeper ? { x: -this.goalX(p.team) * 0.95, z: 0 } : this.ai[p.team].anchor(p, r), false);
    }
    const there = dist(k.pos, spot) < 0.5;
    if (!(there && this.phaseT > 1) && this.phaseT < 3) return;
    if (!there) { k.body.setTranslation({ x: spot.x, y: 0.9, z: spot.z }, true); k.pos = { ...spot }; k.prev = { ...spot, facing: k.facing }; }
    k.action = null; k.stun = 0; k.facing = k.slowFacing = angleOf(inX, inZ);
    this.setBall({ x: r.x, y: BALL_R, z: r.z });
    this.owner = k; this.lastTouch = k; k.protect = 1.6; this.restart = null; this.looseT = 0; this.sinceKick = 0;
    this.setPhase('playing');
  }

  private celebrate() {
    const s = this.scorer;
    if (!s) return;
    const sgn = attackSign(s.team);
    for (const p of this.players) {
      const it = p.intent;
      if (p.team !== s.team) {
        const away = dist(p.pos, s.pos);
        if (away < 2.4 && this.phaseT > 0.5 && this.phaseT < 4) { // beri ruang untuk yang merayakan
          p.action = null; it.mx = -sgn * 0.6; it.mz = p.pos.z - s.pos.z - 0.8;
        } else if (!p.action && this.phaseT > 0.5) p.act((['sad', 'despair', 'hips'] as const)[p.slot % 3], 4);
        continue;
      }
      // pencetak gol lari ke pojok dekat penonton, rekan mengejar
      const corner = COURT.open ? { x: sgn * (COURT.halfL - 6), z: 6 } : { x: sgn * 9.5, z: 4.3 }; // sisakan ruang untuk kamera selebrasi
      const goal = p === s ? corner : { x: s.pos.x + (p.slot % 2 ? 1.15 : -1.15), z: s.pos.z - 1 - p.slot * 0.25 };
      const d = dist(p.pos, goal);
      if (p.action) { if (d > 2 && p !== s && p.action.name === 'cheer') p.action = null; else {
        // pesawat: terus berlari melingkar selama selebrasi
        if (p === s && p.action.name === 'celPlane') { const a = p.action.t * 2.1; it.mx = Math.cos(a) * sgn * 0.62; it.mz = -Math.sin(a) * 0.62; }
        continue;
      } }
      if (this.phaseT < 2.1 && d > 0.7) {
        it.mx = goal.x - p.pos.x; it.mz = goal.z - p.pos.z; it.sprint = true;
      } else if (p === s) {
        p.facing = 0.15; // menghadap kamera
        const c = { jump: 'celJump', slide: 'celSlide', dance: 'celDance', flip: 'celFlip', robot: 'celRobot', plane: 'celPlane', shimmy: 'celShimmy', sky: 'celSky', flex: 'celFlex', drum: 'celDrum', bow: 'celBow' } as const;
        p.act(c[s.data.celebration], 3.2);
      } else if (this.phaseT > 1) { p.act((['cheer', 'celGroup', 'clap', 'celGroup'] as const)[p.slot % 4], 3); p.facing = angleOf(s.pos.x - p.pos.x, s.pos.z + 1.2 - p.pos.z); }
    }
  }

  finish() {
    if (this.phase === 'finished') return;
    const [a, b] = this.stats.teams;
    this.winner = a.goals === b.goals ? null : a.goals > b.goals ? 0 : 1;
    this.owner = null; this.charge = 0; this.timeScale = 1;
    this.bankCombo(0); this.bankCombo(1);
    this.setPhase('finished');
    // tim pemenang diutamakan saat memilih pemain terbaik
    this.best = this.players.reduce((x, y) => (y.merit + (y.team === this.winner ? 1.5 : 0) > x.merit + (x.team === this.winner ? 1.5 : 0) ? y : x));
    this.emit({ type: 'whistle', kind: 'end' });
    for (const p of this.players) {
      if (this.winner !== null) p.act(p.team === this.winner ? (['cheer', 'celJump', 'celGroup', 'clap'] as const)[p.slot % 4] : (['sad', 'despair', 'hips'] as const)[p.slot % 3], 30);
    }
  }

  dispose() { this.listeners.clear(); this.physics.dispose(); }
}
