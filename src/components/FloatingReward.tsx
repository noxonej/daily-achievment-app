import { useEffect, useRef } from 'react';
import { Icon } from './Icon';
import { playTick } from '../lib/focusTimer';

interface FloatingRewardProps {
  xp: number;
  crit: boolean;
}

// Mounted only while a quest's just-completed window is active, so the
// vibrate call below fires exactly once per real completion.
export function FloatingReward({ xp, crit }: FloatingRewardProps) {
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    playTick(crit);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(crit ? [10, 40, 10, 40, 25] : [12]);
    }
  }, [crit]);

  return (
    <div role="status" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-10 flex items-center gap-1.5 rounded-xl border border-white/10 bg-raised px-2.5 py-1 shadow-lg animate-float-up">
      {crit && <Icon name="⚡" size={15} className="text-amber-300" fill="currentColor" />}
      <span className={`font-display font-extrabold text-sm whitespace-nowrap ${crit ? 'text-amber-300' : 'text-emerald-300'}`}>
        +{xp} XP
      </span>
    </div>
  );
}
