import { useEffect, useState } from 'react';
import { TEAMS, type TeamData } from '@/data/teams';
import { STADIUMS } from '@/data/stadiums';
import { jurusOf } from '@/systems/JurusSystem/jurus';
import { overall } from '@/data/players/types';
import type { Difficulty } from '@/game/constants';
import { useGame, versus } from '@/store/game';
import { useSettings } from '@/store/settings';
import { Crest, Cycle, DIFFICULTIES, Page } from '../UI/kit';

const avg = (t: TeamData, k: 'speed' | 'shooting' | 'dribbling' | 'defense') => Math.round(t.players.reduce((a, p) => a + p.stats[k], 0) / t.players.length);

const STATS = [['Lari', 'speed'], ['Ngocek', 'dribbling'], ['Tembak', 'shooting'], ['Tahan', 'defense']] as const;

function TeamPick({ label, tone, team, set, on, focus }: { label: string; tone: 'home' | 'away'; team: TeamData; set: (d: number) => void; on: boolean; focus: () => void }) {
  const jurusOn = useSettings((s) => s.jurus);
  return (
    <section className={`pick ${tone}${on ? ' on' : ''}`}>
      <button className="who" aria-pressed={on} onClick={focus}>{label}</button>
      <div className="pick-row">
        <button aria-label={`${label}: tim sebelumnya`} onClick={() => { focus(); set(-1); }}>◀</button>
        <Crest team={team} size={112} />
        <button aria-label={`${label}: tim berikutnya`} onClick={() => { focus(); set(1); }}>▶</button>
      </div>
      <h2>{team.name}</h2><p>{jurusOn ? <>Jurus: <b>{jurusOf(team.id).name}</b></> : team.motto}</p>
      <dl>{STATS.map(([n, k]) => { const v = avg(team, k), b = Math.max(1, Math.min(5, Math.round((v - 50) / 7))); return <div key={k}><dt>{n}</dt><dd role="img" aria-label={`${v}`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= b ? 'f' : ''} />)}</dd></div>; })}</dl>
      <small>Rata-rata skuad {Math.round(team.players.reduce((a, p) => a + overall(p.stats), 0) / team.players.length)}</small>
    </section>
  );
}

export function MatchSetup() {
  const fav = useSettings((s) => s.favTeam), saved = useSettings((s) => s.stadium);
  const [stadium, setSt] = useState(saved);
  // bangun pratinjau 3D setelah pengguna berhenti menggeser pilihan
  useEffect(() => { const t = setTimeout(() => useSettings.getState().set({ stadium }), 280); return () => clearTimeout(t); }, [stadium]);
  const [ids, setIds] = useState<[number, number]>(() => { const h = Math.max(0, TEAMS.findIndex((t) => t.id === fav)); return [h, (h + 1) % TEAMS.length]; });
  /** kartu yang sedang dipilih: 0 = tim kamu, 1 = lawan */
  const [side, setSide] = useState<0 | 1>(0);
  const [size, setSize] = useState<3 | 4>(3), [duration, setDur] = useState(180), [difficulty, setDiff] = useState<Difficulty>('normal');
  const n = TEAMS.length, st = STADIUMS.find((s) => s.id === stadium) ?? STADIUMS[0];
  // memilih tim yang sudah dipakai sisi lain berarti bertukar tempat
  const choose = (s: 0 | 1, i: number) => setIds(([h, a]) => (s === 0 ? [i, i === a ? h : a] : [i === h ? a : h, i]));
  const move = (s: 0 | 1, d: number) => { const other = ids[1 - s]; let i = (ids[s] + d + n) % n; if (i === other) i = (i + d + n) % n; choose(s, i); };
  const start = () => useGame.getState().startMatch({
    ...versus(TEAMS[ids[0]].id, TEAMS[ids[1]].id), size: st.open ? 6 : size, duration, difficulty, stadium: st.id,
  });

  return (
    <Page title="Pilih tim" className="venue-view" onBack={() => useGame.getState().go('menu')} foot={<button className="go" data-first onClick={start}>Hayu maen</button>}>
      <div className="setup">
        <TeamPick label="Tim kamu" tone="home" team={TEAMS[ids[0]]} set={(d) => move(0, d)} on={side === 0} focus={() => setSide(0)} />
        <div className="rules">
          <strong className="vs" aria-hidden>VS</strong>
          <div className="crests" role="group" aria-label={side ? 'Pilih lawan' : 'Pilih tim kamu'}>{TEAMS.map((t, i) => <button key={t.id} title={t.name} aria-label={t.name} className={i === ids[0] ? 'home' : i === ids[1] ? 'away' : ''} onClick={() => choose(side, i)}><Crest team={t} size={40} /></button>)}</div>
          <Cycle label="Lapangan" hint={`${st.place}. ${st.feel}`} value={st.id} onChange={setSt} options={STADIUMS.map((s) => ({ v: s.id, t: s.name }))} />
          {st.open ? <Cycle label="Format" value={6} onChange={() => {}} options={[{ v: 6, t: '6 lawan 6' }]} /> : <Cycle label="Format" value={size} onChange={setSize} options={[{ v: 3, t: '3 lawan 3' }, { v: 4, t: '4 lawan 4' }]} />}
          <Cycle label="Lama main" value={duration} onChange={setDur} options={[2, 3, 5, 10].map((m) => ({ v: m * 60, t: `${m} menit` }))} />
          <Cycle label="Tingkat lawan" value={difficulty} onChange={setDiff} options={DIFFICULTIES} />
        </div>
        <TeamPick label="Lawan" tone="away" team={TEAMS[ids[1]]} set={(d) => move(1, d)} on={side === 1} focus={() => setSide(1)} />
      </div>
    </Page>
  );
}
