import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Check, ChevronRight, Flag, Ghost, Map, Trophy } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { nowDate } from '../../lib/clock';
import { formatShortDate, todayKey } from '../../lib/date';
import { echoFor, type Echo } from '../../lib/echo';
import { STATS, STAT_IDS } from '../../lib/irlStats';
import { L, Lf } from '../../lib/lang';
import { fullPrefs } from '../../lib/prefs';
import { questTitle } from '../../lib/contentText';
import { effectiveQuest } from '../../lib/verify';
import type { Prefs } from '../../lib/types';
import { Icon } from '../Icon';
import { Modal } from '../Modal';
import { Segmented } from '../Segmented';
import { Journey } from './Journey';
import { EchoRace } from './EchoRace';
import { TomorrowNote } from './TomorrowNote';
import './echoDeck.css';

type Mode = NonNullable<Prefs['echoMode']>;
type Actions = { onShowQuest: (id: string) => void; onWorld?: () => void };

/** A playful opponent is optional. Returning after a break always gets a small first step. */
function line(race: Echo, bold: boolean, day: string) {
  const turn = Math.floor(Date.parse(day) / 86_400_000);
  if (race.won) {
    if (!bold) return L('You crossed the line. Enjoy the win.', 'Finišavai. Pasidžiauk pergale.');
    return turn % 2 ? L('Okay, you got me. Rematch tomorrow?', 'Gerai, laimėjai. Rytoj revanšas?')
      : L('I’m supposed to be the fast one.', 'Juk aš turėjau būti greitesnis.');
  }
  if (race.comeback) return L('Welcome back. One quest is enough.', 'Smagu, kad grįžai. Užteks vienos užduoties.');
  if (!race.stat) return L('No new area is ready right now.', 'Šiuo metu nėra naujos srities užduočių.');
  if (bold) {
    if (race.done > 0) return race.done + 1 === race.target
      ? L('One left. Think you can pass me?', 'Liko viena. Aplenksi mane?')
      : L('I can hear your footsteps.', 'Jau girdžiu tavo žingsnius.');
    return [
      L('Bet you only came to check the score.', 'Lažinamės, kad užsukai tik pažiūrėti rezultato?'),
      L('I’ve got a head start. Catch me.', 'Aš jau priekyje. Pavyk mane.'),
      L('I saved you a lane. You in?', 'Palikau tau takelį. Lenktyniaujam?'),
    ][turn % 3];
  }
  return race.done ? L('Try a different area for your next point.', 'Kitą tašką pelnysi kitoje srityje.')
    : L('Each new area moves you forward.', 'Kiekviena nauja sritis priartina prie finišo.');
}

