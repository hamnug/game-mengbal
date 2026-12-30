import type { ActionName, ActionState } from '../player/Player';
import { isSkill } from '@/systems/SkillSystem/skills';

export type AnimState = 'idle' | 'movement' | 'sprint' | 'dribbling' | 'passing' | 'shooting' | 'skill' | 'defending'
  | 'tackling' | 'falling' | 'gettingUp' | 'celebrating';

const ACTION_STATE: Partial<Record<ActionName, AnimState>> = {
  pass: 'passing', through: 'passing', oneTouch: 'passing', backheel: 'passing', lob: 'passing', shoot: 'shooting', finesse: 'shooting', outside: 'shooting', halfVolley: 'shooting', power: 'shooting', jurus: 'shooting', chip: 'shooting', volley: 'shooting', header: 'shooting', bicycle: 'shooting',
  trap: 'dribbling', thigh: 'dribbling', chest: 'dribbling', tackle: 'tackling', slide: 'tackling', shoulderL: 'tackling', shoulderR: 'tackling',
  stumble: 'falling', fall: 'falling', diveL: 'defending', diveR: 'defending', catch: 'defending',
};
const CELEBRATE = /^(cel|cheer|clap|sad|despair|hips$)/;

export interface StateInput { speed: number; hasBall: boolean; ready?: boolean; defend?: boolean; action: ActionState | null }

/** Urutan pemeriksaan = prioritas: aksi mengalahkan gerak, sprint mengalahkan giring. */
export function animState(i: StateInput): AnimState {
  const a = i.action;
  if (a) {
    if (a.name === 'fall' && a.t > a.dur * 0.62) return 'gettingUp';
    if (isSkill(a.name) || a.name === 'juggle') return 'skill';
    if (CELEBRATE.test(a.name)) return 'celebrating';
    return ACTION_STATE[a.name] ?? 'movement';
  }
  if (i.speed > 6.4) return 'sprint';
  if (i.hasBall) return 'dribbling';
  if (i.ready || i.defend) return 'defending';
  return i.speed > 0.4 ? 'movement' : 'idle';
}

/** Lama pembauran masuk ke keadaan baru (detik). Yang menyentuh bola harus cepat, selebrasi boleh santai. */
const ENTER: Record<AnimState, number> = {
  idle: 0.22, movement: 0.16, sprint: 0.14, dribbling: 0.1, passing: 0.05, shooting: 0.07, skill: 0.07, defending: 0.12,
  tackling: 0.06, falling: 0.08, gettingUp: 0.2, celebrating: 0.22,
};
/** Lama pembauran keluar: ayunan tendangan dan trik diselesaikan, bukan dipotong. */
const LEAVE: Partial<Record<AnimState, number>> = { passing: 0.2, shooting: 0.24, skill: 0.18, tackling: 0.2, gettingUp: 0.3, falling: 0.26, celebrating: 0.35 };
export const blendIn = (s: AnimState) => ENTER[s];
export const blendOut = (s: AnimState) => LEAVE[s] ?? 0.16;
