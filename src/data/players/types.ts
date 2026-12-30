export type Archetype = 'pelari' | 'ngocek' | 'profesor' | 'striker' | 'benteng' | 'biasa';

export const ARCHETYPE_NAME: Record<Archetype, string> = {
  pelari: 'Pelari Kalcer',
  ngocek: 'Tukang Ngocek',
  profesor: 'Profesor',
  striker: 'Staker Habeuk',
  benteng: 'Bek Benteng',
  biasa: 'Biasa Azza',
};

export interface Stats {
  speed: number; acceleration: number; dribbling: number; shooting: number;
  passing: number; strength: number; skill: number; defense: number;
}

export const STAT_LABEL: Record<keyof Stats, string> = {
  speed: 'Speed', acceleration: 'Acceleration', dribbling: 'Dribbling', shooting: 'Shooting',
  passing: 'Passing', strength: 'Strength', skill: 'Skill', defense: 'Defense',
};

export type HairStyle = 'buzz' | 'short' | 'spiky' | 'afro' | 'mohawk' | 'long' | 'dreads' | 'bun' | 'bald' | 'fade' | 'curly' | 'cornrows';
/** potongan atasan, bawahan, kaus kaki, dan sepatu */
export type Top = 'jersey' | 'oversized' | 'hoodie' | 'tank';
export type Bottom = 'shorts' | 'long' | 'joggers';
export type Socks = 'high' | 'low';
export type Shoe = 'boots' | 'sneakers' | 'hightop';
export type Accessory = 'none' | 'cap' | 'beanie' | 'headband' | 'wristband' | 'sleeve';

export interface Look {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  beard: 'none' | 'stubble' | 'goatee' | 'full' | 'mustache';
  /** lebar rahang & panjang hidung membentuk wajah berbeda */
  jaw: number;
  nose: number;
  height: number;
  bulk: number;
  shoes: string;
  accessory: Accessory;
  accessoryColor: string;
  top: Top;
  bottom: Bottom;
  sockStyle: Socks;
  shoeStyle: Shoe;
  /** kosong = ikut warna tim */
  topColor?: string;
  bottomColor?: string;
  sockColor?: string;
}

/** Busana khas tiap tipe, supaya siluetnya dikenali dari kamera laga. */
export const OUTFIT: Record<Archetype, Pick<Look, 'top' | 'bottom' | 'sockStyle' | 'shoeStyle'>> = {
  ngocek: { top: 'oversized', bottom: 'long', sockStyle: 'low', shoeStyle: 'hightop' },
  pelari: { top: 'jersey', bottom: 'shorts', sockStyle: 'high', shoeStyle: 'boots' },
  profesor: { top: 'jersey', bottom: 'joggers', sockStyle: 'low', shoeStyle: 'sneakers' },
  striker: { top: 'tank', bottom: 'shorts', sockStyle: 'high', shoeStyle: 'boots' },
  benteng: { top: 'hoodie', bottom: 'shorts', sockStyle: 'high', shoeStyle: 'boots' },
  biasa: { top: 'jersey', bottom: 'long', sockStyle: 'low', shoeStyle: 'sneakers' },
};

export type Celebration = 'jump' | 'slide' | 'dance' | 'flip' | 'robot'
  | 'plane' | 'shimmy' | 'sky' | 'flex' | 'drum' | 'bow';

/** Selebrasi khas tiap tipe pemain. */
export const CELEBRATION_NAME: Record<Celebration, string> = {
  jump: 'Lompat', slide: 'Seluncur', dance: 'Joget', flip: 'Salto', robot: 'Robot',
  plane: 'Pesawat', shimmy: 'Goyang bahu', sky: 'Tunjuk langit', flex: 'Pamer otot', drum: 'Tabuh dada', bow: 'Hormat',
};

export interface PlayerData {
  id: string;
  name: string;
  number: number;
  type: Archetype;
  stats: Stats;
  look: Look;
  celebration: Celebration;
}

export const overall = (s: Stats) =>
  Math.round(Object.values(s).reduce((a, b) => a + b, 0) / 8);
