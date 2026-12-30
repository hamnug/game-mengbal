import type { MatchConfig, MatchEngine } from '@/game/match/MatchEngine';
import type { MatchEvent } from '@/game/match/events';

type Kind = 'goals' | 'skills' | 'beat' | 'freestyle' | 'clean' | 'passes' | 'tackles' | 'mult' | 'bicycle' | 'style' | 'win';
export interface Challenge {
  id: string;
  title: string;
  desc: string;
  kind: Kind;
  target: number;
  away: string;
  cfg: Pick<MatchConfig, 'size' | 'duration' | 'difficulty' | 'stadium' | 'start'>;
}
export const CHALLENGES: Challenge[] = [
  { id: 'gol5', title: 'Lima Gol', desc: 'Cetak 5 gol dalam 3 menit.', kind: 'goals', target: 5, away: 'kampung', cfg: { size: 3, duration: 180, difficulty: 'easy', stadium: 'kampung' } },
  { id: 'oper', title: 'Bola Jalan Terus', desc: 'Selesaikan 15 operan.', kind: 'passes', target: 15, away: 'bambu', cfg: { size: 4, duration: 180, difficulty: 'easy', stadium: 'pegunungan' } },
  { id: 'trik10', title: 'Tukang Ngocek', desc: 'Lakukan 10 skill moves.', kind: 'skills', target: 10, away: 'cireng', cfg: { size: 3, duration: 180, difficulty: 'normal', stadium: 'jalanan' } },
  { id: 'lewat3', title: 'Lewat Saja', desc: 'Kecoh 3 pemain lawan dengan trik.', kind: 'beat', target: 3, away: 'badak', cfg: { size: 3, duration: 180, difficulty: 'normal', stadium: 'pesawahan' } },
  { id: 'rebut', title: 'Tukang Palak Bola', desc: 'Menangkan 5 tekel.', kind: 'tackles', target: 5, away: 'layang', cfg: { size: 3, duration: 180, difficulty: 'normal', stadium: 'pegunungan' } },
  { id: 'gaya', title: 'Gol Bergaya', desc: 'Cetak gol saat combo masih hidup, atau lewat voli, sundulan, dan salto.', kind: 'freestyle', target: 1, away: 'ombak', cfg: { size: 3, duration: 180, difficulty: 'normal', stadium: 'pantai' } },
  { id: 'bersih', title: 'Gawang Suci', desc: 'Menang tanpa kebobolan.', kind: 'clean', target: 1, away: 'meong', cfg: { size: 3, duration: 120, difficulty: 'normal', stadium: 'kampung' } },
  { id: 'kali3', title: 'Combo Panjang', desc: 'Capai pengali combo x3.', kind: 'mult', target: 3, away: 'cireng', cfg: { size: 3, duration: 180, difficulty: 'normal', stadium: 'jalanan' } },
  { id: 'kejar', title: 'Ngudag Skor', desc: 'Tertinggal 0-2. Menangkan pertandingan.', kind: 'win', target: 1, away: 'badak', cfg: { size: 3, duration: 180, difficulty: 'hard', stadium: 'pesawahan', start: [0, 2] } },
  { id: 'style', title: 'Raja Tarkam', desc: 'Amankan 3000 style points.', kind: 'style', target: 3000, away: 'layang', cfg: { size: 4, duration: 300, difficulty: 'hard', stadium: 'pantai' } },
  { id: 'salto', title: 'Salto Maut', desc: 'Cetak gol dengan bicycle kick.', kind: 'bicycle', target: 1, away: 'ombak', cfg: { size: 3, duration: 300, difficulty: 'normal', stadium: 'pantai' } },
  { id: 'legenda', title: 'Lawan Legenda', desc: 'Menang di tingkat Legendary.', kind: 'win', target: 1, away: 'kujang', cfg: { size: 3, duration: 180, difficulty: 'legendary', stadium: 'jalanan' } },
];
export const challengeById = (id: string | undefined) => CHALLENGES.find((c) => c.id === id);

export type ChallengeStatus = 'running' | 'done' | 'failed';
/** Mengamati satu laga dan memutuskan kapan misi berhasil atau gagal. */
export class ChallengeTracker {
  progress = 0;
  status: ChallengeStatus = 'running';
  constructor(readonly def: Challenge) {}

  onEvent(e: MatchEvent) {
    const k = this.def.kind;
    if (e.type === 'trick' && e.team === 0) {
      if (k === 'skills' && !e.strike) this.progress++;
      if (k === 'mult') this.progress = Math.max(this.progress, e.mult);
      if (k === 'bicycle' && e.name === 'Bicycle Kick') this.progress++;
    }
    if (k === 'freestyle' && e.type === 'bank' && e.team === 0 && e.goal) this.progress++;
  }

  update(e: MatchEngine): ChallengeStatus {
    if (this.status !== 'running') return this.status;
    const [me, op] = e.stats.teams, over = e.phase === 'finished';
    switch (this.def.kind) {
      case 'goals': this.progress = me.goals; break;
      case 'passes': this.progress = me.passesOk; break;
      case 'tackles': this.progress = me.tacklesOk; break;
      case 'beat': this.progress = me.beaten; break;
      case 'style': this.progress = e.stats.combos[0].banked; break;
      case 'clean':
        if (op.goals > 0) return (this.status = 'failed');
        if (over) this.progress = e.winner === 0 ? 1 : 0;
        break;
      case 'win': if (over) this.progress = e.winner === 0 ? 1 : 0; break;
    }
    if (this.progress >= this.def.target) this.status = 'done';
    else if (over) this.status = 'failed';
    return this.status;
  }
}
