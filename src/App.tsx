import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { runtime, useGame, useHud } from './store/game';
import { input } from './game/controls/InputManager';
import { isTouchDevice, useSettings } from './store/settings';
import { audio } from './systems/AudioSystem/AudioSystem';
import { Stadium } from './components/Stadium/Stadium';
import { Loading } from './components/HUD/Loading';
import { MenuScene } from './components/Menu/MenuScene';
import { MainMenu } from './components/Menu/MainMenu';
import { MatchSetup } from './components/Menu/MatchSetup';
import { TeamManagement } from './components/Menu/TeamManagement';
import { TournamentPage } from './components/Menu/TournamentPage';
import { TarkamPage } from './components/Menu/TarkamPage';
import { CustomPage } from './components/Menu/CustomPage';
import { useProgress } from './store/progress';
import { SettingsPage } from './components/UI/SettingsPage';
import { ControlsPage } from './components/UI/ControlsPage';
import { Hud } from './components/HUD/Hud';
import { Overlay } from './components/HUD/Overlay';
import { TouchControls } from './components/HUD/TouchControls';
import { PauseMenu } from './components/HUD/PauseMenu';
import { ResultScreen } from './components/HUD/ResultScreen';
import { RotateNotice } from './components/UI/RotateNotice';
import { installMobile } from './systems/mobile';
import { create } from 'zustand';
import { PostFX } from './components/Game/PostFX';
import { Page } from './components/UI/kit';

// Mesin fisika (WASM) dan scene laga dimuat terpisah supaya menu cepat muncul.
const loadMatch = () => import('./components/Game/MatchScene');
const MatchScene = lazy(() => loadMatch().then((m) => ({ default: m.MatchScene })));

/** Efek pasca-render dilepas otomatis bila GPU keteteran. */
const useFx = create<{ off: boolean }>(() => ({ off: false }));

/**
 * Resolusi dinamis: bila GPU tidak sanggup menjaga target FPS, resolusi render turun bertahap
 * (sampai 55%), lalu naik lagi pelan-pelan bila ada ruang.
 */
function DynamicRes({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr), fps = useSettings((s) => s.fps);
  const st = useRef({ k: 1, t: [] as number[], good: 0, last: 0, slow: 0 });
  useEffect(() => { st.current.k = 1; setDpr(max); useFx.setState({ off: false }); }, [max, fps, setDpr]);
  useFrame(() => {
    const s = st.current, now = performance.now(), dt = now - s.last; s.last = now;
    if (dt > 400) return; // tab tersembunyi atau sedang memuat
    if (s.t.push(dt) < 30) return;
    // tiga frame terburuk dibuang: satu sentakan memuat bukan tanda GPU keteteran
    const avg = s.t.sort((a, b) => a - b).slice(0, 27).reduce((a, b) => a + b, 0) / 27, want = 1000 / fps; s.t = [];
    // efek pasca-render paling mahal dan paling sedikit dirindukan: lepas dulu sebelum gambar dibuat buram
    if (avg > want * 1.18 && s.k < 0.8 && useSettings.getState().graphics === 'high' && !useFx.getState().off) { useFx.setState({ off: true }); s.k = 1; setDpr(max); }
    else if (avg > want * 1.18 && s.k > 0.55) { s.k = Math.max(0.55, s.k * Math.max(0.8, Math.sqrt(want / avg))); s.good = 0; setDpr(max * s.k); }
    // HP yang tetap berat di resolusi terendah: matikan bayangan dan detail
    else if (isTouchDevice && avg > want * 1.35 && useSettings.getState().graphics !== 'low') { if (++s.slow > 5) { s.slow = 0; useSettings.getState().set({ graphics: 'low' }); } }
    else if (avg < want * 1.05 && s.k < 1 && ++s.good > 16) { s.k = Math.min(1, s.k + 0.08); s.good = 0; setDpr(max * s.k); }
  });
  return null;
}

/** Pintu untuk pengujian otomatis; hanya ada di mode dev. */
function DevHook() {
  const get = useThree((s) => s.get);
  useEffect(() => { Object.assign(window, { __mengbal: { get, runtime, useGame, useSettings, useHud, useProgress, input } }); }, [get]);
  return null;
}

