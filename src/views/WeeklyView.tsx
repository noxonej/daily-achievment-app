import { PeriodChallenges } from '../components/challenges/Challenges';
import { EditQuestsRow } from '../components/EditQuestsRow';
import { verifyUi } from '../lib/verifyUi';
import { opensProofSheet } from '../lib/verify';
import { settings } from '../lib/settingsNav';
import { t } from '../lib/prefs';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { weekKey } from '../lib/date';
import { useWeeklyResetLabel } from '../lib/useResetCountdown';
import { QuestCard } from '../components/QuestCard';
import { NoteQuestCard } from '../components/NoteQuestCard';
import { MeasureQuestCard } from '../components/MeasureQuestCard';
import { WildcardQuestCard } from '../components/WildcardQuestCard';
import { ProgressBar } from '../components/ProgressBar';
import { Confetti } from '../components/Confetti';
import type { ViewId } from '../components/NavTabs';
import { Icon } from '../components/Icon';
import '../components/today/weekly.css';
import { L } from '../lib/lang';

export function WeeklyView({ embedded = false }: { onNavigate?: (v: ViewId) => void; embedded?: boolean }) {
  const { state, dispatch } = useApp();
  const resetLabel = useWeeklyResetLabel();
  const key = weekKey();
  const log = state.weekLogs[key];
  const completed = log?.completedQuestIds ?? [];
  const notes = log?.notes ?? {};
  const allActiveWeekly = state.quests.filter((q) => q.frequency === 'weekly' && !q.archived);
  const wildcard = allActiveWeekly.find((q) => q.wildcardWeekKey === key);
  const activeWeekly = allActiveWeekly.filter((q) => q.wildcardWeekKey !== key);
  const doneCount = activeWeekly.filter((q) => completed.includes(q.id)).length;
  const isPerfect = activeWeekly.length > 0 && doneCount === activeWeekly.length;

  const [showConfetti, setShowConfetti] = useState(false);
  const wasPerfectRef = useRef(isPerfect);
  useEffect(() => {
    if (isPerfect && !wasPerfectRef.current) {
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 1400);
      wasPerfectRef.current = isPerfect;
      return () => clearTimeout(t);
    }
    wasPerfectRef.current = isPerfect;
  }, [isPerfect]);

  const sorted = [...activeWeekly].sort((a, b) => {
    const ac = completed.includes(a.id) ? 1 : 0;
    const bc = completed.includes(b.id) ? 1 : 0;
    return ac - bc;
  });

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-5 stagger">
      {embedded ? (
        <p className="text-sm text-slate-400">{L('Bigger challenges. You\'ve got until Sunday to finish these.', 'Didesni iššūkiai. Turi laiko iki sekmadienio.')}</p>
      ) : (
        <div>
          <p className="eyebrow">{L('This week', 'Šią savaitę')}</p>
          <h1 className="font-display text-[30px] leading-tight font-medium tracking-tight text-white mt-1">{L('Weekly Quests', 'Savaitės užduotys')}</h1>
          <p className="text-sm text-slate-400 mt-1">{L('Bigger challenges. You\'ve got until Sunday to finish these.', 'Didesni iššūkiai. Turi laiko iki sekmadienio.')}</p>
        </div>
      )}

      {/* Weekly and monthly challenges, with progress from what you really did (2026-12-06). */}
      <PeriodChallenges />

      {embedded ? (
        // Inside Quests the glowing "This week" card already shows the progress.
        <div className="relative -mt-2 flex items-center justify-between gap-2">
          {showConfetti && <Confetti count={36} />}
          <p className="flex items-center gap-2 text-[12px] text-slate-400">
            <span className="weekly-tag px-label">{L('Weekly', 'Savaitės')}</span>
            <span className="tabular-nums">{doneCount}/{activeWeekly.length}</span>
            <span><Icon name="⏳" size="1.1em" className="icon-inline" />{t('today.newQuestsIn', { t: resetLabel })}</span>
          </p>
          {isPerfect && (
            <span className="text-xs font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-full px-2.5 py-1">
              <Icon name="🛡" size="1.15em" className="icon-inline" />{L('Perfect week', 'Tobula savaitė')}
            </span>
          )}
        </div>
      ) : (
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        {showConfetti && <Confetti count={36} />}
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-slate-300">
            {doneCount} / {activeWeekly.length} {L('complete', 'atlikta')}
          </span>
          {isPerfect && (
            <span className="text-xs font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-full px-2.5 py-1">
              <Icon name="🛡" size="1.15em" className="icon-inline" />{L('Perfect week', 'Tobula savaitė')}
            </span>
          )}
        </div>
        <ProgressBar value={doneCount} max={Math.max(activeWeekly.length, 1)} />
        <p className="text-[11px] text-slate-500 mt-2"><Icon name="🔄" size="1.15em" className="icon-inline" />{t('today.newQuestsIn', { t: resetLabel })}</p>
      </div>
      )}

      {wildcard && (
        <WildcardQuestCard
          quest={wildcard}
          completed={completed.includes(wildcard.id)}
          onToggle={() => {
            if (opensProofSheet(state, wildcard, completed.includes(wildcard.id))) verifyUi.open(wildcard.id);
            else dispatch({ type: 'TOGGLE_QUEST', questId: wildcard.id });
          }}
          periodKey={key}
        />
      )}

      {activeWeekly.length > 0 && <EditQuestsRow label={L('This week\'s quests', 'Šios savaitės užduotys')} />}

      {activeWeekly.length === 0 ? (
        <div className="text-center py-10 border border-dashed border-white/10 rounded-2xl">
          <div className="flex justify-center mb-2 text-slate-400"><Icon name="🏔" size={30} strokeWidth={1.8} /></div>
          <p className="text-white font-semibold mb-1">{L('No weekly quests yet', 'Savaitės užduočių dar nėra')}</p>
          <p className="text-slate-400 text-sm mb-4 px-6">
            {L('Add a bigger challenge you can chip away at all week.', 'Pridėk didesnį iššūkį, kurį galėsi daryti po truputį visą savaitę.')}
          </p>
          <button
            onClick={() => {
              settings.open('quests');
            }}
            className="rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm px-4 py-2 transition"
          >
            {L('Add a quest', 'Pridėti užduotį')}
          </button>
        </div>
      ) : (
        <div className="weekly-list space-y-2.5 rows-stagger">
          {sorted.map((quest) =>
            quest.measure ? (
              <MeasureQuestCard
                key={quest.id}
                quest={quest}
                value={log?.progress?.[quest.id] ?? 0}
                completed={completed.includes(quest.id)}
                onSet={(value) => dispatch({ type: 'SET_PROGRESS', questId: quest.id, value })}
                periodKey={key}
              />
            ) : quest.promptForNote ? (
              <NoteQuestCard
                key={quest.id}
                quest={quest}
                note={notes[quest.id] ?? ''}
                completed={completed.includes(quest.id)}
                onChangeNote={(note, done) => dispatch({ type: 'SET_QUEST_NOTE', questId: quest.id, note, done })}
                periodKey={key}
              />
            ) : (
              <QuestCard
                key={quest.id}
                quest={quest}
                completed={completed.includes(quest.id)}
                onToggle={() => {
                  const done = completed.includes(quest.id);
                  if (opensProofSheet(state, quest, done)) verifyUi.open(quest.id);
                  else dispatch({ type: 'TOGGLE_QUEST', questId: quest.id });
                }}
                periodKey={key}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
}
