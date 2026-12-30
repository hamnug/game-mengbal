import { useEffect, useState } from 'react';
import { useGame } from '@/store/game';
import { canFullscreen, enterFullscreen } from '@/systems/mobile';
import { isTouchDevice } from '@/store/settings';

/** Tampil saat HP tegak. Tombolnya masuk layar penuh lalu mengunci posisi mendatar. */
export function RotateNotice() {
  const [portrait, set] = useState(false);
  useEffect(() => {
    const q = matchMedia('(orientation: portrait)');
    const f = () => { const p = isTouchDevice && q.matches; set(p); const g = useGame.getState(); if (p && g.screen === 'match' && !g.paused) g.setPaused(true); };
    f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f);
  }, []);
  if (!portrait) return null;
  return (
    <div className="rotate" role="alert">
      <svg viewBox="0 0 120 120" width="120" height="120" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <g className="phone"><rect x="42" y="26" width="36" height="68" rx="7" /><path d="M56 84h8" /></g>
        <path d="M16 52a46 46 0 0 1 30-34M104 68a46 46 0 0 1-30 34" /><path d="M36 14l11 4-5 11M84 106l-11-4 5-11" />
      </svg>
      <h2>PUTAR PERANGKAT KAMU</h2><p>MENGBAL dimainkan dalam posisi landscape.</p>
      {canFullscreen() ? <button data-fs onClick={() => void enterFullscreen()}>Putar otomatis</button> : <p>Kalau layar tidak ikut berputar, matikan kunci rotasi di HP.</p>}
    </div>
  );
}