export function EchoDeck({ onShowQuest, onWorld }: Actions) {
  const { state, dispatch } = useApp();
  const day = todayKey();
  // TodayHero refreshes its clock on the minute. Revisit eligibility as evening checks open.
  const hour = nowDate().getHours();
  const [open, setOpen] = useState(false);
  const [map, setMap] = useState(false);
  const mode: Mode = state.prefs?.echoMode === 'bold' ? 'bold' : state.prefs?.echoMode === 'friendly' ? 'friendly' : 'off';
  const enabled = mode !== 'off';
  const showRace = enabled && !map;
  const race = useMemo(() => enabled || open ? echoFor(state, day, hour) : null, [state, day, enabled, open, hour]);
  const next = race?.nextId ? state.quests.find(q => q.id === race.nextId) : undefined;
  const quest = next && effectiveQuest(state, next, day);
  const stage = useRef<HTMLDivElement>(null);
  const progress = enabled && race ? Math.min(race.done, race.target) : null;
  const previous = useRef({ day, progress });
  const [replay, setReplay] = useState<{ from: number; to: number; day: string } | null>(null);
  const perfect = !!state.dayLogs[day]?.perfectDay;
  useEffect(() => {
    const before = previous.current;
    previous.current = { day, progress };
    if (day !== before.day || progress === null || before.progress === null || progress < before.progress) {
      setReplay(null);
      return;
    }
    // A card can be several screens away from the track. Only replay a new point,
    // never a restored save, a tab change, an undo or an extra quest after the finish.
    if (progress > before.progress && stage.current && stage.current.getBoundingClientRect().bottom < 145) {
      setReplay({ from: before.progress, to: progress, day });
    }
  }, [day, progress]);
  useEffect(() => {
    if (!replay) return;
    const timeout = setTimeout(() => setReplay(null), 2550);
    return () => clearTimeout(timeout);
  }, [replay]);
  const title = L('Race your Echo', 'Lenktynės su savo aidu');
  const prompt = race && line(race, mode === 'bold', day);
  const score = race && `${Math.min(race.done, race.target)}/${race.target}`;
  function choose(echoMode: Mode) {
    dispatch({ type: 'SET_PREFS', prefs: { echoMode } });
    setMap(false);
  }

  return (
    <div className="echo-deck" ref={stage}>
      {race && replay && !open && replay.day === day && progress === replay.to && createPortal(
        <EchoReplay key={replay.to} from={replay.from} to={replay.to} target={race.target} perfect={perfect} />,
        document.body,
      )}
      {showRace && race ? (
        <button type="button" className="echo-main" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <EchoRace {...race} />
          <span className="echo-badge">{race.won ? <Trophy size={14} /> : <Flag size={14} />} {score}</span>
          <span className="echo-line"><Ghost size={19} /><span>{prompt}</span><ChevronRight size={17} /></span>
        </button>
      ) : <Journey />}
      <div className="echo-links">
        <button type="button" className="echo-toggle" aria-haspopup={!enabled ? 'dialog' : undefined}
          onClick={() => enabled ? setMap(!map) : setOpen(true)}>
          {showRace ? <><Map size={17} />{L('Your journey', 'Tavo kelionė')}</>
            : <><Ghost size={17} />{title}{enabled ? ` · ${score}` : <ChevronRight size={15} />}</>}
        </button>
        {enabled && (
          <button type="button" className="echo-details" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <Flag size={15} /> {L('Race details', 'Apie lenktynes')}
          </button>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        {race && <div className="echo-sheet">
          <div className="echo-match">
            <EchoRace {...race} />
            <div className="echo-score">
              <strong>{race.won ? L('Finish line reached', 'Finišas pasiektas') : L('Today’s target', 'Šiandienos tikslas')}</strong>
              <strong>{score}</strong>
            </div>
            <div className="echo-areas">
              {STAT_IDS.map(id => {
                const stat = STATS[id];
                const earned = race.completed.includes(id);
                const label = L(stat.label, stat.lt);
                return (
                  <span key={id} className={earned ? 'is-earned' : race.stat === id ? 'is-next' : ''}
                    style={{ '--area': stat.color } as React.CSSProperties}>
                    <span>{earned ? <Check size={18} /> : <Icon name={stat.icon} size={17} />}</span>
                    <span>{label}{earned && <span className="sr-only"> · {L('Done', 'Atlikta')}</span>}</span>
                  </span>
                );
              })}
            </div>
          </div>
          <div className="echo-guide">
            <p>{L('Finish a quest in a new area to score. Your past sets the target, up to three areas a day.', 'Atlik užduotį naujoje srityje ir pelnyk tašką. Tikslą lemia tavo ankstesni rezultatai, daugiausia trys sritys per dieną.')}</p>
            {race.sourceDay && <p>{Lf(`Your Echo on ${formatShortDate(race.sourceDay)} scored ${race.sourceScore}/5.`, `Tavo aido rezultatas (${formatShortDate(race.sourceDay)}) – ${race.sourceScore}/5.`, 'Your Echo on {0} scored {1}/5.', [formatShortDate(race.sourceDay), race.sourceScore])}</p>}
          </div>
          <Segmented value={mode} options={[
            { id: 'off', label: L('Off', 'Išjungta') },
            { id: 'friendly', label: L('Friendly', 'Draugiškai') },
            { id: 'bold', label: L('Trash talk', 'Su iššūkiu') },
          ]} onChange={choose} />
          {enabled && <p className="echo-voice" aria-live="polite"><Ghost size={18} />{prompt}</p>}
          {!enabled ? (
            <button type="button" className="echo-go" onClick={() => choose('friendly')}>
              <Flag size={18} /> {L('Start friendly race', 'Pradėti draugiškas lenktynes')}
            </button>
          ) : race.won ? (
            <button type="button" className="echo-go" onClick={() => { setOpen(false); onWorld?.(); }}>
              <Trophy size={20} /> {onWorld ? L('See my trophy', 'Pamatyti trofėjų') : L('Done', 'Atlikta')}
            </button>
          ) : quest && race.stat && (
            <button type="button" className="echo-go" onClick={() => { setOpen(false); onShowQuest(quest.id); }}>
              <Icon name={quest.icon} size={23} />
              <span>
                <small>{L(STATS[race.stat].label, STATS[race.stat].lt)}</small>
                {questTitle(quest)}
              </span>
              <ArrowUpRight size={18} />
            </button>
          )}
          <TomorrowNote />
          {enabled && fullPrefs(state.prefs).nudges && (
            <label className="echo-reminder">
              <input type="checkbox" checked={!!state.prefs?.echoReminder}
                onChange={event => dispatch({ type: 'SET_PREFS', prefs: { echoReminder: event.target.checked } })} />
              {L('Let Echo write my first daily reminder', 'Pirmą dienos priminimą patikėti aidui')}
            </label>
          )}
          <div className="echo-history">
            <span>{L('Last 7 days', 'Pastarosios 7 dienos')}</span>
            <div aria-hidden="true">
              {race.recent.map((n, i) => <i key={i} className={n >= race.target ? 'met' : ''} style={{ height: 4 + n * 4 }} />)}
            </div>
            <span>{Lf(`Hit this target on ${race.wins}/7 days`, `Šį tikslą pasiekei ${race.wins} d. iš 7`, 'Hit this target on {0}/7 days', [race.wins])}</span>
          </div>
        </div>}
      </Modal>
    </div>
  );
}


/** Transient feedback stays out of the way of touch, modals and the perfect-day toast. */
function EchoReplay({ from, to, target, perfect }: { from: number; to: number; target: number; perfect: boolean }) {
  const [step, setStep] = useState(from);
  useEffect(() => {
    const tick = setTimeout(() => setStep(to), 170);
    return () => clearTimeout(tick);
  }, [to]);
  return (
    <div role="status" className={`echo-replay${perfect ? ' with-chest' : ''}`}>
      <EchoRace done={step} target={target} won={step >= target} />
      <span className="echo-badge">
        {to === target ? <Trophy size={14} /> : <Ghost size={14} />}
        {to === target ? L('Finish line reached', 'Finišas pasiektas') : L('Race your Echo', 'Lenktynės su savo aidu')} · {to}/{target}
      </span>
    </div>
  );
}
