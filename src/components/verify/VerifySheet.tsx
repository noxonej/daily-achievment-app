import { useEffect, useRef, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useApp } from '../../store/AppContext';
import { periodKeyOf } from '../../store/state';
import { effectiveQuest, eveningHour, timerElapsedMs, timerFinished, verifyRuleFor, PROOF_KINDS, SESSION_FEELS, type SessionFeel, type VerifyRule } from '../../lib/verify';
import { L, isLt, Lf } from '../../lib/lang';
import { fieldOk } from '../../lib/proof';
import { genAsks } from '../../lib/questGen';
import { checkPhoto, saveThumb, photoProblemText, type PhotoProblem } from '../../lib/photoCheck';
import { askPhotoAi, photoTarget, pickSign, signText, skipText, SIGNS, type SignId } from '../../lib/photoAi';
import { now, nowDate } from '../../lib/clock';
import { questReward } from '../../lib/rewards';
import { playChime } from '../../lib/focusTimer';
import { verifyUi, useVerifyOpen } from '../../lib/verifyUi';
import type { Quest } from '../../lib/types';
import { discoverById } from '../../data/discover';
import './verify.css';
import { questTitle, questDesc } from '../../lib/contentText';

/** Ticks once a second while a timer runs (and stops when nothing needs it). */
function useSecondTick(on: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setN((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [on]);
}

function mmss(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const KIND_ICON: Record<VerifyRule['kind'], string> = { session: '💬', photo: '📷', steps: '👟', note: '✎', count: '📊', evening: '🌙', check: '✓', quiz: '💡', answer: '✍' };

/** The small "how to prove it" chip on quest cards. */
export function ProofChip({ quest }: { quest: Quest }) {
  const { state } = useApp();
  const key = periodKeyOf(quest);
  const log = quest.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
  const rule = verifyRuleFor(effectiveQuest(state, quest, key));
  const proven = log?.verified?.[quest.id];
  const noXp = log?.unproven?.includes(quest.id);
  const running = state.questTimer?.questId === quest.id && state.questTimer.periodKey === key;
  if (rule.kind === 'note' || rule.kind === 'count') return null;
  if (log && 'dupes' in log && log.dupes?.includes(quest.id))
    return (
      <span className="proof-chip proof-chip--warn" title={L('You already did this activity today in another quest: it counts once.', 'Šią veiklą šiandien jau atlikai kitoje užduotyje: ji skaičiuojama vieną kartą.')}>
        {L('Done already today · 0 XP', 'Šiandien jau atlikta · 0 XP')}
      </span>
    );
  if (proven)
    return (
      <span className="proof-chip proof-chip--ok">
        <Icon name="✓" size={10} /> {proven.kind === 'photo' ? L('Photo proven', 'Nuotrauka patvirtinta') : proven.kind === 'timer' ? Lf(`${proven.minutes} min done`, `${proven.minutes} min. atlikta`, '{0} min done', [proven.minutes]) : proven.kind === 'checkin' ? feelText(proven.feel) : proven.kind === 'quiz' ? L('Learned', 'Išmokta') : proven.kind === 'answer' ? L('Answered', 'Atsakyta') : L('Proven', 'Įrodyta')}
      </span>
    );
  if (noXp)
    return (
      <span className="proof-chip proof-chip--warn" title={L('Ticked without proof: counts for your streak, no XP.', 'Pažymėta be įrodymo: serijai tinka, XP negausi.')}>
        {L('No proof · 0 XP', 'Be įrodymo · 0 XP')}
      </span>
    );
  return (
    <span className={`proof-chip ${running ? 'proof-chip--live' : ''}`}>
      <Icon name={KIND_ICON[rule.kind]} size={10} /> {running ? L('Timer running', 'Laikmatis eina') : rule.chip}
    </span>
  );
}

function feelLabel(id: SessionFeel): string {
  return id === 'easy' ? L('Easy', 'Lengva') : id === 'good' ? L('Good', 'Gerai') : L('Tough', 'Sunku');
}

function feelText(feel?: SessionFeel): string {
  const f = SESSION_FEELS.find((x) => x.id === feel);
  return f ? `${f.icon} ${feelLabel(f.id)}` : L('Done', 'Atlikta');
}

/** One place for every quest's proof sheet + the floating timer pill. Rendered once in App. */
export function VerifyHost() {
  const { state } = useApp();
  const openId = useVerifyOpen();
  const quest = openId ? state.quests.find((q) => q.id === openId) ?? null : null;
  return (
    <>
      <Modal open={!!quest} onClose={verifyUi.close} title={L('Complete quest', 'Atlikti užduotį')}>
        {quest && <VerifyBody quest={quest} />}
      </Modal>
      <TimerPill hidden={!!quest} />
    </>
  );
}

function VerifyBody({ quest: original }: { quest: Quest }) {
  const { state, dispatch } = useApp();
  const key = periodKeyOf(original);
  const quest = effectiveQuest(state, original, key);
  const rule = verifyRuleFor(quest);
  const log = original.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
  const done = !!log?.completedQuestIds.includes(original.id);
  const proven = log?.verified?.[original.id];
  const baseXp = log?.lockedXp?.[original.id] ?? original.xp;
  const xp = original.custom ? baseXp : questReward(key, original.id, baseXp).xp;
  // A quiz answered right while this sheet is open stays on screen, so the "why" can be read.
  const [quizLive] = useState(() => rule.kind === 'quiz' && !proven);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 w-12 h-12 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
          <Icon name={quest.icon} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white leading-tight">{questTitle(quest)}</p>
          {quest.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{questDesc(quest)}</p>}
        </div>
        <span className="shrink-0 num-px text-amber-300 text-lg">+{xp}<span className="text-[10px] ml-0.5 font-sans font-bold">XP</span></span>
      </div>

      <div className="verify-how">
        <span className="verify-how__icon"><Icon name={KIND_ICON[rule.kind]} size={16} /></span>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-white">{rule.kind === 'quiz' ? rule.chip : PROOF_KINDS.has(rule.kind) ? Lf(`Proof needed: ${rule.chip}`, `Reikia įrodymo: ${rule.chip}`, 'Proof needed: {0}', [rule.chip]) : rule.kind === 'session' ? L('Quick check-in', 'Greitas pasitikrinimas') : Lf(`Check-in: ${rule.chip}`, `Pasitikrinimas: ${rule.chip}`, 'Check-in: {0}', [rule.chip])}</p>
          <p className="text-xs text-slate-400 mt-0.5">{rule.how}</p>
        </div>
      </div>

      {proven && !quizLive ? (
        <ProvenState kind={proven.kind} minutes={proven.minutes} feel={proven.feel} />
      ) : rule.kind === 'session' ? (
        <SessionPanel quest={original} rule={rule} xp={xp} />
      ) : rule.kind === 'quiz' ? (
        <QuizPanel quest={original} xp={xp} />
      ) : rule.kind === 'photo' ? (
        <PhotoPanel quest={original} xp={xp} see={rule.see} />
      ) : rule.kind === 'answer' ? (
        <AnswerPanel quest={original} xp={xp} />
      ) : rule.kind === 'steps' ? (
        <p className="text-sm text-slate-300">{L('Your steps fill this quest on their own. Turn on step counting on the quest card, or connect Apple Health.', 'Žingsniai šią užduotį užpildo patys. Įjunk žingsnių skaičiavimą užduoties kortelėje arba prijunk Apple Health.')}</p>
      ) : null}

      {(rule.kind === 'photo' || rule.kind === 'quiz' || rule.kind === 'answer' ? !proven : rule.kind === 'session' && done) && (
        <button
          onClick={() => {
            dispatch({ type: 'TOGGLE_QUEST', questId: original.id });
            verifyUi.close();
          }}
          className="w-full text-center text-[13px] font-semibold text-slate-500 hover:text-slate-200 py-1"
        >
          {done ? L('Untick it', 'Atžymėti') : L('Did it without proof? Tick it (keeps your streak, no XP)', 'Atlikai be įrodymo? Pažymėk (serija išlieka, XP negausi)')}
        </button>
      )}
      {(rule.kind === 'check' || rule.kind === 'evening') && (
        <CheckPanel quest={original} done={done} evening={rule.kind === 'evening'} hour={eveningHour(rule)} />
      )}
    </div>
  );
}

function ProvenState({ kind, minutes, feel }: { kind: string; minutes?: number; feel?: SessionFeel }) {
  const checkin = kind === 'checkin';
  if (kind === 'quiz')
    return (
      <div className="verify-proven">
        <span className="verify-proven__badge"><Icon name="💡" size={22} /></span>
        <p className="font-display font-bold text-white">{L('Learned something new', 'Išmokai kažką naujo')}</p>
        <p className="text-xs text-slate-400">{L('XP is yours, once today. Tomorrow brings another one.', 'XP tavo, kartą per dieną. Rytoj bus kita.')}</p>
      </div>
    );
  return (
    <div className="verify-proven">
      <span className="verify-proven__badge"><Icon name="✓" size={22} /></span>
      <p className="font-display font-bold text-white">{checkin ? `${L('Done', 'Atlikta')} · ${feelText(feel)}` : kind === 'timer' ? L('Done', 'Atlikta') : L('Proven', 'Įrodyta')}</p>
      <p className="text-xs text-slate-400">{kind === 'timer' ? Lf(`${minutes} minutes done.`, `${minutes} min. atlikta.`, '{0} minutes done.', [minutes]) : kind === 'photo' ? L('Photo checked.', 'Nuotrauka patikrinta.') : kind === 'answer' ? L('Answers saved.', 'Atsakymai išsaugoti.') : checkin ? (feel === 'tough' ? L('Tough ones count double in spirit. Well done.', 'Sunkios skaičiuojasi dvigubai. Šaunu.') : L('Nice work.', 'Puikiai.')) : L('Done.', 'Atlikta.')} {L('XP is yours, once today.', 'XP tavo, kartą per dieną.')}</p>
    </div>
  );
}

// ---------- Session check-in ----------

/** Training, reading, study, meditation: say how it went. The timer is optional. */
function SessionPanel({ quest, rule, xp }: { quest: Quest; rule: VerifyRule; xp: number }) {
  const { state, dispatch } = useApp();
  const timerOn = state.questTimer?.questId === quest.id && state.questTimer.periodKey === periodKeyOf(quest);
  const [showTimer, setShowTimer] = useState(timerOn);
  const [picked, setPicked] = useState<SessionFeel | null>(null);
  function pick(feel: SessionFeel) {
    if (picked) return;
    setPicked(feel);
    dispatch({ type: 'CHECK_IN_QUEST', questId: quest.id, feel });
    setTimeout(verifyUi.close, 650);
  }
  return (
    <div className="space-y-3">
      <p className="text-center text-[15px] font-semibold text-white">{L('Done? How did it go?', 'Atlikai? Kaip sekėsi?')}</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={L('How did it go?', 'Kaip sekėsi?')}>
        {SESSION_FEELS.map((f) => (
          <button key={f.id} onClick={() => pick(f.id)} disabled={!!picked} className={`verify-feel ${picked === f.id ? 'is-picked' : ''}`}>
            <span className="text-2xl leading-none" aria-hidden="true">{f.icon}</span>
            <span className="text-[13px] font-bold">{feelLabel(f.id)}</span>
          </button>
        ))}
      </div>
      <p className="text-center text-[12px] text-slate-500">{picked ? `+${xp} XP` : Lf(`Tap one to finish · +${xp} XP`, `Pasirink, kad baigtum · +${xp} XP`, 'Tap one to finish · +{0} XP', [xp])}</p>
      {!picked && (showTimer ? (
        <TimerPanel quest={quest} rule={rule} xp={xp} />
      ) : (
        <button onClick={() => setShowTimer(true)} className="w-full text-center text-[13px] font-semibold text-slate-400 hover:text-slate-200 py-1 flex items-center justify-center gap-1.5">
          <Icon name="⏱" size={14} /> {Lf(`Want a ${rule.minutes} min timer?`, `Nori ${rule.minutes} min. laikmačio?`, 'Want a {0} min timer?', [rule.minutes])}
        </button>
      ))}
    </div>
  );
}

function CheckPanel({ quest, done, evening, hour }: { quest: Quest; done: boolean; evening: boolean; hour: number }) {
  const { dispatch } = useApp();
  const early = evening && !done && nowDate().getHours() < hour;
  return (
    <button
      disabled={early}
      onClick={() => {
        dispatch({ type: 'TOGGLE_QUEST', questId: quest.id });
        verifyUi.close();
      }}
      className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#03140c] font-bold py-3 flex items-center justify-center gap-2"
    >
      <Icon name={done ? '↺' : '✓'} size={18} />
      {done ? L('Untick', 'Atžymėti') : early ? Lf(`Opens at ${hour}:00`, `Atsidarys ${hour}:00`, 'Opens at {0}:00', [hour]) : L('I did it', 'Padariau')}
    </button>
  );
}

// ---------- Timer ----------

function TimerPanel({ quest, rule, xp }: { quest: Quest; rule: VerifyRule; xp: number }) {
  const { state, dispatch } = useApp();
  const t = state.questTimer;
  const mine = t && t.questId === quest.id && t.periodKey === periodKeyOf(quest) ? t : undefined;
  const other = t && !mine ? state.quests.find((q) => q.id === t.questId) : undefined;
  useSecondTick(!!mine?.runningSince);
  const total = (rule.minutes ?? 10) * 60_000;
  const elapsed = mine ? timerElapsedMs(mine) : 0;
  const finished = timerFinished(mine);
  const pct = Math.min(1, elapsed / total);
  const R = 70;
  const C = 2 * Math.PI * R;

  return (
    <div className="space-y-3">
      <div className={`verify-timer ${finished ? 'is-finished' : mine?.runningSince ? 'is-running' : ''}`}>
        <svg viewBox="0 0 160 160" className="verify-timer__ring" aria-hidden="true">
          <circle cx="80" cy="80" r={R} className="verify-timer__track" />
          <circle cx="80" cy="80" r={R} className="verify-timer__fill" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
        </svg>
        <div className="verify-timer__center">
          <span className="num-px text-4xl text-white tabular-nums">{finished ? 'DONE' : mmss(total - elapsed)}</span>
          <span className="text-[11px] font-semibold text-slate-400">{finished ? L('Time is up', 'Laikas baigėsi') : mine?.runningSince ? L('Keep going', 'Tęsk') : mine ? L('Paused', 'Pristabdyta') : Lf(`${rule.minutes} minutes`, `${rule.minutes} min.`, '{0} minutes', [rule.minutes])}</span>
        </div>
      </div>
      {other && !mine && <p className="text-xs text-center text-amber-200">{Lf(`Starting this stops the timer on “${other.title}”.`, `Pradėjus šį, sustos „${other.title}“ laikmatis.`, 'Starting this stops the timer on “{0}”.', [other.title])}</p>}
      {finished ? (
        <ClaimButton xp={xp} onClaim={() => dispatch({ type: 'VERIFY_QUEST', questId: quest.id, proof: { kind: 'timer' } })} />
      ) : !mine ? (
        <button onClick={() => dispatch({ type: 'QUEST_TIMER', op: 'start', questId: quest.id })} className="verify-primary">
          <Icon name="▶" size={18} /> {L('Start timer', 'Pradėti laikmatį')}
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => dispatch({ type: 'QUEST_TIMER', op: mine.runningSince ? 'pause' : 'resume' })} className="verify-secondary">
            <Icon name={mine.runningSince ? '⏸' : '▶'} size={16} /> {mine.runningSince ? L('Pause', 'Pauzė') : L('Resume', 'Tęsti')}
          </button>
          <button onClick={() => dispatch({ type: 'QUEST_TIMER', op: 'cancel' })} className="verify-secondary">
            <Icon name="✕" size={16} /> {L('Stop', 'Stabdyti')}
          </button>
        </div>
      )}
      {mine?.runningSince && !finished && <p className="text-[11px] text-center text-slate-500">{L('You can close this or lock your phone. The timer keeps going.', 'Gali tai uždaryti ar užrakinti telefoną. Laikmatis eis toliau.')}</p>}
    </div>
  );
}

