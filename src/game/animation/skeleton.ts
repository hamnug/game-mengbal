/** Kerangka bersama untuk mesh dan animasi. Kaki model menghadap +Z, kiri = +X. */
export const JOINTS = [
  'hips', 'spine', 'chest', 'head',
  'shL', 'elL', 'shR', 'elR',
  'thL', 'knL', 'ftL', 'thR', 'knR', 'ftR', 'haL', 'haR',
] as const;
export type Joint = (typeof JOINTS)[number];
export const J = Object.fromEntries(JOINTS.map((j, i) => [j, i])) as Record<Joint, number>;

/** Posisi istirahat tiap sendi relatif ke induknya. */
export const REST: Record<Joint, { parent: Joint | null; pos: [number, number, number] }> = {
  hips: { parent: null, pos: [0, 0.94, 0] },
  spine: { parent: 'hips', pos: [0, 0.12, 0] },
  chest: { parent: 'spine', pos: [0, 0.2, 0] },
  head: { parent: 'chest', pos: [0, 0.27, 0.01] },
  shL: { parent: 'chest', pos: [0.19, 0.16, 0] },
  elL: { parent: 'shL', pos: [0, -0.28, 0] },
  shR: { parent: 'chest', pos: [-0.19, 0.16, 0] },
  elR: { parent: 'shR', pos: [0, -0.28, 0] },
  haL: { parent: 'elL', pos: [0, -0.26, 0] },
  haR: { parent: 'elR', pos: [0, -0.26, 0] },
  thL: { parent: 'hips', pos: [0.095, -0.04, 0] },
  knL: { parent: 'thL', pos: [0, -0.42, 0] },
  ftL: { parent: 'knL', pos: [0, -0.41, 0] },
  thR: { parent: 'hips', pos: [-0.095, -0.04, 0] },
  knR: { parent: 'thR', pos: [0, -0.42, 0] },
  ftR: { parent: 'knR', pos: [0, -0.41, 0] },
};
export const THIGH = 0.42, SHIN = 0.41, ANKLE = 0.07, HIP_DROP = 0.04;

/** Posisi dunia sendi saat pose istirahat. */
export function restWorld(j: Joint): [number, number, number] {
  let x = 0, y = 0, z = 0;
  for (let k: Joint | null = j; k; k = REST[k].parent) { x += REST[k].pos[0]; y += REST[k].pos[1]; z += REST[k].pos[2]; }
  return [x, y, z];
}
