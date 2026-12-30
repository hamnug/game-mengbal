import { useGame } from '@/store/game';
import { isTouchDevice } from '@/store/settings';

type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
const doc = () => document as FsDoc, root = () => document.documentElement as FsEl;

export const isFullscreen = () => !!(document.fullscreenElement ?? doc().webkitFullscreenElement);
/** iPhone biasanya tidak punya API ini; di sana layar penuh lewat "Tambah ke Layar Utama". */
export const canFullscreen = () => !!(root().requestFullscreen ?? root().webkitRequestFullscreen);
/** sudah dibuka sebagai aplikasi dari layar utama */
export const isInstalled = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Harus dipanggil dari ketukan pengguna. Posisi mendatar hanya bisa dikunci saat layar penuh. */
export async function enterFullscreen() {
  try {
    if (!isFullscreen()) await (root().requestFullscreen ? root().requestFullscreen({ navigationUI: 'hide' }) : root().webkitRequestFullscreen?.());
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* browser menolak: game tetap jalan tanpa layar penuh */ }
}
export function toggleFullscreen() {
  if (!isFullscreen()) void enterFullscreen();
  else if (document.exitFullscreen) void document.exitFullscreen().catch(() => {});
  else doc().webkitExitFullscreen?.();
}

/** Perilaku khusus HP. Mengembalikan fungsi pembersih. */
export function installMobile() {
  const off: (() => void)[] = [];
  const on = (t: EventTarget, n: string, f: (e: Event) => void) => { t.addEventListener(n, f); off.push(() => t.removeEventListener(n, f)); };

  // keluar dari layar penuh di tengah laga (geser atau Esc) = pause, bukan kebobolan
  const fs = () => { const g = useGame.getState(); if (!isFullscreen() && g.screen === 'match' && !g.paused && !g.loading) g.setPaused(true); };
  on(document, 'fullscreenchange', fs); on(document, 'webkitfullscreenchange', fs);

  // layar jangan padam selama laga; API ini hanya ada di HTTPS atau localhost
  let lock: WakeLockSentinel | null = null, asking = false;
  const awake = () => {
    const g = useGame.getState(), want = g.screen === 'match' && !g.paused && !document.hidden;
    if (want && !asking && (!lock || lock.released) && navigator.wakeLock) {
      asking = true;
      navigator.wakeLock.request('screen').then((l) => { lock = l; }, () => {}).finally(() => { asking = false; });
    } else if (!want && lock) { void lock.release().catch(() => {}); lock = null; }
  };
  off.push(useGame.subscribe(awake)); on(document, 'visibilitychange', awake);

  if (!isTouchDevice) return () => off.forEach((f) => f());

  // ketukan pertama sekaligus masuk layar penuh; setelah itu pilihan pengguna dihormati
  if (canFullscreen() && !isInstalled()) {
    const first = (e: Event) => {
      window.removeEventListener('click', first, true);
      if (!(e.target as HTMLElement).closest?.('[data-fs]')) void enterFullscreen();
    };
    window.addEventListener('click', first, true); off.push(() => window.removeEventListener('click', first, true));
  }

  // tombol Back: laga -> pause, halaman lain -> menu, menu -> keluar seperti biasa
  const guard = () => { if (history.state?.mengbal !== 1) history.pushState({ mengbal: 1 }, ''); };
  off.push(useGame.subscribe((s) => { if (s.screen !== 'menu') guard(); }));
  on(window, 'popstate', () => {
    const g = useGame.getState();
    if (g.screen === 'menu') return;
    if (g.screen === 'match') { if (!g.paused) g.setPaused(true); else if (g.pausePage !== 'main') useGame.setState({ pausePage: 'main' }); }
    else if (g.screen === 'result') g.quit(); else g.go('menu');
    if (useGame.getState().screen !== 'menu') guard();
  });
  return () => off.forEach((f) => f());
}