/** Pembatas FPS: merender hanya saat jatah waktu frame sudah tiba. */
function Ticker() {
  const invalidate = useThree((s) => s.invalidate), fps = useSettings((s) => s.fps);
  useEffect(() => {
    let id = 0, last = 0;
    const loop = (t: number) => {
      id = requestAnimationFrame(loop);
      if (t - last < 1000 / fps - 3) return;
      last = t; invalidate();
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [fps, invalidate]);
  return null;
}

class Guard extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) { return { err: e.message }; }
  render() {
    return this.state.err
      ? <div className="fatal"><h1>Aduh, macet.</h1><p>Game butuh WebGL 2. Coba muat ulang, atau pakai browser terbaru.</p><code>{this.state.err}</code><button onClick={() => location.reload()}>Muat ulang</button></div>
      : this.props.children;
  }
}

export function App() {
  const { screen, match, matchKey, paused } = useGame();
  const fxOff = useFx((s) => s.off);
  const graphics = useSettings((s) => s.graphics), scan = useSettings((s) => s.scanlines);
  const [dpr] = useState(() => Math.min(window.devicePixelRatio || 1, 2));
  const res = graphics === 'low' ? Math.min(0.7, dpr) : graphics === 'medium' ? Math.min(0.9, dpr) : Math.min(1.25, dpr);

  useEffect(() => {
    const go = () => audio.unlock(), stop = (e: Event) => e.preventDefault();
    // browser HP baru menganggap jari yang diangkat sebagai gesture, jadi pointerdown saja tidak cukup
    const wake = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    wake.forEach((n) => window.addEventListener(n, go));
    // cegah zoom cubit dan menu tekan-lama di browser HP
    document.addEventListener('gesturestart', stop); document.addEventListener('contextmenu', stop); document.addEventListener('dblclick', stop);
    return () => {
      wake.forEach((n) => window.removeEventListener(n, go));
      document.removeEventListener('gesturestart', stop); document.removeEventListener('contextmenu', stop); document.removeEventListener('dblclick', stop);
    };
  }, []);

  useEffect(installMobile, []);

  // begitu menu tenang, siapkan modul laga di latar
  useEffect(() => { const t = setTimeout(() => void loadMatch().then((m) => m.warmup()), 1200); return () => clearTimeout(t); }, []);

  const back = () => useGame.getState().go('menu');
  return (
    <Guard>
      <div className="stage">
        <Canvas frameloop="demand" shadows={graphics === 'low' ? false : 'percentage'} gl={{ antialias: graphics !== 'low', powerPreference: 'high-performance', toneMappingExposure: 1.3 }}
          camera={{ position: [0.4, 1.4, 7], fov: 36, near: 0.1, far: 220 }}>
          <Ticker />
          {import.meta.env.DEV && <DevHook />}
          <DynamicRes max={res} />
          {graphics === 'high' && !fxOff && <PostFX />}
          <Stadium />
          {match ? <Suspense fallback={null}><MatchScene key={matchKey} config={match} /></Suspense> : <MenuScene />}
        </Canvas>
        <div className={`grade${scan ? ' scan' : ''}${match || screen === 'custom' || screen === 'tournament' ? '' : ' dim'}`} />
      </div>
      {screen === 'menu' && <MainMenu />}
      {screen === 'setup' && <MatchSetup />}
      {screen === 'teams' && <TeamManagement />}
      {screen === 'tournament' && <TournamentPage />}
      {screen === 'tarkam' && <TarkamPage />}
      {screen === 'custom' && <CustomPage />}
      {screen === 'settings' && <Page title="Settings" onBack={back}><SettingsPage /></Page>}
      {screen === 'controls' && <Page title="Kontrol" onBack={back}><ControlsPage /></Page>}
      {screen === 'match' && <><Overlay /><Hud /><TouchControls />{paused && <PauseMenu />}</>}
      {screen === 'result' && <ResultScreen />}
      <Loading />
      <RotateNotice />
    </Guard>
  );
}
