import { OUTFIT, type Archetype, type Celebration, type Look, type PlayerData, type Stats } from '../players/types';

export type JerseyPattern = 'stripes' | 'sash' | 'hoops' | 'halves' | 'claw' | 'blocks';

export interface TeamData {
  id: string;
  name: string;
  abbr: string;
  motto: string;
  colors: { primary: string; secondary: string; accent: string; shorts: string; socks: string };
  pattern: JerseyPattern;
  /** path SVG (viewBox 0 0 64 64) untuk logo */
  logo: string;
  players: PlayerData[];
}

const st = (speed: number, acceleration: number, dribbling: number, shooting: number,
  passing: number, strength: number, skill: number, defense: number): Stats =>
  ({ speed, acceleration, dribbling, shooting, passing, strength, skill, defense });

const look = (type: Archetype, l: Partial<Look>): Look => ({
  ...OUTFIT[type],
  skin: '#9a6a45', hair: 'short', hairColor: '#15100d', beard: 'none', jaw: 1, nose: 1,
  height: 1, bulk: 1, shoes: '#e8e8e8', accessory: 'none', accessoryColor: '#111111', ...l,
});

const p = (id: string, name: string, number: number, type: Archetype, stats: Stats,
  l: Partial<Look>, celebration: Celebration): PlayerData =>
  ({ id, name, number, type, stats, look: look(type, l), celebration });

