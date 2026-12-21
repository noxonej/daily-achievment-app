import { tabUnlocked } from '../lib/unlocks';
import { settings } from '../lib/settingsNav';
import { ChallengeToday } from '../components/today/ChallengeToday';
import { StatRow } from '../components/stats/IrlStatsCard';
import { EditQuestsRow } from '../components/EditQuestsRow';
import { GettingStarted } from '../components/Guide';
import { FriendsPeek } from '../components/FriendsPeek';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { t } from '../lib/prefs';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { todayKey, formatDisplayDate, parseKey } from '../lib/date';
import { L, Lf } from '../lib/lang';
import { Daily5Card } from '../components/today/Daily5';
import { StatGroups, useGroupOpen, type GroupItem } from '../components/today/StatGroups';
import { questStats } from '../lib/irlStats';
import { QuestCard } from '../components/QuestCard';
import { SectionLabel } from '../components/PageHeader';
import { NoteQuestCard } from '../components/NoteQuestCard';
import { MeasureQuestCard } from '../components/MeasureQuestCard';
import { WildcardQuestCard } from '../components/WildcardQuestCard';
import { PeriodChallenges, ChallengeExtras, ChallengesFooter } from '../components/challenges/Challenges';
import { KnowledgeTodayCard } from '../components/Discoveries';
import { QuickTaskList } from '../components/QuickTaskList';
import { DailyNoteBox } from '../components/DailyNoteBox';
import { DailyInsight } from '../components/DailyInsight';
import { PerfectDayFx } from '../components/fx/PerfectDayFx';
import { TodayPlanCard } from '../components/TodayPlanCard';
import type { ViewId } from '../components/NavTabs';
import { Icon } from '../components/Icon';
import { NowNextCard } from '../components/NowNextCard';
import { MoodCheckIn } from '../components/MoodCheckIn';
import { InstallCard } from '../components/InstallCard';
import { WeekRecap } from '../components/WeekRecap';
import { YourWorldCard } from '../world/WorldCard';
import { sleepTool } from '../components/SleepTool';
import { QuestSwapModal } from '../components/QuestSwapModal';
import { DailyQuote } from '../components/today/DailyQuote';
import { CoachCard } from '../components/today/CoachCard';
import { QuickAdd } from '../components/today/QuickAdd';
import { TodayHero } from '../components/today/TodayHero';
import { ScrollLockCard } from '../components/today/ScrollLockCard';

const RECAP_KEY = 'dayforge-recap-dismissed';
import { setIntent } from '../lib/intents';
import { YearGoalCard } from '../components/today/YearGoalCard';
import { SeasonCard } from '../components/today/SeasonCard';
import { ReminderPrompt } from '../components/today/ReminderPrompt';
import { BackupNudge } from '../components/today/BackupNudge';
import { ProofSheet } from '../components/ProofSheet';
import { WellnessRow } from '../components/today/WellnessRow';
import { proofFor } from '../lib/proof';
import { verifyUi } from '../lib/verifyUi';
import { RewardTiles } from '../components/today/RewardTiles';
import { BoostChips } from '../components/today/Boosts';
import { effectiveQuest, opensProofSheet } from '../lib/verify';
import type { Quest } from '../lib/types';
import { questTitle } from '../lib/contentText';

function greeting(d: Date = new Date()): string {
  const h = d.getHours();
  if (h < 5) return t('greet.night');
  if (h < 12) return t('greet.morning');
  if (h < 18) return t('greet.afternoon');
  return t('greet.evening');
}

function QuickAction({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group w-full flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] px-4 py-3 text-left transition active:scale-[0.98]"
    >
      <span className="shrink-0 w-9 h-9 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
        <Icon name={icon} size={19} />
      </span>
      <span className="flex-1 min-w-0 truncate text-[14px] font-semibold text-slate-200">{label}</span>
      <Icon name="›" size={18} className="text-slate-500" />
    </button>
  );
}

const MORE_KEY = 'squzo-today-more';

