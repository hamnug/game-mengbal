import type RAPIER from '@dimforge/rapier3d-compat';
import type { PlayerData } from '@/data/players/types';
import type { TeamIdx } from '../constants';
import type { KickRequest } from '../ball/kicks';
import type { SkillId, SkillRequest } from '@/systems/SkillSystem/skills';

export type ActionName =
  | 'pass' | 'through' | 'oneTouch' | 'backheel' | 'lob' | 'shoot' | 'power' | 'finesse' | 'outside' | 'chip'
  | 'volley' | 'halfVolley' | 'header' | 'trap' | 'thigh' | 'chest'
  | 'tackle' | 'shoulderL' | 'shoulderR' | 'slide' | 'stumble' | 'fall' | 'diveL' | 'diveR' | 'catch'
  | 'bicycle' | SkillId
  | 'celJump' | 'celSlide' | 'celDance' | 'celFlip' | 'celRobot'
  | 'celPlane' | 'celShimmy' | 'celSky' | 'celFlex' | 'celDrum' | 'celBow' | 'celGroup' | 'hips' | 'cheer' | 'clap' | 'sad' | 'despair' | 'juggle' | 'jurus';

export interface ActionState {
  name: ActionName;
  t: number;
  dur: number;
  /** detik saat kaki menyentuh bola */
  contact: number;
  fired: boolean;
  kick?: KickRequest;
  skill?: SkillRun;
  /** variasi gaya, hanya untuk tampilan */
  variant?: number;
}

/** Keadaan trik yang sedang berjalan. */
export interface SkillRun extends SkillRequest {
  /** arah dan kecepatan saat trik dimulai */
  heading: number; speed: number; reach: number;
  /** trik ini akan gagal di tengah jalan */
  fumble: boolean;
  rolled: boolean;
}

/** Niat per tick. Manusia (keyboard/gamepad/touch) dan AI mengisi struktur yang sama. */
export interface Intent {
  mx: number; mz: number;
  sprint: boolean;
  shield: boolean;
  faceBall: boolean;
  tackle: boolean;
  slide: boolean;
  /** membayangi: hadap bola, langkah pendek, jangkauan potong lebih luas */
  jockey: boolean;
  kick: KickRequest | null;
  skill: SkillRequest | null;
}
export const emptyIntent = (): Intent =>
  ({ mx: 0, mz: 0, sprint: false, shield: false, faceBall: false, tackle: false, slide: false, jockey: false, kick: null, skill: null });

export class Player {
  pos = { x: 0, z: 0 };
  prev = { x: 0, z: 0, facing: 0 };
  vel = { x: 0, z: 0 };
  facing = 0;
  speed = 0;
  action: ActionState | null = null;
  intent: Intent = emptyIntent();
  /** detik kebal dari tekel setelah mendapat bola */
  protect = 0;
  /** detik tidak boleh mengambil bola (mis. baru menendang) */
  noPickup = 0;
  stun = 0;
  tackleCd = 0;
  /** tendangan yang ditekan sebelum bola datang (one-touch) */
  buffered: { req: KickRequest; t: number } | null = null;
  /** arah hadap yang tertinggal sedikit; acuan kiri/kanan/mundur untuk trik */
  slowFacing = 0;
  /** trik atau tendangan yang ditekan selagi trik lain berjalan */
  queued: { skill?: SkillRequest; kick?: KickRequest } | null = null;
  shielding = false;
  /** tenaga lari 0..1; hanya berkurang di lapangan luas */
  energy = 1;
  stridePhase = Math.random() * 6;
  goals = 0;
  /** jumlah aksi sejauh ini; memilih variasi animasi tanpa mengganggu angka acak simulasi */
  private moves = 0;
  /** nilai kontribusi untuk memilih pemain terbaik */
  merit = 0;

  constructor(
    readonly id: number,
    readonly team: TeamIdx,
    readonly slot: number,
    readonly data: PlayerData,
    readonly body: RAPIER.RigidBody,
  ) {}

  /** Slot 0 = kiper terbang: menjaga gawang, tapi boleh ikut main. */
  get isKeeper() { return this.slot === 0; }
  stat(k: keyof PlayerData['stats']) { return this.data.stats[k] / 100; }
  get fx() { return Math.sin(this.facing); }
  get fz() { return Math.cos(this.facing); }
  /** Sedang terkunci animasi yang tidak bisa disela (jatuh, sliding, menyelam). */
  get locked() {
    const a = this.action?.name;
    return this.stun > 0 || a === 'slide' || a === 'fall' || a === 'bicycle' || a === 'diveL' || a === 'diveR';
  }

  act(name: ActionName, dur: number, contact = 0, kick?: KickRequest) {
    this.action = { name, t: 0, dur, contact, fired: false, kick, variant: this.moves++ };
  }
}
