import type { Quest } from '../lib/types';
import { STATS, questStats } from '../lib/irlStats';
import { L, Lf } from '../lib/lang';
import { difficultyLabel } from '../lib/xp';
import { Icon } from './Icon';
import { TwistTag } from './TwistTag';
import { QuestBadges } from './QuestBadges';
import { ProofChip } from './verify/VerifySheet';

/**
 * Quest cards, simpler (quality update 2026-12-07). Every quest shows ONE category: the IRL stat it
 * grows (Body, Mind, Wealth, Discipline, Social), the same five the XP cap and item bonuses use, so
 * "what is this for" has one answer everywhere. Built-in, custom, challenge and wild card quests all
 * get one (from their category, the stats you picked, or words in the title).
 */
export function questCategory(q: Pick<Quest, 'category' | 'title' | 'stats'>) {
  return STATS[questStats(q)[0]];
}

export function CategoryChip({ quest, className = '' }: { quest: Pick<Quest, 'category' | 'title' | 'stats'>; className?: string }) {
  const s = questCategory(quest);
  const name = L(s.label, s.lt);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[10.5px] font-bold leading-[1.35] ${className}`}
      style={{ color: s.color, background: `${s.color}1c` }}
      title={Lf(`Grows your ${s.label} stat`, `Augina tavo rodiklį: ${s.lt}`, 'Grows your {0} stat', [s.label])}
      data-testid="quest-category"
    >
      <Icon name={s.icon} size={10} />
      {name}
    </span>
  );
}

/** The one small line under a quest's title: category, difficulty, streak and any proof or twist. */
export function QuestMeta({ quest, streak = 0, rate, showDifficulty = true }: { quest: Quest; streak?: number; rate?: { done: number; of: number }; showDifficulty?: boolean }) {
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-slate-400 [&>*]:!mt-0">
      {/* Today's challenges already show their category on the card around them (Challenges.tsx). */}
      {!quest.gen && <CategoryChip quest={quest} />}
      {showDifficulty && <span>{difficultyLabel(quest)}</span>}
      {streak >= 2 && (
        <span className={`flex items-center gap-0.5 ${streak >= 7 ? 'text-orange-300' : 'text-orange-300/80'}`} title={Lf(`${streak} days in a row`, `${streak} d. iš eilės`, '{0} days in a row', [streak])}>
          <Icon name="🔥" size={11} fill={streak >= 7 ? 'currentColor' : 'none'} />
          {streak}
        </span>
      )}
      {rate && rate.of >= 7 && (
        <span className="text-slate-500" title={L('Days done out of the last days', 'Atliktų dienų iš paskutinių')}>
          {rate.done}/{rate.of} {L('days', 'd.')}
        </span>
      )}
      <TwistTag quest={quest} />
      <QuestBadges quest={quest} />
      <ProofChip quest={quest} />
    </span>
  );
}

/** Left edge accent in the category's colour, so a list of quests reads at a glance. */
export function categoryEdge(quest: Pick<Quest, 'category' | 'title' | 'stats'>, done: boolean): React.CSSProperties {
  return done ? {} : { boxShadow: `inset 3px 0 0 ${questCategory(quest).color}` };
}
