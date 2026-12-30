import { useEffect, useRef, useState } from 'react';
import { runtime, useGame } from '@/store/game';
import { challengeById } from '@/systems/ChallengeSystem/challenges';
import { Crest } from '../UI/kit';
import { fmt } from './Hud';

export function ResultScreen() {
  const { match: m, restart, quit, go } = useGame(), first = useRef<HTMLButtonElement>(null);
  const [data] = useState(() => {
    const e = runtime.engine; if (!e) return null;
    const s = e.stats; return { best: e.best && { name: e.best.data.name, goals: e.best.goals, team: e.best.team }, gold: e.overtime !== null, ok: runtime.challenge?.status === 'done', w: e.winner, a: { ...s.teams[0] }, b: { ...s.teams[1] }, ca: s.combos[0], cb: s.combos[1], goals: [...s.goals], pa: s.possessionPct(0), ra: s.rating(0), rb: s.rating(1) };
  });
  useEffect(() => first.current?.focus(), []);
  if (!m || !data) return null;
  const { a, b, w } = data;
  const rows: [string, string | number, string | number][] = [
    ['Rating', data.ra.toFixed(1), data.rb.toFixed(1)], ['Penguasaan bola', `${data.pa}%`, `${100 - data.pa}%`],
    ['Tembakan (tepat)', `${a.shots} (${a.onTarget})`, `${b.shots} (${b.onTarget})`],
    ['Passing berhasil', `${a.passesOk}/${a.passes}`, `${b.passesOk}/${b.passes}`],
    ['Tackle berhasil', `${a.tacklesOk}/${a.tackles}`, `${b.tacklesOk}/${b.tackles}`], ['Penyelamatan', a.saves, b.saves],
    ['Style points', data.ca.banked, data.cb.banked], ['Combo terbesar', data.ca.best, data.cb.best],
    ['Trik (lawan dilewati)', `${data.ca.skills} (${a.beaten})`, `${data.cb.skills} (${b.beaten})`],
  ];
  const mission = challengeById(m.challenge), title = mission ? (data.ok ? 'Misi beres!' : 'Can beres') : w === null ? 'Seri!' : w === 0 ? 'Meunang!' : 'Eleh, euy';
  return (
    <main className="result" data-ui>
      <h1 className={(mission ? data.ok : w === 0) ? 'win' : ''}>{title}</h1>
      <div className="final"><Crest team={m.home} size={62} /><span>{m.home.name}</span><output>{a.goals} - {b.goals}</output><span>{m.away.name}</span><Crest team={m.away} size={62} /></div>
      <p className="verdict">{mission ? `${mission.title}: ${mission.desc}` : w === null ? 'Skor imbang sampai peluit panjang.' : `${(w === 0 ? m.home : m.away).name} menang${data.gold ? ' lewat gol emas' : ''}.`}</p>
      {data.best && <p className="mvp">Pemain terbaik <b>{data.best.name}</b> {(data.best.team ? m.away : m.home).name}{data.best.goals > 0 && `, ${data.best.goals} gol`}</p>}
      <div className="cols">
        <table><tbody>{rows.map(([l, x, y]) => <tr key={l}><td>{x}</td><th>{l}</th><td>{y}</td></tr>)}</tbody></table>
        <ul className="scorers">{data.goals.length ? data.goals.map((g, i) => <li key={i} className={g.team ? 'opp' : ''}><b>{fmt(g.time)}</b>{g.scorer}</li>) : <li>Tidak ada gol.</li>}</ul>
      </div>
      <nav className="row">{m.mode === 'tournament'
        ? <button className="go" ref={first} data-first data-back onClick={quit}>Lihat bagan</button>
        : <><button className="go" ref={first} data-first onClick={restart}>{mission && !data.ok ? 'Coba lagi' : 'Main lagi'}</button>
          {mission ? <button className="plain" data-back onClick={quit}>Daftar misi</button>
            : <><button className="plain" onClick={() => { useGame.setState({ match: null }); go('setup'); }}>Ganti tim</button><button className="plain" data-back onClick={quit}>Menu utama</button></>}</>}</nav>
    </main>
  );
}