function ClaimButton({ xp, onClaim }: { xp: number; onClaim: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={() => {
        setBusy(true);
        onClaim();
        setTimeout(verifyUi.close, 650);
      }}
      className={`verify-primary verify-primary--claim ${busy ? 'is-claimed' : ''}`}
    >
      <Icon name="✓" size={18} /> {busy ? L('Done!', 'Atlikta!') : Lf(`Complete · +${xp} XP`, `Baigti · +${xp} XP`, 'Complete · +{0} XP', [xp])}
    </button>
  );
}


// ---------- Knowledge check (Discover learning quests) ----------

/** Seconds the short lesson stays on screen before you can answer (it's three sentences). */
const READ_SECONDS = 8;

/** Answer order is shuffled per question (stable for the day), so the right one isn't always in the same place. */
function order(seed: string): number[] {
  const h = seed.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [1, 0, 2], [2, 1, 0]][h % 6];
}

function QuizPanel({ quest, xp }: { quest: Quest; xp: number }) {
  const { state, dispatch } = useApp();
  const d = discoverById(quest.discoverId);
  const key = periodKeyOf(quest);
  const wrong = state.dayLogs[key]?.quizWrong?.[quest.id] ?? 0;
  // Two steps (2026-12-13, Jonas: "first let it read then you should ask"): the lesson on its own,
  // then the question with the lesson hidden, so you answer from memory (same idea as the Daily 5).
  const [step, setStep] = useState<'read' | 'ask'>('read');
  // Already read it once today (a wrong try): no second wait.
  const [left, setLeft] = useState(wrong > 0 ? 0 : READ_SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  // The order is fixed while you look at it. It only reshuffles when you choose "Try again".
  const [seq, setSeq] = useState(() => order(`${quest.id}:${wrong}`));
  useEffect(() => {
    if (left <= 0 || step !== 'read') return;
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, step]);
  if (!d?.learn) return null;
  const lesson = d.learn;
  const right = picked === lesson.answer;
  // The reward for this try: the count only grows after the answer, so read it from before the tap.
  const tries = picked !== null && !right ? wrong - 1 : wrong;
  const reward = tries > 0 ? Math.max(1, Math.round(xp / 2)) : xp;
  function answer(i: number) {
    if (picked !== null || step !== 'ask') return;
    setPicked(i);
    dispatch({ type: 'ANSWER_DISCOVER', questId: quest.id, choice: i });
  }
  const points = (
    <ol className="quiz-lesson">
      {lesson.points.map((p, i) => (
        <li key={i}>
          <span className="quiz-lesson__n" aria-hidden="true">{i + 1}</span>
          <span>{p}</span>
        </li>
      ))}
    </ol>
  );

  if (step === 'read') {
    return (
      <div className="space-y-3">
        <p className="text-[11px] font-bold">
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-200">{L('Step 1 of 2 · Read', '1 žingsnis iš 2 · Skaityk')}</span>
        </p>
        {points}
        <p className="text-[12px] text-slate-400">
          {L('Read it well: the points hide when the question comes.', 'Įsidėmėk: kai ateis klausimas, punktai pasislėps.')}
        </p>
        <button onClick={() => setStep('ask')} disabled={left > 0} className="verify-primary disabled:opacity-60" aria-live="polite">
          {left > 0 ? Lf(`Reading… ${left}`, `Skaitai… ${left}`, 'Reading… {0}', [left]) : L("I've read it: ask me", 'Perskaičiau: klausk')} {left <= 0 && <Icon name="›" size={18} />}
        </button>
        {lesson.deeper && (
          <p className="text-center text-[11px] text-slate-400">
            {Lf(`Want more? Search “${lesson.deeper}”`, `Nori daugiau? Ieškok „${lesson.deeper}“`, 'Want more? Search “{0}”', [lesson.deeper])}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-bold">
        <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-200">{L('Step 2 of 2 · From memory', '2 žingsnis iš 2 · Iš atminties')}</span>
      </p>
      <p className="pt-1 text-[15px] font-semibold text-white leading-snug">{lesson.q}</p>
      <div className="grid gap-2" role="group" aria-label={L('Answers', 'Atsakymai')}>
        {seq.map((i) => {
          // After a wrong pick the right answer isn't shown (you get another go); after a right one it lights up.
          const look = picked === null ? '' : picked === i ? (right ? 'is-right' : 'is-wrong') : 'is-dim';
          return (
            <button key={i} onClick={() => answer(i)} disabled={picked !== null} className={`quiz-option ${look}`}>
              {lesson.options[i]}
            </button>
          );
        })}
      </div>
      {picked === null ? (
        <p className="text-center text-[12px] text-slate-400">{Lf(`Pick one · +${reward} XP`, `Pasirink · +${reward} XP`, 'Pick one · +{0} XP', [reward])}</p>
      ) : right ? (
        <div className="space-y-2">
          <div className="quiz-why is-right" role="status">
            <b>{Lf(`Right! +${reward} XP`, `Teisingai! +${reward} XP`, 'Right! +{0} XP', [reward])}</b> <span className="block mt-1"><b className="!text-white">{L('Why: ', 'Kodėl: ')}</b>{lesson.why}</span>
          </div>
          <details className="quiz-peek">
            <summary>{L('See the lesson again', 'Žiūrėti pamoką dar kartą')}</summary>
            {points}
          </details>
          <button onClick={verifyUi.close} className="verify-primary">
            <Icon name="✓" size={18} /> {L('Got it', 'Supratau')}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="quiz-why" role="status">
            <b>{L('Not quite.', 'Ne visai.')}</b> {L('Read the points again, then try once more (half XP).', 'Perskaityk punktus dar kartą ir bandyk vėl (pusė XP).')}
          </div>
          <button
            onClick={() => {
              setPicked(null);
              setSeq(order(`${quest.id}:${wrong}`));
              setStep('read');
            }}
            className="verify-secondary"
          >
            <Icon name="↺" size={16} /> {L('Read again and retry', 'Skaityti dar kartą')}
          </button>
        </div>
      )}
      {lesson.deeper && right && (
        <p className="text-center text-[11px] text-slate-400">
          {Lf(`Want more? Search “${lesson.deeper}”`, `Nori daugiau? Ieškok „${lesson.deeper}“`, 'Want more? Search “{0}”', [lesson.deeper])}
        </p>
      )}
    </div>
  );
}

// ---------- Written answers (generated challenges) ----------

/** The challenge's own questions ("Which muscle group did you train?"). Every answer must fit. */
function AnswerPanel({ quest, xp }: { quest: Quest; xp: number }) {
  const { dispatch } = useApp();
  const fields = genAsks(quest, quest.gen?.lang);
  const [values, setValues] = useState<string[]>(() => fields.map(() => ''));
  const [sent, setSent] = useState(false);
  const ok = fields.length > 0 && fields.every((f, i) => fieldOk(f, values[i] ?? ''));
  const set = (i: number, v: string) => setValues((old) => old.map((x, j) => (j === i ? v : x)));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok || sent) return;
        setSent(true);
        dispatch({ type: 'ANSWER_QUEST', questId: quest.id, answers: values });
        setTimeout(verifyUi.close, 650);
      }}
    >
      {fields.map((f, i) => (
        <label key={f.q} className="block">
          <span className="block text-[14px] font-semibold text-white">{f.q}</span>
          {f.num ? (
            <input
              inputMode="decimal"
              value={values[i]}
              onChange={(e) => set(i, e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))}
              placeholder={f.placeholder}
              className="verify-input mt-1.5 w-36"
            />
          ) : (
            <textarea
              value={values[i]}
              onChange={(e) => set(i, e.target.value.slice(0, 300))}
              rows={f.min > 4 ? 3 : 1}
              placeholder={f.placeholder}
              className="verify-input mt-1.5 w-full resize-none"
            />
          )}
          {f.num && f.min > 1 && <span className="mt-1 block text-[11px] text-slate-500">{Lf(`Goal: ${f.min.toLocaleString()}`, `Tikslas: ${f.min.toLocaleString('lt-LT')}`, 'Goal: {0}', [f.min.toLocaleString()])}</span>}
        </label>
      ))}
      <button type="submit" disabled={!ok || sent} className={`verify-primary verify-primary--claim ${sent ? 'is-claimed' : ''}`}>
        <Icon name="✓" size={18} /> {sent ? L('Done!', 'Atlikta!') : Lf(`Complete · +${xp} XP`, `Baigti · +${xp} XP`, 'Complete · +{0} XP', [xp])}
      </button>
    </form>
  );
}

