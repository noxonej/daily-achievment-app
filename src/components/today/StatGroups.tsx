import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { STATS, STAT_IDS, type StatId } from '../../lib/irlStats';
import { L, isLt } from '../../lib/lang';
import { Icon } from '../Icon';
import './statGroups.css';

/**
 * Today's quests in five stat groups (2026-12-08). Before, Today stacked your quests, the challenges
 * and the Discover quest as full cards: 2–3 phone screens. Now each IRL stat (the same one every
 * card already shows) is one 52 px row with a counter and a bar, and opens to its cards.
 *
 * - Closed by default, except the group holding "Up next". Your open/closed choice is remembered.
 * - A group you finish closes itself and shows a check (not just a colour).
 * - Bonus quests (challenges, Discover) sit in their stat's group with a "Bonus" tag; they don't
 *   count toward the group's total, just like they don't count toward the hero's percentage.
 */

export interface GroupItem {
  id: string;
  stat: StatId;
  done: boolean;
  bonus?: boolean;
  node: ReactNode;
}

/** Interface names: "Daily Strength" for Body, "Daily Money" for Wealth. */
export const GROUP_NAME: Record<StatId, [string, string]> = {
  body: ['Daily Strength', 'Dienos jėga'],
  mind: ['Daily Mind', 'Dienos protas'],
  wealth: ['Daily Money', 'Dienos pinigai'],
  discipline: ['Daily Discipline', 'Dienos disciplina'],
  social: ['Daily Social', 'Dienos bendravimas'],
};

const KEY = 'squzo-today-groups';

function load(): Partial<Record<StatId, boolean>> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** Which groups are open. `reveal` opens one (for "Up next" and swap highlights) without saving. */
export function useGroupOpen() {
  const [saved, setSaved] = useState(load);
  const [forced, setForced] = useState<Partial<Record<StatId, boolean>>>({});
  const set = useCallback((stat: StatId, open: boolean) => {
    setForced((f) => ({ ...f, [stat]: undefined }));
    setSaved((s) => {
      const next = { ...s, [stat]: open };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // optional
      }
      return next;
    });
  }, []);
  const reveal = useCallback((stat: StatId) => setForced((f) => ({ ...f, [stat]: true })), []);
  return { saved, forced, set, reveal };
}

export type GroupOpen = ReturnType<typeof useGroupOpen>;

export function StatGroups({ items, upNextStat, open, footer }: { items: GroupItem[]; upNextStat?: StatId; open: GroupOpen; footer?: ReactNode }) {
  const groups = STAT_IDS.map((stat) => ({ stat, items: items.filter((i) => i.stat === stat) })).filter((g) => g.items.length);
  return (
    <div className="stat-groups">
      {groups.map((g) => (
        <Group key={g.stat} stat={g.stat} items={g.items} upNext={g.stat === upNextStat} open={open} />
      ))}
      {footer}
    </div>
  );
}

function Group({ stat, items, upNext, open: ctl }: { stat: StatId; items: GroupItem[]; upNext: boolean; open: GroupOpen }) {
  const s = STATS[stat];
  const core = items.filter((i) => !i.bonus);
  const bonus = items.filter((i) => i.bonus);
  const total = core.length || bonus.length;
  const done = (core.length ? core : bonus).filter((i) => i.done).length;
  const allDone = items.every((i) => i.done);
  const saved = ctl.saved[stat];
  // Finishing the last quest of an open group closes it (after the tick has played).
  const wasDone = useRef(allDone);
  useEffect(() => {
    if (allDone && !wasDone.current) {
      const id = setTimeout(() => ctl.set(stat, false), 700);
      wasDone.current = allDone;
      return () => clearTimeout(id);
    }
    wasDone.current = allDone;
  }, [allDone, ctl, stat]);
  const isOpen = ctl.forced[stat] ?? saved ?? (upNext && !allDone);
  const name = GROUP_NAME[stat][isLt() ? 1 : 0];
  const bodyId = `group-${stat}`;
  return (
    <section className={`stat-group ${allDone ? 'is-done' : ''}`} style={{ ['--stat' as string]: s.color }}>
      <button type="button" className="stat-group__head" aria-expanded={isOpen} aria-controls={bodyId} onClick={() => ctl.set(stat, !isOpen)}>
        <span className="stat-group__icon" aria-hidden="true">
          <Icon name={allDone ? '✓' : s.icon} size={allDone ? 18 : 17} />
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="stat-group__name">{name}</span>
          <span className="stat-group__bar" aria-hidden="true">
            <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </span>
        </span>
        {bonus.length > 0 && core.length > 0 && <span className="stat-group__bonus">+{bonus.length} {L('bonus', 'papild.')}</span>}
        <span className="stat-group__count" aria-label={L(`${done} of ${total} done`, `Atlikta ${done} iš ${total}`)}>
          {done}/{total}
        </span>
        <Icon name="▾" size={16} className={`stat-group__chev ${isOpen ? 'is-open' : ''}`} />
      </button>
      <div id={bodyId} className="reveal-rows stat-group__body" data-open={isOpen} inert={!isOpen}>
        <div>
          <div className="space-y-2.5 pt-1 pb-2">
            {items.map((i) => (
              <div key={i.id}>
                {i.bonus && <p className="stat-group__tag">{L('Bonus', 'Papildoma')}</p>}
                {i.node}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
