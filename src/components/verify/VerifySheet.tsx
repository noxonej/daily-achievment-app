import { useEffect, useRef, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useApp } from '../../store/AppContext';
import { periodKeyOf } from '../../store/state';
import { effectiveQuest, timerElapsedMs, timerFinished, verifyRuleFor, EVENING_HOUR, PROOF_KINDS, SESSION_FEELS, type SessionFeel, type VerifyRule } from '../../lib/verify';
import { checkPhoto, saveThumb, PHOTO_PROBLEM_TEXT, type PhotoProblem } from '../../lib/photoCheck';
import { now, nowDate } from '../../lib/clock';
import { questReward } from '../../lib/rewards';
import { playChime } from '../../lib/focusTimer';
import { verifyUi, useVerifyOpen } from '../../lib/verifyUi';
import type { Quest } from '../../lib/types';
import { discoverById } from '../../data/discover';
import './verify.css';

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

const KIND_ICON: Record<VerifyRule['kind'], string> = { session: '💬', photo: '📷', steps: '👟', note: '✎', count: '📊', evening: '🌙', check: '✓', quiz: '💡' };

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
      <span className="proof-chip proof-chip--warn" title="You already did this activity today in another quest: it counts once.">
        Done already today · 0 XP
      </span>
    );
  if (proven)
    return (
      <span className="proof-chip proof-chip--ok">
        <Icon name="✓" size={10} /> {proven.kind === 'photo' ? 'Photo proven' : proven.kind === 'timer' ? `${proven.minutes} min done` : proven.kind === 'checkin' ? feelText(proven.feel) : proven.kind === 'quiz' ? 'Learned' : 'Proven'}
      </span>
    );
  if (noXp)
    return (
      <span className="proof-chip proof-chip--warn" title="Ticked without proof: counts for your streak, no XP.">
        No proof · 0 XP
      </span>
    );
  return (
    <span className={`proof-chip ${running ? 'proof-chip--live' : ''}`}>
      <Icon name={KIND_ICON[rule.kind]} size={10} /> {running ? 'Timer running' : rule.chip}
    </span>
  );
}

function feelText(feel?: SessionFeel): string {
  const f = SESSION_FEELS.find((x) => x.id === feel);
  return f ? `${f.icon} ${f.label}` : 'Done';
}