// ---------- Photo ----------

function PhotoPanel({ quest, xp, see }: { quest: Quest; xp: number; see?: string }) {
  const { state, dispatch, storageKey } = useApp();
  const input = useRef<HTMLInputElement>(null);
  // checking = phone checks (fast), looking = image AI on the server, ok = counted, no = AI said it doesn't show it.
  const [phase, setPhase] = useState<'idle' | 'checking' | 'looking' | 'ok' | 'no'>('idle');
  const [problem, setProblem] = useState<PhotoProblem | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);
  const [note, setNote] = useState<string>('');
  // A fresh random hand sign for every attempt: it must be in the photo, so old or internet pictures fail.
  const [sign, setSign] = useState<SignId>(() => pickSign());
  const target = photoTarget(quest, see);

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (input.current) input.current.value = '';
    setProblem(null);
    setNote('');
    setPhase('checking');
    // Let the "checking" state paint before the work starts, so the button never looks frozen.
    await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
    const started = now();
    try {
      const r = await checkPhoto(f, state.proofHashes);
      setThumb(r.thumb);
      setPhase('looking');
      const v = await askPhotoAi(storageKey, { image: r.ai, see: target, title: quest.title, sign, lang: isLt() ? 'lt' : 'en' });
      if (v.state !== 'match') {
        // Only a clear yes counts. A no, or no answer at all, gives no XP; the next try needs a new sign.
        setPhase('no');
        setSign((s) => pickSign(s));
        setNote(
          v.state === 'skip'
            ? skipText(v.why)
            : v.reason || Lf(`This photo doesn’t clearly show ${target} with your hand sign. Try again.`, `Nuotraukoje aiškiai nesimato: ${target} ir tavo rankos ženklo. Bandyk dar kartą.`, 'This photo doesn’t clearly show {0} with your hand sign. Try again.', [target]),
        );
        return;
      }
      if (v.reason) setNote(v.reason);
      await new Promise((res) => setTimeout(res, Math.max(0, 600 - (now() - started))));
      setPhase('ok');
      void saveThumb(`${periodKeyOf(quest)}:${quest.id}`, r.thumb);
      dispatch({ type: 'VERIFY_QUEST', questId: quest.id, proof: { kind: 'photo', hash: r.hash, takenAt: r.takenAt } });
      setTimeout(verifyUi.close, 1600);
    } catch (e) {
      setPhase('idle');
      setProblem(typeof e === 'string' ? (e as PhotoProblem) : 'broken');
    }
  }

  const busy = phase === 'checking' || phase === 'looking';
  return (
    <div className="space-y-3">
      <p className="text-center text-[13px] text-slate-300">
        {L('Show: ', 'Parodyk: ')}
        <span className="font-semibold text-white">{see || questTitle(quest)}</span>
      </p>
      <p className="verify-sign text-center text-[13px] text-slate-300" aria-live="polite">
        <span className="text-2xl align-middle mr-1.5" aria-hidden="true">
          {SIGNS[sign].emoji}
        </span>
        {L('and in the same photo, your hand showing ', 'ir toje pačioje nuotraukoje tavo ranka, rodanti ')}
        <span className="font-semibold text-white">{signText(sign)}</span>
      </p>
      <div className={`verify-photo ${busy ? 'is-checking' : ''} ${phase === 'ok' ? 'is-ok' : ''} ${phase === 'no' ? 'is-no' : ''}`}>
        {thumb ? <img src={thumb} alt={L('Your proof photo', 'Tavo įrodymo nuotrauka')} /> : <Icon name="📷" size={34} className="text-slate-500" />}
        {busy && <span className="verify-photo__scan" aria-hidden="true" />}
        {phase === 'ok' && (
          <span className="verify-photo__ok">
            <Icon name="✓" size={20} /> +{xp} XP
          </span>
        )}
      </div>
      <p className="text-center text-[13px] min-h-[1.25rem]" aria-live="polite">
        {phase === 'checking' && <span className="text-slate-300">{L('Checking the photo on your phone…', 'Tikrinama nuotrauka telefone…')}</span>}
        {phase === 'looking' && <span className="text-slate-300">{L('Looking at what’s in the photo…', 'Žiūrime, kas nuotraukoje…')}</span>}
        {phase === 'ok' && <span className="text-emerald-300">{note || L('Looks right. Counted!', 'Atrodo gerai. Įskaityta!')}</span>}
        {phase === 'no' && <span role="alert" className="text-rose-300">{note}</span>}
      </p>
      {problem && <p role="alert" className="text-sm text-center text-rose-300">{photoProblemText(problem)}</p>}
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? undefined)} />
      {phase !== 'ok' && (
        <button disabled={busy} onClick={() => input.current?.click()} className="verify-primary">
          <Icon name="📷" size={18} /> {busy ? L('Checking…', 'Tikrinama…') : phase === 'no' || problem ? L('Take another photo', 'Nufotografuok dar kartą') : L('Take a photo', 'Nufotografuok')}
        </button>
      )}
      <p className="text-[11px] text-center text-slate-500">
        {L(
          'Take it now with the camera. Image AI checks a small copy for the result and your hand sign, then throws it away. Only a clear yes gives XP. Your phone keeps the only thumbnail.',
          'Fotografuok dabar kamera. Vaizdų DI patikrina mažą kopiją, ar matyti rezultatas ir tavo rankos ženklas, ir ją ištrina. XP gausi tik už aiškų „taip“. Miniatiūra lieka tik tavo telefone.',
        )}
      </p>
    </div>
  );
}

// ---------- Floating timer pill ----------

function TimerPill({ hidden }: { hidden: boolean }) {
  const { state } = useApp();
  const t = state.questTimer;
  const quest = t ? state.quests.find((q) => q.id === t.questId) : undefined;
  useSecondTick(!!t?.runningSince);
  const finished = timerFinished(t);
  const chimed = useRef<string | null>(null);
  useEffect(() => {
    if (!t || !finished) return;
    const id = `${t.questId}:${t.periodKey}`;
    if (chimed.current === id) return;
    chimed.current = id;
    playChime();
  }, [finished, t]);
  if (!t || !quest || hidden) return null;
  const left = t.minutes * 60_000 - timerElapsedMs(t);
  return (
    <button onClick={() => verifyUi.open(quest.id)} className={`timer-pill ${finished ? 'is-finished' : ''}`} aria-label={`Quest timer: ${quest.title}`}>
      <Icon name={finished ? '✓' : '⏱'} size={15} />
      <span className="truncate max-w-[9.5rem]">{questTitle(quest)}</span>
      <span className="num-px tabular-nums">{finished ? 'Claim' : t.runningSince ? mmss(left) : 'Paused'}</span>
    </button>
  );
}
