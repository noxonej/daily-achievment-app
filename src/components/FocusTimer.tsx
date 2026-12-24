import { useEffect, useMemo, useRef } from 'react';
import { CalendarDays, Check, Coffee, ListTodo, Minimize2, Pause, Pencil, Play, RotateCw, Square, Timer, X } from 'lucide-react';
import { useBackToClose } from '../lib/backstack';
import { useApp } from '../store/AppContext';
import { todayKey } from '../lib/date';
import { now } from '../lib/clock';
import { BREAK_MINUTES, focusDuration, focusTimer, formatClock, playChime, useFocusState, useTimeLeft, type FocusState } from '../lib/focusTimer';
import { journeyFrom, unlockedView } from '../lib/journey';
import { L, Lf } from '../lib/lang';
import { dateFormat, hour12, shortUnit } from '../lib/locale';
import { useNoDoubleTap } from '../lib/noDoubleTap';
import { showSystemNotification } from '../lib/notify';
import { HEIGHT, WIDTH, paintPanorama } from '../lib/panorama';
import { checkedPlanIds, planItemsForDay, weekdayOfDate } from '../lib/weekPlan';
import './focusTimer.css';

const PRESETS = [5, 15, 25, 45, 60];
const TICKS = Array.from({ length: 60 }, (_, i) =>
  <path key={i} d={i % 5 ? 'M150 14v3' : 'M150 14v8'} transform={`rotate(${i * 6} 150 150)`} opacity={i % 5 ? .3 : .8} />
);

/** Keep the same view as the player's journey. Only the hands move on each tick. */
function FocusClock({ session, left }: { session: FocusState; left: number }) {
  const { state } = useApp();
  const scene = useRef<HTMLCanvasElement>(null);
  const today = todayKey();
  const chapter = useMemo(() => {
    const journey = journeyFrom(state.dayLogs, today);
    return unlockedView(state.prefs?.journeyWindow, journey.days.length) ?? journey.chapter;
  }, [state.dayLogs, today, state.prefs?.journeyWindow]);
  useEffect(() => {
    const ctx = scene.current?.getContext('2d');
    if (ctx) paintPanorama(ctx, chapter);
  }, [chapter]);

  const finished = session.finishedAt !== null;
  const paused = session.pausedLeftMs !== null;
  const running = session.endAt !== null;
  const progress = finished ? 1 : 1 - left / focusDuration(session);
  const end = running ? dateFormat({ hour: 'numeric', minute: '2-digit', hour12: hour12() }).format(session.endAt!) : '';
  const duration = session.resting ? BREAK_MINUTES : session.durationMin;
  const detail = running ? Lf(`Ends at ${end}`, `Pabaiga ${end}`, 'Ends at {0}', [end])
    : paused ? L('Paused', 'Pristabdyta') : shortUnit(duration, 'minute');

  return (
    <div className="focus-clock" data-running={running} data-finished={finished}>
      <div className="focus-sky" aria-hidden="true">
        <canvas ref={scene} width={WIDTH} height={HEIGHT} />
      </div>
      <svg viewBox="0 0 300 300" fill="none" aria-hidden="true" className="focus-orbit">
        <circle cx="150" cy="150" r="143" stroke="#719ac9" strokeOpacity=".33" strokeWidth="4" />
        <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">{TICKS}</g>
        <circle className="focus-arc" cx="150" cy="150" r="143" pathLength="100" stroke="currentColor" strokeWidth="4"
          strokeLinecap="round" strokeDasharray="100" strokeDashoffset={100 * (1 - progress)} transform="rotate(-90 150 150)" />
        <g className="focus-hand" style={{ transform: `rotate(${progress * 360}deg)` }}>
          <circle cx="150" cy="7" r="7" fill="currentColor" />
          <circle cx="150" cy="7" r="3" fill="#ffffff" />
        </g>
      </svg>
      <div className="focus-time">
        {finished ? (
          <span className="focus-receipt" role="status">
            <Check size={30} strokeWidth={3} />
            {session.resting ? L('Break complete', 'Pertrauka baigta') : L('Nice work!', 'Puikus darbas!')}
          </span>
        ) : (
          <span role="timer" className="focus-digits" key={duration}>{formatClock(left)}</span>
        )}
        <span className="focus-detail">{detail}</span>
      </div>
    </div>
  );
}

