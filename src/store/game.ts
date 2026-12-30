import type { PerspectiveCamera } from 'three';
import { create } from 'zustand';
import type { MatchConfig, MatchEngine, Phase } from '@/game/match/MatchEngine';
import type { TeamData } from '@/data/teams';
import { awayKit, teamById, TEAMS } from '@/data/teams';
import type { TeamIdx } from '@/game/constants';
import { type Challenge, type ChallengeStatus, type ChallengeTracker } from '@/systems/ChallengeSystem/challenges';
import { currentTie, roundDifficulty, roundVenue, type Tournament } from '@/systems/TournamentSystem/tournament';
import { stadiumById } from '@/data/stadiums';
import type { PlayerData } from '@/data/players/types';
import { useSettings, type Custom } from './settings';
import type { JurusStage, Verdict } from '@/systems/JurusSystem/jurus';

export type Screen = 'menu' | 'setup' | 'teams' | 'settings' | 'controls' | 'tournament' | 'tarkam' | 'custom' | 'match' | 'result';
export interface Banner { id: number; text: string; sub?: string; tone: 'count' | 'goal' | 'info' }

interface GameState {
  screen: Screen;
  match: MatchConfig | null;
  /** laga yang sedang disiapkan; layar muat menutupi pembangunan stadion */
  loading: MatchConfig | null;
  matchKey: number;
  paused: boolean;
  pausePage: 'main' | 'settings' | 'controls';
  go: (s: Screen) => void;
  startMatch: (c: MatchConfig) => void;
  restart: () => void;
  quit: () => void;
  setPaused: (p: boolean) => void;
}
export const useGame = create<GameState>((set) => ({
  screen: 'menu', match: null, loading: null, matchKey: 0, paused: false, pausePage: 'main',
  go: (screen) => set({ screen }),
  startMatch: (match) => {
    if (useGame.getState().loading) return;
    set({ loading: match });
    // beri browser kesempatan melukis layar muat sebelum pekerjaan berat dimulai
    setTimeout(() => { if (useGame.getState().loading !== match) return; resetHud(); set((s) => ({ match, matchKey: s.matchKey + 1, screen: 'match', paused: false, pausePage: 'main' })); }, 60);
  },
  restart: () => { resetHud(); set((s) => ({ matchKey: s.matchKey + 1, screen: 'match', paused: false, pausePage: 'main' })); },
  quit: () => set((s) => ({ match: null, loading: null, screen: s.match?.mode === 'tournament' ? 'tournament' : s.match?.mode === 'challenge' ? 'tarkam' : 'menu', paused: false, pausePage: 'main' })),
  setPaused: (paused) => set({ paused, pausePage: 'main' }),
}));

/** Cermin ringan keadaan engine untuk React; diperbarui ~10x per detik. */
interface HudState {
  phase: Phase; clock: number; score: [number, number];
  /** pad virtual menampilkan tombol menyerang */
  attack: boolean;
  owner: TeamIdx | null; ownerName: string; controlled: string; controlledType: string;
  banner: Banner | null;
  drills: Record<string, number>;
  style: [number, number];
  /** combo tim pengguna yang sedang berjalan */
  combo: { name: string; points: number; pending: number; mult: number; count: number; t: number } | null;
  /** trik yang sedang dimainkan */
  trick: string;
  overtime: boolean;
  /** 0 = lawan menekan, 1 = tim pengguna menekan */
  momentum: number;
  /** tenaga lari pemain yang dikendalikan */
  energy: number;
  day: string;
  /** kartu pencetak gol */
  goal: { name: string; team: string; own: boolean; side: TeamIdx } | null;
  /** bilah jurus kedua tim; null = fitur dimatikan */
  hawa: [number, number] | null;
  /** adegan jurus yang sedang tampil */
  cine: { side: TeamIdx; who: string; name: string; tag: string; colors: [string, string]; stage: JurusStage; verdict: Verdict | null } | null;
  mission: { n: number; goal: number; status: ChallengeStatus } | null;
  toast: { id: number; text: string; tone: 'bank' | 'lost' | 'beat' } | null;
}
const blankHud = (): HudState => ({
  phase: 'intro', clock: 0, score: [0, 0], attack: true, owner: null, ownerName: '', controlled: '', controlledType: '', banner: null, drills: {},
  style: [0, 0], combo: null, trick: '', overtime: false, momentum: 0.5, energy: 1, day: 'SIANG', goal: null, hawa: null, cine: null, mission: null, toast: null,
});
export const useHud = create<HudState>(blankHud);
export const resetHud = () => useHud.setState(blankHud());

