import type { AppState } from './types';
import { checkInView } from './checkIn';
import { doneByHand } from '../store/state';
import { activeEvent, calendarDay, eventKey } from './events';
import { weekKey } from './date';
import { L, Lf } from './lang';

/**
 * Today's reward tiles (master plan task 3, 2026-12-03): the Christmas calendar, weekly quests,
 * daily reward and daily box as one compact grid. Each tile says in one line where it stands and
 * gets a "Ready" badge when something can be collected. Pure, so it is unit-tested.
 */
export type TileId = 'checkin' | 'box' | 'event' | 'weekly';

export interface RewardTile {
  id: TileId;
  icon: string;
  title: string;
  status: string;
  ready: boolean;
}

export function rewardTiles(state: AppState, today: string, at: Date): RewardTile[] {
  const out: RewardTile[] = [];
  const handDone = doneByHand(state.dayLogs[today]) > 0;

  const ci = checkInView(state, today);
  out.push({
    id: 'checkin',
    icon: '📅',
    title: L('Daily reward', 'Dienos prizas'),
    status: ci.claimedToday ? Lf(`Day ${ci.filled} claimed`, `${ci.filled} diena paimta`, 'Day {0} claimed', [ci.filled]) : Lf(`Day ${ci.nextDay} ready`, `${ci.nextDay} diena laukia`, 'Day {0} ready', [ci.nextDay]),
    ready: !ci.claimedToday,
  });

  const boxOpened = state.dailyBox?.lastOpened === today;
  out.push({
    id: 'box',
    icon: '🎁',
    title: L('Daily box', 'Dienos dėžutė'),
    status: boxOpened ? L('Opened', 'Atidaryta') : handDone ? L('Ready to open', 'Galima atidaryti') : L('Finish 1 quest', 'Atlik 1 užduotį'),
    ready: !boxOpened && handDone,
  });

  const ev = activeEvent(at);
  if (ev) {
    const day = calendarDay(ev, at);
    const opened = state.events?.[eventKey(ev, at)] ?? [];
    const canOpen = day > 0 && !opened.includes(day) && handDone;
    out.push({
      id: 'event',
      icon: '🎄',
      title: L('Calendar', 'Kalendorius'),
      status: !day ? L('See your collection', 'Tavo kolekcija') : opened.includes(day) ? Lf(`Door ${day} opened`, `${day} durelės atidarytos`, 'Door {0} opened', [day]) : canOpen ? Lf(`Door ${day} ready`, `${day} durelės laukia`, 'Door {0} ready', [day]) : L('Finish 1 quest', 'Atlik 1 užduotį'),
      ready: canOpen,
    });
  }

  const wk = weekKey(at);
  const weekly = state.quests.filter((q) => q.frequency === 'weekly' && !q.archived && !q.wildcardWeekKey);
  if (weekly.length) {
    const done = state.weekLogs[wk]?.completedQuestIds ?? [];
    const n = weekly.filter((q) => done.includes(q.id)).length;
    out.push({
      id: 'weekly',
      icon: '🗓',
      title: L('This week', 'Ši savaitė'),
      status: Lf(`${n} of ${weekly.length} done`, `${n} iš ${weekly.length} atlikta`, '{0} of {1} done', [n, weekly.length]),
      ready: false,
    });
  }
  return out;
}
