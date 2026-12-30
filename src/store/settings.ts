import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Celebration, Look } from '@/data/players/types';
import type { StadiumId } from '@/data/stadiums';
import type { Difficulty } from '@/game/constants';
import type { JurusLevel, JurusRate } from '@/systems/JurusSystem/jurus';

export type Action =
  | 'up' | 'down' | 'left' | 'right' | 'sprint' | 'shoot' | 'pass' | 'through' | 'lob'
  | 'switch' | 'shield' | 'tackle' | 'skill' | 'jurus' | 'modifier' | 'pause';

export const ACTION_LABEL: Record<Action, string> = {
  up: 'Gerak atas', down: 'Gerak bawah', left: 'Gerak kiri', right: 'Gerak kanan', sprint: 'Sprint',
  shoot: 'Shooting (tahan = keras)', pass: 'Short pass', through: 'Through pass', lob: 'Lob pass',
  switch: 'Ganti pemain', shield: 'Shield ball', tackle: 'Tackle (+ sprint = sliding)',
  skill: 'Skill move', jurus: 'Jurus (bilah Hawa penuh)', modifier: 'Modifier (trik spesial, finesse, chip)', pause: 'Pause',
};
export const DEFAULT_KEYS: Record<Action, string> = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', shoot: 'Space',
  pass: 'KeyJ', through: 'KeyK', lob: 'KeyL', switch: 'KeyQ', shield: 'KeyC', tackle: 'KeyF',
  skill: 'KeyE', jurus: 'KeyG', modifier: 'KeyR', pause: 'Escape',
};
/** Indeks tombol "standard gamepad". Arah memakai left stick / d-pad. */
export const DEFAULT_PAD: Partial<Record<Action, number>> = {
  pass: 0, shoot: 1, tackle: 2, through: 3, lob: 4, switch: 5, shield: 6, sprint: 7, jurus: 8, pause: 9, skill: 10, modifier: 11,
};
export const PAD_NAME = ['A / Cross', 'B / Circle', 'X / Square', 'Y / Triangle', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'Select', 'Start', 'L3', 'R3', 'D-pad atas', 'D-pad bawah', 'D-pad kiri', 'D-pad kanan'];

export type Custom = Partial<Look> & { number?: number; celebration?: Celebration };
export type Graphics = 'low' | 'medium' | 'high';

export interface Settings {
  graphics: Graphics;
  fps: 30 | 60;
  scanlines: boolean;
  /** guncangan kamera */
  shake: boolean;
  /** getaran gamepad dan HP */
  rumble: boolean;
  master: number; sfx: number; music: number; crowd: number;
  /** 0 = dekat, 1 = jauh */
  cameraZoom: number;
  cameraSens: number;
  autoSwitch: boolean;
  /** tendangan jurus sinematik untuk kedua tim */
  jurus: boolean;
  jurusRate: JurusRate;
  jurusLevel: JurusLevel;
  touch: 'auto' | 'on' | 'off';
  btnSize: number;
  btnOpacity: number;
  joySens: number;
  joyX: number;
  joyY: number;
  keys: Record<Action, string>;
  pad: Partial<Record<Action, number>>;
  /** urutan pemain per tim */
  lineups: Record<string, string[]>;
  favTeam: string;
  /** tingkat lawan untuk Langsung Maen */
  quickLevel: Difficulty;
  stadium: StadiumId;
  /** ubahan tampilan per pemain */
  looks: Record<string, Custom>;
}
const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export const DEFAULTS: Settings = {
  graphics: mobile ? 'medium' : 'high', fps: 60, scanlines: false, shake: true, rumble: true,
  master: 0.8, sfx: 0.9, music: 0.5, crowd: 0.7,
  cameraZoom: mobile ? 0.3 : 0.5, cameraSens: 0.5, autoSwitch: true, jurus: true, jurusRate: 'sedang', jurusLevel: 'ikut',
  touch: 'auto', btnSize: 1, btnOpacity: 0.75, joySens: 1, joyX: 0, joyY: 0,
  keys: DEFAULT_KEYS, pad: DEFAULT_PAD, lineups: {}, favTeam: 'kujang', quickLevel: 'easy', stadium: 'lapang', looks: {},
};

export const useSettings = create<Settings & { set: (p: Partial<Settings>) => void }>()(
  persist((set) => ({ ...DEFAULTS, set: (p) => set(p) }), {
    name: 'mengbal-settings', version: 2,
    // gaya tarkam menjadi tampilan awal; pilihan lain pengguna dipertahankan
    migrate: (old, v) => (v < 2 ? { ...(old as Settings), stadium: 'lapang', scanlines: false } : old) as Settings,
    // setelan lama belum punya aksi baru: gabungkan per tombol, bukan timpa seluruhnya
    merge: (old, now) => {
      const o = (old ?? {}) as Partial<Settings>;
      const keys = { ...now.keys, ...o.keys };
      // aksi baru jangan merebut tombol yang sudah dipilih pengguna
      if (o.keys && !o.keys.jurus) keys.jurus = ['KeyG', 'KeyH', 'KeyV', 'KeyB', 'KeyN'].find((c) => !Object.values(o.keys!).includes(c)) ?? 'KeyG';
      return { ...now, ...o, keys, pad: { ...now.pad, ...o.pad } };
    },
  }));

export const isTouchDevice = mobile;
