import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAGE } from '@/game/constants';
import type { StadiumId } from '@/data/stadiums';
import { audio } from '@/systems/AudioSystem/AudioSystem';
import { daylight, runtime, useGame } from '@/store/game';
import { useSettings } from '@/store/settings';
import { buildJalanan } from './jalanan';
import { buildKampung } from './kampung';
import { buildLapang } from './lapang';
import { buildPantai } from './pantai';
import { buildPegunungan } from './pegunungan';
import { buildPesawahan } from './pesawahan';
import { groundNormal, net, type StadiumScene } from './kit';

const BUILD: Record<StadiumId, () => StadiumScene> = { jalanan: buildJalanan, pegunungan: buildPegunungan, pesawahan: buildPesawahan, pantai: buildPantai, kampung: buildKampung, lapang: buildLapang };

/** Stadion laga yang berjalan; di menu dipakai stadion pilihan terakhir. */
export function Stadium() {
  const scene = useThree((s) => s.scene);
  const graphics = useSettings((s) => s.graphics);
  const saved = useSettings((s) => s.stadium), id = useGame((s) => s.match?.stadium) ?? saved;
  const st = useMemo(() => (BUILD[id] ?? buildJalanan)(), [id]);
  useEffect(() => audio.setPlace(id), [id]);
  useEffect(() => {
    scene.fog = st.fog;
    return () => { scene.fog = null; st.dispose(); };
  }, [scene, st]);
  useEffect(() => {
    st.sun.castShadow = graphics !== 'low';
    st.sun.shadow.mapSize.setScalar(graphics === 'high' && !st.follow ? 2048 : 1024);
    st.sun.shadow.map?.dispose(); st.sun.shadow.map = null;
  }, [st, graphics]);
  useEffect(() => {
    // tanah lapangan timbul: beton untuk lapangan kota, lebih kasar untuk rumput dan pasir
    st.group.traverse((o) => {
      const m = o as THREE.Mesh, q = (m.geometry as THREE.PlaneGeometry | undefined)?.parameters, mat = m.material as THREE.MeshLambertMaterial;
      if (o.userData.crowd) (o as THREE.InstancedMesh).count = Math.round(o.userData.crowd * (graphics === 'low' ? 0.5 : 1));
      if (o.userData.turf) {
        mat.normalMap?.dispose(); mat.normalMap = null;
        if (graphics !== 'low') { const t = groundNormal(true).clone(); t.repeat.set(19, 13); t.needsUpdate = true; mat.normalMap = t; mat.normalScale.setScalar(0.7); }
        mat.needsUpdate = true; return;
      }
      if (!m.isMesh || !m.receiveShadow || !q || Math.abs(q.width - 2 * CAGE.halfL) > 0.6 || Math.abs(q.height - 2 * CAGE.halfW) > 0.6 || !mat.isMeshLambertMaterial) return;
      const rough = id !== 'jalanan' && id !== 'kampung';
      mat.normalMap = graphics === 'low' ? null : groundNormal(rough); mat.normalScale.setScalar(rough ? 0.8 : 0.55); mat.needsUpdate = true;
    });
  }, [st, graphics, id]);
  const base = useMemo(() => st.sun.position.clone(), [st]), day = useRef(-1);
  useEffect(() => { day.current = -1; }, [st]);
  useFrame(({ clock }, dt) => {
    if (st.day) {
      const k = daylight(), d = day.current;
      day.current = d < 0 || Math.abs(k - d) > 0.3 ? k : d + (k - d) * (1 - Math.exp(-dt * 2));
      st.day(day.current); base.copy(st.sun.userData.from as THREE.Vector3);
    }
    if (st.follow) {
      const b = runtime.engine?.ballPos, c = st.sun.target.position, k = 1 - Math.exp(-dt * 3);
      c.x += ((b?.x ?? 0) - c.x) * k; c.z += ((b?.z ?? 0) * 0.8 - c.z) * k; st.sun.position.copy(base).add(c);
    }
    net.tick(Math.min(dt, 0.1)); st.update(clock.elapsedTime, runtime.excite); });
  return <primitive object={st.group} />;
}
