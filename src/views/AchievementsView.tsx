import { useApp } from '../store/AppContext';
import { ACHIEVEMENTS } from '../data/achievements';
import { AchievementBadge } from '../components/AchievementBadge';
import { ProgressBar } from '../components/ProgressBar';
import { L } from '../lib/lang';
import { contentText } from '../lib/contentText';

const CATEGORY_ORDER = ['Quests', 'Streaks', 'Quiz', 'Perfection', 'Levels', 'Goals', 'Consistency', 'Focus', 'Running', 'Money', 'Life', 'Collection'];
/** Every achievement shows: categories missing from the order above come last (2026-12-14: Focus,
 * Running, Money, Life and Collection badges were counted in "x / y unlocked" but never shown). */
const CATEGORIES = [...CATEGORY_ORDER, ...new Set(ACHIEVEMENTS.map((a) => a.category).filter((c) => !CATEGORY_ORDER.includes(c)))];

export function AchievementsView({ embedded = false }: { embedded?: boolean } = {}) {
  const { state, stats } = useApp();
  const unlockedMap = new Map(state.unlockedAchievements.map((u) => [u.id, u.unlockedAt]));
  const unlockedCount = ACHIEVEMENTS.filter((a) => unlockedMap.has(a.id)).length;

  const byCategory = CATEGORIES.map((category) => ({
    category,
    items: ACHIEVEMENTS.filter((a) => a.category === category),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-6 stagger">
      {!embedded && (
        <div>
          <p className="eyebrow">{L('Your trophy case', 'Tavo trofėjų lentyna')}</p>
          <h1 className="font-display text-[30px] leading-tight font-medium tracking-tight text-white mt-1">{L('Achievements', 'Pasiekimai')}</h1>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-slate-300">
            {unlockedCount} / {ACHIEVEMENTS.length} {L('unlocked', 'atrakinta')}
          </span>
        </div>
        <ProgressBar
          value={unlockedCount}
          max={ACHIEVEMENTS.length}
          colorClass="bg-gradient-to-r from-amber-400 to-yellow-300"
        />
      </div>

      {byCategory.map(({ category, items }) => (
        <div key={category}>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2.5">{contentText(category)}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((a, i) => (
              <AchievementBadge
                key={a.id}
                achievement={a}
                unlockedAt={unlockedMap.get(a.id)}
                current={stats[a.metric]}
                shineDelay={(i % 5) * 0.6}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
