import { useEffect, useRef } from 'react';
import { useGame } from '@/store/game';
import { Page } from '../UI/kit';
import { SettingsPage } from '../UI/SettingsPage';
import { ControlsPage } from '../UI/ControlsPage';

export function PauseMenu() {
  const { match, pausePage, setPaused, restart, quit } = useGame(), first = useRef<HTMLButtonElement>(null);
  const page = (p: 'main' | 'settings' | 'controls') => useGame.setState({ pausePage: p });
  useEffect(() => { if (pausePage === 'main') first.current?.focus(); }, [pausePage]);
  if (pausePage === 'settings') return <Page title="Settings" onBack={() => page('main')}><SettingsPage /></Page>;
  if (pausePage === 'controls') return <Page title="Kontrol" onBack={() => page('main')}><ControlsPage /></Page>;
  return (
    <div className="pause" data-ui role="dialog" aria-label="Pause">
      <h1>Reureuh heula</h1>
      <nav>
        <button ref={first} data-first onClick={() => setPaused(false)}><span>Lanjut main</span></button>
        {match?.mode !== 'tournament' && <button onClick={restart}><span>Ulang dari awal</span></button>}
        <button onClick={() => page('controls')}><span>Kontrol</span></button>
        <button onClick={() => page('settings')}><span>Settings</span></button>
        <button onClick={quit}><span>Kembali ke menu</span></button>
      </nav>
    </div>
  );
}
