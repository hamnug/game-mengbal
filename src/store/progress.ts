import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MatchConfig, MatchEngine } from '@/game/match/MatchEngine';
import { applyResult, type Tournament } from '@/systems/TournamentSystem/tournament';
import { runtime } from './game';

interface Progress {
  tournament: Tournament | null;
  trophies: number;
  /** id misi yang sudah selesai */
  done: Record<string, true>;
}
export const useProgress = create<Progress>()(persist(() => ({ tournament: null, trophies: 0, done: {} }) as Progress, { name: 'mengbal-progress', version: 1 }));

/** Catat hasil laga ke turnamen atau daftar misi. Dipanggil sekali saat laga selesai. */
export function settle(e: MatchEngine, cfg: MatchConfig) {
  const s = useProgress.getState();
  if (cfg.mode === 'tournament' && s.tournament) {
    const [a, b] = e.stats.teams, t = applyResult(s.tournament, a.goals, b.goals);
    useProgress.setState({ tournament: t, trophies: s.trophies + (t.status === 'won' && s.tournament.status === 'active' ? 1 : 0) });
  } else if (cfg.mode === 'challenge' && cfg.challenge && runtime.challenge?.status === 'done') {
    useProgress.setState({ done: { ...s.done, [cfg.challenge]: true } });
  }
}
