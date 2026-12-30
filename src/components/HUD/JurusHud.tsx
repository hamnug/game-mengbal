import { useEffect, useRef, type CSSProperties } from 'react';
import { runtime, useGame, useHud } from '@/store/game';
import { input, keyName } from '@/game/controls/InputManager';
import { isTouchDevice, useSettings } from '@/store/settings';
import { HALF, SWEET } from '@/systems/JurusSystem/jurus';
import { Crest } from '../UI/kit';

const WORD = { perfect: 'Sampurna!', good: 'Alus!', weak: 'Kurang!' } as const;
const touchOn = (t: string) => t === 'on' || (t === 'auto' && isTouchDevice);

/** Bilah ketepatan: penanda digerakkan langsung dari engine tiap frame. */
function Timing({ save }: { save: boolean }) {
  const mark = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), c = save ? SWEET.save : SWEET.shoot, zone = runtime.engine?.jurus?.zone ?? 1;
  const keys = useSettings((s) => s.keys), touch = useSettings((s) => s.touch);
  useEffect(() => {
    let id = 0;
    const f = () => {
      id = requestAnimationFrame(f);
      const j = runtime.engine?.jurus;
      if (!j || !mark.current || !box.current) return;
      mark.current.style.transform = `translateX(${j.mark * box.current.clientWidth}px)`;
      box.current.classList.toggle('live', save ? j.mark > 0.2 : j.t > 0.75);
    };
    f(); return () => cancelAnimationFrame(id);
  }, [save]);
  const band = (h: number) => ({ left: `${Math.max(0, c - h) * 100}%`, width: `${(Math.min(1, c + h) - Math.max(0, c - h)) * 100}%` });
  return (
    <div className="timing">
      <p>{touchOn(touch) ? 'Ketuk layar' : <>Tekan <kbd>{keyName(keys.shoot)}</kbd></>} {save ? 'pas di hijau untuk menepis' : 'pas di hijau'}</p>
      <div className="track" ref={box}><i className="good" style={band(HALF.good * zone)} /><i className="best" style={band(HALF.perfect * zone)} /><em ref={mark} /></div>
    </div>
  );
}

/** Lapisan sinematik: pita hitam, kartu nama jurus, dan adu ketepatan. */
export function JurusHud() {
  const c = useHud((s) => s.cine), m = useGame((s) => s.match)!;
  if (!c) return null;
  const mine = c.side === 0, ask = !c.verdict && (mine ? c.stage === 'aim' : c.stage === 'fly' || c.stage === 'strike');
  return (
    <div className={`cine ${c.stage}`} style={{ '--ja': c.colors[0], '--jb': c.colors[1] } as CSSProperties}>
      <i className="tint" />{c.stage === 'fly' && <i className="speed" />}<i className="bar top" /><i className="bar low" />
      {(c.stage === 'aim' || c.stage === 'strike') && <div className={`jurus-card${mine ? '' : ' foe'}`}><Crest team={mine ? m.home : m.away} size={70} /><div><small>{c.who}</small><strong>{c.name}</strong><span>{c.tag}</span></div></div>}
      {ask && <><button className="tap" tabIndex={-1} aria-label={mine ? 'Tendang' : 'Tepis'} onPointerDown={(e) => { e.preventDefault(); input.tap(); }} /><Timing key={mine ? 'a' : 'b'} save={!mine} /></>}
      {c.verdict && <b key={c.verdict} className={`verdict ${c.verdict}`} role="status">{WORD[c.verdict]}</b>}
    </div>
  );
}

/** Bilah tenaga jurus di pojok kanan atas. */
export function HawaBar() {
  const h = useHud((s) => s.hawa), key = useSettings((s) => s.keys.jurus), touch = useSettings((s) => s.touch);
  if (!h) return null;
  const full = h[0] >= 1;
  return (
    <div className={`hawa${full ? ' full' : ''}`}><i role="img" aria-label={`Hawa ${Math.round(h[0] * 100)}%`}><em style={{ transform: `scaleX(${h[0]})` }} /></i>
      <span>{full ? <>Jurus{!touchOn(touch) && <kbd>{keyName(key)}</kbd>}</> : 'Hawa'}</span></div>
  );
}
