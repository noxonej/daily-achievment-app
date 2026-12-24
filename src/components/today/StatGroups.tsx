import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { STATS, STAT_IDS, type StatId } from '../../lib/irlStats';
import { L, Lf, L2 } from '../../lib/lang';
import { Icon } from '../Icon';
import { contentText } from '../../lib/contentText';
import { useFlip } from '../../lib/useFlip';
import { CAT_META, GEN_CATEGORY } from '../../lib/questGen';
import type { QCat } from '../../data/questPool';
import './statGroups.css';

/**
 * Today's quests in five stat groups (2026-12-08). Before, Today stacked your quests, the challenges
 * and the Discover quest as full cards: 2–3 phone screens. Now each IRL stat (the same one every
 * card already shows) is one row with a counter and a bar, and opens to its cards.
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
  /** The quest's own category label ("Mind", "Finance"…): quests that share it sit together. */
  cat?: string;
  node: ReactNode;
}

export interface GroupBlock {
  kind: 'todo' | 'bonus' | 'done';
  /** Runs of quests that share a category, in the order the category first shows up. */
  runs: Array<{ cat?: string; items: GroupItem[] }>;
}

/**
 * The order inside one group (2026-12-16). Jonas: "make all the quests from the same category closer
 * to each other ... now some randoms are spread across". Before, done quests sat between the open
 * ones and the bonus ones, and each bonus card had its own tag. Now: your open quests, then the open
 * bonus quests under one "Bonus" label, then everything done at the bottom. Inside each block,
 * quests of the same category are next to each other.
 */
export function orderGroup(items: GroupItem[]): GroupBlock[] {
  const cluster = (list: GroupItem[]) => {
    const runs: Array<{ cat?: string; items: GroupItem[] }> = [];
    for (const i of list) {
      const run = runs.find((r) => r.cat === i.cat);
      if (run) run.items.push(i);
      else runs.push({ cat: i.cat, items: [i] });
    }
    return runs;
  };
  const blocks: GroupBlock[] = [
    { kind: 'todo', runs: cluster(items.filter((i) => !i.done && !i.bonus)) },
    { kind: 'bonus', runs: cluster(items.filter((i) => !i.done && i.bonus)) },
    { kind: 'done', runs: cluster([...items.filter((i) => i.done && !i.bonus), ...items.filter((i) => i.done && i.bonus)]) },
  ];
  return blocks.filter((b) => b.runs.length);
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

/** A quest category in the app's language (built-in ones are translated, your own stay as typed). */
export function catLabel(cat: string): string {
  if (cat === 'Wildcard') return L('Discover', 'Atradimai');
  const gen = (Object.keys(GEN_CATEGORY) as QCat[]).find((k) => GEN_CATEGORY[k] === cat);
  if (gen) return L(CAT_META[gen].label[0], CAT_META[gen].label[1]);
  return contentText(cat);
}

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

const COMPLETION_MS = 1000;

export function StatGroups({ items, upNextStat, open, footer }: { items: GroupItem[]; upNextStat?: StatId; open: GroupOpen; footer?: ReactNode }) {
  // Keep the current row still long enough to show the tick and reward. An undo cancels the move.
  const [autoGroup, setAutoGroup] = useState(upNextStat);
  useEffect(() => {
    if (autoGroup === upNextStat) return;
    const timer = setTimeout(() => setAutoGroup(upNextStat), COMPLETION_MS);
    return () => clearTimeout(timer);
  }, [autoGroup, upNextStat]);

  const groups = STAT_IDS.map((stat) => ({ stat, items: items.filter((i) => i.stat === stat) })).filter((g) => g.items.length);
  return (
    <div className="stat-groups">
      {groups.map((g) => (
        <Group key={g.stat} stat={g.stat} items={g.items} upNext={g.stat === autoGroup} open={open} />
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
  const bonusDone = bonus.filter((i) => i.done).length;
  const done = core.length ? core.filter((i) => i.done).length : bonusDone;
  const allDone = done === total && bonusDone === bonus.length;
  const { set } = ctl;
  const manual = ctl.forced[stat] ?? ctl.saved[stat];
  const isOpen = manual ?? upNext;
  // A manually opened group only folds on the transition to complete. Unrelated renders
  // mustn't cancel the timer or close a finished group the player opened to review.
  const wasDone = useRef(allDone);
  useEffect(() => {
    const justDone = allDone && !wasDone.current;
    wasDone.current = allDone;
    if (!justDone || !manual) return;
    const timer = setTimeout(() => set(stat, false), COMPLETION_MS);
    return () => clearTimeout(timer);
  }, [allDone, manual, set, stat]);

  const blocks = orderGroup(items);
  const order = items.map(i => `${i.id}:${i.done}:${i.cat}`).join(',');
  const listRef = useRef<HTMLDivElement>(null);
  useFlip(listRef, isOpen ? order : '');

  const name = L2(GROUP_NAME[stat]);
  const bodyId = `group-${stat}`;
  return (
    <section className={`stat-group ${allDone ? 'is-done' : ''}`} style={{ ['--stat' as string]: s.color }} data-open={isOpen}>
      <button type="button" className="stat-group__head" aria-expanded={isOpen} aria-controls={bodyId} onClick={() => set(stat, !isOpen)}>
        <span className="stat-group__icon" aria-hidden="true">
          <Icon name={allDone ? '✓' : s.icon} size={19} />
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="stat-group__name">{name}</span>
          <span className="stat-group__bar" aria-hidden="true" style={{ ['--segments' as string]: total <= 12 ? total : 1 }}>
            <span style={{ transform: `scaleX(${done / total})` }} />
          </span>
        </span>
        <span className="stat-group__totals">
          <span className="stat-group__count num-px">
            <span aria-hidden="true">{done}<span>/{total}</span></span>
            <span className="sr-only">{Lf(`${done} of ${total} done`, `Atlikta ${done} iš ${total}`, '{0} of {1} done', [done, total])}</span>
          </span>
          {bonus.length > 0 && (
            <span className="stat-group__bonus">
              {L('Bonus', 'Papildoma')}{core.length > 0 && ` ${bonusDone}/${bonus.length}`}
            </span>
          )}
        </span>
        <Icon name="▾" size={16} className={`stat-group__chev ${isOpen ? 'is-open' : ''}`} />
      </button>
      <div id={bodyId} className="reveal-rows stat-group__body" data-open={isOpen} inert={!isOpen}>
        <div>
          <div ref={listRef} className="stat-group__list">
            {groupRows(blocks)}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Keep all quest keys under one parent so moving into Done preserves the card and its effects. */
function groupRows(blocks: GroupBlock[]) {
  const rows: ReactNode[] = [];
  for (const block of blocks) {
    if (block.kind === 'bonus') rows.push(<p key="bonus" className="stat-group__tag">{L('Bonus', 'Papildoma')}</p>);
    if (block.kind === 'done' && rows.length) rows.push(<p key="done" className="stat-group__tag is-done">{L('Done', 'Atlikta')}</p>);
    for (const run of block.runs) {
      if (run.cat && block.runs.length > 1 && block.kind !== 'done') {
        rows.push(<p key={`${block.kind}:${run.cat}`} className="stat-group__cat">{catLabel(run.cat)}</p>);
      }
      for (const item of run.items) rows.push(<Fragment key={`card:${item.id}`}>{item.node}</Fragment>);
    }
  }
  return rows;
}
