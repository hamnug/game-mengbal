import { useEffect, useState } from 'react';
import { TEAMS, teamById } from '@/data/teams';
import { stadiumById } from '@/data/stadiums';
import type { Difficulty } from '@/game/constants';
import { tournamentMatch, useGame } from '@/store/game';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { createTournament, currentTie, ROUND_NAME, roundVenue, winnerOf, type Tie } from '@/systems/TournamentSystem/tournament';
import { audio } from '@/systems/AudioSystem/AudioSystem';
import { Choice, Crest, DIFFICULTIES, Page } from '../UI/kit';

function TieBox({ tie, me }: { tie?: Tie; me: string }) {
  const w = tie && winnerOf(tie);
  return (
    <div className="tie">{(['a', 'b'] as const).map((k) => {
      const id = tie?.[k];
      if (!id) return <div key={k} className="empty">Menunggu</div>;
      const t = teamById(id);
      return <div key={k} className={`${w && w !== id ? 'out' : ''}${id === me ? ' me-team' : ''}`}><Crest team={t} size={26} /><span>{t.name}</span><b>{k === 'a' ? tie.ga : tie.gb}</b></div>;
    })}</div>
  );
}

function Start() {
  const fav = useSettings((s) => s.favTeam);
  const [team, setTeam] = useState(fav), [size, setSize] = useState<3 | 4>(3), [duration, setDur] = useState(120), [diff, setDiff] = useState<Difficulty>('normal');
  return (
    <Page title="Turnamen Keun" onBack={() => useGame.getState().go('menu')} foot={<button className="go" data-first onClick={() => useProgress.setState({ tournament: createTournament(team, diff, duration, size) })}>Mulai turnamen</button>}>
      <div className="cup-start">
        <p className="lead">Delapan tim, sistem gugur. Kalau seri, laga lanjut sampai ada gol emas. Lawan di final satu tingkat lebih sulit.</p>
        <div className="team-grid">{TEAMS.map((t) => <button key={t.id} aria-pressed={t.id === team} onClick={() => setTeam(t.id)}><Crest team={t} size={48} /><span>{t.name}</span></button>)}</div>
        <div className="cup-rules">
          <Choice label="Format" value={size} onChange={setSize} options={[{ v: 3, t: '3 lawan 3' }, { v: 4, t: '4 lawan 4' }]} />
          <Choice label="Durasi" value={duration} onChange={setDur} options={[2, 3, 5].map((m) => ({ v: m * 60, t: `${m} mnt` }))} />
          <Choice label="Lawan" value={diff} onChange={setDiff} options={DIFFICULTIES} />
        </div>
      </div>
    </Page>
  );
}

export function TournamentPage() {
  const { tournament: t, trophies } = useProgress(), [sure, setSure] = useState(false);
  const won = t?.status === 'won';
  useEffect(() => { if (won) audio.play('trophy'); }, [won]);
  if (!t) return <Start />;
  const tie = currentTie(t), active = t.status === 'active', foe = tie && teamById(tie.a === t.team ? tie.b : tie.a);
  const fresh = () => useProgress.setState({ tournament: null });
  return (
    <Page title="Turnamen Keun" className={t.status === 'won' ? 'clear' : ''} onBack={() => useGame.getState().go('menu')} foot={active
      ? <div className="row"><button className="go" data-first onClick={() => useGame.getState().startMatch(tournamentMatch(t))}>Maen {ROUND_NAME[t.round].toLowerCase()}</button>
        <button className="plain" onClick={() => (sure ? fresh() : setSure(true))}>{sure ? 'Yakin? Turnamen ini hilang' : 'Turnamen baru'}</button></div>
      : <button className="go" data-first onClick={fresh}>Turnamen baru</button>}>
      <div className="cup">
        <div className="cup-head">
          <h2>{t.status === 'won' ? 'Juara!' : t.status === 'lost' ? 'Tersingkir' : ROUND_NAME[t.round]}</h2>
          <p>{t.status === 'won' ? `${teamById(t.team).name} bawa pulang piala.` : t.status === 'lost' ? `Juaranya ${teamById(t.champion ?? t.team).name}.` : `Lawan ${foe?.name} di ${stadiumById(roundVenue(t)).name}.`}</p>
          <span>Piala di lemari: <b>{trophies}</b></span>
        </div>
        <div className="bracket">{ROUND_NAME.map((n, i) => (
          <section key={n} className={active && i === t.round ? 'now' : ''}><h3>{n}</h3>{Array.from({ length: 4 >> i }, (_, k) => <TieBox key={k} tie={t.rounds[i]?.[k]} me={t.team} />)}</section>
        ))}</div>
      </div>
    </Page>
  );
}
