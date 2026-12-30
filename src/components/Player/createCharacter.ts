import * as THREE from 'three';
import type { TeamData } from '@/data/teams';
import type { PlayerData } from '@/data/players/types';
import { J, JOINTS, REST, restWorld } from '@/game/animation/skeleton';
import type { PlayerAnimator } from '@/game/animation/PlayerAnimator';
import { isTouchDevice, useSettings } from '@/store/settings';
import { bodyGeometry, shadowGeometry, topGeometry } from './body';
import { addEars, addHair, addHeadgear } from './hair';
import { EXPRESSIONS, faceOf, headGeometry, type Expression } from './head';
import { characterMaterial, clothUniforms } from './materials';
import { MeshBuilder } from './meshBuilder';
import { faceTexture, jerseyTexture } from './textures';

/** Karakter 3D prosedural: badan dan atasan skinned, kepala ber-morph, serta rambut dan aksesori. */
export interface Character {
  root: THREE.Group;
  /** menerapkan pose animator ke tulang; dt menggerakkan kain dan rambut */
  apply(a: PlayerAnimator, dt?: number): void;
  /** ekspresi wajah yang dituju; berubah halus */
  express(e: Partial<Record<Expression, number>>): void;
  /** pilih tingkat detail menurut jarak kamera (m); hanya karakter laga yang punya mesh jauh */
  lod(distance: number): void;
  dispose(): void;
}

/** Mesh jauh dipakai selama laga berjalan; di sana pemain hanya setinggi 100-200 piksel. */
const FAR = 0.36, NEAR_M = 6.5;
/** hanya menulis ke peta bayangan */
const shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** 1 = penuh. Grafis rendah dan HP memakai mesh lebih ringan. */
const detailOf = (g: string) => (g === 'low' ? 0.52 : g === 'medium' || isTouchDevice ? 0.66 : 0.85);

