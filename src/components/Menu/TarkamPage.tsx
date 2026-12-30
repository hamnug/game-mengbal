import { stadiumById } from '@/data/stadiums';
import { challengeMatch, useGame } from '@/store/game';
import { useProgress } from '@/store/progress';
import { CHALLENGES } from '@/systems/ChallengeSystem/challenges';
import { DIFFICULTIES, Page } from '../UI/kit';

export function TarkamPage() {
  const done = useProgress((s) => s.done), n = CHALLENGES.filter((c) => done[c.id]).length, next = CHALLENGES.find((c) => !done[c.id]);
  return (
    <Page title="Tarkam Challenge" onBack={() => useGame.getState().go('menu')}>
      <p className="lead">{n === CHALLENGES.length ? 'Semua misi beres. Kampung ini milikmu.' : `${n} dari ${CHALLENGES.length} misi beres. Pilih misi mana saja untuk mulai.`}</p>
      <div className="missions">{CHALLENGES.map((c) => (
        <button key={c.id} className={done[c.id] ? 'done' : ''} data-first={c === (next ?? CHALLENGES[0]) ? '' : undefined} onClick={() => useGame.getState().startMatch(challengeMatch(c))}>
          <h2>{c.title}</h2><em>{done[c.id] ? 'Beres' : DIFFICULTIES.find((d) => d.v === c.cfg.difficulty)?.t}</em>
          <p>{c.desc}</p><small>{stadiumById(c.cfg.stadium).name}, {c.cfg.size} lawan {c.cfg.size}, {c.cfg.duration / 60} menit</small>
        </button>
      ))}</div>
    </Page>
  );
}
