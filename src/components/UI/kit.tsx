import type { ReactNode } from 'react';
import type { Difficulty } from '@/game/constants';
import type { TeamData } from '@/data/teams';

export const DIFFICULTIES: { v: Difficulty; t: string }[] = [{ v: 'easy', t: 'Easy' }, { v: 'normal', t: 'Normal' }, { v: 'hard', t: 'Hard' }, { v: 'legendary', t: 'Legendary' }];

export function Page({ title, onBack, children, foot, className = '' }: { className?: string; title: string; onBack: () => void; children: ReactNode; foot?: ReactNode }) {
  return (
    <main className={`page ${className}`} data-ui>
      <header><h1>{title}</h1><button className="back" data-back onClick={onBack}>Kembali</button></header>
      <div className="page-body">{children}</div>
      {foot && <footer>{foot}</footer>}
    </main>
  );
}

const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const vivid = (h: string) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...c) - Math.min(...c); };
/** Pelat nama berwarna tim, dengan tulisan yang selalu terbaca. */
export function plate({ colors: c }: TeamData) {
  const background = vivid(c.secondary) > vivid(c.primary) ? c.secondary : c.primary;
  return { background, color: lum(background) > 0.52 ? '#2a1710' : '#fff8ea' };
}

/** Lambang tombol gamepad. */
export function PadIcon({ k }: { k: string }) {
  const d = { x: 'M6 6l12 12M18 6L6 18', o: 'M12 5a7 7 0 1 0 .01 0z', t: 'M12 5l8 14H4z', s: 'M6 6h12v12H6z' }[k];
  return d ? <svg className={`pi ${k}`} viewBox="0 0 24 24" aria-hidden><path d={d} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" /></svg> : <em className="pi">{k}</em>;
}

export function Crest({ team, size = 64 }: { team: TeamData; size?: number }) {
  const { primary, secondary, accent } = team.colors;
  return (
    <svg className="crest" width={size} height={size} viewBox="0 0 80 88" role="img" aria-label={`Logo ${team.name}`}>
      <path d="M40 2l35 11v31c0 21-15 34-35 42C20 78 5 65 5 44V13z" fill={primary} stroke={accent} strokeWidth="4" />
      <path d="M40 8l29 9v27c0 17-12 28-29 35z" fill={secondary} opacity=".28" />
      <g transform="translate(13 13) scale(.84)"><path d={team.logo} fill={secondary} fillRule="evenodd" stroke={primary} strokeWidth="1.5" /></g>
    </svg>
  );
}

export function Choice<T extends string | number>({ label, value, options, onChange, disabled }: {
  label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void; disabled?: boolean;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      <span>{label}</span>
      <div>{options.map((o) => <button key={o.v} disabled={disabled} aria-pressed={o.v === value} onClick={() => onChange(o.v)}>{o.t}</button>)}</div>
    </div>
  );
}

/** Baris krem dengan panah kiri-kanan. Menerima fokus sebagai dua tombol. */
export function Cycle<T extends string | number>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void }) {
  const i = Math.max(0, options.findIndex((o) => o.v === value)), to = (d: number) => onChange(options[(i + d + options.length) % options.length].v), one = options.length < 2;
  return (
    <div className="cycle" role="group" aria-label={label}>
      <span>{label}{hint && <small>{hint}</small>}</span>
      <div><button disabled={one} aria-label={`${label}: sebelumnya`} onClick={() => to(-1)}>◀</button><b aria-live="polite">{options[i].t}</b><button disabled={one} aria-label={`${label}: berikutnya`} onClick={() => to(1)}>▶</button></div>
    </div>
  );
}

export function Slider({ label, value, min = 0, max = 1, step = 0.05, onChange, show }: {
  label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; show?: (v: number) => string;
}) {
  return (
    <label className="slider"><span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      <b>{show ? show(value) : `${Math.round(((value - min) / (max - min)) * 100)}%`}</b></label>
  );
}
