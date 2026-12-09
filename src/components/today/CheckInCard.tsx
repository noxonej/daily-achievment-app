import { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { todayKey } from '../../lib/date';
import { CHECKIN_REWARDS, PERFECT_WEEK_BONUS, checkInReward, checkInRewardInfo, checkInView } from '../../lib/checkIn';
import { Icon } from '../Icon';
import { Burst } from '../fx/Burst';
import { useDailyResetLabel } from '../../lib/useResetCountdown';
import { t } from '../../lib/prefs';

/**
 * Daily rewards: a 7-day track on Today. Open the app, claim today's reward, see tomorrow's.
 * Missing a day never takes anything away; 7 days in a row adds a bonus.
 */
export function CheckInCard() {
  const { state, dispatch } = useApp();
  const today = todayKey();
  const v = checkInView(state, today);
  const [justClaimed, setJustClaimed] = useState<string | null>(null);
  const resetLabel = useDailyResetLabel();
  const shields = state.streakShields ?? 0;
  const next = checkInReward(v.nextDay, shields);
  const nextInfo = checkInRewardInfo(next);
  // Only shown before claiming (after it, the card says what you got or what's tomorrow).
  const todays = nextInfo;

  function claim() {
    if (v.claimedToday) return;
    dispatch({ type: 'CLAIM_CHECK_IN' });
    setJustClaimed(todays.title);
    try {
      navigator.vibrate?.([15, 40, 30]);
    } catch {
      // optional
    }
  }

  return (
    <section
      aria-label={t('checkin.title')}
      className={`relative overflow-hidden rounded-2xl border p-4 ${
        v.claimedToday ? 'border-white/10 bg-white/[0.03]' : 'checkin-ready border-amber-400/35'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">{t('checkin.title')}</p>
          <p className="font-display font-bold text-white leading-snug">
            {v.claimedToday ? (justClaimed ? t('checkin.got', { x: justClaimed.toLowerCase() }) : t('checkin.tomorrow')) : t('checkin.day', { n: v.nextDay, x: todays.title })}
          </p>
        </div>
        {!v.claimedToday && (
          <button onClick={claim} className="attention shrink-0 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold px-4 py-2.5">
            {t('checkin.claim')}
          </button>
        )}
      </div>

      <ol className="mt-3 grid grid-cols-7 gap-1.5" aria-label={t('checkin.week')}>
        {CHECKIN_REWARDS.map((_, i) => {
          const day = i + 1;
          const r = checkInReward(day, shields);
          const info = checkInRewardInfo(r);
          const done = day <= v.filled;
          const now = !v.claimedToday && day === v.nextDay;
          const big = day === 7;
          return (
            <li
              key={day}
              aria-label={`${t('checkin.day', { n: day, x: info.title })}${done ? `, ${t('checkin.claimed')}` : now ? `, ${t('checkin.ready')}` : ''}`}
              className={`relative rounded-xl border flex flex-col items-center justify-center py-1.5 min-h-[58px] ${
                done
                  ? 'border-emerald-400/40 bg-emerald-500/10'
                  : now
                    ? 'border-amber-400 bg-amber-500/15'
                    : big
                      ? 'border-fuchsia-400/40 bg-fuchsia-500/10'
                      : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              {done && justClaimed && day === v.filled && <Burst x="50%" y="40%" color="var(--color-amber-400)" size={1} sparks={10} />}
              <span className="text-[0.5625rem] font-bold text-slate-400 leading-none">D{day}</span>
              {done ? (
                <Icon name="✓" size={16} strokeWidth={3} className="text-emerald-300 my-0.5" />
              ) : (
                <Icon name={info.icon} size={16} className={`my-0.5 ${big ? 'text-fuchsia-300' : r.kind === 'shards' ? 'text-cyan-300' : 'text-amber-300'}`} />
              )}
              <span className={`max-w-full px-0.5 truncate text-center text-[0.5625rem] font-bold leading-tight ${done ? 'text-emerald-300' : 'text-slate-300'}`}>{info.short}</span>
            </li>
          );
        })}
      </ol>

      <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
        {v.claimedToday ? (
          <>
            {t('checkin.next', { t: resetLabel })} <b className="text-slate-200">{v.nextDay === 1 ? t('checkin.newWeek') : t('checkin.nextDay', { n: v.nextDay, x: nextInfo.title.toLowerCase() })}</b>.
            {v.perfectPossible && v.filled < 7 && <> {t('checkin.keepGoing', { n: PERFECT_WEEK_BONUS })}</>}
            {v.filled === 7 && v.inARow === 7 && <> {t('checkin.perfectWeek', { n: PERFECT_WEEK_BONUS })}</>}
          </>
        ) : v.perfectPossible ? (
          <>{t('checkin.inARow', { n: PERFECT_WEEK_BONUS })}</>
        ) : (
          <>{t('checkin.missed')}</>
        )}
      </p>
    </section>
  );
}
