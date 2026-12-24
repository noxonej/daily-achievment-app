import { useState } from 'react';
import { ArrowUpRight, Clock3 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { addDaysToKey, parseKey, todayKey } from '../../lib/date';
import { useDailyResetLabel } from '../../lib/useResetCountdown';
import { useCountUp } from '../../lib/useCountUp';
import { questTitle } from '../../lib/contentText';
import { weekdayName } from '../../lib/locale';
import { L } from '../../lib/lang';
import { t } from '../../lib/prefs';
import type { Quest } from '../../lib/types';
import { Coin } from '../Coin';
import { Icon } from '../Icon';
import { EchoDeck } from './EchoDeck';
import { TomorrowNote } from './TomorrowNote';
import { QuestPicker } from './QuestPicker';
import './todayHero.css';

interface TodayHeroProps {
  total: number;
  done: number;
  next?: Quest;
  onShowQuest: (id: string) => void;
  onWorld?: () => void;
  boost: number;
  tools?: React.ReactNode;
  extras?: React.ReactNode;
}

export function TodayHero({ total, done, next, onShowQuest, onWorld, boost, tools, extras }: TodayHeroProps) {
  const { stats } = useApp();
  const resetLabel = useDailyResetLabel();
  const coins = useCountUp(stats.availableShards, 500);
  const [picker, setPicker] = useState(false);
  return (
    <section aria-label={t('hero.glance')} className="today-hero">
      <TomorrowNote compact />
      <EchoDeck onShowQuest={onShowQuest} onWorld={onWorld} />
      {tools}
      <div className="today-meter">
        <span className="font-bold">{total ? t('hero.questsToday', { done, total }) : t('quests.daily')}</span>
        {boost > 1 && <span className="text-amber-300 font-bold">×{boost} XP</span>}
        <span className="today-meter__coins" title={t('hero.coins')}>
          <Coin size={17} /> {coins.toLocaleString()} <span className="sr-only">{t('hero.coins')}</span>
        </span>
      </div>
      {total > 0 && (
        <div className="today-meter__track" role="progressbar" aria-label={t('hero.doneOf', { done, total })} aria-valuenow={done} aria-valuemax={total}>
          <div style={{ transform: `scaleX(${done / total})` }} />
        </div>
      )}

      <div className="today-next">
        {next ? (
          <button type="button" className="today-next__quest" onClick={() => onShowQuest(next.id)}>
            <span className="today-next__icon"><Icon name={next.icon} size={19} /></span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold opacity-80">{t('hero.upNext', { xp: Math.round(next.xp * (next.custom ? 1 : boost)) })}</span>
              <span className="block text-[15px] leading-tight font-bold">{questTitle(next)}</span>
            </span>
            <ArrowUpRight size={17} className="shrink-0 ml-auto" />
          </button>
        ) : total > 0 && (
          <p className="flex-1 flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Icon name="✨" size={20} /> {t('hero.perfect')}
          </p>
        )}
        <button type="button" className="today-next__pick" onClick={() => setPicker(true)} aria-haspopup="dialog">
          <Clock3 size={19} />
          {L('Pick for me', 'Parink man')}
        </button>
      </div>
      <WeekProgress done={done} total={total} />
      <div className="today-tools">
        <span className="text-slate-400 mr-auto text-xs">{t('hero.newQuestsIn', { t: resetLabel })}</span>
        {extras}
      </div>
      <QuestPicker open={picker} onClose={() => setPicker(false)} onPick={onShowQuest} />
    </section>
  );
}

function WeekProgress({ done, total }: { done: number; total: number }) {
  const { state, stats } = useApp();
  const today = todayKey();
  const dow = (parseKey(today).getDay() + 6) % 7;
  return (
    <ol className="today-week" aria-label={t('hero.thisWeek')}>
      {Array.from({ length: 7 }, (_, i) => {
        const date = addDaysToKey(today, i - dow);
        const log = state.dayLogs[date];
        const count = i === dow ? done : log?.completedQuestIds.filter(id => !id.startsWith('gen-') && !id.startsWith('wildcard-')).length ?? 0;
        const max = i === dow ? total : log?.dailyQuestCount ?? 0;
        const rest = stats.graceDates.includes(date) || state.shieldedDates?.includes(date);
        return (
          <li key={date} aria-current={i === dow ? 'date' : undefined} className={i > dow ? 'future' : ''}>
            <span>{weekdayName(i, 'short')}</span>
            <span className="today-week__day" style={{ background: `conic-gradient(var(--mood) ${100 * Math.min(count / Math.max(1, max), 1)}%, var(--line-strong) 0)` }}>
              <span>{Number(date.slice(8))}</span>
              {rest && <i title={t('hero.restDay')} />}
            </span>
            {max > 0 && <span className="sr-only">{count}/{max}</span>}
          </li>
        );
      })}
    </ol>
  );
}