/** Urutan pemain = susunan utama. Indeks 0 adalah kiper terbang. */
export const TEAMS: TeamData[] = [
  {
    id: 'kujang', name: 'Kujang Kidul', abbr: 'KJG', motto: 'Seukeut tapi someah',
    colors: { primary: '#17171b', secondary: '#ff5a14', accent: '#f4f1ea', shorts: '#17171b', socks: '#ff5a14' },
    pattern: 'sash',
    logo: 'M40 6C26 10 18 22 22 32c2 5 7 7 6 13l-4 13 8-2 5-12c2-6-3-9-3-14 0-8 6-13 6-24z',
    players: [
      p('kj1', 'Cecep Beton', 1, 'benteng', st(62, 60, 58, 55, 66, 90, 45, 89),
        { skin: '#7d5233', hair: 'buzz', beard: 'full', jaw: 1.14, height: 1.05, bulk: 1.16, shoes: '#ff5a14' }, 'drum'),
      p('kj2', 'Ujang Ngebut', 7, 'pelari', st(93, 91, 80, 72, 68, 58, 74, 48),
        { skin: '#a87349', hair: 'mohawk', hairColor: '#e8a33a', jaw: 0.92, height: 0.97, bulk: 0.92, shoes: '#c8ff2e' }, 'slide'),
      p('kj3', 'Asep Koclak', 10, 'ngocek', st(80, 85, 93, 78, 80, 55, 94, 45),
        { skin: '#8d5f3c', hair: 'dreads', beard: 'goatee', jaw: 0.97, accessory: 'headband', accessoryColor: '#ff5a14', shoes: '#f4f1ea' }, 'shimmy'),
      p('kj4', 'Dadang Habeuk', 9, 'striker', st(76, 72, 74, 93, 64, 82, 66, 50),
        { skin: '#b98256', hair: 'short', beard: 'mustache', jaw: 1.08, nose: 1.25, height: 1.03, bulk: 1.08, shoes: '#d8262c' }, 'jump'),
      p('kj5', 'Entis Pager', 4, 'benteng', st(66, 64, 60, 56, 66, 84, 48, 85),
        { skin: '#8d5f3c', hair: 'fade', beard: 'stubble', jaw: 1.08, height: 1.04, bulk: 1.1, shoes: '#f4f1ea' }, 'drum'),
      p('kj6', 'Jaka Tukang', 5, 'biasa', st(74, 73, 70, 68, 74, 74, 66, 76),
        { skin: '#a87349', hair: 'curly', jaw: 1, height: 1, bulk: 1, shoes: '#17171b' }, 'bow'),
    ],
  },
  {
    id: 'meong', name: 'Meong Garong', abbr: 'MEO', motto: 'Datang, garong, mulang',
    colors: { primary: '#f1eee6', secondary: '#6a2fd0', accent: '#17171b', shorts: '#6a2fd0', socks: '#f1eee6' },
    pattern: 'claw',
    logo: 'M10 8l12 10h20L54 8v26c0 13-10 22-22 22S10 47 10 34zM22 32a4 4 0 108 0 4 4 0 10-8 0zm12 0a4 4 0 108 0 4 4 0 10-8 0zM28 44h8l-4 4z',
    players: [
      p('mg1', 'Engkus Tameng', 1, 'benteng', st(64, 62, 56, 58, 62, 88, 44, 90),
        { skin: '#c08a5e', hair: 'bald', beard: 'mustache', jaw: 1.16, nose: 1.15, height: 1.04, bulk: 1.18, shoes: '#6a2fd0' }, 'dance'),
      p('mg2', 'Jajang Kilat', 11, 'pelari', st(92, 93, 78, 70, 70, 56, 72, 50),
        { skin: '#75492c', hair: 'afro', jaw: 0.95, height: 1.0, bulk: 0.94, shoes: '#ffcf2e' }, 'plane'),
      p('mg3', 'Prof. Tatang', 8, 'profesor', st(70, 72, 82, 74, 94, 60, 80, 64),
        { skin: '#b57c50', hair: 'bun', hairColor: '#2a1a12', beard: 'stubble', jaw: 0.94, nose: 1.1, shoes: '#17171b', accessory: 'wristband', accessoryColor: '#6a2fd0' }, 'sky'),
      p('mg4', 'Oleh Gledek', 9, 'striker', st(78, 74, 70, 92, 62, 84, 60, 52),
        { skin: '#8d5f3c', hair: 'spiky', hairColor: '#d9d2c2', beard: 'goatee', jaw: 1.1, height: 1.04, bulk: 1.1, shoes: '#ff3b6b' }, 'flex'),
      p('mg5', 'Dudung Gembok', 4, 'benteng', st(64, 62, 58, 54, 66, 86, 46, 86),
        { skin: '#8d5f3c', hair: 'buzz', beard: 'full', jaw: 1.12, height: 1.05, bulk: 1.14, shoes: '#f1eee6' }, 'drum'),
      p('mg6', 'Kiki Becak', 6, 'biasa', st(75, 74, 72, 68, 75, 70, 68, 74),
        { skin: '#c08a5e', hair: 'cornrows', jaw: 0.97, height: 0.99, bulk: 0.98, shoes: '#ff5a14' }, 'bow'),
    ],
  },
  {
    id: 'cireng', name: 'Cireng United', abbr: 'CRG', motto: 'Garing di luar, liat di jero',
    colors: { primary: '#0f7a4a', secondary: '#f5d33c', accent: '#ffffff', shorts: '#0b3d28', socks: '#f5d33c' },
    pattern: 'hoops',
    logo: 'M32 6a26 26 0 100 52 26 26 0 000-52zm0 8a18 18 0 0117 12l-34 6a18 18 0 0117-18zm-16 26l33-6a18 18 0 01-33 6z',
    players: [
      p('cr1', 'Mang Odoy', 1, 'biasa', st(72, 72, 72, 72, 74, 76, 70, 78),
        { skin: '#9a6a45', hair: 'long', beard: 'goatee', jaw: 1.02, height: 1.02, bulk: 1.06, shoes: '#ffffff', accessory: 'cap', accessoryColor: '#f5d33c' }, 'bow'),
      p('cr2', 'Neng Lilis', 10, 'ngocek', st(84, 88, 92, 76, 80, 50, 92, 48),
        { skin: '#c99468', hair: 'bun', jaw: 0.84, nose: 0.8, height: 0.95, bulk: 0.86, shoes: '#ff3b6b', accessory: 'headband', accessoryColor: '#f5d33c' }, 'dance'),
      p('cr3', 'Kang Maman', 6, 'profesor', st(68, 70, 80, 76, 93, 64, 78, 68),
        { skin: '#a87349', hair: 'short', hairColor: '#6d6a66', beard: 'full', jaw: 1, nose: 1.2, shoes: '#17171b' }, 'sky'),
      p('cr4', 'Iwan Lumpat', 7, 'pelari', st(91, 90, 76, 74, 66, 60, 70, 50),
        { skin: '#75492c', hair: 'buzz', jaw: 0.94, height: 1.01, bulk: 0.92, shoes: '#ff5a14', accessory: 'sleeve', accessoryColor: '#ffffff' }, 'slide'),
      p('cr5', 'Opik Wajan', 4, 'benteng', st(65, 63, 60, 58, 68, 84, 50, 84),
        { skin: '#8d5f3c', hair: 'short', beard: 'mustache', jaw: 1.1, height: 1.02, bulk: 1.16, shoes: '#ffffff' }, 'jump'),
      p('cr6', 'Teh Imas', 5, 'biasa', st(77, 78, 74, 66, 78, 60, 74, 75),
        { skin: '#b57c50', hair: 'long', hairColor: '#2a1a12', jaw: 0.86, nose: 0.86, height: 0.95, bulk: 0.88, shoes: '#ffcf2e' }, 'dance'),
    ],
  },
  {
    id: 'badak', name: 'Badak Beton', abbr: 'BDK', motto: 'Maju teu eureun',
    colors: { primary: '#b3202a', secondary: '#c9ccd1', accent: '#111111', shorts: '#2b2d33', socks: '#b3202a' },
    pattern: 'blocks',
    logo: 'M6 40c0-14 12-22 26-22 6 0 10 2 13 5l5-15 5 22c2 4 3 8 3 13-4 4-10 5-16 4-3 5-9 9-18 9-11 0-18-7-18-16zm33-8a3 3 0 106 0 3 3 0 10-6 0z',
    players: [
      p('bb1', 'Bah Karna', 1, 'benteng', st(58, 56, 56, 64, 64, 95, 42, 92),
        { skin: '#75492c', hair: 'bald', beard: 'full', jaw: 1.18, nose: 1.2, height: 1.06, bulk: 1.22, shoes: '#c9ccd1' }, 'jump'),
      p('bb2', 'Yayan Dugem', 5, 'biasa', st(76, 75, 75, 76, 74, 74, 76, 70),
        { skin: '#b57c50', hair: 'spiky', hairColor: '#2e6bd6', jaw: 0.98, shoes: '#c8ff2e', accessory: 'wristband', accessoryColor: '#c9ccd1' }, 'bow'),
      p('bb3', 'Ade Meriam', 9, 'striker', st(74, 70, 72, 95, 60, 88, 58, 54),
        { skin: '#8d5f3c', hair: 'mohawk', beard: 'stubble', jaw: 1.12, height: 1.05, bulk: 1.14, shoes: '#ffcf2e' }, 'flex'),
      p('bb4', 'Wawan Ucing', 11, 'ngocek', st(82, 86, 90, 74, 76, 58, 90, 46),
        { skin: '#a87349', hair: 'dreads', hairColor: '#4a2a16', jaw: 0.93, height: 0.98, bulk: 0.94, shoes: '#ffffff', accessory: 'beanie', accessoryColor: '#b3202a' }, 'shimmy'),
      p('bb5', 'Kardi Molen', 4, 'benteng', st(60, 58, 56, 60, 62, 92, 44, 88),
        { skin: '#9a6a45', hair: 'fade', beard: 'goatee', jaw: 1.14, height: 1.06, bulk: 1.18, shoes: '#111111' }, 'flex'),
      p('bb6', 'Ujang Semen', 8, 'biasa', st(72, 71, 72, 72, 75, 78, 68, 75),
        { skin: '#75492c', hair: 'curly', jaw: 1.02, height: 1, bulk: 1.06, shoes: '#c9ccd1' }, 'bow'),
    ],
  },
  {
    id: 'layang', name: 'Layangan Pegat', abbr: 'LYG', motto: 'Lepas, teu bisa dicekel',
    colors: { primary: '#38b6e8', secondary: '#ffffff', accent: '#10223f', shorts: '#10223f', socks: '#38b6e8' },
    pattern: 'halves',
    logo: 'M32 4l20 24-20 24-20-24zM32 4v48M12 28h40M32 52c-6 3 4 5-2 9h5c5-5-4-6 2-9z',
    players: [
      p('ly1', 'Aa Gugun', 1, 'benteng', st(66, 64, 60, 56, 70, 84, 52, 87),
        { skin: '#a87349', hair: 'short', hairColor: '#4a2a16', beard: 'stubble', jaw: 1.08, height: 1.06, bulk: 1.08, shoes: '#ffffff', accessory: 'cap', accessoryColor: '#10223f' }, 'drum'),
      p('ly2', 'Neng Rani', 7, 'pelari', st(95, 94, 79, 70, 72, 48, 78, 46),
        { skin: '#c08a5e', hair: 'long', jaw: 0.83, nose: 0.82, height: 0.95, bulk: 0.85, shoes: '#ffcf2e' }, 'flip'),
      p('ly3', 'Deden Angin', 11, 'ngocek', st(86, 88, 91, 74, 76, 50, 91, 44),
        { skin: '#75492c', hair: 'mohawk', hairColor: '#38b6e8', jaw: 0.94, height: 0.99, bulk: 0.9, shoes: '#ff5a14' }, 'shimmy'),
      p('ly4', 'Kang Usep', 8, 'profesor', st(74, 73, 80, 78, 91, 62, 77, 66),
        { skin: '#9a6a45', hair: 'spiky', beard: 'goatee', jaw: 1.02, nose: 1.12, shoes: '#38b6e8', accessory: 'wristband', accessoryColor: '#ffffff' }, 'jump'),
      p('ly5', 'Mang Benang', 4, 'benteng', st(68, 66, 62, 58, 70, 78, 54, 84),
        { skin: '#8d5f3c', hair: 'bald', beard: 'goatee', jaw: 1.05, height: 1.05, bulk: 1.02, shoes: '#10223f' }, 'jump'),
      p('ly6', 'Epul Gelas', 6, 'biasa', st(80, 79, 74, 70, 75, 62, 72, 72),
        { skin: '#b98256', hair: 'fade', jaw: 0.96, height: 0.98, bulk: 0.93, shoes: '#ff3b6b' }, 'bow'),
    ],
  },
  {
    id: 'ombak', name: 'Ombak Kidul', abbr: 'OMB', motto: 'Datang ngagulung',
    colors: { primary: '#0e8f8a', secondary: '#ff8a5c', accent: '#fff3dc', shorts: '#fff3dc', socks: '#0e8f8a' },
    pattern: 'stripes',
    logo: 'M4 40c8 0 10-22 26-22 12 0 18 9 16 17-2-5-8-7-12-3-5 5 0 14 10 14h16v10H4z',
    players: [
      p('om1', 'Bang Togar', 1, 'benteng', st(60, 60, 58, 62, 64, 92, 48, 88),
        { skin: '#5f3b22', hair: 'buzz', beard: 'full', jaw: 1.15, nose: 1.2, height: 1.07, bulk: 1.18, shoes: '#fff3dc', accessory: 'headband', accessoryColor: '#ff8a5c' }, 'dance'),
      p('om2', 'Made Selancar', 10, 'ngocek', st(83, 85, 92, 77, 79, 56, 93, 45),
        { skin: '#7d5233', hair: 'long', hairColor: '#c9a15a', beard: 'stubble', jaw: 0.98, height: 1.01, bulk: 0.96, shoes: '#ff8a5c' }, 'robot'),
      p('om3', 'Rizal Karang', 9, 'striker', st(77, 74, 73, 94, 62, 85, 62, 50),
        { skin: '#75492c', hair: 'dreads', beard: 'goatee', jaw: 1.09, height: 1.04, bulk: 1.12, shoes: '#17171b' }, 'flex'),
      p('om4', 'Sari Laut', 14, 'biasa', st(80, 80, 78, 74, 80, 62, 78, 70),
        { skin: '#a87349', hair: 'bun', hairColor: '#2a1a12', jaw: 0.86, nose: 0.85, height: 0.96, bulk: 0.88, shoes: '#c8ff2e' }, 'bow'),
      p('om5', 'Bang Jangkar', 4, 'benteng', st(62, 60, 58, 60, 66, 90, 48, 86),
        { skin: '#75492c', hair: 'bald', beard: 'stubble', jaw: 1.13, height: 1.05, bulk: 1.15, shoes: '#ff8a5c' }, 'drum'),
      p('om6', 'Yusuf Perahu', 6, 'biasa', st(76, 75, 74, 72, 77, 70, 70, 74),
        { skin: '#8d5f3c', hair: 'curly', hairColor: '#4a2a16', jaw: 1, height: 1.01, bulk: 1, shoes: '#ffffff' }, 'bow'),
    ],
  },
  {
    id: 'bambu', name: 'Awi Gede', abbr: 'AWI', motto: 'Lentur moal potong',
    colors: { primary: '#d9c24a', secondary: '#27452b', accent: '#17171b', shorts: '#27452b', socks: '#d9c24a' },
    pattern: 'stripes',
    logo: 'M22 4h8v14h-8zM22 21h8v16h-8zM22 40h8v20h-8zM36 10h8v18h-8zM36 31h8v14h-8zM36 48h8v12h-8zM44 14c6-6 12-6 16-4-4 6-9 8-16 8zM22 26C16 20 10 20 5 22c4 6 10 8 17 8z',
    players: [
      p('aw1', 'Abah Sarkim', 1, 'benteng', st(56, 55, 62, 66, 76, 86, 58, 91),
        { skin: '#8d5f3c', hair: 'short', hairColor: '#cfcac0', beard: 'full', jaw: 1.06, nose: 1.25, height: 1.0, bulk: 1.1, shoes: '#17171b' }, 'drum'),
      p('aw2', 'Encep Hutan', 6, 'biasa', st(78, 78, 76, 76, 76, 78, 74, 76),
        { skin: '#9a6a45', hair: 'afro', hairColor: '#3a2415', beard: 'mustache', jaw: 1.03, shoes: '#ffffff' }, 'slide'),
      p('aw3', 'Prof. Euis', 8, 'profesor', st(72, 74, 84, 73, 95, 54, 83, 62),
        { skin: '#c99468', hair: 'bun', hairColor: '#15100d', jaw: 0.85, nose: 0.88, height: 0.94, bulk: 0.86, shoes: '#ff5a14', accessory: 'sleeve', accessoryColor: '#27452b' }, 'robot'),
      p('aw4', 'Otong Suling', 7, 'pelari', st(90, 91, 77, 75, 70, 62, 73, 51),
        { skin: '#75492c', hair: 'spiky', hairColor: '#d9c24a', jaw: 0.95, height: 1.02, bulk: 0.93, shoes: '#35e0c8' }, 'flip'),
      p('aw5', 'Mang Congkok', 4, 'benteng', st(64, 63, 60, 56, 70, 85, 52, 87),
        { skin: '#a87349', hair: 'buzz', beard: 'mustache', jaw: 1.09, height: 1.04, bulk: 1.12, shoes: '#d9c24a' }, 'drum'),
      p('aw6', 'Ceu Nining', 5, 'biasa', st(76, 77, 74, 68, 79, 60, 74, 74),
        { skin: '#b57c50', hair: 'bun', jaw: 0.87, nose: 0.86, height: 0.95, bulk: 0.88, shoes: '#ffffff' }, 'dance'),
    ],
  },
  {
    id: 'kampung', name: 'Karang Taruna', abbr: 'KTR', motto: 'Iuran telat, gol lancar',
    colors: { primary: '#ef7fa8', secondary: '#23306b', accent: '#ffffff', shorts: '#23306b', socks: '#ffffff' },
    pattern: 'blocks',
    logo: 'M32 6l26 22h-7v28H37V40H27v16H13V28H6z',
    players: [
      p('kt1', 'Pa RT Dedi', 1, 'biasa', st(64, 64, 68, 72, 78, 84, 62, 84),
        { skin: '#b57c50', hair: 'bald', beard: 'mustache', jaw: 1.12, nose: 1.2, height: 0.99, bulk: 1.2, shoes: '#23306b' }, 'dance'),
      p('kt2', 'Ipul Knalpot', 9, 'striker', st(81, 76, 72, 93, 60, 80, 64, 48),
        { skin: '#8d5f3c', hair: 'mohawk', hairColor: '#ef7fa8', beard: 'stubble', jaw: 1.05, height: 1.02, bulk: 1.05, shoes: '#ffcf2e' }, 'flex'),
      p('kt3', 'Bagja Bakso', 10, 'ngocek', st(79, 84, 91, 80, 78, 60, 92, 47),
        { skin: '#c08a5e', hair: 'spiky', jaw: 0.99, height: 0.96, bulk: 1.0, shoes: '#ef7fa8', accessory: 'cap', accessoryColor: '#23306b' }, 'shimmy'),
      p('kt4', 'Teh Yuyun', 5, 'benteng', st(76, 76, 70, 64, 74, 76, 68, 86),
        { skin: '#a87349', hair: 'long', hairColor: '#2a1a12', jaw: 0.88, nose: 0.9, height: 0.98, bulk: 0.92, shoes: '#ffffff', accessory: 'headband', accessoryColor: '#ffffff' }, 'drum'),
      p('kt5', 'Hansip Oman', 4, 'benteng', st(62, 61, 58, 58, 66, 88, 46, 87),
        { skin: '#8d5f3c', hair: 'short', beard: 'mustache', jaw: 1.12, height: 1.03, bulk: 1.14, shoes: '#17171b' }, 'jump'),
      p('kt6', 'Agus Kasidah', 7, 'biasa', st(77, 76, 74, 72, 76, 66, 70, 73),
        { skin: '#c08a5e', hair: 'fade', jaw: 0.98, height: 0.99, bulk: 0.96, shoes: '#35e0c8' }, 'bow'),
    ],
  },
];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Warna rata-rata kaus yang terbaca dari jauh. */
const kitTone = (t: TeamData) => { const a = rgb(t.colors.primary), b = rgb(t.colors.secondary); return a.map((v, i) => v * 0.65 + b[i] * 0.35); };
export const kitGap = (a: TeamData, b: TeamData) => { const x = kitTone(a), y = kitTone(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
/** Kostum tandang bila warna kedua tim terlalu mirip. */
export function awayKit(home: TeamData, away: TeamData): TeamData {
  if (kitGap(home, away) >= 95) return away;
  const { primary, secondary } = away.colors, mark = Math.max(...rgb(primary)) > 90 && Math.min(...rgb(primary)) < 200 ? primary : secondary;
  const kit = (base: string, ink: string): TeamData => ({ ...away, colors: { primary: base, secondary: mark, accent: ink, shorts: base, socks: mark } });
  const light = kit('#f4f1ea', '#17171b'), dark = kit('#1b1c22', '#f4f1ea');
  return kitGap(home, light) > kitGap(home, dark) ? light : dark;
}

export const teamById = (id: string) => TEAMS.find((t) => t.id === id) ?? TEAMS[0];
