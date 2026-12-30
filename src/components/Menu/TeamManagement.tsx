import { useState } from 'react';
import { TEAMS } from '@/data/teams';
import { ARCHETYPE_NAME, overall, STAT_LABEL, type Stats } from '@/data/players/types';
import { squad, useGame } from '@/store/game';
import { useSettings } from '@/store/settings';
import { Crest, Page } from '../UI/kit';

const ROLE = ['Kiper terbang', 'Kick-off / penyerang', 'Gelandang', 'Sayap / pemain ke-4', 'Bek (6 lawan 6)', 'Bek (6 lawan 6)'];

export function TeamManagement() {
  const { favTeam, lineups, set } = useSettings();
  const [id, setId] = useState(favTeam), [sel, setSel] = useState(0), [swap, setSwap] = useState(false);
  const team = squad(id), p = team.players[Math.min(sel, team.players.length - 1)];
  const click = (i: number) => {
    if (swap && i !== sel) {
      const ids = team.players.map((q) => q.id); [ids[sel], ids[i]] = [ids[i], ids[sel]];
      set({ lineups: { ...lineups, [id]: ids } });
    }
    setSwap(false); setSel(i);
  };
  return (
    <Page title="Team management" onBack={() => useGame.getState().go('menu')}>
      <div className="teams">
        <div className="team-tabs">{TEAMS.map((t) => <button key={t.id} aria-pressed={t.id === id} onClick={() => { setId(t.id); setSel(0); setSwap(false); }}><Crest team={t} size={44} /><span>{t.name}</span></button>)}</div>
        <ol className="squad">{team.players.map((q, i) => (
          <li key={q.id}><button className={i === sel ? 'on' : ''} aria-pressed={i === sel} onClick={() => click(i)}><b>{q.number}</b><span>{q.name}<small>{ROLE[i]}</small></span><em>{overall(q.stats)}</em></button></li>
        ))}</ol>
        <section className="card">
          <h2>{p.name}</h2><p>{ARCHETYPE_NAME[p.type]}</p>
          <dl>{(Object.keys(STAT_LABEL) as (keyof Stats)[]).map((k) => <div key={k}><dt>{STAT_LABEL[k]}</dt><dd><i style={{ width: `${p.stats[k]}%` }} /></dd><b>{p.stats[k]}</b></div>)}</dl>
          <div className="row">
            <button className="plain" onClick={() => setSwap(!swap)}>{swap ? 'Pilih pemain pengganti…' : 'Tukar posisi'}</button>
            <button className="plain" disabled={favTeam === id} onClick={() => set({ favTeam: id })}>{favTeam === id ? 'Tim favorit' : 'Jadikan favorit'}</button>
          </div>
        </section>
      </div>
    </Page>
  );
}
