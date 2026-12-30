/** Geseran tombol pada pad virtual; 'tap' = tanpa geseran. */
export type Swipe = 'tap' | 'up' | 'down' | 'side';

/** Snapshot input satu tick. Keyboard, gamepad, dan touchscreen semuanya berakhir di sini. */
export interface HumanInput {
  mx: number; mz: number;
  sprint: boolean;
  shield: boolean;
  modifier: boolean;
  shootHeld: boolean;
  shoot: boolean; // dilepas pada tick ini
  pass: boolean;
  through: boolean;
  lob: boolean;
  tackle: boolean;
  /** keluarkan jurus; selama adegan: tekan tepat waktu */
  jurus: boolean;
  /** tekel dari pad virtual: sliding dipilih dari jarak ke bola */
  touchTackle: boolean;
  switchPlayer: boolean;
  skill: boolean;
  /** arah trik dari right stick; null = pakai arah gerak */
  skillDir: { x: number; z: number } | null;
  skillMod: boolean;
  /** geser tombol trik ke bawah di pad virtual: kelompok trik Shield */
  skillAlt: boolean;
  /** geseran umpan/terobos/tembak dari pad virtual; null = keyboard atau gamepad */
  swipe: Swipe | null;
  /** kejar pembawa bola selama ditahan */
  press: boolean;
  /** panggil satu rekan ikut menekan */
  teamPress: boolean;
  /** membayangi: hadap bola sambil menutup jalur ke gawang */
  jockey: boolean;
}
export const noInput = (): HumanInput => ({
  mx: 0, mz: 0, sprint: false, shield: false, modifier: false, shootHeld: false,
  shoot: false, pass: false, through: false, lob: false, tackle: false, jurus: false, switchPlayer: false,
  skill: false, skillDir: null, skillMod: false, skillAlt: false,
  swipe: null, touchTackle: false, press: false, teamPress: false, jockey: false,
});
