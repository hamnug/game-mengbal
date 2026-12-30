import type { MatchEvent } from '@/game/match/events';
import { SKILLS } from '@/systems/SkillSystem/skills';
import { useHud } from '@/store/game';

export interface Drill { id: string; label: string; goal: number }
/** Materi Latihan Hola. Trik dihitung per jenis yang berbeda. */
export const DRILLS: Drill[] = [
  { id: 'dribble', label: 'Giring bola (langkah)', goal: 60 },
  { id: 'pass', label: 'Short pass sampai', goal: 3 },
  { id: 'through', label: 'Through pass sampai', goal: 2 },
  { id: 'lob', label: 'Lob pass sampai', goal: 2 },
  { id: 'skill', label: 'Skill moves berbeda', goal: 15 },
  { id: 'combo', label: 'Combo 3 trik', goal: 2 },
  { id: 'beat', label: 'Kecoh boneka latihan', goal: 3 },
  { id: 'shot', label: 'Tembakan', goal: 5 },
  { id: 'goal', label: 'Cetak gol', goal: 3 },
  { id: 'jurus', label: 'Jurus tepat waktu', goal: 1 },
];
const seen = new Set<string>(), names = new Set(Object.values(SKILLS).map((s) => s.name));
export function trackPractice(e: MatchEvent) {
  const h = useHud.getState();
  if (!h.drills.skill) seen.clear();
  if (e.type === 'trick' && e.team === 0) {
    if (names.has(e.name)) seen.add(e.name);
    useHud.setState({ drills: { ...h.drills, skill: seen.size, combo: (h.drills.combo ?? 0) + (e.count === 3 ? 1 : 0) } });
    return;
  }
  const id = e.type === 'jurus' ? (e.stage === 'lock' && e.team === 0 && e.verdict !== 'weak' ? 'jurus' : null) : e.type === 'step' && e.human && h.owner === 0 ? 'dribble'
    : e.type === 'passOk' && e.team === 0 ? e.kind
      : e.type === 'kick' && e.shot ? 'shot' : e.type === 'goal' && e.team === 0 ? 'goal' : e.type === 'beat' && e.team === 0 ? 'beat' : null;
  if (id) useHud.setState({ drills: { ...h.drills, [id]: (h.drills[id] ?? 0) + 1 } });
}
