import { useState } from 'react';
import { stadiumById } from '@/data/stadiums';
import { useGame } from '@/store/game';
import { Crest } from '../UI/kit';

const TIPS = [
  'Tahan shoot saat bola melayang untuk voli atau sundulan.', 'Trik yang sama dua kali berturut-turut nilainya tinggal setengah.',
  'Gol saat combo masih hidup menggandakan poinnya.', 'Shield ball membuat bek jauh lebih sulit merebut bola.', 'Fake shot: tahan shoot, lalu tekan skill.',
  'Di pasir bola cepat berhenti. Oper lebih keras.', 'Rainbow Flick lalu shoot dengan modifier bisa jadi salto.', 'Di lapangan berdinding, bola boleh dipantulkan untuk mengelabui lawan.',
  'Di Lapang Tarkam bola bisa keluar. Lawan yang mengambil lemparannya.', 'Lari menguras tenaga. Lepas sebentar supaya bilah hijaunya pulih.',
];
export function Loading() {
  const m = useGame((s) => s.loading), [tip] = useState(() => (Math.random() * TIPS.length) | 0);
  if (!m) return null;
  const st = stadiumById(m.stadium);
  return (
    <div className="loading" role="status">
      <div className="vs"><Crest team={m.home} size={96} /><b>{m.home.name}</b>{!m.practice && <><i>lawan</i><b>{m.away.name}</b><Crest team={m.away} size={96} /></>}</div>
      <h2>{st.name}</h2><p>{st.place}. {st.feel}.</p><small>{TIPS[(tip + m.home.name.length + m.away.name.length) % TIPS.length]}</small>
    </div>
  );
}
