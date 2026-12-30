import type { TeamIdx } from '../constants';
import type { ActionName } from '../player/Player';
import type { SkillId } from '@/systems/SkillSystem/skills';
import type { Verdict } from '@/systems/JurusSystem/jurus';

/** Kejadian simulasi untuk audio, efek visual, HUD. Engine tidak tahu siapa pendengarnya. */
export type MatchEvent =
  | { type: 'kick'; power: number; shot: boolean; x: number; z: number }
  | { type: 'bounce'; speed: number; x: number; y: number; z: number }
  | { type: 'wall'; speed: number }
  | { type: 'post' }
  | { type: 'out'; kind: 'in' | 'corner' | 'goalkick'; team: TeamIdx; x: number; z: number }
  | { type: 'goal'; team: TeamIdx; scorer: string; own: boolean; x: number; z: number }
  | { type: 'jurus'; stage: 'start' | 'lock' | 'launch' | 'clash' | 'end'; team: TeamIdx; x: number; z: number; verdict?: Verdict; human?: boolean; goal?: boolean }
  | { type: 'jurusNo'; why: 'heat' | 'ball' | 'zone' }
  | { type: 'save'; team: TeamIdx; x: number; z: number }
  | { type: 'tackle'; won: boolean; x: number; z: number }
  | { type: 'step'; x: number; z: number; speed: number; human: boolean }
  | { type: 'whistle'; kind: 'start' | 'end' }
  | { type: 'overtime' }
  | { type: 'count'; n: number }
  | { type: 'passOk'; team: TeamIdx; kind: 'pass' | 'through' | 'lob' }
  | { type: 'nearMiss'; team: TeamIdx }
  | { type: 'skill'; id: SkillId; team: TeamIdx; human: boolean; x: number; z: number }
  | { type: 'trick'; name: string; team: TeamIdx; points: number; mult: number; count: number; special: boolean; strike: boolean; human: boolean; x: number; z: number }
  | { type: 'beat'; team: TeamIdx; x: number; z: number }
  | { type: 'bank'; team: TeamIdx; points: number; mult: number; goal: boolean }
  | { type: 'comboLost'; team: TeamIdx; points: number }
  | { type: 'gain'; team: TeamIdx; name: string; human: boolean }
  | { type: 'action'; name: ActionName; player: number };