let bannerId = 0;
export function showBanner(text: string, tone: Banner['tone'], sub?: string, ms = 1000) {
  const id = ++bannerId;
  useHud.setState({ banner: { id, text, tone, sub } });
  setTimeout(() => { if (useHud.getState().banner?.id === id) useHud.setState({ banner: null }); }, ms);
}

export function showToast(text: string, tone: 'bank' | 'lost' | 'beat', ms = 1500) {
  const id = ++bannerId;
  useHud.setState({ toast: { id, text, tone } });
  setTimeout(() => { if (useHud.getState().toast?.id === id) useHud.setState({ toast: null }); }, ms);
}

/** Akses langsung ke engine yang sedang berjalan (radar, bar tenaga). */
export const runtime: { camera: PerspectiveCamera | null; engine: MatchEngine | null; excite: number; challenge: ChallengeTracker | null } = { camera: null, engine: null, excite: 0, challenge: null };

/** Waktu di lapang tarkam: 0 siang, 0.5 sore, 1 magrib; bergerak mengikuti jam laga. */
export function daylight() {
  const e = runtime.engine;
  if (!e) return 0.42;
  if (!e.cfg.duration) return 0.15;
  return e.overtime !== null ? 1 : Math.min(1, Math.max(0, 1 - e.clock / e.cfg.duration));
}
export const dayName = (k: number) => (k < 0.38 ? 'SIANG' : k < 0.76 ? 'SORE' : 'MAGRIB');

/** Pemain dengan ubahan dari layar kustomisasi. */
export function styled(p: PlayerData, looks: Record<string, Custom>): PlayerData {
  const c = looks[p.id];
  if (!c) return p;
  const { number = p.number, celebration = p.celebration, ...look } = c;
  return { ...p, number, celebration, look: { ...p.look, ...look } };
}
/** Tim dengan susunan dan tampilan pilihan pengguna. */
export function squad(id: string): TeamData {
  const { lineups, looks } = useSettings.getState(), t = teamById(id), order = lineups[id];
  const players = t.players.map((p) => styled(p, looks));
  // pemain yang belum ada di susunan lama ditaruh di belakang
  const at = (p: PlayerData) => { const i = order.indexOf(p.id); return i < 0 ? 99 : i; };
  if (order) players.sort((a, b) => at(a) - at(b));
  return { ...t, players };
}
/** Pilihan jurus dari pengaturan; juga dipakai untuk mengubah laga yang sedang berjalan. */
export const jurusCfg = () => { const { jurus, jurusRate, jurusLevel } = useSettings.getState(); return { jurus, jurusRate, jurusLevel }; };
/** Sepasang tim siap tanding, kostum tandang dipakai kalau warnanya bentrok. */
export function versus(home: string, away: string) {
  const h = squad(home);
  return { home: h, away: awayKit(h, squad(away)), autoSwitch: useSettings.getState().autoSwitch, ...jurusCfg() };
}
const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

export function quickMatch(): MatchConfig {
  const { favTeam: me, quickLevel } = useSettings.getState();
  return { ...versus(me, pick(TEAMS.filter((t) => t.id !== me)).id), size: 6, duration: 180, difficulty: quickLevel, stadium: 'lapang' };
}
export function practiceMatch(): MatchConfig {
  const { favTeam, stadium } = useSettings.getState();
  return { ...versus(favTeam, TEAMS.find((t) => t.id !== favTeam)!.id), autoSwitch: undefined, size: 3, duration: 0, difficulty: 'easy', practice: true, stadium: stadiumById(stadium).open ? 'kampung' : stadium };
}
export function tournamentMatch(t: Tournament): MatchConfig {
  const tie = currentTie(t)!;
  return { ...versus(t.team, tie.a === t.team ? tie.b : tie.a), size: t.size, duration: t.duration, difficulty: roundDifficulty(t), stadium: roundVenue(t), golden: true, mode: 'tournament' };
}
export function challengeMatch(c: Challenge): MatchConfig {
  const me = useSettings.getState().favTeam, foe = c.away !== me ? c.away : TEAMS[(TEAMS.findIndex((t) => t.id === me) + 1) % TEAMS.length].id;
  return { ...versus(me, foe), ...c.cfg, mode: 'challenge', challenge: c.id };
}
