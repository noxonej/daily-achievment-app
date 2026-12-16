import { useEffect, useState } from 'react';
import { useApp } from '../../store/AppContext';
import { L, isLt, Lf } from '../../lib/lang';
import { now } from '../../lib/clock';
import { boostLeft, boostsOf, formatLeft } from '../../lib/boosts';
import type { BoostKind } from '../../lib/types';
import { Modal } from '../Modal';
import { Icon } from '../Icon';

const META: Record<BoostKind, { icon: string; name: () => string; what: () => string; tone: string }> = {
  xp: {
    icon: '⚡',
    name: () => L('XP boost ×2', 'XP stiprintuvas ×2'),
    what: () => L('Quests you finish give double XP for 24 hours. Coins stay the same.', '24 valandas atliktos užduotys duoda dvigubai XP. Monetos nesikeičia.'),
    tone: 'boost-xp',
  },
  coin: {
    icon: '🪙',
    name: () => L('Coin boost ×2', 'Monetų stiprintuvas ×2'),
    what: () => L('Quests and coin rewards give double coins for 24 hours. XP stays the same.', '24 valandas užduotys ir monetų prizai duoda dvigubai monetų. XP nesikeičia.'),
    tone: 'boost-coin',
  },
};

/** Re-renders every 30 s while a boost runs, so the timers count down. */
function useTick(on: boolean) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => set((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, [on]);
}

/**
 * Boost chips for the Today hero (master plan task 5): a running boost shows its timer, owned ones
 * show how many you have. Tap any of them for the boosts sheet, where you switch one on.
 */
export function BoostChips() {
  const { state } = useApp();
  const b = boostsOf(state);
  const at = now();
  const left = { xp: boostLeft(state, 'xp', at), coin: boostLeft(state, 'coin', at) };
  useTick(left.xp > 0 || left.coin > 0);
  const [open, setOpen] = useState(false);
  const kinds = (['xp', 'coin'] as const).filter((k) => left[k] > 0 || b[k] > 0);
  if (!kinds.length) return null;
  return (
    <>
      {kinds.map((k) => (
        <button
          key={k}
          onClick={() => setOpen(true)}
          className={`boost-chip ${META[k].tone} ${left[k] > 0 ? 'is-on' : ''}`}
          aria-label={left[k] > 0 ? Lf(`${META[k].name()} on, ${formatLeft(left[k])} left`, `${META[k].name()} įjungtas, liko ${formatLeft(left[k], true)}`, '{0} on, {1} left', [META[k].name(), formatLeft(left[k])]) : Lf(`${b[k]} ${META[k].name()} to use`, `${META[k].name()}: ${b[k]}`, '{0} {1} to use', [b[k], META[k].name()])}
        >
          <Icon name={META[k].icon} size={12} />
          {left[k] > 0 ? <span className="tabular-nums">×2 · {formatLeft(left[k], isLt())}</span> : <span>×2 · {b[k]}</span>}
        </button>
      ))}
      <BoostSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function BoostSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const b = boostsOf(state);
  const at = now();
  useTick(open);
  return (
    <Modal open={open} onClose={onClose} title={L('Your boosts', 'Tavo stiprintuvai')}>
      <div className="space-y-3">
        {(['xp', 'coin'] as const).map((k) => {
          const left = boostLeft(state, k, at);
          return (
            <div key={k} className={`boost-row ${META[k].tone}`}>
              <span className="boost-row-icon" aria-hidden="true">
                <Icon name={META[k].icon} size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white leading-tight">{META[k].name()}</p>
                <p className="text-[12px] font-semibold text-slate-300">{Lf(`${b[k]} owned`, `Turi: ${b[k]}`, '{0} owned', [b[k]])}</p>
                <p className="text-[12px] text-slate-400 leading-snug">{left > 0 ? Lf(`On · ${formatLeft(left)} left`, `Įjungtas · liko ${formatLeft(left, true)}`, 'On · {0} left', [formatLeft(left)]) : META[k].what()}</p>
              </div>
              <button
                disabled={left > 0 || b[k] <= 0}
                onClick={() => dispatch({ type: 'ACTIVATE_BOOST', kind: k })}
                className="shrink-0 rounded-full bg-sky-600 px-3.5 py-2 text-[13px] font-bold text-white disabled:opacity-40"
                aria-label={Lf(`Start ${META[k].name()} for 24 hours`, `Įjungti ${META[k].name()} 24 valandoms`, 'Start {0} for 24 hours', [META[k].name()])}
              >
                {left > 0 ? L('Running', 'Veikia') : L('Start', 'Įjungti')}
              </button>
            </div>
          );
        })}
        <p className="text-[12px] text-slate-500 leading-relaxed">
          {L(
            'Get boosts from chests (about 1 in 6), the Christmas calendar and the weekly friends competition. One XP boost and one coin boost can run at once. Custom quests stay at 5 XP.',
            'Stiprintuvų gausi iš skrynių (maždaug 1 iš 6), Kalėdų kalendoriaus ir savaitės varžybų su draugais. Vienu metu gali veikti vienas XP ir vienas monetų stiprintuvas. Savos užduotys lieka po 5 XP.',
          )}
        </p>
      </div>
    </Modal>
  );
}
