import type { Difficulty } from '@/game/constants';
import type { StadiumId } from '@/data/stadiums';
import { TEAMS } from '@/data/teams';
import { overall } from '@/data/players/types';

export interface Tie { a: string; b: string; ga?: number; gb?: number }
export interface Tournament {
  team: string;
  difficulty: Difficulty;
  duration: number;
  size: 3 | 4;
  /** 0 = perempat final, 1 = semifinal, 2 = final */
  round: number;
  rounds: Tie[][];
  status: 'active' | 'won' | 'lost';
  champion?: string;
}
export const ROUND_NAME = ['Perempat final', 'Semifinal', 'Final'];
const LEVELS: Difficulty[] = ['easy', 'normal', 'hard', 'legendary'];
const VENUE: StadiumId[][] = [['pesawahan', 'pegunungan'], ['pantai', 'kampung'], ['jalanan']];

type Rng = () => number;
const pair = (ids: string[]): Tie[] => Array.from({ length: ids.length / 2 }, (_, i) => ({ a: ids[i * 2], b: ids[i * 2 + 1] }));

export function createTournament(team: string, difficulty: Difficulty, duration: number, size: 3 | 4 = 3, rng: Rng = Math.random): Tournament {
  const ids = TEAMS.map((t) => t.id).filter((t) => t !== team);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return { team, difficulty, duration, size, round: 0, rounds: [pair([team, ...ids].slice(0, 8))], status: 'active' };
}

export const currentTie = (t: Tournament) => t.rounds[t.round]?.find((x) => x.a === t.team || x.b === t.team);
export const winnerOf = (x: Tie) => (x.ga === undefined || x.gb === undefined ? null : x.ga > x.gb ? x.a : x.b);
/** Final satu tingkat lebih sulit dari pilihan awal. */
export const roundDifficulty = (t: Tournament) => LEVELS[Math.min(3, LEVELS.indexOf(t.difficulty) + (t.round === 2 ? 1 : 0))];
export const roundVenue = (t: Tournament): StadiumId => VENUE[t.round][t.team.length % VENUE[t.round].length];

const power = (id: string) => { const p = TEAMS.find((t) => t.id === id)!.players; return p.reduce((s, x) => s + overall(x.stats), 0) / p.length; };
/** Laga antar-AI disimulasikan dari kekuatan skuad; tidak pernah seri. */
export function simulate(x: Tie, rng: Rng = Math.random): Tie {
  const edge = (power(x.a) - power(x.b)) * 0.06;
  let ga = Math.max(0, Math.round(2.4 + edge + (rng() - 0.5) * 5)), gb = Math.max(0, Math.round(2.4 - edge + (rng() - 0.5) * 5));
  if (ga === gb) { if (rng() < 0.5 + edge * 0.1) ga++; else gb++; }
  return { ...x, ga, gb };
}

/** Terapkan hasil laga pengguna, simulasikan sisanya, lalu susun babak berikutnya. */
export function applyResult(t: Tournament, own: number, opp: number, rng: Rng = Math.random): Tournament {
  if (t.status !== 'active' || own === opp) return t;
  const rounds = t.rounds.map((r) => [...r]);
  rounds[t.round] = rounds[t.round].map((x) =>
    x.a === t.team ? { ...x, ga: own, gb: opp } : x.b === t.team ? { ...x, ga: opp, gb: own } : simulate(x, rng));
  let round = t.round, status: Tournament['status'] = own > opp ? 'active' : 'lost';
  // kalau tersingkir, bagan tetap diselesaikan supaya juaranya ketahuan
  do {
    if (rounds[round].length === 1) {
      const champion = winnerOf(rounds[round][0])!;
      return { ...t, rounds, round, champion, status: champion === t.team ? 'won' : 'lost' };
    }
    rounds.push(pair(rounds[round].map((x) => winnerOf(x)!)));
    round++;
    if (status === 'lost') rounds[round] = rounds[round].map((x) => simulate(x, rng));
  } while (status === 'lost');
  return { ...t, rounds, round, status };
}
