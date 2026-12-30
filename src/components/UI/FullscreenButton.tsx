import { useEffect, useState } from 'react';
import { canFullscreen, isFullscreen, isInstalled, toggleFullscreen } from '@/systems/mobile';
import { isTouchDevice } from '@/store/settings';

/** Tombol layar penuh, atau petunjuk untuk iPhone yang tidak mendukungnya. */
export function FullscreenButton() {
  const [on, set] = useState(isFullscreen);
  useEffect(() => {
    const f = () => set(isFullscreen());
    document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); };
  }, []);
  if (isInstalled()) return null;
  if (canFullscreen()) return <button className="help" data-fs onClick={toggleFullscreen}>{on ? 'Keluar layar penuh' : 'Layar penuh'}</button>;
  return isTouchDevice ? <p className="fs-tip">Mau layar penuh? Tekan Bagikan, lalu Tambah ke Layar Utama.</p> : null;
}
