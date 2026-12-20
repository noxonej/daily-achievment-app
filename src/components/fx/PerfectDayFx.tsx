import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { t, useReducedMotion } from '../../lib/prefs';
import { L } from '../../lib/lang';
import { Icon } from '../Icon';
import { Burst } from './Burst';

/** Celebrate beside the dock, without covering the list or blocking an undo. */
export function PerfectDayFx({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timer = setTimeout(() => done.current(), 2200);
    return () => clearTimeout(timer);
  }, []);

  return createPortal(
    <div role="status" className="perfect-day pointer-events-none fixed inset-x-4 z-[55] flex justify-center">
      <div className="toast-glass flex items-center gap-3 rounded-2xl p-3 pr-6">
        <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
          <Icon name="df:chest" size={25} />
          {!reduced && <Burst size={0.85} sparks={8} />}
        </span>
        <span>
          <strong className="block font-display text-lg leading-tight">{t('hero.perfect')}</strong>
          <span className="block text-sm font-bold text-amber-200">{L('+1 reward chest', '+1 prizų skrynia')}</span>
        </span>
      </div>
    </div>,
    document.body,
  );
}
