import { useEffect, useState } from 'react';
import { input, keyName } from '@/game/controls/InputManager';
import { SKILLS } from '@/systems/SkillSystem/skills';
import { ACTION_LABEL, DEFAULT_KEYS, DEFAULT_PAD, PAD_NAME, isTouchDevice, useSettings, type Action } from '@/store/settings';

const TOUCH: [string, [string, string][]][] = [
  ['Menyerang', [
    ['Umpan', 'Ketuk: operan mendatar. Geser atas atau bawah: umpan lambung.'],
    ['Terobos', 'Ketuk: operan ke ruang kosong. Geser atas atau bawah: terobosan lambung.'],
    ['Tembak', 'Ketuk: tendangan keras, tahan untuk menambah tenaga. Geser bawah: melengkung. Geser atas: cungkil.'],
    ['Stunning', 'Geser Umpan, Terobos, atau Tembak ke samping sampai bilah tenaga ungu. Lebih kencang dan akurat, tapi ayunannya lama.'],
    ['Lari', 'Tahan sambil mengarahkan analog.'],
    ['Jurus', 'Muncul saat bilah Hawa penuh. Ketuk di daerah lawan, lalu ketuk layar pas di zona hijau.'],
    ['Trik, Lindungi', 'Ketuk Trik untuk skill move, geser atas untuk trik spesial. Tahan Lindungi untuk menutup bola.'],
  ]],
  ['Bertahan', [
    ['Tekan', 'Tahan: mengejar pembawa bola. Geser atas dan tahan: satu rekan ikut menekan.'],
    ['Bayangi', 'Tahan sambil mengarahkan analog: menghadap bola dan menutup jalur ke gawang.'],
    ['Tekel', 'Ketuk saat dekat bola. Berlari sejajar lawan jadi adu pundak, sedikit lebih jauh jadi sliding.'],
    ['Ganti', 'Pindah ke pemain lain yang paling dekat dengan bola.'],
  ]],
];
function TouchGuide() {
  return (
    <details className="touch-guide" open={isTouchDevice}><summary>Pad virtual di layar sentuh</summary>
      <p className="lead">Tombol berganti sendiri saat kita menyerang atau bertahan. Geser tombolnya, lalu lepas.</p>
      <div>{TOUCH.map(([t, rows]) => <section key={t}><h2>{t}</h2><ul>{rows.map(([k, v]) => <li key={k}><b>{k}</b><span>{v}</span></li>)}</ul></section>)}</div>
    </details>
  );
}

/** Panduan kontrol sekaligus pengaturan ulang tombol. Tombol bentrok otomatis ditukar. */
export function ControlsPage() {
  const { keys, pad, set } = useSettings();
  const [wait, setWait] = useState<{ a: Action; dev: 'key' | 'pad' } | null>(null);

  useEffect(() => {
    if (!wait) return;
    if (wait.dev === 'key') {
      input.capture = (code) => {
        const next = { ...keys }, clash = (Object.keys(keys) as Action[]).find((k) => keys[k] === code);
        if (clash) next[clash] = keys[wait.a];
        next[wait.a] = code; set({ keys: next }); setWait(null);
      };
      return () => { input.capture = null; };
    }
    let id = 0, armed = false;
    const poll = () => {
      id = requestAnimationFrame(poll);
      const p = navigator.getGamepads?.().find((q) => q?.connected);
      const b = p?.buttons.findIndex((q) => q.pressed) ?? -1;
      if (b < 0) { armed = true; return; }
      if (!armed || b > 11) return;
      const next = { ...pad }, clash = (Object.keys(pad) as Action[]).find((k) => pad[k] === b);
      if (clash) next[clash] = pad[wait.a];
      next[wait.a] = b; set({ pad: next }); setWait(null);
    };
    poll();
    return () => cancelAnimationFrame(id);
  }, [wait, keys, pad, set]);

  return (
    <div className="controls">
      <TouchGuide />
      <p className="lead">Klik tombol untuk menggantinya, lalu tekan tombol baru. Di gamepad, gerak memakai left stick atau d-pad.</p>
      <table><thead><tr><th>Aksi</th><th>Keyboard</th><th>Gamepad</th></tr></thead><tbody>
        {(Object.keys(ACTION_LABEL) as Action[]).map((a) => (
          <tr key={a}><td>{ACTION_LABEL[a]}</td>
            <td><button className={wait?.a === a && wait.dev === 'key' ? 'wait' : ''} onClick={(e) => { e.currentTarget.blur(); setWait({ a, dev: 'key' }); }}>{wait?.a === a && wait.dev === 'key' ? 'Tekan…' : keyName(keys[a])}</button></td>
            <td>{pad[a] === undefined ? <span className="muted">Left stick</span>
              : <button className={wait?.a === a && wait.dev === 'pad' ? 'wait' : ''} onClick={() => setWait({ a, dev: 'pad' })}>{wait?.a === a && wait.dev === 'pad' ? 'Tekan…' : PAD_NAME[pad[a]!]}</button>}</td></tr>
        ))}
      </tbody></table>
      <aside><h2>Skill moves</h2>
        <table><tbody>{Object.values(SKILLS).map((k) => <tr key={k.name}><td>{k.name}</td><td>{k.how}</td><td>{k.points}</td></tr>)}
          <tr><td>Bicycle Kick</td><td>Shoot saat bola melayang dan membelakangi gawang</td><td>500</td></tr></tbody></table>
        <p className="lead">Arah dihitung dari hadap pemain. Di gamepad, sentak right stick ke arah trik, dan tahan LT untuk trik modifier. Di layar sentuh, geser Trik ke atas sebagai modifier.</p>
        <h2>Combo</h2><p className="lead">Sambung trik sebelum waktunya habis untuk menaikkan pengali sampai x5. Trik yang diulang nilainya setengah. Poin aman saat waktu habis, dobel kalau jadi gol, dan hilang kalau bola direbut.</p>
        <h2>Jurus</h2><p className="lead">Bilah Hawa terisi dari operan, trik, tekel, penyelamatan, dan waktu main. Kalau penuh, tekan tombol Jurus sambil membawa bola di daerah lawan, pilih sudut dengan arah atas atau bawah, lalu tekan Shooting pas di zona hijau. Saat lawan yang mengeluarkan jurus, tekan Shooting pas di zona hijau untuk menepis. Seringnya dan sulitnya jurus diatur di Pengaturan.</p>
        <h2>Trik dasar</h2><ul>
        <li>Tekan pass atau shoot sebelum bola datang untuk one-touch.</li>
        <li>Shoot saat bola melayang di dekat badan jadi voli atau sundulan.</li>
        <li>Arahkan stik ke atas atau bawah saat menembak untuk memilih sudut gawang.</li>
        <li>Tahan modifier lalu shoot: ditahan jadi finesse, diketuk jadi chip.</li>
        <li>Sprint sambil tackle jadi sliding. Meleset berarti ketinggalan.</li>
      </ul></aside>
      <button className="plain" onClick={() => set({ keys: DEFAULT_KEYS, pad: DEFAULT_PAD })}>Kembalikan tombol awal</button>
    </div>
  );
}
