import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ActionName, ActionState } from '@/game/player/Player';
import { FACE } from '@/game/animation/mood';
import { PlayerAnimator } from '@/game/animation/PlayerAnimator';
import { TEAMS, teamById } from '@/data/teams';
import { useSettings } from '@/store/settings';
import { useProgress } from '@/store/progress';
import { runtime, squad, useGame } from '@/store/game';
import { damp } from '@/game/math';
import { createCharacter } from '../Player/createCharacter';
import { blobShadow, createBall } from '../Game/ballMesh';
import { useMenu } from './menuState';

/** Latar menu: pemain sungguhan di lapangan, satu juggling, yang lain bereaksi. */
export function MenuScene() {
  const { camera, size } = useThree();
  const looks = useSettings((s) => s.looks), screen = useGame((s) => s.screen), preview = useMenu((s) => s.preview);
  const won = useProgress((s) => s.tournament?.status === 'won') && screen === 'tournament', solo = !!preview || won;
  const cup = useMemo(trophy, []);
  useEffect(() => () => cup.dispose(), [cup]);
  const pTeam = preview?.team, pId = preview?.player;
  // satu pemain untuk layar kustomisasi; dibangun ulang tiap tampilannya berubah
  const one = useMemo(() => {
    if (!pTeam) return null;
    const p = squad(pTeam).players.find((q) => q.id === pId);
    return p ? { ch: createCharacter(teamById(pTeam), p, true), anim: new PlayerAnimator(p.type), rot: 0 } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pTeam, pId, looks]);
  useEffect(() => () => one?.ch.dispose(), [one]);
  const w = useMemo(() => {
    const group = new THREE.Group();
    const cast: [number, number, number, number, number, ActionName | null][] = [
      [0, 2, 2.0, 2.6, -0.35, 'juggle'], [1, 1, 3.7, 1.1, -0.75, null], [2, 1, 0.75, 0.2, 0.25, 'celDance'], [3, 0, 5.0, -0.9, -0.8, null], [1, 3, 2.7, -1.6, -0.3, 'cheer'],
    ];
    const actors = cast.map(([t, i, x, z, rot, act], n) => {
      const ch = createCharacter(TEAMS[t], squad(TEAMS[t].id).players[i]), sh = blobShadow(0.42);
      ch.root.position.set(x, 0, z); ch.root.rotation.y = rot; sh.position.set(x, 0.012, z);
      group.add(ch.root, sh);
      const action: ActionState | null = act ? { name: act, t: n * 0.37, dur: 1e9, contact: 0, fired: true } : null;
      return { ch, anim: new PlayerAnimator(TEAMS[t].players[i].type), action, n, x, z, rot };
    });
    const ball = createBall(); group.add(ball);
    return { group, actors, ball, k: 0 };
    // pemain menu ikut ubahan terbaru begitu layar kustomisasi ditutup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pTeam ? null : looks]);
  useEffect(() => () => {
    w.actors.forEach((a) => a.ch.dispose());
    // bola dan bayangan bukan milik karakter, jadi dibuang terpisah
    w.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }, [w]);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05), t = clock.elapsedTime;
    runtime.excite = 0.12;
    for (const a of w.actors) {
      if (a.action) a.action.t += dt;
      a.anim.update({ speed: 0, forward: 0, lateral: 0, phase: 0, hasBall: false, shield: false, holding: false, charge: 0, action: a.action, style: a.n * 1.3 }, dt);
      a.ch.express(FACE[a.action?.name === 'juggle' ? 'confident' : a.action ? 'happy' : 'calm']); a.ch.apply(a.anim, dt);
    }
    // bola juggling sinkron dengan clip: kontak kaki tiap 0.65 detik, bergantian kiri-kanan
    const j = w.actors[0], u = (j.action!.t % 1.3) / 0.65, leg = Math.floor(u), f = u - leg;
    const from = leg === 0 ? -0.1 : 0.1, lx = from + (-from - from) * f, y = 0.66 + 4 * f * (1 - f) * 0.62, lz = 0.5;
    const c = Math.cos(j.rot), s = Math.sin(j.rot);
    w.ball.position.set(j.x + lx * c + lz * s, y, j.z - lx * s + lz * c); w.ball.rotation.x -= dt * 7;

    w.group.visible = !solo && screen !== 'setup';
    if (solo) {
      const cam = camera as THREE.PerspectiveCamera, f = preview?.focus ?? 'body';
      const [d, y] = won ? [4.4, 1.0] : f === 'head' ? [1.7, 1.52] : f === 'feet' ? [1.9, 0.42] : [4.1, 0.98];
      cam.fov = 36; cam.updateProjectionMatrix();
      // geser pandangan supaya objek berada di sisi kanan, di luar panel
      const off = d * Math.tan(Math.PI / 10) * cam.aspect * 0.5;
      cam.position.x = damp(cam.position.x, 3 - off, 6, dt); cam.position.y = damp(cam.position.y, y + 0.1, 6, dt); cam.position.z = damp(cam.position.z, 2 + d, 6, dt);
      cam.lookAt(cam.position.x, cam.position.y - 0.1, cam.position.z - d);
      if (one) {
        one.rot = damp(one.rot, preview?.back ? Math.PI : 0, 7, dt);
        one.anim.update({ speed: 0, forward: 0, lateral: 0, phase: 0, hasBall: false, shield: false, holding: false, charge: 0, action: null, style: 1 }, dt); 
        one.ch.root.rotation.y = one.rot + 0.12 + Math.sin(t * 0.7) * 0.4; one.ch.apply(one.anim, dt);
      }
      cup.group.rotation.y = t * 0.6; return;
    }
    const sub = useGame.getState().screen !== 'menu';
    w.k = damp(w.k, sub ? 1 : 0, 4, dt);
    const i = useMenu.getState().index, cam = camera as THREE.PerspectiveCamera, narrow = size.width / size.height < 1.5 ? 0.6 : 0;
    const sway = Math.sin(t * 0.22);
    cam.position.x = damp(cam.position.x, 0.4 + sway * 0.5 + i * 0.05 + w.k * 1.6, 3, dt);
    cam.position.y = damp(cam.position.y, 1.35 + Math.sin(t * 0.31) * 0.08 + w.k * 1.1, 3, dt);
    cam.position.z = damp(cam.position.z, 7.0 + narrow - w.k * 0.6, 3, dt);
    cam.lookAt(0.9 + sway * 0.15 + w.k, 1.22, 0);
    if (Math.abs(cam.fov - 36) > 0.01) { cam.fov = 36; cam.updateProjectionMatrix(); }
  });
  return <><primitive object={w.group} />{one && <primitive object={one.ch.root} position={[3, 0, 2]} />}{won && <primitive object={cup.group} position={[3, 0, 2]} />}</>;
}

