import type { Expression } from '@/components/Player/head';
import type { ActionState } from '../player/Player';
import type { AnimState } from './state';

export type Mood = 'calm' | 'focus' | 'tense' | 'confident' | 'pain' | 'happy' | 'sad';
/** Campuran bentuk wajah tiap suasana; senyum negatif = sudut bibir turun. */
export const FACE: Record<Mood, Partial<Record<Expression, number>>> = {
  calm: { smile: 0.12 },
  focus: { angry: 0.4, blink: 0.1 },
  tense: { angry: 1, open: 0.35, blink: 0.18, smile: -0.25 },
  confident: { smile: 0.75, brow: 0.45, angry: 0.15 },
  pain: { blink: 0.9, open: 0.65, angry: 0.9, smile: -0.5 },
  happy: { smile: 1, open: 0.75, brow: 0.55 },
  sad: { smile: -0.9, brow: 0.6, blink: 0.35 },
};
export function moodOf(s: AnimState, a: ActionState | null, playing: boolean): Mood {
  switch (s) {
    case 'celebrating': return a?.name === 'sad' || a?.name === 'despair' || a?.name === 'hips' ? 'sad' : 'happy';
    case 'falling': case 'gettingUp': return 'pain';
    case 'shooting': case 'tackling': case 'sprint': return 'tense';
    case 'skill': return 'confident';
    case 'defending': case 'passing': case 'dribbling': return 'focus';
    default: return playing ? 'focus' : 'calm';
  }
}
