import type { Quest } from '../lib/types';
import { QuestMeta, categoryEdge, questCategory } from './QuestMeta';
import { InfoDisclosure } from './InfoDisclosure';
import { FloatingReward } from './FloatingReward';
import { useCompletionFx } from '../lib/useCompletionFx';
import { questReward } from '../lib/rewards';
import { Icon } from './Icon';
import { CompleteBurst } from './fx/CompleteBurst';
import { Burst } from './fx/Burst';
import { useApp } from '../store/AppContext';
import { questRate, questStreak } from '../lib/questStats';
import { questTitle, questDesc, questDetails } from '../lib/contentText';

interface QuestCardProps {
  quest: Quest;
  completed: boolean;
  onToggle: () => void;
  periodKey: string;
}

export function QuestCard({ quest, completed, onToggle, periodKey }: QuestCardProps) {
  const { justCompleted } = useCompletionFx(completed);
  const { xp, crit } = questReward(periodKey, quest.id, quest.xp);
  const { state } = useApp();
  // Ticked without the proof it needs: no XP, so no "+XP" pop either (overhaul stage 1).
  const noXp = !!(quest.frequency === 'daily' ? state.dayLogs[periodKey] : state.weekLogs[periodKey])?.unproven?.includes(quest.id);
  // Each daily quest keeps its own streak, like a habit tracker; and how often it was done lately.
  const daily = quest.frequency === 'daily' && !quest.wildcardDate;
  const streak = daily ? questStreak(state, quest.id) : 0;
  const rate = daily ? questRate(state, quest.id, quest.createdAt) : { done: 0, of: 0 };

  return (
    <div
      style={categoryEdge(quest, completed)}
      className={`relative rounded-xl border px-4 py-3.5 transition-all duration-300 group ${justCompleted ? 'qb-bounce ' : ''}${
        completed
          ? 'bg-emerald-500/10 border-emerald-500/30'
          : 'bg-white/[0.03] border-white/10 hover:border-white/20 hover:bg-white/[0.06]'
      }`}
    >
      <button onClick={onToggle} className="w-full flex items-center gap-3 text-left active:scale-[0.985] transition-transform">
        <div
          className={`relative shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-all ${
            completed ? 'bg-emerald-500/20' : 'bg-white/5 group-hover:bg-white/10'
          } ${justCompleted ? 'animate-pop-in' : ''}`}
        >{justCompleted && <CompleteBurst />}
          {completed ? <Icon name="✅" size={20} className="text-emerald-300 animate-check" /> : <Icon name={quest.icon} size={19} style={{ color: questCategory(quest).color }} />}
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`font-semibold text-[15px] leading-tight truncate ${
              completed ? 'text-emerald-300 line-through decoration-2' : 'text-white'
            }`}
          >
            {questTitle(quest)}
          </p>
          {quest.description && (
            <p className="text-xs text-slate-400 mt-0.5 truncate">{questDesc(quest)}</p>
          )}
          <QuestMeta quest={quest} streak={streak} rate={rate} />
        </div>
        <span className={`shrink-0 self-start mt-0.5 text-[13px] font-display font-bold tabular-nums ${noXp ? 'text-slate-500 line-through' : 'text-amber-300'}`}>+{quest.xp} XP</span>
      </button>
      {quest.details && (
        <div className="pl-12 -mt-0.5">
          <InfoDisclosure text={questDetails(quest)!} />
        </div>
      )}
      {justCompleted && (
        <span className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none" aria-hidden="true">
          <span className="complete-sweep" />
        </span>
      )}
      {justCompleted && <Burst x="34px" y="50%" color={crit ? 'var(--color-amber-300)' : 'var(--color-emerald-400)'} size={crit ? 1.5 : 1.1} sparks={crit ? 14 : 10} />}
      {justCompleted && !noXp && <FloatingReward xp={xp} crit={crit} />}
    </div>
  );
}
