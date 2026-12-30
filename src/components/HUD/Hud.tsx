import { useEffect, useRef } from 'react';
import { runtime, useGame, useHud } from '@/store/game';
import { input } from '@/game/controls/InputManager';
import { COURT } from '@/game/constants';
import { DRILLS } from '@/systems/ScoreSystem/practice';
import { challengeById } from '@/systems/ChallengeSystem/challenges';
import { stadiumById } from '@/data/stadiums';
import { Crest, PadIcon, plate } from '../UI/kit';
import { HawaBar, JurusHud } from './JurusHud';

export const fmt = (s: number) => { const t = Math.ceil(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

function Radar() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let id = 0, n = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const e = runtime.engine, g = ref.current?.getContext('2d');
      if (!e || !g || n++ % 3) return;
      const W = 200, H = 120, X = (x: number) => ((x + COURT.halfL) / (2 * COURT.halfL)) * (W - 16) + 8, Y = (z: number) => ((z + COURT.halfW) / (2 * COURT.halfW)) * (H - 16) + 8;
      const mine = plate(e.cfg.home).background, foe = plate(e.cfg.away).background;
      g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(242,240,234,.45)'; g.lineWidth = 2;
      g.strokeRect(8, 8, W - 16, H - 16); g.beginPath(); g.moveTo(W / 2, 8); g.lineTo(W / 2, H - 8); g.stroke();
      for (const p of e.players) {
        const me = p === e.controlled;
        g.fillStyle = p.team === 0 ? mine : foe; g.strokeStyle = me ? '#ffd21f' : '#fff4de'; g.lineWidth = me ? 3.5 : 1.5;
        g.beginPath(); g.arc(X(p.pos.x), Y(p.pos.z), me ? 7 : 5, 0, 7); g.fill(); g.stroke();
      }
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X(e.ballPos.x), Y(e.ballPos.z), 3.5, 0, 7); g.fill();
    };
    draw(); return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} className="radar" width={200} height={120} aria-hidden />;
}

function PowerBar() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const f = () => {
      id = requestAnimationFrame(f);
      // geser ke samping = stunning: bilah ungu, dan operan stunning selalu bertenaga penuh
      const h = input.padHeld, stun = h?.swipe === 'side', c = stun && h.a !== 'shoot' ? 1 : runtime.engine?.charge ?? 0;
      ref.current?.classList.toggle('stun', stun);
      if (ref.current) { ref.current.style.opacity = c > 0 ? '1' : '0'; (ref.current.firstChild as HTMLElement).style.transform = `scaleX(${c})`; ref.current.classList.toggle('hot', !stun && c > 0.92); }
    };
    f(); return () => cancelAnimationFrame(id);
  }, []);
  return <div className="power" ref={ref}><i /></div>;
}

export function Hud() {
  const m = useGame((s) => s.match)!, h = useHud();
  const [a, b] = h.score, mission = challengeById(m.challenge);
  const open = stadiumById(m.stadium).open, line = h.phase === 'intro' && open && !m.practice;
  return (
    <div className={`hud${line ? ' line-up' : ''}${h.cine ? ' in-cine' : ''}`}>
      <JurusHud />
      {!m.practice ? (
        <div className="board">
          <div className={`side${h.owner === 0 ? ' has' : ''}`} style={plate(m.home)}><Crest team={m.home} size={46} /><span title={m.home.name}>{m.home.name}</span></div>
          <output aria-label="Skor" key={`${a}-${b}`}>{a}<i>-</i>{b}</output>
          <div className={`side away${h.owner === 1 ? ' has' : ''}`} style={plate(m.away)}><span title={m.away.name}>{m.away.name}</span><Crest team={m.away} size={46} /></div>
          <div className="under"><time className={h.overtime || (h.clock < 15 && h.phase === 'playing') ? 'late' : ''}>{h.overtime ? 'GOL EMAS' : fmt(h.phase === 'intro' ? m.duration : h.clock)}</time>
            <i className="mom" role="img" aria-label="Tekanan"><em style={{ width: `${h.momentum * 100}%`, background: plate(m.home).background }} /><em style={{ flex: 1, background: plate(m.away).background }} /></i>
            {open ? <b>{h.day}</b> : <b>{h.style[0]} - {h.style[1]}</b>}</div>
          {mission && h.mission && <span className={`mission ${h.mission.status}`}>{mission.title}: {mission.desc} <b>{Math.min(h.mission.n, h.mission.goal)}/{h.mission.goal}</b></span>}
        </div>
      ) : (
        <ul className="drills"><li className="t">Latihan Hola</li>{DRILLS.map((d) => { const n = Math.min(d.goal, h.drills[d.id] ?? 0); return <li key={d.id} className={n >= d.goal ? 'done' : ''}><span>{d.label}</span><b>{n}/{d.goal}</b></li>; })}</ul>
      )}
      <button className="pause-btn" aria-label="Pause" onClick={(e) => { e.currentTarget.blur(); useGame.getState().setPaused(true); }}><svg viewBox="0 0 24 24" width="22" height="22"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg></button>
      {line && <><i className="wipe" /><div className="intro-card"><small>Tuan rumah</small><div style={plate(m.home)}><Crest team={m.home} size={84} /><b>{m.home.name}</b></div><p>{m.home.motto}</p></div></>}
      {h.goal && h.phase === 'goal' && <div className="scorer-card"><Crest team={h.goal.side ? m.away : m.home} size={46} /><div><b>{h.goal.name}</b><span>{h.goal.own ? 'Bunuh diri' : h.goal.team}</span></div></div>}
      {(line || h.phase === 'goal') && <button className="skip" onClick={(e) => { e.currentTarget.blur(); runtime.engine?.skip(); }}><PadIcon k="x" />Lewati</button>}
      {h.phase === 'intro' && !open && !m.practice && <div className="versus"><Crest team={m.home} size={54} /><b>{m.home.name}</b><i>lawan</i><b>{m.away.name}</b><Crest team={m.away} size={54} /><span>{stadiumById(m.stadium).name}, {stadiumById(m.stadium).place}</span></div>}
      {h.banner && <div key={h.banner.id} className={`banner ${h.banner.tone}`} role="status"><strong>{h.banner.text}</strong>{h.banner.sub && <span>{h.banner.sub}</span>}</div>}
      {(h.combo || h.trick) && (
        <div className="combo" role="status">
          <span className="cur">{h.trick || h.combo?.name}</span>
          {h.combo && <><div><strong key={h.combo.count}>x{h.combo.mult}</strong><b>{h.combo.pending}</b></div><i><em style={{ transform: `scaleX(${Math.max(0, h.combo.t)})` }} /></i></>}
        </div>
      )}
      {h.toast && <div key={h.toast.id} className={`toast ${h.toast.tone}`} role="status">{h.toast.text}</div>}
      <PowerBar />
      {h.controlled && <div className="me"><b>{h.controlled}</b>{open ? <i className={h.energy < 0.3 ? 'low' : ''}><em style={{ transform: `scaleX(${h.energy})` }} /></i> : <span>{h.controlledType}</span>}<HawaBar /></div>}
      <Radar />
    </div>
  );
}
