import { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { addDaysToKey, todayKey } from '../../lib/date';
import { L, isLt } from '../../lib/lang';
import { COINS_FINISH, COINS_PER_RIGHT, DAILY5_COUNT, PERFECT_BONUS, TOPIC_NAME, daily5Coins, isPerfect, optionOrder, pickDaily5, quizLesson, quizStreak } from '../../lib/daily5';
import { QUIZ_MILESTONES, nextMilestone, quizBest, readyRare } from '../../lib/quizRewards';
import { QuizRewards } from './QuizRewards';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import '../verify/verify.css';

function useToday() {
  const { state } = useApp();
  const day = todayKey();
  const rec = state.quiz?.days[day];
  const ids = rec?.ids ?? pickDaily5(state.quiz, day, state.createdAt ?? '');
  const answers = rec?.answers ?? [];
  return { state, day, ids, answers };
}

/** The Daily 5 card on Today: five questions a day that explain every answer. */
export function Daily5Card() {
  const { state, day, ids, answers } = useToday();
  const [open, setOpen] = useState(false);
  if (!ids.length) return null;
  const done = answers.length >= ids.length;
  const right = answers.filter((a) => a.right).length;
  const streak = quizStreak(state.quiz, day);
  const ready = readyRare(state.quiz, day);
  const next = nextMilestone(state.quiz, day);
  const toNext = next ? next.days - quizBest(state.quiz, day) : 0;
  return (
    <>
      <button onClick={() => setOpen(true)} className="daily5-card w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-left" aria-label={L('Daily 5 quiz', 'Dienos 5 klausimai')}>
        <span className="shrink-0 w-10 h-10 rounded-xl bg-violet-500/15 text-violet-200 flex items-center justify-center">
          <Icon name={done ? '✓' : '💡'} size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-white">{L('Daily 5', 'Dienos 5')}</span>
          <span className="block text-xs text-slate-400">
            {done
              ? L(`${right} of ${ids.length} right · see you tomorrow`, `Teisingai ${right} iš ${ids.length} · iki rytojaus`)
              : answers.length
                ? L(`${answers.length} of ${ids.length} answered`, `Atsakyta ${answers.length} iš ${ids.length}`)
                : L(`${ids.length} quick questions · 2–4 min · up to ${ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS} coins`, `${ids.length} trumpi klausimai · 2–4 min · iki ${ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS} monetų`)}
          </span>
          {ready.length > 0 ? (
            <span className="block text-[11px] font-bold text-amber-300">🎁 {L('A rare streak prize is ready to collect!', 'Laukia retas serijos prizas!')}</span>
          ) : (
            next && (
              <span className="block text-[11px] text-violet-200/80">
                🎁 {L(`${toNext} more ${toNext === 1 ? 'day' : 'days'} to: ${next.name[0]}`, `Dar ${toNext} d. iki: ${next.name[1]}`)}
              </span>
            )
          )}
        </span>
        {streak > 0 && (
          <span className="shrink-0 text-[11px] font-bold text-amber-200" title={L('Quiz days in a row (weekends never break it)', 'Klausimų dienos iš eilės (savaitgaliai serijos nenutraukia)')}>
            🔥 {streak}
          </span>
        )}
        <span className="shrink-0 flex gap-1" aria-hidden="true">
          {ids.map((id, i) => (
            <span key={id} className={`w-1.5 h-4 rounded-full ${i < answers.length ? (answers[i].right ? 'bg-emerald-400' : 'bg-rose-400') : 'bg-white/15'}`} />
          ))}
        </span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={L('Daily 5', 'Dienos 5')}>
        {open && <Daily5Body onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function Daily5Body({ onClose }: { onClose: () => void }) {
  const { state, day, ids, answers } = useToday();
  const { dispatch } = useApp();
  // The question whose answer is on screen (stays until "Next").
  const [showing, setShowing] = useState<string | null>(null);
  const [sure, setSure] = useState<boolean | undefined>(undefined);
  const current = showing ?? ids[answers.length];
  const finished = !showing && answers.length >= ids.length;

  if (finished) {
    const right = answers.filter((a) => a.right).length;
    const coins = daily5Coins(state.quiz?.days[day]);
    const tomorrow = Object.values(state.quiz?.cards ?? {}).filter((c) => c.due <= addDaysToKey(day, 1)).length;
    return (
      <div className="space-y-4 text-center">
        <div className="verify-proven">
          <span className="verify-proven__badge"><Icon name="💡" size={22} /></span>
          <p className="font-display text-xl font-bold text-white">{L(`${right} of ${ids.length} right`, `Teisingai ${right} iš ${ids.length}`)}</p>
          <p className="text-sm text-slate-300">{L(`+${coins} coins`, `+${coins} monetų`)} · 🔥 {quizStreak(state.quiz, day)}</p>
          {isPerfect(state.quiz?.days[day]) && <p className="text-xs font-bold text-amber-300">✨ {L(`Perfect 5! +${PERFECT_BONUS} bonus coins included`, `Visi 5 teisingai! +${PERFECT_BONUS} papildomų monetų`)}</p>}
          {QUIZ_MILESTONES.filter((m) => !m.rare && state.quiz?.claimed?.[m.days] === day).map((m) => (
            <p key={m.days} className="text-xs font-bold text-amber-300">🎁 {L(`${m.days}-day streak: +${m.coins} coins${m.item ? ' and ' + m.name[0] : ''}`, `${m.days} d. serija: +${m.coins} monetų${m.item ? ' ir ' + m.name[1] : ''}`)}</p>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          {L(
            'Wrong answers come back tomorrow; right ones in 3, 7, 14 and 30 days. That spacing is what makes things stick.',
            'Klaidingi atsakymai sugrįš rytoj, teisingi po 3, 7, 14 ir 30 dienų. Būtent toks kartojimas padeda įsiminti.',
          )}
          {tomorrow > 0 && ` ${L(`${tomorrow} to review tomorrow.`, `Rytoj kartosi: ${tomorrow}.`)}`}
        </p>
        <QuizRewards />
        <button onClick={onClose} className="verify-primary">
          <Icon name="✓" size={18} /> {L('Done', 'Baigta')}
        </button>
      </div>
    );
  }

  const d = current ? quizLesson(current) : undefined;
  if (!d?.learn) return null;
  const lesson = d.learn;
  const idx = ids.indexOf(current);
  const answered = answers.find((a) => a.id === current);
  const card = state.quiz?.cards[current];
  const isNew = !card || (!!answered && card.right + card.wrong === 1);
  const seq = optionOrder(`${current}:${day}`, lesson.options.length);
  const topic = TOPIC_NAME[d.cat];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[11px] font-bold">
        <span className="text-slate-400 tabular-nums">{idx + 1} / {DAILY5_COUNT}</span>
        {topic && <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-slate-300">{topic[isLt() ? 1 : 0]}</span>}
        <span className={`rounded-full px-2 py-0.5 ${isNew ? 'bg-violet-500/15 text-violet-200' : 'bg-sky-500/15 text-sky-200'}`}>{isNew ? L('New', 'Nauja') : L('Review', 'Kartojimas')}</span>
      </div>
      {/* New questions teach first (three short points); reviews test straight away, which is what makes them work. */}
      {isNew && (
        <ol className="quiz-lesson">
          {lesson.points.map((p, i) => (
            <li key={i}>
              <span className="quiz-lesson__n" aria-hidden="true">{i + 1}</span>
              <span>{p}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="pt-1 text-[15px] font-semibold text-white leading-snug">{lesson.q}</p>
      {!answered && (
        <div className="flex items-center gap-2" role="group" aria-label={L('How sure are you?', 'Kiek esi tikras?')}>
          <span className="text-[12px] text-slate-400">{L('Before you answer:', 'Prieš atsakydamas:')}</span>
          {([true, false] as const).map((v) => (
            <button key={String(v)} onClick={() => setSure(sure === v ? undefined : v)} aria-pressed={sure === v} className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold ${sure === v ? 'border-violet-300 bg-violet-500/20 text-white' : 'border-white/10 text-slate-300'}`}>
              {v ? L('Sure', 'Tikras') : L('Guessing', 'Spėju')}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-2" role="group" aria-label={L('Answers', 'Atsakymai')}>
        {seq.map((i) => {
          const look = !answered ? '' : i === lesson.answer ? 'is-right' : i === answered.choice ? 'is-wrong' : 'is-dim';
          return (
            <button
              key={i}
              disabled={!!answered}
              className={`quiz-option ${look}`}
              onClick={() => {
                setShowing(current);
                dispatch({ type: 'ANSWER_DAILY5', id: current, choice: i, sure });
              }}
            >
              {lesson.options[i]}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="space-y-2">
          <div className={`quiz-why ${answered.right ? 'is-right' : ''}`} role="status">
            <b>{answered.right ? L('Right!', 'Teisingai!') : L('Not quite.', 'Ne visai.')}</b>{' '}
            {!answered.right && <>{L('The answer is: ', 'Teisingas atsakymas: ')}<b className="!text-white">{lesson.options[lesson.answer]}</b>. </>}
            {answered.right && answered.sure === false && L('Good guess. ', 'Geras spėjimas. ')}
            {!answered.right && answered.sure === true && L('Being sure and wrong is the best moment to learn. ', 'Būti tikram ir suklysti yra geriausia proga išmokti. ')}
            <span className="block mt-1"><b className="!text-white">{L('Why: ', 'Kodėl: ')}</b>{lesson.why}</span>
          </div>
          {lesson.deeper && <p className="text-center text-[11px] text-slate-400">{L(`Want more? Search “${lesson.deeper}”`, `Nori daugiau? Ieškok „${lesson.deeper}“`)}</p>}
          <button
            onClick={() => {
              setShowing(null);
              setSure(undefined);
            }}
            className="verify-primary"
          >
            {idx + 1 >= ids.length ? L('See results', 'Rezultatai') : L('Next', 'Toliau')} <Icon name="›" size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
