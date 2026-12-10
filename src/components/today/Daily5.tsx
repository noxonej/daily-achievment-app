import { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { addDaysToKey, todayKey } from '../../lib/date';
import { L, isLt } from '../../lib/lang';
import { COINS_FINISH, COINS_PER_RIGHT, DAILY5_COUNT, PERFECT_BONUS, TOPIC_NAME, daily5Coins, isPerfect, newToday, optionOrder, pickDaily5, quizLesson, quizQuestion, quizStreak } from '../../lib/daily5';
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
  // Lessons come first; once the quiz starts (or an answer is in from before this change) they stay hidden.
  const started = !!rec?.read || answers.length > 0;
  return { state, day, ids, answers, started };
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
                : L(`Short lesson, then ${ids.length} questions · 3–5 min · up to ${ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS} coins`, `Trumpa pamoka, tada ${ids.length} klausimai · 3–5 min · iki ${ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS} monetų`)}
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

/** A lesson's three points, numbered. */
function LessonPoints({ id }: { id: string }) {
  const d = quizLesson(id);
  if (!d?.learn) return null;
  return (
    <ol className="quiz-lesson">
      {d.learn.points.map((p, i) => (
        <li key={i}>
          <span className="quiz-lesson__n" aria-hidden="true">{i + 1}</span>
          <span>{p}</span>
        </li>
      ))}
    </ol>
  );
}

function TopicChip({ id }: { id: string }) {
  const d = quizLesson(id);
  const topic = d ? TOPIC_NAME[d.cat] : undefined;
  return topic ? <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-slate-300">{topic[isLt() ? 1 : 0]}</span> : null;
}

/**
 * Step 1 (2026-12-10): the lessons for today's new questions, one card at a time. Once you start the
 * quiz they're hidden: you answer from memory, which is what makes it stick (and makes it harder).
 */
function Daily5Lessons({ ids }: { ids: string[] }) {
  const { state } = useApp();
  const { dispatch } = useApp();
  const lessons = newToday(state.quiz, ids);
  const reviews = ids.length - lessons.length;
  const [i, setI] = useState(0);
  const start = () => dispatch({ type: 'START_DAILY5' });

  if (!lessons.length) {
    return (
      <div className="space-y-3 text-center">
        <p className="font-display text-lg font-bold text-white">{L('Review day', 'Kartojimo diena')}</p>
        <p className="text-sm text-slate-300">
          {L(
            `All ${ids.length} questions are things you learned before, so there's no lesson today. Answer from memory: that's what makes it stick.`,
            `Visi ${ids.length} klausimai apie tai, ką jau mokeisi, todėl šiandien pamokos nėra. Atsakyk iš atminties: taip geriausiai įsimeni.`,
          )}
        </p>
        <button onClick={start} className="verify-primary">
          {L('Start the quiz', 'Pradėti')} <Icon name="›" size={18} />
        </button>
      </div>
    );
  }

  const id = lessons[Math.min(i, lessons.length - 1)];
  const d = quizLesson(id);
  const last = i >= lessons.length - 1;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[11px] font-bold">
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-200">{L('Lesson', 'Pamoka')} {i + 1} / {lessons.length}</span>
        <TopicChip id={id} />
      </div>
      <p className="font-display text-lg font-bold leading-snug text-white">{d?.title}</p>
      <LessonPoints id={id} />
      <p className="text-[12px] text-slate-400">
        {last
          ? L(
              `Read it well: the lessons hide when the quiz starts.${reviews ? ` ${reviews} of the ${ids.length} questions are reviews from earlier days.` : ''} You can look at them again after you answer.`,
              `Įsidėmėk: pradėjus klausimus pamokos pasislepia.${reviews ? ` ${reviews} iš ${ids.length} klausimų yra kartojimas.` : ''} Pamokas pamatysi vėl, kai atsakysi.`,
            )
          : L('Read all the lessons first. The questions come after, without the lessons.', 'Pirma perskaityk visas pamokas. Klausimai bus po to, jau be pamokų.')}
      </p>
      <div className="flex gap-2">
        {i > 0 && (
          <button onClick={() => setI(i - 1)} className="rounded-2xl border border-white/10 px-4 text-sm font-semibold text-slate-200" aria-label={L('Previous lesson', 'Ankstesnė pamoka')}>
            <Icon name="⬅" size={18} />
          </button>
        )}
        <button onClick={() => (last ? start() : setI(i + 1))} className="verify-primary flex-1">
          {last ? L("I'm ready: start the quiz", 'Pasiruošęs: pradėti klausimus') : L('Next lesson', 'Kita pamoka')} <Icon name="›" size={18} />
        </button>
      </div>
    </div>
  );
}

