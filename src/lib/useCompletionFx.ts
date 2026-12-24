import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { isCriticalHit } from './rewards';
import type { Quest } from './types';

/** Show the change the reducer actually awarded, including caps, proof, swaps and boosts.
 * Opening a group with already completed cards or changing days should never replay XP. */
export function useCompletionFx(quest: Quest, completed: boolean, periodKey: string) {
  const { state } = useApp();
  const log = quest.frequency === 'daily' ? state.dayLogs[periodKey] : state.weekLogs[periodKey];
  const earned = log?.xpEarned ?? 0;
  const previous = useRef({ completed, earned, periodKey });
  const [gain, setGain] = useState<number | null>(null);
  const noXp = !!(log?.unproven?.includes(quest.id) || (log && 'dupes' in log && log.dupes?.includes(quest.id)));

  useEffect(() => {
    const before = previous.current;
    previous.current = { completed, earned, periodKey };
    if (!completed || before.periodKey !== periodKey) setGain(null);
    else if (!before.completed) setGain(noXp ? 0 : Math.max(0, earned - before.earned));
  }, [completed, earned, noXp, periodKey]);

  useEffect(() => {
    if (gain === null) return;
    const timer = setTimeout(() => setGain(null), 1000);
    return () => clearTimeout(timer);
  }, [gain]);

  const xp = gain ?? 0;
  const crit = xp > 0 && !quest.custom && isCriticalHit(periodKey, quest.id);
  return { justCompleted: completed && gain !== null, noXp, xp, crit };
}
