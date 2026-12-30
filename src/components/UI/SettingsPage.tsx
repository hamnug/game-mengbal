import { DEFAULTS, useSettings } from '@/store/settings';
import { input } from '@/game/controls/InputManager';
import { audio } from '@/systems/AudioSystem/AudioSystem';
import { Choice, Slider } from './kit';

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function SettingsPage() {
  const s = useSettings(), set = s.set;
  return (
    <div className="settings">
      <section><h2>Grafis</h2>
        <Choice label="Kualitas" value={s.graphics} onChange={(graphics) => set({ graphics })} options={[{ v: 'low', t: 'Low' }, { v: 'medium', t: 'Medium' }, { v: 'high', t: 'High' }]} />
        <Choice label="Frame rate" value={s.fps} onChange={(fps) => set({ fps })} options={[{ v: 30, t: '30 FPS' }, { v: 60, t: '60 FPS' }]} />
        <Choice label="Efek TV tabung" value={s.scanlines ? 1 : 0} onChange={(v) => set({ scanlines: !!v })} options={[{ v: 1, t: 'Nyala' }, { v: 0, t: 'Mati' }]} />
      </section>
      <section><h2>Suara</h2>
        <Slider label="Master" value={s.master} onChange={(master) => set({ master })} />
        <Slider label="Efek" value={s.sfx} onChange={(sfx) => { set({ sfx }); audio.play('kick', 0.8); }} />
        <Slider label="Musik" value={s.music} onChange={(music) => set({ music })} />
        <Slider label="Penonton" value={s.crowd} onChange={(crowd) => set({ crowd })} />
      </section>
      <section><h2>Permainan</h2>
        <Slider label="Jarak kamera" value={s.cameraZoom} onChange={(cameraZoom) => set({ cameraZoom })} />
        <Slider label="Camera sensitivity" value={s.cameraSens} onChange={(cameraSens) => set({ cameraSens })} />
        <Choice label="Guncangan kamera" value={s.shake ? 1 : 0} onChange={(v) => set({ shake: !!v })} options={[{ v: 1, t: 'Nyala' }, { v: 0, t: 'Mati' }]} />
        <Choice label="Getaran gamepad / HP" value={s.rumble ? 1 : 0} onChange={(v) => { set({ rumble: !!v }); if (v) input.rumble(0.6, 150); }} options={[{ v: 1, t: 'Nyala' }, { v: 0, t: 'Mati' }]} />
        <Choice label="Seringnya jurus" value={s.jurus ? s.jurusRate : 'mati'} onChange={(v) => set(v === 'mati' ? { jurus: false } : { jurus: true, jurusRate: v })} options={[{ v: 'mati', t: 'Mati' }, { v: 'jarang', t: 'Jarang' }, { v: 'sedang', t: 'Sedang' }, { v: 'sering', t: 'Sering' }]} />
        <Choice label="Sulitnya jurus" value={s.jurusLevel} disabled={!s.jurus} onChange={(jurusLevel) => set({ jurusLevel })} options={[{ v: 'ikut', t: 'Ikut lawan' }, { v: 'easy', t: 'Gampang' }, { v: 'normal', t: 'Sedang' }, { v: 'hard', t: 'Susah' }]} />
        <Choice label="Ganti pemain otomatis" value={s.autoSwitch ? 1 : 0} onChange={(v) => set({ autoSwitch: !!v })} options={[{ v: 1, t: 'Nyala' }, { v: 0, t: 'Mati' }]} />
      </section>
      <section><h2>Layar sentuh</h2>
        <Choice label="Tombol sentuh" value={s.touch} onChange={(touch) => set({ touch })} options={[{ v: 'auto', t: 'Otomatis' }, { v: 'on', t: 'Tampil' }, { v: 'off', t: 'Sembunyi' }]} />
        <Slider label="Button size" value={s.btnSize} min={0.75} max={1.2} onChange={(btnSize) => set({ btnSize })} show={pct} />
        <Slider label="Button opacity" value={s.btnOpacity} min={0.25} max={1} onChange={(btnOpacity) => set({ btnOpacity })} show={pct} />
        <Slider label="Joystick sensitivity" value={s.joySens} min={0.5} max={2} step={0.1} onChange={(joySens) => set({ joySens })} show={(v) => `${v.toFixed(1)}x`} />
        <Slider label="Joystick geser kanan" value={s.joyX} onChange={(joyX) => set({ joyX })} />
        <Slider label="Joystick geser atas" value={s.joyY} onChange={(joyY) => set({ joyY })} />
      </section>
      <button className="plain" onClick={() => { const { keys, pad, lineups, favTeam, looks, stadium, quickLevel, ...rest } = DEFAULTS; void [keys, pad, lineups, favTeam, looks, stadium, quickLevel]; set(rest); }}>Kembalikan setelan awal</button>
    </div>
  );
}