function FocusOptions({ session, today }: { session: FocusState; today: string }) {
  const { state } = useApp();
  const tasks = (state.dayLogs[today]?.quickTasks ?? []).filter(t => !t.done)
    .sort((a, b) => Number(!!b.top) - Number(!!a.top));
  const checked = checkedPlanIds(state);
  const plan = planItemsForDay(state, weekdayOfDate(today)).filter(item => !checked.has(item.id));
  const choices = [
    ...tasks.map(task => ({ id: task.id, text: task.text, kind: 'task' as const })),
    ...plan.map(item => ({ id: item.id, text: item.text, kind: 'plan' as const })),
  ];
  const prompt = L('What are you focusing on?', 'Į ką susitelksi?');
  return (
    <>
      <div className="focus-presets">
        {PRESETS.map(m => (
          <button key={m} onClick={() => focusTimer.setDuration(m)} aria-pressed={session.durationMin === m}>
            {shortUnit(m, 'minute')}
          </button>
        ))}
      </div>
      <div className="focus-pick">
        <label className="focus-field">
          <Pencil size={17} aria-hidden="true" />
          <input value={session.label} placeholder={prompt} aria-label={prompt} maxLength={100} enterKeyHint="done"
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
            onChange={e => focusTimer.setLabel(e.target.value)} />
        </label>
        {choices.length > 0 && (
          <div className="focus-choices">
            {choices.map(({ id, text, kind }) => {
              const chosen = session.target?.id === id && session.target.kind === kind && session.target.date === today && session.label === text;
              const Symbol = chosen ? Check : kind === 'plan' ? CalendarDays : ListTodo;
              return (
                <button key={kind + id} aria-pressed={chosen}
                  onClick={() => chosen ? focusTimer.setLabel('') : focusTimer.setLabel(text, { id, kind, date: today })}>
                  <Symbol size={16} aria-hidden="true" /><span>{text}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function FinishActions({ session, today }: { session: FocusState; today: string }) {
  const { state, dispatch } = useApp();
  const target = session.target;
  const pending = target?.date === today && !session.resting && (target.kind === 'task'
    ? state.dayLogs[today]?.quickTasks?.some(t => t.id === target.id && !t.done && t.text === session.label)
    : planItemsForDay(state, weekdayOfDate(today)).some(item => item.id === target.id && item.text === session.label) && !checkedPlanIds(state).has(target.id));
  function markDone() {
    // Don't toggle a recurring item on a different day if the clock rolled over while the dialog was open.
    if (!pending || !target || target.date !== todayKey()) return;
    if (target.kind === 'task') dispatch({ type: 'TOGGLE_QUICK_TASK', taskId: target.id });
    else dispatch({ type: 'PLAN_TOGGLE', itemId: target.id });
    focusTimer.setLabel('');
  }
  return (
    <>
      {pending && <button className="focus-secondary" onClick={markDone}><Check size={18} />{L('Mark done', 'Pažymėti atlikta')}</button>}
      <div className="focus-actions">
        {!session.resting && (
          <button className="focus-primary" onClick={focusTimer.startBreak}><Coffee size={19} />{L('5 min break', '5 min. pertrauka')}</button>
        )}
        <button className={session.resting ? 'focus-primary' : 'focus-secondary'} onClick={focusTimer.start}>
          <RotateCw size={18} />{L('Another round', 'Dar vienas ratas')}
        </button>
      </div>
      <button className="focus-done" onClick={() => { focusTimer.acknowledge(); focusTimer.close(); }}>{L('Done', 'Baigta')}</button>
    </>
  );
}

/** Full-screen focus timer plus a minimized, resumable clock above the nav. */
export function FocusTimer() {
  const { state, dispatch, storageKey } = useApp();
  const s = useFocusState(storageKey);
  useBackToClose(s.open, focusTimer.close);
  const noDoubleTap = useNoDoubleTap();
  const left = useTimeLeft(s);
  const running = s.endAt !== null;
  const paused = s.pausedLeftMs !== null;
  const finished = s.finishedAt !== null;
  const idle = !running && !paused && !finished;
  const today = todayKey();
  const todayMinutes = state.focusMinutes?.[today] ?? 0;
  const title = s.resting ? L('Break', 'Pertrauka') : L('Focus', 'Susikaupimas');
  const StatusIcon = s.resting ? Coffee : Timer;

  useEffect(() => {
    if (s.endAt === null || left > 0 || !focusTimer.finish(s)) return;
    if (!s.resting) {
      // A late return to the app should credit the day the timer actually ended.
      const date = todayKey(new Date(now() - Math.max(0, Date.now() - s.endAt)));
      dispatch({ type: 'ADD_FOCUS_MINUTES', date, minutes: s.durationMin });
    }
    playChime();
    try { navigator.vibrate?.([150, 100, 150]); } catch { /* Optional haptics. */ }
    showSystemNotification(s.resting ? L('Break complete', 'Pertrauka baigta') : L('Focus session complete', 'Susikaupimo sesija baigta'),
      shortUnit(s.resting ? BREAK_MINUTES : s.durationMin, 'minute'));
  }, [s, left, dispatch]);

  function stop() {
    const minutes = focusTimer.stop();
    if (minutes > 0) dispatch({ type: 'ADD_FOCUS_MINUTES', date: todayKey(), minutes });
  }

  if (!s.open) {
    if (idle) return null;
    const Icon = finished ? Check : paused ? Pause : StatusIcon;
    return (
      <button className="focus-pill" onClick={() => focusTimer.open()}>
        <Icon size={17} /><strong>{finished ? L('Done', 'Baigta') : formatClock(left)}</strong>
        <span>{s.resting || !s.label ? title : s.label}</span>
      </button>
    );
  }

  return (
    <div data-overlay role="dialog" aria-modal="true" aria-label={title} className="focus-overlay" data-break={!!s.resting} onClickCapture={noDoubleTap}>
      <div className="focus-shell">
        <div className="focus-top">
          <div>
            <h2><StatusIcon size={21} />{title}</h2>
            <p>{Lf(`${todayMinutes} min focused today`, `Šiandien susikaupta ${todayMinutes} min.`, '{0} min focused today', [todayMinutes])}</p>
          </div>
          <button onClick={focusTimer.close} aria-label={idle ? L('Close', 'Uždaryti') : L('Minimize', 'Sumažinti')}>
            {idle ? <X size={21} /> : <Minimize2 size={19} />}
          </button>
        </div>
        <div className="focus-body">
          <FocusClock session={s} left={left} />
          <div key={finished ? 'end' : idle ? 'setup' : 'run'} className="focus-controls">
            {idle && <FocusOptions session={s} today={today} />}
            {!idle && !s.resting && s.label && <p className="focus-label">{s.label}</p>}
            {finished ? <FinishActions session={s} today={today} /> : (
              <>
                <div className="focus-actions">
                  {!idle && (
                    <button className="focus-secondary" onClick={stop}>
                      <Square size={15} fill="currentColor" />{s.resting ? L('End break', 'Baigti pertrauką') : L('Stop', 'Stabdyti')}
                    </button>
                  )}
                  <button className="focus-primary" onClick={running ? focusTimer.pause : paused ? focusTimer.resume : focusTimer.start}>
                    {running ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                    {running ? L('Pause', 'Pristabdyti') : paused ? L('Resume', 'Tęsti') : L('Start', 'Pradėti')}
                  </button>
                </div>
                {!idle && !s.resting && <p className="focus-note">{L('Stopping early still counts the minutes you did.', 'Sustojus anksčiau, susikauptos minutės vis tiek įskaitomos.')}</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