/** Piala: badan bubut emas, dua gagang, alas kayu. */
function trophy() {
  const group = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#f2b632', metalness: 0.55, roughness: 0.28, emissive: '#5a3a08' }), wood = new THREE.MeshLambertMaterial({ color: '#3a2416' });
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, 0); o.castShadow = true; group.add(o); return o; };
  put(new THREE.CylinderGeometry(0.34, 0.4, 0.3, 24), wood, 0, 0.15);
  put(new THREE.LatheGeometry([[0, 0], [0.27, 0], [0.25, 0.06], [0.08, 0.16], [0.06, 0.42], [0.12, 0.5], [0.3, 0.68], [0.42, 1.0], [0.46, 1.35], [0.5, 1.4], [0.46, 1.42], [0.4, 1.36], [0.34, 1.0], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y)), 32), gold, 0, 0.3);
  for (const s of [-1, 1]) { const h = put(new THREE.TorusGeometry(0.24, 0.04, 8, 20, Math.PI * 1.15), gold, s * 0.42, 1.32); h.rotation.z = s > 0 ? -Math.PI * 0.6 : Math.PI * 0.45; }
  put(new THREE.SphereGeometry(0.2, 18, 12), gold, 0, 1.78);
  return { group, dispose() { group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); gold.dispose(); wood.dispose(); } };
}
