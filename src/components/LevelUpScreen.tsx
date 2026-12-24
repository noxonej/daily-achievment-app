import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useApp } from '../store/AppContext';
import { useBackToClose } from '../lib/backstack';
import { L, Lf } from '../lib/lang';
import { t, useReducedMotion } from '../lib/prefs';
import { tierStyle } from '../lib/ranks';
import { CharacterSprite } from '../world/char/CharacterSprite';
import { Icon } from './Icon';
import { InviteButton } from './InviteCard';
import { LevelPeak } from './LevelPeak';
import { levelReveal } from './levelReveal';
import { RankBadge } from './RankBadge';
import { ShareButton } from './ShareButton';
import './levelup.css';

type Props = { level: number; previousLevel?: number; leaving: boolean; onClose: () => void };

export function LevelUpScreen({ level, previousLevel, leaving, onClose }: Props) {
  const { state } = useApp();
  const { previous, gained, rank, rankedUp, next, remaining, steps } = levelReveal(level, previousLevel);
  const style = tierStyle(rank);
  const { c1, c2, c3 } = rank.tier;
  const reduced = useReducedMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const dismissed = useRef(false);
  const [celebrate, setCelebrate] = useState(false);

  // The dialog stays mounted for the exit. A second tap or Escape must not
  // consume the next notification in the queue.
  const dismiss = () => {
    if (leaving || dismissed.current) return;
    dismissed.current = true;
    onClose();
  };
  useBackToClose(!leaving, dismiss);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.scrollTop = 0;
    return () => el.close();
  }, []);

  useEffect(() => {
    if (reduced || leaving) return;
    // The jump peaks 380ms into the clip, just as the new numeral settles.
    const launch = window.setTimeout(() => setCelebrate(true), 120);
    const landing = window.setTimeout(() => {
      try {
        navigator.vibrate?.(rankedUp ? [20, 50, 35] : 20);
      } catch {
        // Vibration is optional on mobile browsers.
      }
    }, 500);
    return () => {
      clearTimeout(launch);
      clearTimeout(landing);
    };
  }, [reduced, leaving, rankedUp]);

  const vars = { '--t1': c1, '--t2': c2, '--t3': c3, '--tg': style.glow } as CSSProperties;
  const label = rankedUp ? L('RANK UP', 'NAUJAS RANGAS') : L('LEVEL UP', 'NAUJAS LYGIS');
  return (
    <dialog
      ref={dialog}
      data-overlay
      data-reduced={reduced}
      data-leaving={leaving}
      className="theme-dark lvl-stage"
      style={vars}
      role="dialog"
      aria-label={`${label}. ${L('Level', 'Lygis')} ${level}. ${rank.name}`}
      onCancel={e => { e.preventDefault(); dismiss(); }}
      onClick={e => { if (e.target === e.currentTarget) dismiss(); }}
    >
      <div className="lvl-panel">
        <div className="lvl-scene" aria-hidden="true">
          <p className="lvl-label px-label">{label}</p>
          <LevelPeak level={level} previous={previous} spark={style.spark} reduced={reduced}>
            <CharacterSprite look={state.character} base="idle" clip={celebrate && !reduced ? { name: 'celebrate', key: level } : null} />
          </LevelPeak>
        </div>

        <div className="lvl-details">
          <div className="lvl-rank">
            <div className="lvl-badge" aria-hidden="true">
              <RankBadge rank={rank} size={72} />
            </div>
            <div>
              <p className="lvl-rank-name font-display">{rank.name}</p>
              <p className="lvl-motto">{L(style.motto, style.mottoLt)}</p>
            </div>
          </div>
          {next && (
            <div className="lvl-progress">
              <div className="lvl-track" aria-hidden="true">
                {steps.map(({ value, reached, fresh }) => (
                  <span key={value} className={fresh ? 'is-new' : reached ? 'is-full' : ''}
                    style={fresh ? { animationDelay: `${590 + (value - Math.max(previous + 1, rank.startLevel)) * 55}ms` } : undefined} />
                ))}
              </div>
              <p>{remaining === 1
                ? Lf(`1 more level to ${next.name}`, `Dar 1 lygis iki ${next.name}`, '1 more level to {0}', [next.name])
                : Lf(`${remaining} more levels to ${next.name}`, `Dar ${remaining} lygiai iki ${next.name}`, '{0} more levels to {1}', [remaining, next.name])}
              </p>
            </div>
          )}

          <div className="lvl-loot">
            <Icon name="df:chest" size={20} />
            {gained === 1 ? L('+1 reward chest', '+1 prizų skrynia') : `${t('you.chests')} +${gained}`}
          </div>
          <button type="button" className="lvl-cta" onClick={dismiss}>{L("Let's go", 'Pirmyn')}</button>
          <div className="lvl-share">
            <ShareButton kind="stats" className="lvl-link" label={L('Share my stats', 'Dalintis rodikliais')} />
            <InviteButton className="lvl-link" />
          </div>
        </div>
      </div>
    </dialog>
  );
}