export function TodayView({ onNavigate }: { onNavigate: (v: ViewId) => void }) {
  const { state, dispatch, stats } = useApp();
  // Proof: quests like "Read 20 pages" ask what you read before they count (or, for number quests, right after).
  const [proof, setProof] = useState<{ quest: Quest; after: boolean } | null>(null);
  function tick(quest: Quest, isDone: boolean) {
    const swapped = !!state.dayLogs[todayKey()]?.swaps?.[quest.id];
    // Quests with real proof (timer, photo, evening check) open their proof sheet (overhaul stage 1).
    if (opensProofSheet(state, quest, isDone)) verifyUi.open(quest.id);
    else if (!isDone && !swapped && proofFor(quest) && !state.dayLogs[todayKey()]?.proofs?.[quest.id]) setProof({ quest, after: false });
    else dispatch({ type: 'TOGGLE_QUEST', questId: quest.id });
  }
  // Every Monday, last week's recap sits at the top of Today until dismissed.
  const [showRecap, setShowRecap] = useState(() => {
    try {
      return parseKey(todayKey()).getDay() === 1 && localStorage.getItem(RECAP_KEY) !== todayKey() && Object.keys(state.dayLogs).length > 0;
    } catch {
      return false;
    }
  });
  const key = todayKey();
  const log = state.dayLogs[key];
  const completed = log?.completedQuestIds ?? [];
  const notes = log?.notes ?? {};
  const allActiveDaily = state.quests.filter((q) => q.frequency === 'daily' && !q.archived);
  const wildcard = allActiveDaily.find((q) => q.wildcardDate === key && !q.gen);
  // Generated challenges (2026-12-06): their own section, after your own quests.
  const challenges = allActiveDaily.filter((q) => q.gen?.key === key);
  const activeDaily = allActiveDaily.filter((q) => !q.wildcardDate && !q.gen);
  const doneCount = activeDaily.filter((q) => completed.includes(q.id)).length;
  const upNext = activeDaily.find((q) => !completed.includes(q.id) && !(log?.skipped ?? []).includes(q.id));
  const isPerfect = !!log?.perfectDay;

  const [showPerfect, setShowPerfect] = useState(false);
  const wasPerfectRef = useRef(isPerfect);
  useEffect(() => {
    if (isPerfect && !wasPerfectRef.current) setShowPerfect(true);
    if (!isPerfect) setShowPerfect(false);
    wasPerfectRef.current = isPerfect;
  }, [isPerfect]);

  const boost = log?.xpBoost ?? 1;
  const swaps = log?.swaps ?? {};
  const [swapOpen, setSwapOpen] = useState(false);
  const [skipOpen, setSkipOpen] = useState(false);
  const skipped = log?.skipped ?? [];
  const simple = state.prefs?.simple !== false;
  const listRef = useRef<HTMLDivElement>(null);
  const revealTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(revealTimer.current), []);
  const [more, setMore] = useState(() => {
    try {
      return new URLSearchParams(location.search).get('add') === '1' || localStorage.getItem(MORE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const sorted = [...activeDaily].sort((a, b) => {
    const ac = completed.includes(a.id) ? 1 : 0;
    const bc = completed.includes(b.id) ? 1 : 0;
    return ac - bc;
  });
  const groupOpen = useGroupOpen();
  const statOf = (q: Quest) => questStats(effectiveQuest(state, q, key))[0];
  /** Scroll to a quest's card, opening its stat group first (a closed group has no cards on screen). */
  function showQuest(questId: string, ms = 1400, target?: Quest) {
    const q = allActiveDaily.find((x) => x.id === questId);
    if (!q) return;
    groupOpen.reveal(target ? questStats(target)[0] : statOf(q));
    window.clearTimeout(revealTimer.current);
    const reduced = document.documentElement.dataset.motion === 'reduce';
    revealTimer.current = window.setTimeout(() => {
      const el = listRef.current?.querySelector<HTMLElement>(`[data-flip="${CSS.escape(questId)}"]`);
      if (!el) return;
      el.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' });
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
      el.classList.add('attention');
      window.setTimeout(() => el.classList.remove('attention'), ms);
    }, reduced ? 0 : 360);
  }

  // One card for a quest, by kind (number, written, normal). Used for your quests and today's challenges.
  function renderCard(quest: Quest) {
    return quest.measure ? (
              <MeasureQuestCard
                key={quest.id}
                quest={quest}
                value={log?.progress?.[quest.id] ?? 0}
                completed={completed.includes(quest.id)}
                onSet={(value) => {
                  const target = quest.measure?.target ?? Infinity;
                  const was = log?.progress?.[quest.id] ?? 0;
                  dispatch({ type: 'SET_PROGRESS', questId: quest.id, value });
                  if (was < target && value >= target && proofFor(quest) && !log?.proofs?.[quest.id]) setProof({ quest, after: true });
                }}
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
                onToggle={() => tick(quest, completed.includes(quest.id))}
                periodKey={key}
              />
              );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 pt-2 pb-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{formatDisplayDate(key)}</p>
          <h1 className="font-display text-[26px] leading-tight font-semibold tracking-tight text-white mt-1 [overflow-wrap:anywhere]">
            {greeting()}{state.profile?.name ? `, ${state.profile.name}` : ''}
          </h1>
        </div>
        <button
          onClick={() => onNavigate('plan')}
          className="shrink-0 flex min-h-11 items-center gap-1.5 rounded-2xl bg-white/[0.06] hover:bg-white/10 px-3 text-sm font-bold text-slate-200"
        >
          <Icon name="df:plan" size={17} />
          {t('nav.plan')}
        </button>
      </div>

      {state.sleep?.sleepingSince && Date.now() - new Date(state.sleep.sleepingSince).getTime() > 30 * 60000 && (
        <button
          onClick={() => sleepTool.open('plan')}
          className="w-full flex items-center gap-3 rounded-2xl border border-indigo-300/40 bg-indigo-500/10 px-4 py-3 text-left animate-pop-in"
        >
          <span className="shrink-0 w-10 h-10 rounded-xl bg-indigo-400/20 text-indigo-200 flex items-center justify-center">
            <Icon name="🌅" size={20} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-white">{t('today.sleepMorning')}</span>
            <span className="block text-xs text-slate-400">{t('today.sleepMorningSub')}</span>
          </span>
          <Icon name="›" size={18} className="text-slate-500" />
        </button>
      )}

      <TodayHero
        total={activeDaily.length}
        done={doneCount}
        next={upNext && effectiveQuest(state, upNext, key)}
        boost={boost}
        onShowQuest={showQuest}
        onWorld={tabUnlocked(state, 'world') ? () => onNavigate('world') : undefined}
        extras={
          <>
            <BoostChips />
            {(state.streakShields ?? 0) > 0 && (
              <span aria-label={Lf(`${state.streakShields} streak ${state.streakShields === 1 ? 'shield' : 'shields'}`, `Serijos skydai: ${state.streakShields}`, '{0} streak {0|shield|shields}', [state.streakShields])} className="flex items-center gap-1 rounded-full bg-emerald-400/10 border border-emerald-400/30 px-2.5 py-1 text-[11px] font-bold text-emerald-200" title={L('Protects your streak if you miss two days', 'Saugo tavo seriją, jei praleidi dvi dienas')}>
                <Icon name="🛡" size={12} />
                {state.streakShields}
              </span>
            )}
            {(state.questSwaps ?? 0) > 0 && (
              <button onClick={() => setSwapOpen(true)} aria-label={Lf(`Swap a quest (${state.questSwaps} left)`, `Pakeisti užduotį (liko ${state.questSwaps})`, 'Swap a quest ({0} left)', [state.questSwaps])} className="flex items-center gap-1 rounded-full bg-sky-400/10 border border-sky-400/40 hover:bg-sky-400/20 px-2.5 py-1 text-[11px] font-bold text-sky-200">
                <Icon name="↻" size={12} />
                {L('Swap', 'Keisti')} · {state.questSwaps}
              </button>
            )}
            {(state.skipPasses ?? 0) > 0 && (
              <button onClick={() => setSkipOpen(true)} aria-label={Lf(`Skip a quest (${state.skipPasses} left)`, `Praleisti užduotį (liko ${state.skipPasses})`, 'Skip a quest ({0} left)', [state.skipPasses])} className="flex items-center gap-1 rounded-full bg-teal-400/10 border border-teal-400/40 hover:bg-teal-400/20 px-2.5 py-1 text-[11px] font-bold text-teal-200">
                <Icon name="⏭" size={12} />
                {L('Skip', 'Praleisti')} · {state.skipPasses}
              </button>
            )}
          </>
        }
      />

      {(state.dayLogs[todayKey()]?.xpCapped ?? 0) > 0 && (
        <p className="-mt-2 px-1 text-[11px] text-slate-400">
          {Lf(`Daily limit reached for one quest type: ${state.dayLogs[todayKey()]!.xpCapped} XP not counted. Spread quests across Body, Mind, Wealth, Discipline and Social.`, `Pasiekta dienos riba vienam užduočių tipui: ${state.dayLogs[todayKey()]!.xpCapped} XP neįskaityta. Paskirstyk užduotis tarp Kūno, Proto, Turtų, Disciplinos ir Bendravimo.`, 'Daily limit reached for one quest type: {0} XP not counted. Spread quests across Body, Mind, Wealth, Discipline and Social.', [state.dayLogs[todayKey()]!.xpCapped])}
        </p>
      )}

      <ProofSheet
        quest={proof?.quest ?? null}
        after={proof?.after}
        onClose={() => setProof(null)}
        onSkip={() => {
          if (proof && !proof.after) dispatch({ type: 'TOGGLE_QUEST', questId: proof.quest.id });
          setProof(null);
        }}
        onConfirm={(text) => {
          if (proof) {
            if (!proof.after) dispatch({ type: 'TOGGLE_QUEST', questId: proof.quest.id });
            dispatch({ type: 'PROOF_QUEST', questId: proof.quest.id, text });
          }
          setProof(null);
        }}
      />

      {showPerfect && isPerfect && <PerfectDayFx onDone={() => setShowPerfect(false)} />}

      {/* Simple mode keeps Today to the essentials: what's now, your quests, the box and your mood. */}
      {!simple && <TodayPlanCard onOpen={() => onNavigate('plan')} />}


      {!simple && <DailyInsight activeDailyCount={activeDaily.length} doneCount={doneCount} />}

      {/* Five questions a day that explain every answer, with spaced reviews (2026-12-08). Moved up
          above the quests on 2026-12-16 (Jonas: "prioritise" Daily 5), with the useful fact under it. */}
      <div>
        <Daily5Card />
      </div>

      {activeDaily.length > 0 && <EditQuestsRow label={t('quests.daily')} />}


      {activeDaily.length === 0 && !challenges.length && !wildcard ? (
        <EmptyState />
      ) : (
        // Your quests, today's challenges and the Discover quest, folded into five stat groups (2026-12-08).
        <div ref={listRef}>
          <StatGroups
            open={groupOpen}
            upNextStat={upNext ? statOf(upNext) : undefined}
            items={[
              ...sorted.map((original): GroupItem => {
                // A swapped quest shows its replacement for today; completing it still counts for the original slot.
                const quest = effectiveQuest(state, original, key);
                return {
                  id: original.id,
                  stat: statOf(original),
                  cat: quest.category,
                  done: completed.includes(original.id) || skipped.includes(original.id),
                  node: <div data-flip={original.id}>{skipped.includes(original.id) ? <SkippedQuest quest={original} /> : renderCard(quest)}</div>,
                };
              }),
              ...challenges.map((q): GroupItem => ({
                id: q.id,
                stat: statOf(q),
                cat: q.category,
                done: completed.includes(q.id),
                bonus: true,
                node: (
                  <div data-flip={q.id} className="challenge">
                    <ChallengeExtras quest={q} completed={completed.includes(q.id)} />
                    {renderCard(q)}
                  </div>
                ),
              })),
              ...(wildcard
                ? [
                    {
                      id: wildcard.id,
                      stat: statOf(wildcard),
                      cat: wildcard.category,
                      done: completed.includes(wildcard.id),
                      bonus: true,
                      node: (
                        <div data-flip={wildcard.id}>
                          <WildcardQuestCard quest={wildcard} completed={completed.includes(wildcard.id)} onToggle={() => tick(wildcard, completed.includes(wildcard.id))} periodKey={key} />
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
            footer={<ChallengesFooter quests={challenges} completed={completed} />}
          />
        </div>
      )}

      {/* This week's, month's and year's challenges stay their own section underneath. */}
      <PeriodChallenges compact />

      {/* One nudge at a time (master plan task 3): the first that has something to say wins, in this order. */}
      <div className="nudge-slot">
        {(state.prefs?.scrollLock ?? 0) > 0 && (
          <ScrollLockCard done={doneCount + (wildcard && completed.includes(wildcard.id) ? 1 : 0)} need={state.prefs!.scrollLock!} />
        )}
        {showRecap && (
          <WeekRecap
            offset={-1}
            dismissible
            onDismiss={() => {
              try {
                localStorage.setItem(RECAP_KEY, key);
              } catch {
                // ignore
              }
              setShowRecap(false);
            }}
          />
        )}
        <ReminderPrompt />
        <GettingStarted onNavigate={onNavigate} />
        <BackupNudge />
        <InstallCard />
      </div>

      <ChallengeToday
        onOpen={() => {
          setIntent('you-squads');
          onNavigate('you');
        }}
      />

      {/* Below the quests the screen comes in two labelled parts, so it reads like a list, not a wall (2026-12-02). */}
      <SectionLabel>{t('today.rewards')}</SectionLabel>

      {/* Calendar, weekly quests, daily reward and daily box as one compact grid (master plan task 3). */}
      <RewardTiles onNavigate={onNavigate} />

      <SectionLabel>{t('today.forYou')}</SectionLabel>

      {/* For you: two cards at most (master plan task 3). Everything else is under More. */}
      <DailyQuote />
      <MoodCheckIn />
      <YearGoalCard onNavigate={onNavigate} />

      {/* Everything else stays one tap away, so Today isn't a wall of cards (2026-11-17). */}
      <button
        onClick={() => {
          setMore(!more);
          try {
            localStorage.setItem(MORE_KEY, more ? '0' : '1');
          } catch {
            // optional
          }
        }}
        aria-expanded={more}
        className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] py-3 text-[14px] font-semibold text-slate-300"
      >
        {more ? t('today.less') : t('today.more')}
        <Icon name="▾" size={14} className={`transition-transform ${more ? 'rotate-180' : ''}`} />
      </button>

      {more && (
        <div className="space-y-5 sheet-up">
      <NowNextCard onOpenPlan={() => onNavigate('plan')} />

      <QuickAdd />

      {/* Plan already has its own button at the top of Today, so only "I spent" stays here. */}
      <QuickAction
        icon="df:spend"
        label={t('qa.spent')}
        onClick={() => {
          setIntent('add-expense');
          onNavigate('money');
        }}
      />


          <KnowledgeTodayCard />
          <WellnessRow />
          <StatRow onOpen={() => onNavigate('you')} />
          <SeasonCard />
          <CoachCard onNavigate={onNavigate} max={simple ? 1 : 2} />
          <YourWorldCard onOpen={() => onNavigate('world')} />

          <ErrorBoundary name="Friends peek" fallback={() => null}>
            <FriendsPeek
              onOpen={() => {
                setIntent('you-friends');
                onNavigate('you');
              }}
            />
          </ErrorBoundary>

        </div>
      )}

      {(!simple || (log?.quickTasks?.length ?? 0) > 0) && <QuickTaskList />}
      {!simple && <DailyNoteBox />}

      {!simple && (
        <div className="text-center text-xs text-slate-500 pt-1">
          {Lf(`Level ${stats.level} · ${stats.totalQuestsCompleted} quests completed all-time`, `${stats.level} lygis · iš viso atlikta užduočių: ${stats.totalQuestsCompleted}`, 'Level {0} · {1} quests completed all-time', [stats.level, stats.totalQuestsCompleted])}
        </div>
      )}

      <QuestSwapModal
        mode="skip"
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        candidates={activeDaily.filter((q) => !completed.includes(q.id) && !skipped.includes(q.id))}
        onSwap={(questId) => {
          dispatch({ type: 'USE_SKIP_PASS', questId });
          setSkipOpen(false);
        }}
      />
      <QuestSwapModal
        open={swapOpen}
        onClose={() => setSwapOpen(false)}
        candidates={activeDaily.filter((q) => !completed.includes(q.id) && !skipped.includes(q.id) && !swaps[q.id])}
        onSwap={(questId, replacement) => {
          dispatch({ type: 'USE_QUEST_SWAP', questId, replacement });
          setSwapOpen(false);
          // Show the new quest right away, so the swap is obvious.
          const original = activeDaily.find(q => q.id === questId);
          if (original) showQuest(questId, 1600, { ...original, ...replacement });
        }}
      />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-10 border border-dashed border-white/10 rounded-2xl">
      <div className="flex justify-center mb-2 text-slate-400"><Icon name="🗺" size={30} strokeWidth={1.8} /></div>
      <p className="text-white font-semibold mb-1">{t('quests.none')}</p>
      <p className="text-slate-400 text-sm mb-4 px-6">{t('quests.noneSub')}</p>
      <button
        onClick={() => {
          settings.open('quests');
        }}
        className="rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm px-4 py-2 transition"
      >
        {L('Add a quest', 'Pridėti užduotį')}
      </button>
    </div>
  );
}

function SkippedQuest({ quest }: { quest: { title: string; icon: string } }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-teal-400/30 bg-teal-500/[0.04] px-4 py-3">
      <span className="shrink-0 w-10 h-10 rounded-xl bg-teal-500/10 text-teal-300 flex items-center justify-center">
        <Icon name="⏭" size={18} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-slate-400 line-through truncate">{questTitle(quest)}</span>
        <span className="block text-xs text-teal-300">{L('Skipped with a Skip Pass · streak safe', 'Praleista su praleidimo bilietu · serija saugi')}</span>
      </span>
    </div>
  );
}
