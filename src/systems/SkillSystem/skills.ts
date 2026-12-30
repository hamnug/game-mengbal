import { clamp } from '@/game/math';

export type SkillId =
  | 'stepovers' | 'elastico' | 'ballRoll' | 'dragBack' | 'nutmeg' | 'rainbow'
  | 'roulette' | 'heelFlick' | 'aroundWorld' | 'juggling' | 'fakeShot'
  | 'doubleStepovers' | 'reverseElastico' | 'sombrero' | 'heelToHeel';

/** side: +1 = kiri pemain, -1 = kanan. reach: jarak lawan di depan (untuk nutmeg). */
export interface SkillRequest { id: SkillId; side: 1 | -1; reach?: number }

export interface SkillDef {
  name: string;
  points: number;
  dur: number;
  /** tingkat kesulitan 0..1; stat Skill di bawahnya berisiko gagal */
  hard: number;
  /** peluang dasar membuat lawan terdekat salah langkah */
  beat: number;
  /** pengali peluang tekel lawan selama trik (kecil = sulit direbut) */
  guard: number;
  special?: boolean;
  how: string;
  /** posisi bola relatif pemain: f depan, s kiri, y tinggi. u = 0..1 */
  ball(u: number, side: number, reach: number): { f: number; s: number; y: number };
  /** kecepatan lokal: f dikali kecepatan masuk + tambahan, s dalam m/s */
  move(u: number, side: number): { keep: number; add: number; s: number };
  /** total putaran badan (radian) dari awal sampai akhir trik */
  turn?: (side: number) => number;
}

const R = 0.13;
const ease = (u: number) => u * u * (3 - 2 * u);
const seg = (u: number, a: number, b: number) => clamp((u - a) / (b - a), 0, 1);
const arc = (u: number, h: number) => 4 * u * (1 - u) * h;

