import type { Quest } from '../lib/types';
import { TwistTag } from './TwistTag';
import { QuestBadges } from './QuestBadges';
import { ProofChip } from './verify/VerifySheet';
import { DIFFICULTY_COLOR, DIFFICULTY_LABEL } from '../lib/xp';
import { InfoDisclosure } from './InfoDisclosure';
import { FloatingReward } from './FloatingReward';
import { useCompletionFx } from '../lib/useCompletionFx';
import { questReward } from '../lib/rewards';
import { Icon } from './Icon';
import { CompleteBurst } from './fx/CompleteBurst';
import { Burst } from './fx/Burst';
import { useApp } from '../store/AppContext';
import { questRate, questStreak } from '../lib/questStats';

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
          {completed ? <Icon name="✅" size={20} className="text-emerald-300 animate-check" /> : <Icon name={quest.icon} size={19} className="text-slate-200" />}
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`font-semibold text-[15px] leading-tight truncate ${
              completed ? 'text-emerald-300 line-through decoration-2' : 'text-white'
            }`}
          >
            {quest.title}
          </p>
          {quest.description && (
            <p className="text-xs text-slate-400 mt-0.5 truncate">{quest.description}</p>
          )}
          <TwistTag quest={quest} />
          <QuestBadges quest={quest} />
          <span className="mt-1 flex"><ProofChip quest={quest} /></span>
          {(streak >= 2 || rate.of >= 7) && (
            <p className="mt-1 flex items-center gap-2 text-[11px] font-semibold">
              {streak >= 2 && (
                <span className={`flex items-center gap-0.5 ${streak >= 7 ? 'text-orange-300' : 'text-orange-300/80'}`} title={`${streak} days in a row`}>
                  <Icon name="🔥" size={11} fill={streak >= 7 ? 'currentColor' : 'none'} />
                  {streak}
                </span>
              )}
              {rate.of >= 7 && (
                <span className="text-slate-500" title="Days done out of the last days">
                  {rate.done}/{rate.of} days
                </span>
              )}
            </p>
          )}
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1">
          <span
            className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border ${DIFFICULTY_COLOR[quest.difficulty]}`}
          >
            {DIFFICULTY_LABEL[quest.difficulty]}
          </span>
          <span className={`text-[11px] font-display font-bold ${noXp ? 'text-slate-500 line-through' : 'text-amber-300'}`}>+{quest.xp} XP</span>
        </div>
      </button>
      {quest.details && (
        <div className="pl-12 mt-1">
          <InfoDisclosure text={quest.details} />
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
