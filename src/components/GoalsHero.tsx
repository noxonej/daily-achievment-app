import { useState } from 'react';
import { ArrowDownRight, Check, ChevronLeft, ChevronRight, Flag, Pencil, Plus, Timer } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { todayKey } from '../lib/date';
import { contentText, goalUnit } from '../lib/contentText';
import { goalCreditsLeft } from '../lib/fairRewards';
import { focusTimer } from '../lib/focusTimer';
import { goalChoices, nextMilestone, suggestedStep } from '../lib/goalStep';
import { L } from '../lib/lang';
import { locale } from '../lib/locale';
import { t } from '../lib/prefs';
import './goalsHero.css';

/** A small alpine illustration. The flag marks the summit, the meter below shows real progress. */
function Summit() {
  return (
    <svg className="goal-summit" viewBox="0 0 165 125" fill="none" aria-hidden="true">
      <circle cx="100" cy="58" r="51" fill="#99daff" opacity=".06" />
      <circle cx="100" cy="58" r="40" fill="#99daff" opacity=".10" />
      <circle className="goal-sun" cx="100" cy="58" r="31" fill="#aee6ff" />
      <path d="M24 28h6m-3-3v6M133 19h8m-4-4v8M51 12h3m-1.5-1.5v3" stroke="#dcf3ff" strokeLinecap="round" />
      <path d="m0 106 48-57 26 26 16-9 12 13 40-35 23 14v65H0Z" fill="#416692" />
      <path d="m31 69 17-20 19 19-17-10 2 8-7-6Z" fill="#94cafa" />
      <path d="m7 123 31-36 19-12 28-37 16 24 13 6 46 55Z" fill="#578fbd" />
      <path d="m85 38-4 30-12 13-9 22-18 20h118l-46-55-13-6Z" fill="#264770" />
      <path d="M52 79l33-41 16 24 13 6 12 14-29-15-9-15-2 14-7-5-7 12-1-8Z" fill="#d7f0ff" />
      <path d="m0 107 34-15 33 20 24-19 20 5 54-35v62H0Z" fill="#193454" />
      <path d="m0 94 18 2 61 19 58-19 28-2v31H0Z" fill="#11253f" />
      <path d="M85 38V16" stroke="#eef9ff" strokeWidth="1.5" strokeLinecap="round" />
      <path className="goal-flag" d="M86 16h19l-5 5 5 5H86Z" fill="#ffd186" />
    </svg>
  );
}

export function GoalsHero({ onOpen, onAdd }: { onOpen: (section: 'goals') => void; onAdd: () => void }) {
  const { state, dispatch } = useApp();
  const today = todayKey();
  const [picked, setPicked] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const choices = goalChoices(state.goals, today);
  const index = Math.max(0, choices.findIndex((g) => g.id === picked));
  const goal = choices[index];
  if (!goal) {
    return (
      <section className="goal-route goal-route-empty">
        <Summit />
        <h2>{L('What do you want to improve?', 'Ką nori patobulinti?')}</h2>
        <button type="button" className="goal-primary" onClick={onAdd}>
          <Plus size={17} /> {t('goals.set')}
        </button>
      </section>
    );
  }

  const title = contentText(goal.title);
  const milestone = nextMilestone(goal);
  const frac = Math.min(1, Math.max(0, goal.progress / goal.target));
  const canAdvance = goalCreditsLeft(goal, today) > 0;
  const tasks = state.dayLogs[today]?.quickTasks ?? [];
  const suffix = ' · ' + title;
  const draftKey = today + ':' + goal.id;
  // Reopen today's latest step after a tab change without adding a second copy to the save.
  const saved = tasks.findLast((task) => task.text.endsWith(suffix));
  const draft = drafts[draftKey] ?? saved?.text.slice(0, -suffix.length) ?? suggestedStep(goal);
  const taskText = draft.trim() + suffix;
  const added = tasks.find((task) => task.text === taskText);
  const switchGoal = (direction: number) => setPicked(choices[(index + direction + choices.length) % choices.length].id);
  const jump = () => {
    onOpen('goals');
    requestAnimationFrame(() => {
      const card = document.getElementById('goal-' + goal.id);
      if (!card) return;
      const reduce = document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
      card.focus({ preventScroll: true });
      card.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
    });
  };

  return (
    <section className="goal-route" aria-label={t('goals.eyebrow')}>
      <Summit />
      <div className="goal-route-top">
        <span><Flag size={14} /> {L('Today’s step', 'Šiandienos žingsnis')}</span>
        {choices.length > 1 && (
          <div className="goal-pager">
            <button type="button" aria-label={L('Previous goal', 'Ankstesnis tikslas')} onClick={() => switchGoal(-1)}><ChevronLeft size={17} /></button>
            {index + 1} / {choices.length}
            <button type="button" aria-label={L('Next goal', 'Kitas tikslas')} onClick={() => switchGoal(1)}><ChevronRight size={17} /></button>
          </div>
        )}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="goal-heading" key={goal.id}>
          <button type="button" className="goal-jump" onClick={jump}>
            <span>{title}</span> <ArrowDownRight size={17} />
          </button>
          <p>
            <strong>{goal.progress.toLocaleString(locale())}</strong> / {goal.target.toLocaleString(locale())} {goalUnit(goal.unit, goal.target)}
          </p>
        </div>
        <div className="goal-meter" aria-hidden="true">
          <span style={{ transform: 'scaleX(' + frac + ')' }} />
          {milestone < goal.target && <i style={{ left: (100 * milestone / goal.target) + '%' }} />}
        </div>
        <p className="goal-checkpoint">
          <span>{L('Next milestone', 'Kita gairė')} · {milestone.toLocaleString(locale())} {goalUnit(goal.unit, milestone)}</span>
          <strong>{Math.floor(frac * 100)}%</strong>
        </p>
      </div>
      {canAdvance ? (
        <>
          <label className="goal-step">
            <Pencil size={15} />
            <input
              key={draftKey}
              type="text"
              value={draft}
              onChange={(event) => setDrafts({ ...drafts, [draftKey]: event.target.value })}
              aria-label={L('Today’s step', 'Šiandienos žingsnis')}
              maxLength={120}
              autoComplete="off"
            />
          </label>
          <div className="goal-options">
            <button
              type="button"
              className="goal-primary"
              disabled={!!added || !draft.trim()}
              onClick={() => dispatch({ type: 'ADD_QUICK_TASK', text: taskText })}
            >
              {added ? <Check size={17} /> : <Plus size={17} />}
              <span aria-live="polite">{added ? L('Added to Today', 'Įtraukta į šiandieną') : L('Add to Today', 'Pridėti prie šiandienos')}</span>
            </button>
            <button
              type="button"
              className="goal-focus"
              disabled={!draft.trim()}
              onClick={() => focusTimer.open(taskText, added && !added.done ? { kind: 'task', id: added.id, date: today } : undefined)}
            >
              <Timer size={17} /> {L('Focus', 'Dėmesys')}
            </button>
          </div>
        </>
      ) : (
        <p className="goal-reached"><Check size={17} /> {L('Done for today · more tomorrow', 'Šiandien jau viskas · daugiau rytoj')}</p>
      )}
    </section>
  );
}
