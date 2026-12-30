import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { input, type PadAction } from '@/game/controls/InputManager';
import type { Swipe } from '@/game/controls/HumanInput';
import { useGame, useHud } from '@/store/game';
import { isTouchDevice, useSettings } from '@/store/settings';
import { PadIcon } from '../UI/kit';

const LABEL: Partial<Record<PadAction, string>> = {
  pass: 'Umpan', through: 'Terobos', shoot: 'Tembak', sprint: 'Lari', skill: 'Trik', shield: 'Lindungi',
  jurus: 'Jurus', press: 'Tekan', jockey: 'Bayangi', tackle: 'Tekel', switch: 'Ganti',
};
/** Lambang yang sama dengan tombol gamepad bawaan. */
const ICON: Partial<Record<PadAction, string>> = { pass: 'x', through: 't', shoot: 'o', tackle: 's', sprint: 'R2', skill: 'L3', shield: 'L2', jurus: '★', press: 'x', jockey: 't', switch: 'R1' };
/** Geseran yang dikenal tiap tombol, beserta nama aksinya. */
const SWIPES: Partial<Record<PadAction, Partial<Record<Swipe, string>>>> = {
  pass: { up: 'Lambung', down: 'Lambung', side: 'Stunning' },
  through: { up: 'Lambung', down: 'Lambung', side: 'Stunning' },
  shoot: { up: 'Cungkil', down: 'Lengkung', side: 'Stunning' },
  press: { up: 'Berdua' },
  skill: { up: 'Spesial', down: 'Teknik' },
};
interface Slot { atk: PadAction | null; def: PadAction | null; r: number; b: number; d: number }
/** Jarak kanan, jarak bawah, dan diameter dalam satuan --b; sudah dicek tidak bertumpuk. */
const SLOTS: Slot[] = [
  { atk: 'sprint', def: 'sprint', r: 0.35, b: 0.3, d: 1.5 },
  { atk: 'pass', def: 'press', r: 2.25, b: 0.3, d: 1.28 },
  { atk: 'through', def: 'jockey', r: 1.9, b: 1.82, d: 1.28 },
  { atk: 'shoot', def: 'tackle', r: 0.35, b: 2.1, d: 1.28 },
  { atk: 'skill', def: 'switch', r: 1.4, b: 3.15, d: 0.95 },
  { atk: 'shield', def: null, r: 3.35, b: 1.4, d: 0.95 },
];
/** Muncul hanya saat bilah Hawa penuh. */
const JURUS: Slot = { atk: 'jurus', def: null, r: 2.85, b: 2.95, d: 1.1 };

function Btn({ slot, attack }: { slot: Slot; attack: boolean }) {
  // Aksi dikunci sejak jempol turun: pergantian serang/bertahan tidak mengubah tombol yang sedang ditekan.
  const [held, setHeld] = useState<PadAction | null>(null), [swipe, setSwipe] = useState<Swipe>('tap');
  const start = useRef<{ id: number; x: number; y: number; a: PadAction; swipe: Swipe } | null>(null);
  const a = held ?? (attack ? slot.atk : slot.def);
  if (!a) return null;
  const ways = SWIPES[a] ?? {};
  const move = (e: React.PointerEvent) => {
    const s = start.current;
    if (s?.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, far = Math.max(18, e.currentTarget.clientWidth * 0.34);
    const way: Swipe = Math.hypot(dx, dy) < far ? 'tap' : Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down';
    const next = way !== 'tap' && SWIPES[s.a]?.[way] ? way : 'tap';
    if (next !== s.swipe) { s.swipe = next; setSwipe(next); input.padSwipe(s.a, next); }
  };
  const end = (e: React.PointerEvent, cancel = false) => {
    const s = start.current;
    if (s?.id !== e.pointerId) return;
    if (!cancel) move(e);
    start.current = null; setHeld(null); setSwipe('tap');
    input.padUp(s.a, s.swipe, cancel);
  };
  return (
    <button className={`tb ${a}${held ? ' on' : ''}${swipe === 'side' ? ' stun' : ''}`} aria-label={LABEL[a]} tabIndex={-1}
      style={{ '--r': slot.r, '--bt': slot.b, '--d': slot.d } as CSSProperties}
      onPointerDown={(e) => {
        if (start.current) return;
        e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, a, swipe: 'tap' };
        setHeld(a); input.padDownAt(a);
      }}
      onPointerMove={move} onPointerUp={(e) => end(e)} onPointerCancel={(e) => end(e, true)}>
      {(['up', 'down', 'side'] as const).map((w) => ways[w] && <i key={w} className={`${w === 'side' ? 'sway' : w}${swipe === w ? ' hit' : ''}`} aria-hidden />)}
      <PadIcon k={ICON[a] ?? ''} /><span>{(swipe !== 'tap' && ways[swipe]) || LABEL[a]}</span>
    </button>
  );
}

function Joystick() {
  const s = useSettings(), base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), id = useRef<number | null>(null);
  const move = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId || !base.current || !knob.current) return;
    const r = base.current.getBoundingClientRect(), R = r.width / 2;
    const dx = (e.clientX - r.left - R) / (R * 0.8), dy = (e.clientY - r.top - R) / (R * 0.8), m = Math.hypot(dx, dy) || 1, k = Math.min(1, m);
    knob.current.style.transform = `translate(${(dx / m) * k * R * 0.7}px, ${(dy / m) * k * R * 0.7}px)`;
    const v = Math.max(0, Math.min(1, m * s.joySens) - 0.1) / 0.9;
    input.touchStick.x = (dx / m) * v; input.touchStick.y = (dy / m) * v;
    // dorong jempol keluar lingkaran untuk lari
    input.touchSprint = m > (input.touchSprint ? 1.3 : 1.5); base.current.classList.toggle('run', input.touchSprint);
  };
  const end = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId) return;
    id.current = null; input.touchStick.x = input.touchStick.y = 0; input.touchSprint = false;
    if (knob.current) knob.current.style.transform = ''; base.current?.classList.remove('on', 'run');
  };
  // area tangkap lebih luas dari lingkaran supaya jempol tidak perlu presisi
  return (
    <div className="joy-zone" style={{ '--jx': s.joyX, '--jy': s.joyY } as CSSProperties}
      onPointerDown={(e) => { if (id.current !== null) return; e.preventDefault(); id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); base.current?.classList.add('on'); move(e); }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <div className="joy" ref={base}><b className="run-tag">LARI</b><div className="knob" ref={knob} /></div>
    </div>
  );
}

export function TouchControls() {
  const { touch, btnSize, btnOpacity } = useSettings(), paused = useGame((s) => s.paused);
  const phase = useHud((s) => s.phase), attack = useHud((s) => s.attack), ready = useHud((s) => (s.hawa?.[0] ?? 0) >= 1);
  const [hidden, setHidden] = useState(false);
  const show = touch === 'on' || (touch === 'auto' && isTouchDevice);
  useEffect(() => { if (paused) input.reset(); }, [paused]);
  if (!show || paused || phase === 'finished') return null;
  return (
    <div className="touch" style={{ '--bs': btnSize, '--bo': btnOpacity } as CSSProperties}>
      <button className="tb-hide" tabIndex={-1} onClick={() => { input.reset(); setHidden(!hidden); }}>{hidden ? 'Tampilkan tombol' : 'Sembunyikan'}</button>
      {!hidden && <><Joystick />{SLOTS.map((s) => <Btn key={s.atk} slot={s} attack={attack} />)}<Btn slot={JURUS} attack={attack && ready} /></>}
    </div>
  );
}
