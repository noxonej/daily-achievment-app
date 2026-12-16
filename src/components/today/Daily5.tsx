import { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { addDaysToKey, todayKey } from '../../lib/date';
import { L, Lf, L2 } from '../../lib/lang';
import { COINS_FINISH, COINS_PER_RIGHT, DAILY5_COUNT, FOCUS_MAX, PERFECT_BONUS, TOPIC_NAME, cleanFocus, daily5Coins, factOfDay, isPerfect, lessonUse, newToday, optionOrder, pickDaily5, quizLesson, quizQuestion, quizStreak, topicProgress } from '../../lib/daily5';
import type { DiscoverCat } from '../../data/discover';
import { CAT_INFO } from '../../data/discover';
import { QUIZ_MILESTONES, nextMilestone, quizBest, readyRare } from '../../lib/quizRewards';
import { QuizRewards } from './QuizRewards';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import '../verify/verify.css';
import './statGroups.css';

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
              ? Lf(`${right} of ${ids.length} right · see you tomorrow`, `Teisingai ${right} iš ${ids.length} · iki rytojaus`, '{0} of {1} right · see you tomorrow', [right, ids.length])
              : answers.length
                ? Lf(`${answers.length} of ${ids.length} answered`, `Atsakyta ${answers.length} iš ${ids.length}`, '{0} of {1} answered', [answers.length, ids.length])
                : Lf(`Short lesson, then ${ids.length} questions · 3–5 min · up to ${ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS} coins`, `Trumpa pamoka, tada ${ids.length} klausimai · 3–5 min · iki ${ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS} monetų`, 'Short lesson, then {0} questions · 3–5 min · up to {1} coins', [ids.length, ids.length * COINS_PER_RIGHT + COINS_FINISH + PERFECT_BONUS])}
          </span>
          {ready.length > 0 ? (
            <span className="block text-[11px] font-bold text-amber-300">🎁 {L('A rare streak prize is ready to collect!', 'Laukia retas serijos prizas!')}</span>
          ) : (
            next && (
              <span className="block text-[11px] text-violet-200/80">
                🎁 {Lf(`${toNext} more ${toNext === 1 ? 'day' : 'days'} to: ${next.name[0]}`, `Dar ${toNext} d. iki: ${next.name[1]}`, '{0} more {0|day|days} to: {1}', [toNext, next.name[0]])}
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
      <FactOfDay />
    </>
  );
}

/**
 * Useful fact of the day (2026-12-16), under the Daily 5 card and on the results. Two lines until
 * tapped, so Today stays short.
 */
export function FactOfDay({ open: startOpen = false }: { open?: boolean }) {
  const fact = factOfDay(todayKey());
  const [open, setOpen] = useState(startOpen);
  const topic = TOPIC_NAME[fact.cat] ?? [CAT_INFO[fact.cat].label, CAT_INFO[fact.cat].label];
  return (
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="daily5-fact w-full rounded-2xl px-4 py-3 text-left">
      <span className="flex items-center gap-2 text-[11px] font-bold">
        <span className="text-amber-200">💡 {L('Useful fact of the day', 'Naudingas dienos faktas')}</span>
        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-slate-300">{L(topic[0], topic[1])}</span>
      </span>
      <span className={`mt-1 block text-[13.5px] leading-snug text-slate-100 ${open ? '' : 'line-clamp-2'}`}>{L(fact.text[0], fact.text[1])}</span>
    </button>
  );
}

/** "Use it today": what to do with a lesson, in a minute or two (2026-12-16). */
function UseIt({ id }: { id: string }) {
  const use = lessonUse(id);
  if (!use) return null;
  return (
    <p className="daily5-use">
      <b>{L('Use it today: ', 'Pritaikyk šiandien: ')}</b>
      {use}
    </p>
  );
}

/**
 * Your topics (2026-12-16): pick up to three favourites (new questions come from them first) and
 * see how far you are in each.
 */
function Daily5Topics({ onBack }: { onBack: () => void }) {
  const { state, dispatch } = useApp();
  const focus = cleanFocus(state.quiz?.focus);
  const rows = topicProgress(state.quiz);
  return (
    <div className="space-y-3">
      <p className="font-display text-lg font-bold text-white">{L('Your topics', 'Tavo temos')}</p>
      <p className="text-[12px] text-slate-400">
        {Lf(`Pick up to ${FOCUS_MAX} favourites: new lessons come from them first. Reviews still come from every topic.`, `Pasirink iki ${FOCUS_MAX} mėgstamų temų: naujos pamokos pirmiausia bus iš jų. Kartojimai lieka iš visų temų.`, 'Pick up to {0} favourites: new lessons come from them first. Reviews still come from every topic.', [FOCUS_MAX])}
      </p>
      <div className="grid gap-2" role="group" aria-label={L('Topics', 'Temos')}>
        {rows.map((r) => {
          const on = focus.includes(r.cat);
          const tn = TOPIC_NAME[r.cat];
          const name = tn ? L(tn[0], tn[1]) : r.cat;
          return (
            <button
              key={r.cat}
              type="button"
              aria-pressed={on}
              onClick={() => dispatch({ type: 'TOGGLE_DAILY5_TOPIC', topic: r.cat as DiscoverCat })}
              className={`daily5-topic ${on ? 'is-on' : ''}`}
            >
              <span className="w-7 shrink-0 text-center text-lg" aria-hidden="true">{CAT_INFO[r.cat].icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-white">{name}</span>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {Lf(`${r.known} of ${r.total} known`, `Moki ${r.known} iš ${r.total}`, '{0} of {1} known', [r.known, r.total])}
                  </span>
                </span>
                <span className="daily5-topic__bar" aria-hidden="true">
                  <span style={{ width: `${r.total ? (r.seen / r.total) * 100 : 0}%` }} className="is-seen" />
                  <span style={{ width: `${r.total ? (r.known / r.total) * 100 : 0}%` }} />
                </span>
              </span>
              <span className={`daily5-topic__check ${on ? 'is-on' : ''}`} aria-hidden="true">{on ? '★' : '☆'}</span>
            </button>
          );
        })}
      </div>
      <button onClick={onBack} className="verify-primary">
        <Icon name="✓" size={18} /> {L('Done', 'Baigta')}
      </button>
    </div>
  );
}

/** Small "Topics" button for the corner of the quiz screens. */
function TopicsButton({ onClick }: { onClick: () => void }) {
  const { state } = useApp();
  const n = cleanFocus(state.quiz?.focus).length;
  return (
    <button type="button" onClick={onClick} className="ml-auto rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] font-bold text-slate-200">
      ☆ {L('Topics', 'Temos')}{n ? ` · ${n}` : ''}
    </button>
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
  return topic ? <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-slate-300">{L2(topic)}</span> : null;
}

/**
 * Step 1 (2026-12-10): the lessons for today's new questions, one card at a time. Once you start the
 * quiz they're hidden: you answer from memory, which is what makes it stick (and makes it harder).
 */
function Daily5Lessons({ ids, onTopics }: { ids: string[]; onTopics: () => void }) {
  const { state } = useApp();
  const { dispatch } = useApp();
  const lessons = newToday(state.quiz, ids);
  const reviews = ids.length - lessons.length;
  const [i, setI] = useState(0);
  const start = () => dispatch({ type: 'START_DAILY5' });

  if (!lessons.length) {
    return (
      <div className="space-y-3 text-center">
        <div className="flex"><TopicsButton onClick={onTopics} /></div>
        <p className="font-display text-lg font-bold text-white">{L('Review day', 'Kartojimo diena')}</p>
        <p className="text-sm text-slate-300">
          {Lf(`All ${ids.length} questions are things you learned before, so there's no lesson today. Answer from memory: that's what makes it stick.`, `Visi ${ids.length} klausimai apie tai, ką jau mokeisi, todėl šiandien pamokos nėra. Atsakyk iš atminties: taip geriausiai įsimeni.`, 'All {0} questions are things you learned before, so there\'s no lesson today. Answer from memory: that\'s what makes it stick.', [ids.length])}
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
        <TopicsButton onClick={onTopics} />
      </div>
      <p className="font-display text-lg font-bold leading-snug text-white">{d?.title}</p>
      <LessonPoints id={id} />
      <UseIt id={id} />
      <p className="text-[12px] text-slate-400">
        {last
          ? Lf(`Read it well: the lessons hide when the quiz starts.${reviews ? ` ${reviews} of the ${ids.length} questions are reviews from earlier days.` : ''} You can look at them again after you answer.`, `Įsidėmėk: pradėjus klausimus pamokos pasislepia.${reviews ? ` ${reviews} iš ${ids.length} klausimų yra kartojimas.` : ''} Pamokas pamatysi vėl, kai atsakysi.`, 'Read it well: the lessons hide when the quiz starts.{0} You can look at them again after you answer.', [reviews ? ` ${Lf(`${reviews} of the ${ids.length} questions are reviews from earlier days.`, `${reviews} iš ${ids.length} klausimų yra kartojimas.`, '{0} of the {1} questions are reviews from earlier days.', [reviews, ids.length])}` : ''])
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
      <UseIt id={id} />
    </details>
  );
}

function Daily5Body({ onClose }: { onClose: () => void }) {
  const { state, day, ids, answers, started } = useToday();
  const { dispatch } = useApp();
  // The question whose answer is on screen (stays until "Next").
  const [showing, setShowing] = useState<string | null>(null);
  const [sure, setSure] = useState<boolean | undefined>(undefined);
  const [topics, setTopics] = useState(false);
  const current = showing ?? ids[answers.length];
  const finished = !showing && answers.length >= ids.length;

  if (topics) return <Daily5Topics onBack={() => setTopics(false)} />;
  if (!finished && !started) return <Daily5Lessons ids={ids} onTopics={() => setTopics(true)} />;

  if (finished) {
    const right = answers.filter((a) => a.right).length;
    const coins = daily5Coins(state.quiz?.days[day]);
    const tomorrow = Object.values(state.quiz?.cards ?? {}).filter((c) => c.due <= addDaysToKey(day, 1)).length;
    return (
      <div className="space-y-4 text-center">
        <div className="verify-proven">
          <span className="verify-proven__badge"><Icon name="💡" size={22} /></span>
          <p className="font-display text-xl font-bold text-white">{Lf(`${right} of ${ids.length} right`, `Teisingai ${right} iš ${ids.length}`, '{0} of {1} right', [right, ids.length])}</p>
          <p className="text-sm text-slate-300">{Lf(`+${coins} coins`, `+${coins} monetų`, '+{0} coins', [coins])} · 🔥 {quizStreak(state.quiz, day)}</p>
          {isPerfect(state.quiz?.days[day]) && <p className="text-xs font-bold text-amber-300">✨ {Lf(`Perfect 5! +${PERFECT_BONUS} bonus coins included`, `Visi 5 teisingai! +${PERFECT_BONUS} papildomų monetų`, 'Perfect 5! +{0} bonus coins included', [PERFECT_BONUS])}</p>}
          {QUIZ_MILESTONES.filter((m) => !m.rare && state.quiz?.claimed?.[m.days] === day).map((m) => (
            <p key={m.days} className="text-xs font-bold text-amber-300">🎁 {(m.item
              ? Lf(`${m.days}-day streak: +${m.coins} coins and ${m.name[0]}`, `${m.days} d. serija: +${m.coins} monetų ir ${m.name[1]}`, '{0}-day streak: +{1} coins and {2}', [m.days, m.coins, m.name[0]])
              : Lf(`${m.days}-day streak: +${m.coins} coins`, `${m.days} d. serija: +${m.coins} monetų`, '{0}-day streak: +{1} coins', [m.days, m.coins]))}</p>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          {L(
            'Wrong answers come back tomorrow; right ones in 3, 7, 14 and 30 days. That spacing is what makes things stick.',
            'Klaidingi atsakymai sugrįš rytoj, teisingi po 3, 7, 14 ir 30 dienų. Būtent toks kartojimas padeda įsiminti.',
          )}
          {tomorrow > 0 && ` ${Lf(`${tomorrow} to review tomorrow.`, `Rytoj kartosi: ${tomorrow}.`, '{0} to review tomorrow.', [tomorrow])}`}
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
                  <UseIt id={id} />
                </div>
              );
            })}
          </div>
        </details>
        <FactOfDay open />
        <button type="button" onClick={() => setTopics(true)} className="w-full rounded-2xl border border-white/10 px-4 py-2.5 text-[13px] font-semibold text-slate-200">
          ☆ {L('Your topics and progress', 'Tavo temos ir pažanga')}
        </button>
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
          <UseIt id={current} />
          <LessonPeek id={current} />
          {question.deeper && <p className="text-center text-[11px] text-slate-400">{Lf(`Want more? Search “${question.deeper}”`, `Nori daugiau? Ieškok „${question.deeper}“`, 'Want more? Search “{0}”', [question.deeper])}</p>}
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
