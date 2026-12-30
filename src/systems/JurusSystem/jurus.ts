import type { Difficulty } from '@/game/constants';
import { clamp } from '@/game/math';

export type JurusStyle = 'flame' | 'claw' | 'oil' | 'rock' | 'ribbon' | 'water' | 'leaf' | 'ring';
export interface JurusDef {
  name: string;
  tag: string;
  /** warna utama dan pasangan untuk cahaya, jejak, dan kartu */
  colors: [string, string];
  style: JurusStyle;
  /** kemajuan bola 0..1 menuju gawang */
  go: (u: number) => number;
  /** simpangan ke samping (meter), nol di awal dan akhir */
  side: (u: number) => number;
  /** tambahan tinggi (meter), nol di awal dan akhir */
  lift: (u: number) => number;
}
const hump = (u: number) => Math.sin(Math.PI * u), S = Math.sin, P = Math.PI;

/** Satu jurus khas untuk tiap tim. Lintasannya selalu berangkat dari kaki dan berakhir di titik adu. */
export const JURUS: Record<string, JurusDef> = {
  kujang: { name: 'Kujang Seuneu', tag: 'Bilah api yang membelok', colors: ['#ff5a14', '#ffd23f'], style: 'flame', go: (u) => u ** 1.3, side: (u) => 1.7 * hump(u), lift: (u) => 0.8 * hump(u) },
  meong: { name: 'Cakar Peuting', tag: 'Tiga cakaran malam', colors: ['#8b45ff', '#e9d2ff'], style: 'claw', go: (u) => u, side: (u) => 1.3 * hump(u) * S(4 * P * u), lift: (u) => 0.4 * hump(u) },
  cireng: { name: 'Minyak Ngagolak', tag: 'Muter panas, licin ditangkap', colors: ['#ffc21a', '#fff2a8'], style: 'oil', go: (u) => u ** 1.15, side: (u) => 0.75 * hump(u) * S(6 * P * u), lift: (u) => 0.75 * hump(u) * (1 - Math.cos(6 * P * u)) },
  badak: { name: 'Seruduk Beton', tag: 'Lurus, berat, tanah retak', colors: ['#ff3b30', '#d9dce2'], style: 'rock', go: (u) => u ** 2, side: () => 0, lift: (u) => -0.25 * hump(u) },
  layang: { name: 'Langit Pegat', tag: 'Naik tinggi, lalu menukik', colors: ['#2fc0ff', '#ffffff'], style: 'ribbon', go: (u) => u ** 1.2, side: (u) => 0.9 * S(2 * P * u), lift: (u) => 3.6 * hump(u) },
  ombak: { name: 'Pasang Kidul', tag: 'Ngagulung kiri dan kanan', colors: ['#18d5c6', '#d8fff8'], style: 'water', go: (u) => u, side: (u) => 1.5 * S(2 * P * u), lift: (u) => 0.9 * Math.abs(S(3 * P * u)) * hump(u) },
  bambu: { name: 'Awi Ngabeletot', tag: 'Melengkung, lalu melenting', colors: ['#9be22d', '#f4ffb8'], style: 'leaf', go: (u) => (u < 0.55 ? 0.38 * (u / 0.55) : 0.38 + 0.62 * ((u - 0.55) / 0.45) ** 1.4), side: (u) => -2.5 * hump(u), lift: (u) => 0.7 * hump(u) },
  kampung: { name: 'Kentongan Ronda', tag: 'Tung… tung… tung!', colors: ['#ff6fae', '#fff0f7'], style: 'ring', go: (u) => u - 0.05 * S(6 * P * u), side: (u) => 0.35 * hump(u), lift: (u) => 0.55 * Math.abs(S(3 * P * u)) },
};
export const jurusOf = (team: string): JurusDef => JURUS[team] ?? JURUS.kujang;

export type JurusStage = 'aim' | 'strike' | 'fly' | 'clash';
export type Verdict = 'perfect' | 'good' | 'weak';
/** Tengah zona hijau: saat menembak dan saat menepis. */
export const SWEET = { shoot: 0.5, save: 0.8 } as const;
export const HALF = { perfect: 0.09, good: 0.24 } as const;
/** 1 = tepat di tengah zona. `zone` melebarkan atau menyempitkan zona hijau dan kuning. */
export const accuracy = (m: number, center: number, zone = 1) => clamp(1 - Math.abs(m - center) / (0.5 * zone), 0, 1);
export const verdict = (q: number): Verdict => (q >= 1 - HALF.perfect / 0.5 ? 'perfect' : q >= 1 - HALF.good / 0.5 ? 'good' : 'weak');

/** Seberapa sering jurus muncul: pengali pengisian bilah Hawa kedua tim. */
export type JurusRate = 'jarang' | 'sedang' | 'sering';
export const RATE: Record<JurusRate, number> = { jarang: 0.55, sedang: 1, sering: 1.9 };
/** Sulitnya bilah ketepatan; 'ikut' = mengikuti tingkat lawan. */
export type JurusLevel = 'ikut' | 'easy' | 'normal' | 'hard';

interface Tune {
  /** lebar zona hijau dan kuning */
  zone: number;
  /** detik penanda menyapu sekali jalan */
  sweep: number;
  /** ketepatan lawan: paling rendah dan rentangnya */
  foe: [number, number];
  /** bantuan tepisan untuk pengguna */
  mercy: number;
  /** kecepatan bilah lawan terisi */
  heat: number;
}
export const TUNE: Record<Difficulty | 'mate', Tune> = {
  mate: { zone: 1, sweep: 0.85, foe: [0.45, 0.4], mercy: 0, heat: 1 },
  easy: { zone: 1.5, sweep: 1.15, foe: [0.3, 0.4], mercy: 0.25, heat: 0.5 },
  normal: { zone: 1.15, sweep: 0.95, foe: [0.42, 0.42], mercy: 0.1, heat: 0.75 },
  hard: { zone: 0.9, sweep: 0.7, foe: [0.6, 0.35], mercy: 0, heat: 1 },
  legendary: { zone: 0.8, sweep: 0.6, foe: [0.7, 0.3], mercy: 0, heat: 1 },
};
/** Penanda bolak-balik 0..1 saat membidik. */
export const sweep = (t: number, one: number) => 0.5 - 0.5 * Math.cos((Math.PI * Math.max(0, t)) / one);

/** Peluang gol terhadap kiper komputer. */
export function goalChance(q: number, shooting: number, reach: number, d: number) {
  const k = verdict(q) === 'perfect' ? 1 : q;
  return clamp(0.2 + 0.68 * k + (shooting - 0.75) * 0.5 - (reach - 0.86) * 0.9 - Math.max(0, d - 10) * 0.012, 0.08, 0.95);
}
/** Peluang pengguna menepis; `d` = ketepatan tekan, null = tidak menekan. */
export function saveChance(d: number | null, q: number, defense: number, mercy: number) {
  const base = d === null ? 0.1 : { perfect: 0.96, good: 0.64, weak: 0.18 }[verdict(d)];
  return clamp(base - (q - 0.5) * 0.25 + (defense - 0.75) * 0.3 + mercy, 0.04, 0.97);
}
