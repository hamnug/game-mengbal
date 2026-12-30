import { audio } from '@/systems/AudioSystem/AudioSystem';

/** Navigasi menu gaya konsol: panah / stik memindahkan fokus ke elemen terdekat di arah itu. */
type Dir = 'up' | 'down' | 'left' | 'right';
const items = () => [...document.querySelectorAll<HTMLElement>('[data-ui] button:not(:disabled), [data-ui] input, [data-ui] select')].filter((e) => e.offsetParent);

export function moveFocus(d: Dir) {
  const all = items();
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !all.includes(cur)) { (all.find((e) => e.dataset.first !== undefined) ?? all[0])?.focus(); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, bs = Infinity;
  for (const e of all) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const main = d === 'up' ? -dy : d === 'down' ? dy : d === 'left' ? -dx : dx;
    if (main < 4) continue;
    const s = main + Math.abs(d === 'up' || d === 'down' ? dx : dy) * 2.2;
    if (s < bs) { bs = s; best = e; }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' });
}
const goBack = () => document.querySelector<HTMLElement>('[data-back]')?.click();

export function installMenuNav() {
  const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  window.addEventListener('keydown', (e) => {
    if (!document.querySelector('[data-ui]')) return;
    const t = e.target as HTMLElement, slider = t instanceof HTMLInputElement || t instanceof HTMLSelectElement;
    const d = map[e.code];
    if (d && !(slider && (d === 'left' || d === 'right'))) { e.preventDefault(); moveFocus(d); }
    if (e.code === 'Escape') goBack();
  });
  document.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).closest('[data-ui]')) audio.play('hover'); });
  document.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest?.('button'); if (b?.closest('[data-ui]')) audio.play(b.dataset.back !== undefined ? 'back' : 'select'); });

  let held = '', next = 0;
  const poll = (now: number) => {
    requestAnimationFrame(poll);
    const p = navigator.getGamepads?.().find((q) => q?.connected);
    if (!p || !document.querySelector('[data-ui]')) { held = 'x'; return; }
    const b = (i: number) => p.buttons[i]?.pressed, x = p.axes[0], y = p.axes[1];
    const c = b(12) || y < -0.6 ? 'up' : b(13) || y > 0.6 ? 'down' : b(14) || x < -0.6 ? 'left' : b(15) || x > 0.6 ? 'right' : b(0) ? 'ok' : b(1) ? 'back' : '';
    if (c && (c !== held || (now > next && c !== 'ok' && c !== 'back')) && held !== 'x') {
      next = now + (c === held ? 120 : 380);
      if (c === 'ok') (document.activeElement as HTMLElement | null)?.click(); else if (c === 'back') goBack(); else moveFocus(c as Dir);
    }
    held = c && held === 'x' ? 'x' : c;
  };
  requestAnimationFrame(poll);
}
