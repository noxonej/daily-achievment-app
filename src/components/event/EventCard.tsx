import { useState } from 'react';
import { L, Lf } from '../../lib/lang';
import { useApp } from '../../store/AppContext';
import { activeEvent, calendarDay, eventItems, eventKey, type CalendarReward } from '../../lib/events';
import { doneByHand } from '../../store/state';
import { todayKey } from '../../lib/date';
import { DECOR, owns, worldOf } from '../../world/catalog';
import { Icon } from '../Icon';
import { Coin } from '../Coin';
import type { ViewId } from '../NavTabs';
import './event.css';

function rewardText(r: CalendarReward): string {
  const parts: string[] = [];
  if (r.item) parts.push(DECOR.find((d) => d.id === r.item)?.name ?? 'A gift');
  if (r.coins) parts.push(`${r.coins} coins`);
  if (r.chest) parts.push('a chest');
  if (r.boost === 'xp' || r.boost === 'both') parts.push(L('an XP boost ×2', 'XP stiprintuvas ×2'));
  if (r.boost === 'coin' || r.boost === 'both') parts.push(L('a coin boost ×2', 'monetų stiprintuvas ×2'));
  return parts.join(' + ');
}

/**
 * The running seasonal event on Today (overhaul stage 4). For Christmas: a 24-door calendar, one
 * door a day after a quest that really counted, with coins, chests and Christmas-only room items.
 * After the 24th it shows your Christmas collection until the event ends.
 */
export function EventCard({ onNavigate }: { onNavigate: (v: ViewId) => void }) {
  const { state, dispatch } = useApp();
  const ev = activeEvent();
  const [opening, setOpening] = useState<number | null>(null);
  if (!ev) return null;
  const key = eventKey(ev);
  const day = calendarDay(ev);
  const opened = state.events?.[key] ?? [];
  const cal = ev.calendar ?? [];
  const canOpen = day > 0 && !opened.includes(day) && doneByHand(state.dayLogs[todayKey()]) > 0;
  const items = eventItems(ev);
  const world = worldOf(state);
  const owned = items.filter((id) => owns(world, id)).length;
  const justOpened = opening !== null ? cal[opening - 1] : null;

  function open() {
    if (!canOpen) return;
    setOpening(day);
    // The door swings first, then the reward lands (so the animation isn't cut by the re-render).
    setTimeout(() => dispatch({ type: 'CLAIM_EVENT_DAY' }), 520);
  }

  return (
    <section className="event-card theme-dark" aria-label={`${ev.name} calendar`}>
      <span className="event-snow" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-((i * 1.3) % 7)}s`, animationDuration: `${6 + (i % 4)}s` }} />
        ))}
      </span>
      <div className="relative flex items-center gap-3">
        <span className="event-icon"><Icon name="🎄" size={22} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">{day ? `Day ${day} of ${cal.length}` : L('Merry Christmas', 'Linksmų Kalėdų')}</p>
          <p className="font-display font-semibold text-white leading-tight">{day ? L('Christmas calendar', 'Kalėdinis kalendorius') : L('Christmas in your World', 'Kalėdos tavo Pasaulyje')}</p>
          <p className="text-xs text-slate-300">{L('Christmas items', 'Kalėdiniai daiktai')} {owned}/{items.length} · {L('back next year', 'grįš kitais metais')}</p>
        </div>
      </div>

      {day > 0 && (
        <div className="relative mt-3 flex items-center gap-3">
          <button
            onClick={open}
            disabled={!canOpen && opening === null}
            className={`event-door ${opened.includes(day) || opening === day ? 'is-open' : ''} ${canOpen ? 'is-ready' : ''}`}
            aria-label={opened.includes(day) ? `Door ${day} opened` : `Open door ${day}`}
          >
            <span className="event-door__inside" aria-hidden="true">
              {cal[day - 1]?.item ? <Icon name="🎁" size={22} /> : cal[day - 1]?.chest ? <Icon name="📦" size={22} /> : <Coin size={22} />}
            </span>
            <span className="event-door__panel num-px">{day}</span>
          </button>
          <div className="min-w-0 flex-1">
            {opened.includes(day) || justOpened ? (
              <>
                <p className="text-sm font-bold text-white event-reward-in">{rewardText(cal[day - 1])}</p>
                <p className="text-xs text-slate-300">
                  {cal[day - 1]?.item ? (
                    <button className="underline decoration-dotted text-amber-200" onClick={() => onNavigate('world')}>
                      {L('It’s in your room: see it', 'Jis tavo kambaryje: pažiūrėk')}
                    </button>
                  ) : (
                    L('Next door opens tomorrow.', 'Kitos durelės atsidarys rytoj.')
                  )}
                </p>
              </>
            ) : canOpen ? (
              <>
                <p className="text-sm font-bold text-white">{L('Today’s door is ready', 'Šiandienos durelės paruoštos')}</p>
                <p className="text-xs text-slate-300">{L('Tap it to open.', 'Bakstelėk, kad atidarytum.')}</p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-white">{Lf(`Finish a quest to open door ${day}`, `Atlik užduotį ir atidaryk ${day}-ąsias dureles`, 'Finish a quest to open door {0}', [day])}</p>
                <p className="text-xs text-slate-300">{L('One door a day. Proof quests need their proof.', 'Vienos durelės per dieną. Užduotims su įrodymu reikia įrodymo.')}</p>
              </>
            )}
          </div>
        </div>
      )}

      {day > 0 && (
        <div className="relative mt-3 grid grid-cols-12 gap-1" aria-hidden="true">
          {cal.map((r, i) => {
            const n = i + 1;
            const got = opened.includes(n) || opening === n;
            return <span key={n} className={`event-dot ${got ? 'is-got' : n === day ? 'is-today' : n < day ? 'is-missed' : ''} ${r.item ? 'is-gift' : ''}`} title={`Day ${n}`} />;
          })}
        </div>
      )}
    </section>
  );
}