/** One place for every quest's proof sheet + the floating timer pill. Rendered once in App. */
export function VerifyHost() {
  const { state } = useApp();
  const openId = useVerifyOpen();
  const quest = openId ? state.quests.find((q) => q.id === openId) ?? null : null;
  return (
    <>
      <Modal open={!!quest} onClose={verifyUi.close} title="Complete quest">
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
  const { xp } = questReward(key, original.id, log?.lockedXp?.[original.id] ?? original.xp);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 w-12 h-12 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
          <Icon name={quest.icon} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white leading-tight">{quest.title}</p>
          {quest.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{quest.description}</p>}
        </div>
        <span className="shrink-0 num-px text-amber-300 text-lg">+{xp}<span className="text-[10px] ml-0.5 font-sans font-bold">XP</span></span>
      </div>

      <div className="verify-how">
        <span className="verify-how__icon"><Icon name={KIND_ICON[rule.kind]} size={16} /></span>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-white">{PROOF_KINDS.has(rule.kind) ? `Proof needed: ${rule.chip}` : rule.kind === 'session' ? 'Quick check-in' : `Check-in: ${rule.chip}`}</p>
          <p className="text-xs text-slate-400 mt-0.5">{rule.how}</p>
        </div>
      </div>

      {proven ? (
        <ProvenState kind={proven.kind} minutes={proven.minutes} feel={proven.feel} />
      ) : rule.kind === 'session' ? (
        <SessionPanel quest={original} rule={rule} xp={xp} />
      ) : rule.kind === 'quiz' ? (
        <QuizPanel quest={original} xp={xp} />
      ) : rule.kind === 'photo' ? (
        <PhotoPanel quest={original} xp={xp} />
      ) : rule.kind === 'steps' ? (
        <p className="text-sm text-slate-300">Your steps fill this quest on their own. Turn on <b>Count steps</b> on the quest card, or connect Apple Health.</p>
      ) : null}

      {(rule.kind === 'photo' || rule.kind === 'quiz' ? !proven : rule.kind === 'session' && done) && (
        <button
          onClick={() => {
            dispatch({ type: 'TOGGLE_QUEST', questId: original.id });
            verifyUi.close();
          }}
          className="w-full text-center text-[13px] font-semibold text-slate-500 hover:text-slate-200 py-1"
        >
          {done ? 'Untick it' : 'Did it without proof? Tick it (keeps your streak, no XP)'}
        </button>
      )}
      {(rule.kind === 'check' || rule.kind === 'evening') && (
        <CheckPanel quest={original} done={done} evening={rule.kind === 'evening'} />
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
        <p className="font-display font-bold text-white">Learned something new</p>
        <p className="text-xs text-slate-400">XP is yours, once today. Tomorrow brings another one.</p>
      </div>
    );
  return (
    <div className="verify-proven">
      <span className="verify-proven__badge"><Icon name="✓" size={22} /></span>
      <p className="font-display font-bold text-white">{checkin ? `Done · ${feelText(feel)}` : kind === 'timer' ? 'Done' : 'Proven'}</p>
      <p className="text-xs text-slate-400">{kind === 'timer' ? `${minutes} minutes done.` : kind === 'photo' ? 'Photo checked.' : checkin ? (feel === 'tough' ? 'Tough ones count double in spirit. Well done.' : 'Nice work.') : 'Done.'} XP is yours, once today.</p>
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
      <p className="text-center text-[15px] font-semibold text-white">Done? How did it go?</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="How did it go?">
        {SESSION_FEELS.map((f) => (
          <button key={f.id} onClick={() => pick(f.id)} disabled={!!picked} className={`verify-feel ${picked === f.id ? 'is-picked' : ''}`}>
            <span className="text-2xl leading-none" aria-hidden="true">{f.icon}</span>
            <span className="text-[13px] font-bold">{f.label}</span>
          </button>
        ))}
      </div>
      <p className="text-center text-[12px] text-slate-500">{picked ? `+${xp} XP` : `Tap one to finish · +${xp} XP`}</p>
      {!picked && (showTimer ? (
        <TimerPanel quest={quest} rule={rule} xp={xp} />
      ) : (
        <button onClick={() => setShowTimer(true)} className="w-full text-center text-[13px] font-semibold text-slate-400 hover:text-slate-200 py-1 flex items-center justify-center gap-1.5">
          <Icon name="⏱" size={14} /> Want a {rule.minutes} min timer?
        </button>
      ))}
    </div>
  );
}

function CheckPanel({ quest, done, evening }: { quest: Quest; done: boolean; evening: boolean }) {
  const { dispatch } = useApp();
  const early = evening && !done && nowDate().getHours() < EVENING_HOUR;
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
      {done ? 'Untick' : early ? `Opens at ${EVENING_HOUR}:00` : 'I did it'}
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
          <span className="text-[11px] font-semibold text-slate-400">{finished ? 'Time is up' : mine?.runningSince ? 'Keep going' : mine ? 'Paused' : `${rule.minutes} minutes`}</span>
        </div>
      </div>
      {other && !mine && <p className="text-xs text-center text-amber-200">Starting this stops the timer on “{other.title}”.</p>}
      {finished ? (
        <ClaimButton xp={xp} onClaim={() => dispatch({ type: 'VERIFY_QUEST', questId: quest.id, proof: { kind: 'timer' } })} />
      ) : !mine ? (
        <button onClick={() => dispatch({ type: 'QUEST_TIMER', op: 'start', questId: quest.id })} className="verify-primary">
          <Icon name="▶" size={18} /> Start timer
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => dispatch({ type: 'QUEST_TIMER', op: mine.runningSince ? 'pause' : 'resume' })} className="verify-secondary">
            <Icon name={mine.runningSince ? '⏸' : '▶'} size={16} /> {mine.runningSince ? 'Pause' : 'Resume'}
          </button>
          <button onClick={() => dispatch({ type: 'QUEST_TIMER', op: 'cancel' })} className="verify-secondary">
            <Icon name="✕" size={16} /> Stop
          </button>
        </div>
      )}
      {mine?.runningSince && !finished && <p className="text-[11px] text-center text-slate-500">You can close this or lock your phone. The timer keeps going.</p>}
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
      <Icon name="✓" size={18} /> {busy ? 'Done!' : `Complete · +${xp} XP`}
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
  const [left, setLeft] = useState(READ_SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  if (!d?.learn) return null;
  const lesson = d.learn;
  const right = picked === lesson.answer;
  const seq = order(`${quest.id}:${wrong}`);
  const reward = wrong > 0 ? Math.max(1, Math.round(xp / 2)) : xp;
  function answer(i: number) {
    if (picked !== null || left > 0) return;
    setPicked(i);
    dispatch({ type: 'ANSWER_DISCOVER', questId: quest.id, choice: i });
    if (i === lesson.answer) setTimeout(verifyUi.close, 2600);
  }
  return (
    <div className="space-y-3">
      <ol className="quiz-lesson">
        {lesson.points.map((p, i) => (
          <li key={i}>
            <span className="quiz-lesson__n" aria-hidden="true">{i + 1}</span>
            <span>{p}</span>
          </li>
        ))}
      </ol>
      <p className="pt-1 text-[15px] font-semibold text-white leading-snug">{lesson.q}</p>
      <div className="grid gap-2" role="group" aria-label="Answers">
        {seq.map((i) => {
          // After a wrong pick the right answer isn't shown (you get another go); after a right one it lights up.
          const state = picked === null ? '' : picked === i ? (right ? 'is-right' : 'is-wrong') : 'is-dim';
          return (
            <button key={`${wrong}-${i}`} onClick={() => answer(i)} disabled={picked !== null || left > 0} className={`quiz-option ${state}`}>
              {lesson.options[i]}
            </button>
          );
        })}
      </div>
      {picked === null ? (
        <p className="text-center text-[12px] text-slate-500" aria-live="polite">
          {left > 0 ? `Read first… ${left}` : `Pick one · +${reward} XP`}
        </p>
      ) : right ? (
        <div className="quiz-why is-right" role="status">
          <b>Right! +{reward} XP</b> {lesson.why}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="quiz-why" role="status">
            <b>Not quite.</b> Read the points again and try once more (half XP).
          </div>
          <button onClick={() => setPicked(null)} className="verify-secondary">
            <Icon name="↺" size={16} /> Try again
          </button>
        </div>
      )}
      {lesson.deeper && (picked === null || right) && (
        <p className="text-center text-[11px] text-slate-500">
          Want more? Search “{lesson.deeper}”
        </p>
      )}
    </div>
  );
}

// ---------- Photo ----------

function PhotoPanel({ quest, xp }: { quest: Quest; xp: number }) {
  const { state, dispatch } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<'idle' | 'checking' | 'ok'>('idle');
  const [problem, setProblem] = useState<PhotoProblem | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setProblem(null);
    setPhase('checking');
    // Give the "checking" state a moment on screen, so it reads as something happening.
    const started = now();
    try {
      const r = await checkPhoto(f, state.proofHashes);
      await new Promise((res) => setTimeout(res, Math.max(0, 700 - (now() - started))));
      setThumb(r.thumb);
      setPhase('ok');
      void saveThumb(`${periodKeyOf(quest)}:${quest.id}`, r.thumb);
      dispatch({ type: 'VERIFY_QUEST', questId: quest.id, proof: { kind: 'photo', hash: r.hash, takenAt: r.takenAt } });
      setTimeout(verifyUi.close, 1300);
    } catch (e) {
      setPhase('idle');
      setProblem(typeof e === 'string' ? (e as PhotoProblem) : 'broken');
    }
  }

  return (
    <div className="space-y-3">
      <div className={`verify-photo ${phase === 'checking' ? 'is-checking' : ''} ${phase === 'ok' ? 'is-ok' : ''}`}>
        {thumb ? <img src={thumb} alt="Your proof photo" /> : <Icon name="📷" size={34} className="text-slate-500" />}
        {phase === 'checking' && <span className="verify-photo__scan" aria-hidden="true" />}
        {phase === 'ok' && (
          <span className="verify-photo__ok">
            <Icon name="✓" size={20} /> +{xp} XP
          </span>
        )}
      </div>
      {problem && <p role="alert" className="text-sm text-center text-rose-300">{PHOTO_PROBLEM_TEXT[problem]}</p>}
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? undefined)} />
      {phase !== 'ok' && (
        <button disabled={phase === 'checking'} onClick={() => input.current?.click()} className="verify-primary">
          <Icon name="📷" size={18} /> {phase === 'checking' ? 'Checking photo…' : 'Take a photo'}
        </button>
      )}
      <p className="text-[11px] text-center text-slate-500">Checked on your phone: it must be new, not used before, and not blank. It isn’t uploaded.</p>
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
      <span className="truncate max-w-[9.5rem]">{quest.title}</span>
      <span className="num-px tabular-nums">{finished ? 'Claim' : t.runningSince ? mmss(left) : 'Paused'}</span>
    </button>
  );
}
