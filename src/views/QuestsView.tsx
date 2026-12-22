import { useState } from 'react';
import { weekKey } from '../lib/date';
import { GoalFormModal } from '../components/GoalFormModal';
import { useApp } from '../store/AppContext';
import { PageHeader } from '../components/PageHeader';
import { t } from '../lib/prefs';
import { Segmented } from '../components/Segmented';
import { WeeklyView } from './WeeklyView';
import { GoalsView } from './GoalsView';
import { RewardsView } from './RewardsView';
import { useIntent } from '../lib/intents';
import { GoalsHero } from '../components/GoalsHero';
import type { ViewId } from '../components/NavTabs';

type Section = 'weekly' | 'goals' | 'rewards';

/** Weekly quests and long-term (monthly / yearly) goals in one place. */
export function QuestsView({ onNavigate }: { onNavigate: (v: ViewId) => void }) {
  const wantGoals = useIntent('quests-goals');
  const wantWeekly = useIntent('quests-weekly');
  const { state, dispatch } = useApp();
  const [adding, setAdding] = useState(false);
  const key = weekKey();
  const weekly = state.quests.filter((q) => q.frequency === 'weekly' && !q.archived && q.wildcardWeekKey !== key);
  const doneWeekly = weekly.filter((q) => state.weekLogs[key]?.completedQuestIds.includes(q.id)).length;
  // Long-term goals come first: open on them whenever you have one.
  const hasGoals = state.goals.some((g) => !g.completedAt);
  const [section, setSection] = useState<Section>(wantWeekly ? 'weekly' : wantGoals || hasGoals ? 'goals' : 'weekly');
  return (
    <div>
      <div className="max-w-2xl mx-auto px-4 pt-4">
        <div className="mb-4">
          <PageHeader
            title={t('nav.quests')}
            info={{ title: t('goals.infoTitle'), text: t('goals.infoText') }}
            right={hasGoals && (
              <button type="button" onClick={() => setAdding(true)} className="min-h-11 rounded-2xl bg-white/5 border border-white/10 font-bold text-sm px-4" aria-label={t('goals.set')}>
                {t('goals.add')}
              </button>
            )}
          />
        </div>
        <GoalsHero onOpen={setSection} onAdd={() => setAdding(true)} />
        <GoalFormModal
          open={adding}
          onClose={() => setAdding(false)}
          onSubmit={(goal) => {
            dispatch({ type: 'ADD_GOAL', goal });
            setSection('goals');
          }}
        />
        <div className="h-4" />
        <Segmented
          value={section}
          onChange={setSection}
          options={[
            { id: 'goals', label: t('quests.goals'), icon: '🏆' },
            { id: 'weekly', label: weekly.length ? t('goals.thisWeek') + ' ' + doneWeekly + '/' + weekly.length : t('goals.thisWeek'), icon: '🗡' },
            { id: 'rewards', label: t('goals.rewards'), icon: 'df:chest' },
          ]}
        />
      </div>
      <div key={section} className="animate-view-right">
        {section === 'weekly' ? <WeeklyView onNavigate={onNavigate} embedded /> : section === 'goals' ? <GoalsView embedded /> : <RewardsView />}
      </div>
    </div>
  );
}
