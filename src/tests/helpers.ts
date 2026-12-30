import { MatchEngine, type MatchConfig } from '@/game/match/MatchEngine';
import { noInput, type HumanInput } from '@/game/controls/HumanInput';
import { TEAMS } from '@/data/teams';

export const make = (o: Partial<MatchConfig> = {}) => new MatchEngine({
  home: TEAMS[0], away: TEAMS[1], size: 3, duration: 120, difficulty: 'normal', skipIntro: true, ...o,
});
export const run = (e: MatchEngine, sec: number, i: Partial<HumanInput> = {}) => {
  for (let k = 0; k < sec * 60; k++) e.step({ ...noInput(), ...i });
};
export const kickedOff = (o: Partial<MatchConfig> = {}) => {
  const e = make(o);
  while (e.phase !== 'playing') e.step();
  return e;
};
