import type { TeamIdx } from '@/game/constants';
import { Combo } from './Combo';

export interface TeamStats {
  goals: number; shots: number; onTarget: number;
  passes: number; passesOk: number;
  tackles: number; tacklesOk: number;
  saves: number; possession: number;
  /** lawan yang dilewati dengan trik */
  beaten: number;
}
const blank = (): TeamStats => ({
  goals: 0, shots: 0, onTarget: 0, passes: 0, passesOk: 0, tackles: 0, tacklesOk: 0, saves: 0, possession: 0, beaten: 0,
});

export interface GoalRecord { team: TeamIdx; scorer: string; time: number; own: boolean }

export class MatchStats {
  teams: [TeamStats, TeamStats] = [blank(), blank()];
  goals: GoalRecord[] = [];
  combos: [Combo, Combo] = [new Combo(), new Combo()];

  possessionPct(t: TeamIdx) {
    const a = this.teams[0].possession, b = this.teams[1].possession;
    return a + b === 0 ? 50 : Math.round((this.teams[t].possession / (a + b)) * 100);
  }

  /** Rating 1-10 dari hasil, akurasi operan, tembakan, tekel. */
  rating(t: TeamIdx) {
    const me = this.teams[t], op = this.teams[t === 0 ? 1 : 0];
    const acc = me.passes ? me.passesOk / me.passes : 0.5;
    const r = 5.5 + (me.goals - op.goals) * 0.5 + me.goals * 0.15 + acc * 1.5
      + me.onTarget * 0.08 + me.tacklesOk * 0.08 + me.saves * 0.1 + Math.min(1.5, this.combos[t].banked / 2500) - 0.7;
    return Math.round(Math.max(1, Math.min(10, r)) * 10) / 10;
  }
}
