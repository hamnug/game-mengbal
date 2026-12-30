import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { MatchEngine } from '@/game/match/MatchEngine';
import type { Player } from '@/game/player/Player';
import { COURT } from '@/game/constants';

interface Say { p: Player; text: string; until: number; n: number }
interface Pop { x: number; y: number; z: number; text: string; until: number; n: number }
const says: Say[] = [];
let pop: Pop | null = null, count = 0;

/** Tulisan yang menempel pada pemain di lapangan. Digambar tiap frame dari MatchScene, tanpa render ulang React. */
export const overlay = {
  draw: null as ((cam: THREE.PerspectiveCamera, e: MatchEngine, alpha: number) => void) | null,
  /** ucapan rekan setim */
  say(p: Player, text: string, ms = 1700) {
    const i = says.findIndex((s) => s.p === p); if (i >= 0) says.splice(i, 1);
    says.push({ p, text, until: performance.now() + ms, n: ++count }); if (says.length > 2) says.shift();
  },
  /** tulisan komik di titik kejadian */
  pop(x: number, y: number, z: number, text: string, ms = 700) { pop = { x, y, z, text, until: performance.now() + ms, n: ++count }; },
  clear() { says.length = 0; pop = null; },
};

const v = new THREE.Vector3();
export function Overlay() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = [...box.current!.children] as HTMLElement[], tags = el.slice(0, 6), bubbles = el.slice(6, 8), word = el[8], shown = [0, 0, 0];
    const put = (d: HTMLElement, cam: THREE.PerspectiveCamera, x: number, y: number, z: number) => {
      v.set(x, y, z).project(cam);
      const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.2;
      d.style.visibility = on ? 'visible' : 'hidden';
      if (on) d.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`;
    };
    const text = (d: HTMLElement, s: string) => { const t = d.firstElementChild as HTMLElement; if (t.textContent !== s) t.textContent = s; };
    const pulse = (d: HTMLElement, k: number, n: number) => { if (shown[k] === n) return; shown[k] = n; const t = d.firstElementChild as HTMLElement; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; };
    const px = (p: Player, a: number) => [p.prev.x + (p.pos.x - p.prev.x) * a, p.prev.z + (p.pos.z - p.prev.z) * a] as const;
    overlay.draw = (cam, e, a) => {
      cam.updateMatrixWorld();
      const now = performance.now(), line = e.phase === 'intro' && COURT.open, c = e.controlled, live = !!c && (e.phase === 'playing' || e.phase === 'countdown' || e.phase === 'out');
      tags.forEach((d, i) => {
        const p = line ? e.players[i] : i === 0 && live ? c : null;
        if (!p || (line && p.team !== 0)) { d.style.visibility = 'hidden'; return; }
        const [x, z] = px(p, a); text(d, p.data.name); d.classList.toggle('low', line);
        put(d, cam, x, line ? -0.12 : 2.02 * p.data.look.height + 0.12, z + (line ? 0.3 : 0));
      });
      for (let i = says.length; i--;) if (says[i].until < now || e.phase === 'goal' || e.phase === 'finished') says.splice(i, 1);
      bubbles.forEach((d, i) => {
        const s = says[i]; if (!s) { d.style.visibility = 'hidden'; return; }
        const [x, z] = px(s.p, a); text(d, s.text); pulse(d, i, s.n); put(d, cam, x, 2.1 * s.p.data.look.height + 0.1, z);
      });
      if (pop && pop.until > now) { text(word, pop.text); pulse(word, 2, pop.n); put(word, cam, pop.x, pop.y, pop.z); } else word.style.visibility = 'hidden';
    };
    return () => { overlay.draw = null; overlay.clear(); };
  }, []);
  return (
    <div className="overlay" ref={box} aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="tag"><b /></div>)}
      <div className="bubble"><b /></div><div className="bubble"><b /></div><div className="pow"><b /></div>
    </div>
  );
}
