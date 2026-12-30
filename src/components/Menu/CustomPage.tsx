import { useEffect, useState } from 'react';
import { teamById, TEAMS } from '@/data/teams';
import { CELEBRATION_NAME, type Look } from '@/data/players/types';
import { styled, useGame } from '@/store/game';
import { useSettings, type Custom } from '@/store/settings';
import { Choice, Crest, Page } from '../UI/kit';
import { useMenu } from './menuState';

const SKIN = ['#d9a77c', '#c08a5e', '#a87349', '#8d5f3c', '#75492c', '#573620'];
const HAIR = ['#15100d', '#3a2415', '#7a4a22', '#d6b25e', '#cfcac0', '#c8372d', '#ff5a14', '#38b6e8', '#35e0c8', '#8a4fd0'];
const GEAR = ['#ffffff', '#17171b', '#ff5a14', '#ffcf2e', '#c8ff2e', '#35e0c8', '#38b6e8', '#3b5bdb', '#ef7fa8', '#c8372d'];
/** warna bawaan tim selalu bisa dipilih kembali */
const gear = (own: string) => (GEAR.includes(own) ? GEAR : [own, ...GEAR]);
type Focus = 'head' | 'body' | 'feet';
const opt = <T extends string>(o: Record<T, string>) => (Object.keys(o) as T[]).map((v) => ({ v, t: o[v] }));

function Swatches({ label, value, colors, onChange }: { label: string; value: string; colors: string[]; onChange: (c: string) => void }) {
  return (
    <div className="choice" role="group" aria-label={label}><span>{label}</span>
      <div>{(colors.includes(value) ? colors : [value, ...colors]).map((c) => <button key={c} className="swatch" style={{ background: c }} aria-label={`${label} ${c}`} aria-pressed={c === value} onClick={() => onChange(c)} />)}</div></div>
  );
}

export function CustomPage() {
  const { favTeam, looks, set } = useSettings();
  const [id, setId] = useState(favTeam), [n, setN] = useState(0), [back, setBack] = useState(false), [focus, setFocus] = useState<Focus>('body');
  const base = teamById(id), raw = base.players[n], p = styled(raw, looks), l = p.look, own = looks[raw.id];
  useEffect(() => { useMenu.setState({ preview: { team: id, player: raw.id, focus, back } }); }, [id, raw.id, focus, back]);
  useEffect(() => () => useMenu.setState({ preview: null }), []);
  const put = (c: Custom) => { const now = useSettings.getState().looks; set({ looks: { ...now, [raw.id]: { ...now[raw.id], ...c } } }); };
  const look = <K extends keyof Look>(k: K) => (v: Look[K]) => put({ [k]: v } as Custom);
  const reset = () => { const { [raw.id]: _, ...rest } = looks; set({ looks: rest }); };
  const team = (d: number) => { setId(TEAMS[(TEAMS.indexOf(base) + d + TEAMS.length) % TEAMS.length].id); setN(0); };
  const number = (d: number) => {
    const used = base.players.filter((q) => q !== raw).map((q) => styled(q, looks).number);
    let v = p.number; do v = ((v - 1 + d + 99) % 99) + 1; while (used.includes(v)); put({ number: v });
  };
  const zone = (f: Focus) => ({ onPointerDown: () => setFocus(f), onFocus: () => setFocus(f) });
  return (
    <Page title="Player customization" className="clear" onBack={() => useGame.getState().go('menu')}>
      <div className="custom">
        <div className="pick-row slim"><button aria-label="Tim sebelumnya" onClick={() => team(-1)}>◀</button><Crest team={base} size={40} /><b>{base.name}</b><button aria-label="Tim berikutnya" onClick={() => team(1)}>▶</button></div>
        <div className="names">{base.players.map((q, i) => <button key={q.id} aria-pressed={i === n} onClick={() => setN(i)}>{q.name}</button>)}</div>
        <div {...zone('head')}>
          <Choice label="Rambut" value={l.hair} onChange={look('hair')} options={opt({ buzz: 'Cepak', short: 'Pendek', spiky: 'Jabrik', afro: 'Afro', mohawk: 'Mohawk', long: 'Panjang', dreads: 'Gimbal', bun: 'Cepol', fade: 'Fade', curly: 'Ikal', cornrows: 'Kepang', bald: 'Plontos' })} />
          <Swatches label="Warna rambut" value={l.hairColor} colors={HAIR} onChange={look('hairColor')} />
          <Choice label="Janggut" value={l.beard} onChange={look('beard')} options={opt({ none: 'Polos', stubble: 'Tipis', goatee: 'Dagu', mustache: 'Kumis', full: 'Lebat' })} />
          <Swatches label="Kulit" value={l.skin} colors={SKIN} onChange={look('skin')} />
        </div>
        <div {...zone('body')}>
          <Choice label="Atasan" value={l.top} onChange={look('top')} options={opt({ jersey: 'Jersey', oversized: 'Oversize', hoodie: 'Hoodie', tank: 'Kutang' })} />
          <Swatches label="Warna atasan" value={l.topColor ?? base.colors.primary} colors={gear(base.colors.primary)} onChange={look('topColor')} />
          <Choice label="Celana" value={l.bottom} onChange={look('bottom')} options={opt({ shorts: 'Pendek', long: 'Longgar', joggers: 'Training' })} />
          <Swatches label="Warna celana" value={l.bottomColor ?? base.colors.shorts} colors={gear(base.colors.shorts)} onChange={look('bottomColor')} />
          <Choice label="Aksesori" value={l.accessory} onChange={look('accessory')} options={opt({ none: 'Tanpa', cap: 'Topi', beanie: 'Kupluk', headband: 'Bandana', wristband: 'Gelang', sleeve: 'Manset' })} />
          {l.accessory !== 'none' && <Swatches label="Warna aksesori" value={l.accessoryColor} colors={GEAR} onChange={look('accessoryColor')} />}
          <div className="choice" role="group" aria-label="Nomor"><span>Nomor punggung</span><div className="num"><button aria-label="Nomor turun" onClick={() => number(-1)}>−</button><b>{p.number}</b><button aria-label="Nomor naik" onClick={() => number(1)}>+</button></div></div>
          <Choice label="Selebrasi" value={p.celebration} onChange={(celebration) => put({ celebration })} options={opt(CELEBRATION_NAME)} />
        </div>
        <div {...zone('feet')}>
          <Choice label="Model sepatu" value={l.shoeStyle} onChange={look('shoeStyle')} options={opt({ boots: 'Sepatu bola', sneakers: 'Sneakers', hightop: 'Hi-top' })} />
          <Swatches label="Warna sepatu" value={l.shoes} colors={GEAR} onChange={look('shoes')} />
          <Choice label="Kaus kaki" value={l.sockStyle} onChange={look('sockStyle')} options={opt({ high: 'Tinggi', low: 'Pendek' })} />
          <Swatches label="Warna kaus kaki" value={l.sockColor ?? base.colors.socks} colors={gear(base.colors.socks)} onChange={look('sockColor')} />
        </div>
        <div className="row"><button className="plain" onClick={() => setBack(!back)}>{back ? 'Lihat depan' : 'Lihat belakang'}</button><button className="plain" disabled={!own} onClick={reset}>Kembalikan aslinya</button></div>
      </div>
    </Page>
  );
}