export const SKILLS: Record<SkillId, SkillDef> = {
  stepovers: {
    name: 'Stepovers', points: 100, dur: 0.6, hard: 0.3, beat: 0.3, guard: 0.5, how: 'Skill + maju',
    ball: () => ({ f: 0.5, s: 0, y: R }), move: (u) => ({ keep: 0.7, add: u > 0.8 ? 2 : 0.6, s: 0 }),
  },
  ballRoll: {
    name: 'Ball Roll', points: 100, dur: 0.45, hard: 0.25, beat: 0.25, guard: 0.45, how: 'Skill tanpa arah',
    ball: (u, d) => ({ f: 0.42, s: d * (0.32 * ease(u) - 0.12 * (1 - u)), y: R }), move: (_u, d) => ({ keep: 0.45, add: 0, s: 3.8 * d }),
  },
  dragBack: {
    name: 'Drag Back', points: 100, dur: 0.5, hard: 0.3, beat: 0.4, guard: 0.4, how: 'Skill + mundur',
    // bola ditarik ke belakang selagi badan berputar 180 derajat
    ball: (u) => ({ f: 0.5 - 0.12 * arc(u, 1), s: 0.1 * arc(u, 1), y: R }), move: (u) => ({ keep: 0, add: u > 0.45 ? 4.2 : 0.4, s: 0 }),
    turn: (d) => Math.PI * d,
  },
  elastico: {
    name: 'Elastico', points: 200, dur: 0.48, hard: 0.6, beat: 0.5, guard: 0.35, how: 'Skill + samping',
    ball: (u, d) => ({ f: 0.48, s: d * (u < 0.4 ? -0.36 * ease(u / 0.4) : -0.36 + 0.72 * ease(seg(u, 0.4, 0.75))), y: R }),
    move: (u, d) => ({ keep: 0.55, add: 0.5, s: d * (u < 0.4 ? -1.5 : 5.2) }),
  },
  nutmeg: {
    name: 'Nutmeg', points: 250, dur: 0.62, hard: 0.55, beat: 0.75, guard: 0.3, special: true, how: 'Skill + maju saat lawan di depan',
    // bola lewat kolong, pemain memutar di sisi lawan
    ball: (u, _d, reach) => ({ f: 0.45 + (u < 0.45 ? ease(u / 0.45) : 1 - ease(seg(u, 0.45, 1))) * (reach + 0.6), s: 0, y: R }),
    move: (u, d) => ({ keep: 0.6, add: 3.2, s: d * (u < 0.4 ? 4.8 : u < 0.8 ? -2.4 : 0) }),
  },
  rainbow: {
    name: 'Rainbow Flick', points: 300, dur: 0.95, hard: 0.72, beat: 0.6, guard: 0.35, special: true, how: 'Modifier + skill + maju',
    ball: (u) => u < 0.3 ? { f: 0.42 - 0.62 * ease(u / 0.3), s: 0, y: R + 0.12 * ease(u / 0.3) }
      : { f: -0.2 + 1.1 * seg(u, 0.3, 1), s: 0, y: R + 0.12 * (1 - seg(u, 0.3, 1)) + arc(seg(u, 0.3, 1), 2.35) },
    move: () => ({ keep: 0.7, add: 1.4, s: 0 }),
  },
  roulette: {
    name: 'Roulette', points: 200, dur: 0.62, hard: 0.55, beat: 0.5, guard: 0.25, how: 'Modifier + skill + samping',
    ball: () => ({ f: 0.4, s: 0, y: R }), move: (_u, d) => ({ keep: 0.65, add: 1, s: 2.2 * d }),
    turn: (d) => Math.PI * 2 * d,
  },
  heelFlick: {
    name: 'Heel Flick', points: 250, dur: 0.7, hard: 0.65, beat: 0.5, guard: 0.4, special: true, how: 'Modifier + skill + mundur',
    ball: (u) => u < 0.32 ? { f: 0.42 - 0.6 * ease(u / 0.32), s: 0.05, y: R }
      : { f: -0.18 + 1.0 * seg(u, 0.32, 1), s: 0.3 * arc(seg(u, 0.32, 1), 1), y: R + arc(seg(u, 0.32, 1), 1.25) },
    move: () => ({ keep: 0.7, add: 1.2, s: 0 }),
  },
  aroundWorld: {
    name: 'Around the World', points: 300, dur: 1.05, hard: 0.7, beat: 0.1, guard: 1.35, special: true, how: 'Modifier + skill tanpa arah',
    ball: (u) => ({ f: 0.48, s: -0.1, y: u < 0.15 ? R + 0.4 * ease(u / 0.15) : u < 0.85 ? 0.53 + arc(seg(u, 0.15, 0.85), 0.75) : 0.53 - 0.4 * ease(seg(u, 0.85, 1)) }),
    move: () => ({ keep: 0, add: 0, s: 0 }),
  },
  juggling: {
    name: 'Juggling', points: 150, dur: 1.3, hard: 0.35, beat: 0, guard: 1.3, how: 'Shield + skill',
    ball: (u) => { const k = (u * 2) % 1, leg = u < 0.5 ? -1 : 1; return { f: 0.5, s: leg * 0.1 * (1 - 2 * k), y: 0.62 + arc(k, 0.62) }; },
    move: () => ({ keep: 0.2, add: 0, s: 0 }),
  },
  fakeShot: {
    name: 'Fake Shot', points: 100, dur: 0.42, hard: 0.3, beat: 0.6, guard: 0.5, how: 'Skill saat menahan shoot',
    ball: (u, d) => ({ f: 0.45, s: d * 0.12 * u, y: R }), move: (u) => ({ keep: u < 0.5 ? 0.3 : 0.5, add: u < 0.5 ? 0 : 3, s: 0 }),
    turn: (d) => 0.75 * d,
  },
  doubleStepovers: {
    name: 'Double Stepovers', points: 150, dur: 0.86, hard: 0.42, beat: 0.42, guard: 0.45, how: 'Sprint + skill + maju',
    ball: () => ({ f: 0.5, s: 0, y: R }), move: (u) => ({ keep: 0.75, add: u > 0.85 ? 2.4 : 0.4, s: 0 }),
  },
  reverseElastico: {
    name: 'Reverse Elastico', points: 250, dur: 0.5, hard: 0.68, beat: 0.55, guard: 0.35, how: 'Shield + skill + samping',
    ball: (u, d) => ({ f: 0.46, s: d * (u < 0.42 ? 0.14 - 0.4 * ease(u / 0.42) : -0.26 + 0.66 * ease(seg(u, 0.42, 0.78))), y: R }),
    move: (u, d) => ({ keep: 0.5, add: 0.6, s: d * (u < 0.42 ? -1.2 : 5) }),
  },
  sombrero: {
    name: 'Sombrero Flick', points: 300, dur: 1, hard: 0.74, beat: 0.65, guard: 0.4, special: true, how: 'Shield + skill + maju',
    // bola lewat satu sisi, pemain memutar lewat sisi lain
    ball: (u, d) => u < 0.15 ? { f: 0.46 - 0.08 * ease(u / 0.15), s: 0, y: R }
      : u < 0.28 ? { f: 0.38 + 0.04 * seg(u, 0.15, 0.28), s: 0, y: R + 0.37 * ease(seg(u, 0.15, 0.28)) }
      : { f: 0.42 + 0.08 * seg(u, 0.28, 1) + arc(seg(u, 0.28, 1), 0.5), s: -d * arc(seg(u, 0.28, 1), 0.45), y: 0.5 - 0.37 * seg(u, 0.28, 1) + arc(seg(u, 0.28, 1), 2) },
    move: (u, d) => ({ keep: u < 0.28 ? 0.35 : 0.7, add: u < 0.28 ? 0 : 2.2, s: u < 0.28 ? 0 : d * (u < 0.62 ? 2.6 : -2) }),
  },
  heelToHeel: {
    name: 'Heel-to-Heel', points: 250, dur: 0.62, hard: 0.62, beat: 0.5, guard: 0.4, how: 'Shield + skill + mundur',
    ball: (u) => u < 0.2 ? { f: 0.44 - 0.1 * ease(u / 0.2), s: 0, y: R } : u < 0.42 ? { f: 0.34 - 0.46 * ease(seg(u, 0.2, 0.42)), s: 0, y: R }
      : { f: -0.12 + 0.64 * ease(seg(u, 0.42, 0.9)), s: 0.05 * arc(seg(u, 0.42, 0.9), 1), y: R + arc(seg(u, 0.42, 0.9), 0.14) },
    move: (u) => ({ keep: 0.75, add: u > 0.4 ? 2.6 : 0.6, s: 0 }),
  },
};
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const isSkill = (n: string | undefined): n is SkillId => !!n && n in SKILLS;

export type SkillHeading = 'none' | 'forward' | 'back' | 'side';

/** Peta input ke trik; dipakai semua perangkat. */
export function chooseSkill(h: SkillHeading, mod: boolean, shield: boolean, charging: boolean, foeAhead: boolean, sprint = false): SkillId {
  if (charging) return 'fakeShot';
  if (shield && !mod) return h === 'forward' ? 'sombrero' : h === 'side' ? 'reverseElastico' : h === 'back' ? 'heelToHeel' : 'juggling';
  if (mod) return h === 'forward' ? 'rainbow' : h === 'side' ? 'roulette' : h === 'back' ? 'heelFlick' : 'aroundWorld';
  return h === 'forward' ? (foeAhead ? 'nutmeg' : sprint ? 'doubleStepovers' : 'stepovers') : h === 'side' ? 'elastico' : h === 'back' ? 'dragBack' : 'ballRoll';
}
