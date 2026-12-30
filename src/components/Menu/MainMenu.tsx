import { useEffect, useRef } from 'react';
import { practiceMatch, quickMatch, useGame } from '@/store/game';
import { useSettings } from '@/store/settings';
import { Cycle, DIFFICULTIES } from '../UI/kit';
import { FullscreenButton } from '../UI/FullscreenButton';
import { useMenu } from './menuState';

const ITEMS: { t: string; d: string; run: () => void }[] = [
  { t: 'LANGSUNG MAEN', d: '6 lawan 6 di Lapang Tarkam, 3 menit', run: () => useGame.getState().startMatch(quickMatch()) },
  { t: 'MAEN BIASA', d: 'Pilih tim, lapangan, dan aturan', run: () => useGame.getState().go('setup') },
  { t: 'TURNAMEN KEUN', d: 'Delapan tim, satu piala', run: () => useGame.getState().go('tournament') },
  { t: 'TARKAM CHALLENGE', d: 'Dua belas misi antar kampung', run: () => useGame.getState().go('tarkam') },
  { t: 'LATIHAN HOLA', d: 'Belajar operan, tembakan, dan 15 trik', run: () => useGame.getState().startMatch(practiceMatch()) },
  { t: 'TEAM MANAGEMENT', d: 'Skuad, susunan, dan tim favorit', run: () => useGame.getState().go('teams') },
  { t: 'PLAYER CUSTOMIZATION', d: 'Rambut, sepatu, nomor, selebrasi', run: () => useGame.getState().go('custom') },
  { t: 'PANDUAN KONTROL', d: 'Keyboard, gamepad, dan tombol sentuh', run: () => useGame.getState().go('controls') },
  { t: 'SETTINGS', d: 'Tombol layar, suara, kamera, gambar', run: () => useGame.getState().go('settings') },
];

export function MainMenu() {
  const level = useSettings((s) => s.quickLevel);
  const index = useMenu((s) => s.index), refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => { refs.current[useMenu.getState().index]?.focus({ preventScroll: true }); }, []);
  return (
    <main className="menu" data-ui>
      <div className="title"><h1 className="logo" aria-label="MENGBAL">MENGBAL</h1><p>Bola sore antar kampung</p></div>
      <nav>{ITEMS.map((it, i) => (
        <button key={it.t} ref={(e) => { refs.current[i] = e; }} className={i === index ? 'on' : ''}
          data-first={i === 0 ? '' : undefined} style={{ animationDelay: `${i * 30}ms` }}
          onFocus={() => useMenu.setState({ index: i })} onPointerEnter={(e) => { if (e.pointerType === 'mouse') e.currentTarget.focus({ preventScroll: true }); }}
          onClick={it.run}><span>{it.t}</span><small>{it.d}</small></button>
      ))}<Cycle label="LAWAN" hint="Untuk Langsung Maen" value={level} onChange={(quickLevel) => useSettings.getState().set({ quickLevel })} options={DIFFICULTIES} /></nav>
      <div className="corner"><FullscreenButton /></div>
    </main>
  );
}