export function createCharacter(team: TeamData, data: PlayerData, closeUp = false): Character {
  const graphics = useSettings.getState().graphics, d = closeUp ? 1 : detailOf(graphics), tex = closeUp || graphics === 'high' ? 2 : graphics === 'medium' ? 1.5 : 1;
  const l = data.look, face = faceOf(l, data.id), root = new THREE.Group(), scaled = new THREE.Group();
  scaled.scale.setScalar(l.height); root.add(scaled);
  const bones = JOINTS.map((n) => { const b = new THREE.Bone(); b.name = n; b.position.set(...REST[n].pos); return b; });
  JOINTS.forEach((n, i) => { const p = REST[n].parent; if (p) bones[J[p]].add(bones[i]); });
  scaled.add(bones[0]); root.updateMatrixWorld(true);

  const inverses = JOINTS.map((n) => { const [x, y, z] = restWorld(n); return new THREE.Matrix4().makeTranslation(-x, -y, -z); });
  const skeleton = new THREE.Skeleton(bones, inverses), u = clothUniforms(), fabric = graphics !== 'low' || closeUp, cheap = !fabric;
  const jersey = jerseyTexture(team, data, tex), skin = faceTexture(face, tex);
  const mats = {
    body: characterMaterial({ vertexColors: true, fabric, cheap, u }),
    top: characterMaterial({ map: jersey, fabric, double: true, cheap, u }),
    head: characterMaterial({ map: skin, skin: true, cheap, u }),
    gear: characterMaterial({ vertexColors: true, double: true, fabric, cheap, u }),
  };
  const geos: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, rigid: boolean) => {
    const o = rigid ? new THREE.Mesh(g, mat) : new THREE.SkinnedMesh(g, mat);
    if (o instanceof THREE.SkinnedMesh) { o.bind(skeleton, new THREE.Matrix4()); o.frustumCulled = false; }
    geos.push(g); (rigid ? bones[J.head] : scaled).add(o);
    return o;
  };
  const dress = (q: number) => {
    const gear = new MeshBuilder(); addEars(gear, face, q); addHair(gear, face, q); addHeadgear(gear, face, q);
    return [add(headGeometry(face, q, q !== FAR), mats.head, true), add(bodyGeometry(team, l, data.stats, q), mats.body, false), add(topGeometry(l, q), mats.top, false), add(gear.build(false, true), mats.gear, true)];
  };
  const near = dress(d), far = closeUp ? null : dress(FAR), head = near[0];
  let isFar = false;
  far?.forEach((o) => { o.visible = false; });
  if (graphics !== 'low') add(shadowGeometry(l), shadowMat, false).castShadow = true;

  const rootE = new THREE.Euler(), qRoot = new THREE.Quaternion(), qHip = new THREE.Quaternion(), e = new THREE.Euler();
  // kain dan rambut: pegas yang tertinggal dari gerak badan
  const last = new THREE.Vector3(), vel = new THREE.Vector3(), now = new THREE.Vector3(), lag = new THREE.Vector3(), lagV = new THREE.Vector3(), inv = new THREE.Quaternion();
  const want = new Float32Array(EXPRESSIONS.length), infl = head.morphTargetInfluences!;
  let blinkAt = 1 + Math.random() * 3, clock = Math.random() * 10, lastSpin = 0, ready = false;
  return {
    root,
    express(x) { EXPRESSIONS.forEach((k, i) => { want[i] = x[k] ?? 0; }); },
    lod(m) {
      const want = !!far && m > NEAR_M * (isFar ? 0.94 : 1.06); // histeresis supaya tidak berkedip di ambang
      if (want === isFar) return;
      isFar = want; near.forEach((o) => { o.visible = !want; }); far!.forEach((o) => { o.visible = want; });
    },
    apply(a, dt = 1 / 60) {
      const p = a.pose;
      for (let i = 1; i < bones.length; i++) bones[i].rotation.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      const rr = a.rootRot, rp = a.rootPos;
      qRoot.setFromEuler(rootE.set(rr[0], rr[1], rr[2]));
      qHip.setFromEuler(e.set(p[0], p[1], p[2]));
      bones[0].quaternion.copy(qRoot).multiply(qHip);
      bones[0].position.set(rp[0], a.hipY, rp[2]);
      if (dt <= 0) return;

      const h = Math.min(dt, 0.05); clock += h; u.uClock.value = clock;
      now.copy(root.position); now.y += a.hipY;
      if (!ready || now.distanceToSquared(last) > 4) { last.copy(now); vel.set(0, 0, 0); ready = true; }
      const spin = Math.atan2(Math.sin(root.rotation.y - lastSpin), Math.cos(root.rotation.y - lastSpin)) / h; lastSpin = root.rotation.y;
      vel.lerp(now.sub(last).divideScalar(h), Math.min(1, h * 14)); last.set(root.position.x, root.position.y + a.hipY, root.position.z);
      // arah tarikan: melawan kecepatan, dalam sumbu badan
      inv.copy(root.quaternion).invert(); now.copy(vel).applyQuaternion(inv).multiplyScalar(-0.0055);
      now.x += Math.max(-1, Math.min(1, spin * 0.09)) * 0.03; now.y = Math.max(-0.02, Math.min(0.045, -vel.y * 0.022)) + Math.min(0.012, Math.hypot(vel.x, vel.z) * 0.0012);
      lagV.addScaledVector(now.sub(lag), 190 * h).multiplyScalar(Math.exp(-13 * h)); lag.addScaledVector(lagV, h); lag.clampLength(0, 0.07);
      u.uSway.value.set(lag.x, lag.y, lag.z, Math.min(0.006, vel.length() * 0.0008));

      blinkAt -= h; if (blinkAt < -0.16) blinkAt = 1.6 + Math.random() * 3.6;
      const lid = blinkAt < 0 ? Math.sin((-blinkAt / 0.16) * Math.PI) : 0, k = Math.min(1, h * 11);
      EXPRESSIONS.forEach((n, i) => { infl[i] = n === 'blink' ? Math.max(lid, infl[i] + (want[i] - infl[i]) * k * (lid ? 0 : 1)) : infl[i] + (want[i] - infl[i]) * k; });
    },
    dispose() {
      geos.forEach((g) => g.dispose()); Object.values(mats).forEach((m) => m.dispose());
      jersey.dispose(); skin.dispose(); skeleton.dispose();
    },
  };
}