/** "Look at the lesson again": only offered once the question is answered or the day is done. */
function LessonPeek({ id, label }: { id: string; label?: string }) {
  const d = quizLesson(id);
  if (!d?.learn) return null;
  return (
    <details className="quiz-peek">
      <summary>{label ?? L('See the lesson', 'Žiūrėti pamoką')}</summary>
      <LessonPoints id={id} />
    </details>
  );
}

function Daily5Body({ onClose }: { onClose: () => void }) {
  const { state, day, ids, answers, started } = useToday();
  const { dispatch } = useApp();
  // The question whose answer is on screen (stays until "Next").
  const [showing, setShowing] = useState<string | null>(null);
  const [sure, setSure] = useState<boolean | undefined>(undefined);
  const current = showing ?? ids[answers.length];
  const finished = !showing && answers.length >= ids.length;

  if (!finished && !started) return <Daily5Lessons ids={ids} />;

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
        <details className="quiz-peek text-left">
          <summary>{L("Review today's lessons", 'Peržiūrėti šiandienos pamokas')}</summary>
          <div className="mt-2 space-y-3">
            {ids.map((id) => {
              const a = answers.find((x) => x.id === id);
              return (
                <div key={id} className="space-y-1.5">
                  <p className="text-[13px] font-bold text-white">
                    <span className={a?.right ? 'text-emerald-300' : 'text-rose-300'} aria-label={a?.right ? L('right', 'teisingai') : L('wrong', 'neteisingai')}>{a?.right ? '✓' : '✗'}</span> {quizLesson(id)?.title}
                  </p>
                  <LessonPoints id={id} />
                </div>
              );
            })}
          </div>
        </details>
        <QuizRewards />
        <button onClick={onClose} className="verify-primary">
          <Icon name="✓" size={18} /> {L('Done', 'Baigta')}
        </button>
      </div>
    );
  }

  const d = current ? quizLesson(current) : undefined;
  const answered = answers.find((a) => a.id === current);
  const question = current ? quizQuestion(current, answered) : undefined;
  if (!d || !question) return null;
  const idx = ids.indexOf(current);
  const card = state.quiz?.cards[current];
  const isNew = !card || (!!answered && card.right + card.wrong === 1);
  const seq = optionOrder(`${current}:${day}${question.v ? ':v2' : ''}`, question.options.length);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[11px] font-bold">
        <span className="text-slate-400 tabular-nums">{idx + 1} / {DAILY5_COUNT}</span>
        <TopicChip id={current} />
        <span className={`rounded-full px-2 py-0.5 ${isNew ? 'bg-violet-500/15 text-violet-200' : 'bg-sky-500/15 text-sky-200'}`}>{isNew ? L('New', 'Nauja') : L('Review', 'Kartojimas')}</span>
      </div>
      {/* No lesson here on purpose: you answer from memory. It can be opened again after answering. */}
      <p className="pt-1 text-[15px] font-semibold text-white leading-snug">{question.q}</p>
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
          const look = !answered ? '' : i === question.answer ? 'is-right' : i === answered.choice ? 'is-wrong' : 'is-dim';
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
              {question.options[i]}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="space-y-2">
          <div className={`quiz-why ${answered.right ? 'is-right' : ''}`} role="status">
            <b>{answered.right ? L('Right!', 'Teisingai!') : L('Not quite.', 'Ne visai.')}</b>{' '}
            {!answered.right && <>{L('The answer is: ', 'Teisingas atsakymas: ')}<b className="!text-white">{question.options[question.answer]}</b>. </>}
            {answered.right && answered.sure === false && L('Good guess. ', 'Geras spėjimas. ')}
            {!answered.right && answered.sure === true && L('Being sure and wrong is the best moment to learn. ', 'Būti tikram ir suklysti yra geriausia proga išmokti. ')}
            <span className="block mt-1"><b className="!text-white">{L('Why: ', 'Kodėl: ')}</b>{question.why}</span>
          </div>
          <LessonPeek id={current} />
          {question.deeper && <p className="text-center text-[11px] text-slate-400">{L(`Want more? Search “${question.deeper}”`, `Nori daugiau? Ieškok „${question.deeper}“`)}</p>}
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
