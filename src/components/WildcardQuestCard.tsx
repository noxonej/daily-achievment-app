import type { Quest } from '../lib/types';
import { CategoryChip } from './QuestMeta';
import { FloatingReward } from './FloatingReward';
import { useCompletionFx } from '../lib/useCompletionFx';
import { questReward } from '../lib/rewards';
import { Icon } from './Icon';
import { CompleteBurst } from './fx/CompleteBurst';
import { t } from '../lib/prefs';
import { useApp } from '../store/AppContext';
import { canSwapDiscover, discoverLabel } from '../lib/discover';
import { questTitle, questDesc } from '../lib/contentText';

interface WildcardQuestCardProps {
  quest: Quest;
  completed: boolean;
  onToggle: () => void;
  periodKey: string;
}

export function WildcardQuestCard({ quest, completed, onToggle, periodKey }: WildcardQuestCardProps) {
  const { state, dispatch } = useApp();
  const { justCompleted } = useCompletionFx(completed);
  const locked = state.dayLogs[periodKey]?.lockedXp?.[quest.id];
  const { xp, crit } = questReward(periodKey, quest.id, locked ?? quest.xp);
  // Discover quests (2026-12-01): what kind of thing it is and how long it takes.
  const disc = discoverLabel(quest);
  const swappable = !!disc && !completed && canSwapDiscover(state, periodKey);

  return (
    <div className="relative rounded-2xl p-[1.5px] bg-gradient-to-r from-orange-400/55 to-yellow-400/35">
      <button
        onClick={onToggle}
        className={`w-full flex items-center gap-3 rounded-[15px] px-4 py-3.5 text-left transition-all active:scale-[0.99] ${
          completed ? 'bg-emerald-500/10' : 'bg-surface'
        }`}
      >
        <div
          className={`relative shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-lg ${
            completed ? 'bg-emerald-500/20' : 'bg-white/5'
          } ${justCompleted ? 'animate-pop-in' : ''}`}
        >{justCompleted && <CompleteBurst />}
          {completed ? <Icon name="✅" size={20} className="text-emerald-300 animate-check" /> : <Icon name={quest.icon} size={19} className="text-slate-200" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5 min-w-0">
            {disc ? (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wide text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-full px-2 py-0.5 whitespace-nowrap">
                  <Icon name={disc.learn ? '💡' : '🧭'} size="1.15em" className="icon-inline" />
                  {disc.learn ? t('quests.discoverLearn') : t('quests.discover')}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 truncate">
                  {disc.cat} · {disc.minutes} min
                </span>
              </>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wide text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-full px-2 py-0.5">
                <Icon name="🎲" size="1.15em" className="icon-inline" />{t('quests.wildcard')}
              </span>
            )}
            <CategoryChip quest={quest} className="shrink-0" />
          </div>
          <p
            className={`font-semibold text-[15px] leading-tight truncate ${
              completed ? 'text-emerald-300 line-through decoration-2' : 'text-white'
            }`}
          >
            {questTitle(quest)}
          </p>
          {quest.description && <p className="text-xs text-slate-400 mt-0.5 truncate">{questDesc(quest)}</p>}
        </div>
        <span className="shrink-0 self-start mt-0.5 text-[13px] font-display font-bold tabular-nums text-amber-300">+{xp} XP</span>
      </button>
      {swappable && (
        <button onClick={() => dispatch({ type: 'SWAP_DISCOVER' })} className="absolute -bottom-2.5 right-4 rounded-full bg-surface border border-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 hover:text-white">
          <Icon name="↻" size="1.1em" className="icon-inline" /> {t('quests.discoverSwap')}
        </button>
      )}
      {justCompleted && <FloatingReward xp={xp} crit={crit} />}
    </div>
  );
}
