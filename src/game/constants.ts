/** Ukuran lapangan (meter). Tim 0 menyerang ke +X, tim 1 ke -X. */
export interface Court {
  halfL: number; halfW: number; goalHalfW: number; goalH: number; goalDepth: number; boardH: number; fenceH: number;
  /** tanpa dinding: bola bisa keluar */
  open: boolean;
  /** tanah kosong di luar garis */
  run: number;
}
/** Lapangan kandang berdinding, 3 atau 4 pemain. */
export const CAGE: Readonly<Court> = {
  halfL: 15,
  halfW: 9,
  goalHalfW: 2,
  goalH: 2.2,
  goalDepth: 1.3,
  boardH: 1.3,
  fenceH: 5,
  open: false,
  run: 0,
};
/** Lapangan tarkam terbuka, 6 pemain. */
export const LAPANG: Readonly<Court> = { halfL: 25, halfW: 15.5, goalHalfW: 2.5, goalH: 2.35, goalDepth: 1.5, boardH: 0, fenceH: 0, open: true, run: 5 };
/** Lapangan laga yang sedang berjalan; diisi MatchEngine saat dibuat. */
export const COURT: Court = { ...CAGE };
export const setCourt = (c: Readonly<Court>) => { Object.assign(COURT, c); };

export const BALL_R = 0.13;
export const PLAYER_R = 0.32;
export const DT = 1 / 60;
export const GRAVITY = 14;
export const ROLL_DRAG = 0.5;

export type TeamIdx = 0 | 1;
export const attackSign = (t: TeamIdx) => (t === 0 ? 1 : -1);

export type Difficulty = 'easy' | 'normal' | 'hard' | 'legendary';
export interface DifficultyParams {
  /** interval berpikir (detik) */
  think: number;
  speed: number;
  tackle: number;
  shotError: number;
  keeperReact: number;
  keeperReach: number;
  /** kecenderungan mencoba trik tiap kali berpikir */
  flair: number;
  // Bantuan untuk pengguna; Hard dan Legendary memakai NO_HELP.
  /** pengali lari pemain pengguna saat membawa bola */
  carry: number;
  /** detik kebal tekel setelah menerima bola */
  guard: number;
  /** 0..1: operan memilih rekan bebas, mencari celah, dan lebih sulit dipotong */
  passHelp: number;
  /** detik sebelum lawan bereaksi terhadap operan pengguna */
  react: number;
}
const NO_HELP = { carry: 0.9, guard: 0.35, passHelp: 0, react: 0 };
export const DIFFICULTY: Record<Difficulty | 'mate', DifficultyParams> = {
  /** rekan setim pengguna, tidak ikut berubah saat tingkat lawan disetel */
  mate: { think: 0.32, speed: 0.94, tackle: 0.36, shotError: 1.05, keeperReact: 0.2, keeperReach: 0.86, flair: 0.14, ...NO_HELP },
  easy: { think: 0.5, speed: 0.84, tackle: 0.18, shotError: 1.5, keeperReact: 0.3, keeperReach: 0.7, flair: 0.1, carry: 1, guard: 1, passHelp: 1, react: 0.4 },
  normal: { think: 0.4, speed: 0.9, tackle: 0.24, shotError: 1.25, keeperReact: 0.2, keeperReach: 0.86, flair: 0.14, carry: 0.97, guard: 0.8, passHelp: 0.8, react: 0.25 },
  hard: { think: 0.2, speed: 1.0, tackle: 0.55, shotError: 0.75, keeperReact: 0.13, keeperReach: 0.98, flair: 0.13, ...NO_HELP },
  legendary: { think: 0.12, speed: 1.06, tackle: 0.75, shotError: 0.6, keeperReact: 0.07, keeperReach: 1.1, flair: 0.1, ...NO_HELP },
};
