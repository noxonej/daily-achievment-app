import { useId, useMemo, useState } from 'react';
import { ArrowUpRight, CalendarRange, ChevronDown, Repeat2, Timer } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { weekReview } from '../../lib/weekReview';
import { parseKey, todayKey } from '../../lib/date';
import { dateFormat, shortUnit, weekdayName } from '../../lib/locale';
import { questTitle } from '../../lib/contentText';
import { focusTimer, useFocusState } from '../../lib/focusTimer';
import { STATS, STAT_IDS } from '../../lib/irlStats';
import { L, Lp } from '../../lib/lang';
import { t } from '../../lib/prefs';
import './weekReview.css';

function range(days: string[]) {
  const format = dateFormat({ month: 'short', day: 'numeric' });
  const first = parseKey(days[0]);
  const last = parseKey(days[days.length - 1]);
  if (days.length === 1) return format.format(first);
  return format.formatRange?.(first, last) ?? [first, last].map(d => format.format(d)).join(' – ');
}

export function WeekReview() {
  const { state } = useApp();
  const today = todayKey();
  const { current, previous, next } = useMemo(() => weekReview(state, today), [state, today]);
  const [expanded, setExpanded] = useState(false);
  const panel = useId();
  const timer = useFocusState();
  const active = timer.endAt !== null || timer.pausedLeftMs !== null || timer.finishedAt !== null;
  const action = active ? timer.label : next?.text || L('Plan tomorrow', 'Suplanuoti rytojų');
  const habit = current.mostRepeated;
  const area = current.mostActive && STATS[current.mostActive[0]];
  const count = habit?.[1] ?? current.mostActive?.[1].size ?? 0;

  function openFocus() {
    if (active) focusTimer.open();
    else focusTimer.open(action, next ? { kind: 'task', date: today, id: next.id } : undefined);
  }

  return (
    <section className="week-review">
      <button type="button" className="wr-title" aria-expanded={expanded} aria-controls={panel} onClick={() => setExpanded(!expanded)}>
        <CalendarRange size={19} aria-hidden />
        <span>{t('recap.soFar')}</span>
        <ChevronDown size={18} aria-hidden />
      </button>
      <table className="wr-totals">
        <thead>
          <tr>
            <th />
            <th scope="col">{t('recap.focus')}</th>
            <th scope="col">{L('Quest days', 'Užduočių dienos')}</th>
            <th scope="col">{L('Areas', 'Sritys')}</th>
          </tr>
        </thead>
        <tbody>
          {[current, previous].map(period => (
            <tr key={period.days[0]}>
              <th scope="row">{range(period.days)}</th>
              {period === previous && !period.minutes && !period.questDays ? (
                <td colSpan={3}>{L('No earlier record', 'Ankstesnių įrašų nėra')}</td>
              ) : (
                <>
                  <td>{shortUnit(period.minutes, 'minute')}</td>
                  <td>{period.questDays}<small>/{period.days.length}</small></td>
                  <td>{period.areas.size}<small>/{STAT_IDS.length}</small></td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <div id={panel} hidden={!expanded}>
        <table className="wr-grid">
          <thead>
            <tr>
              <th />
              {current.days.map((day, i) => <th key={day} scope="col" aria-label={weekdayName(i, 'long')}>{weekdayName(i, 'narrow')}</th>)}
            </tr>
          </thead>
          <tbody>
            {STAT_IDS.map(id => (
              <tr key={id}>
                <th scope="row">{L(STATS[id].label, STATS[id].lt)}</th>
                {current.days.map(day => {
                  const done = current.areas.get(id)?.has(day);
                  return (
                    <td key={day}>
                      <span style={done ? { background: STATS[id].color } : undefined}>{done ? '✓' : '–'}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p>{L('Only completed daily quests count. Skips, duplicates and missing proof are excluded.', 'Skaičiuojamos tik atliktos dienos užduotys. Praleistos, pasikartojančios ar be būtino įrodymo neįtraukiamos.')}</p>
      </div>
      <div className="wr-insight">
        <Repeat2 size={16} aria-hidden />
        {area ? (
          <span>
            {habit ? L('Most repeated', 'Dažniausiai kartojai') : L('Most active area', 'Aktyviausia sritis')}
            <strong>{habit ? questTitle(habit[0]) : L(area.label, area.lt)} · {count} {Lp(count, ['day', 'days'], ['diena', 'dienos', 'dienų'])}</strong>
          </span>
        ) : L('Choose one task to start.', 'Pradėk nuo vienos užduoties.')}
      </div>
      <button type="button" className="wr-action" onClick={openFocus}>
        <Timer size={19} aria-hidden />
        <span>{active ? L('Open focus timer', 'Atverti susikaupimo laikmatį') : L('Focus on this next', 'Dabar susitelk į tai')}
          {action && <strong>{action}</strong>}
        </span>
        <ArrowUpRight size={17} aria-hidden />
      </button>
    </section>
  );
}
