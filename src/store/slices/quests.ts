import { sameObjective } from '../../lib/questSwap';
/** Reducer slice: Quests, goals, quick tasks, measures, steps and runs. Returns undefined for actions it doesn't handle. */
import type { AppState, GoalLogEntry, LongTermGoal, Quest, RunRecord } from '../../lib/types';
import { PROOF_BONUS } from '../../lib/proof';
import {  todayKey, weekKey } from '../../lib/date';
import { applyDailyTwists, untwisted } from '../../lib/dailyTwist';
import { canSwapDiscover, discoverQuest, pickDiscover, quizXp, rememberSeen } from '../../lib/discover';
import { discoverById } from '../../data/discover';
import {  DIFFICULTY_XP } from '../../lib/xp';
import { CUSTOM_QUEST_XP, builtInXp, questSlug, ruledXp } from '../../lib/questCatalog';
import { checkNote, noteDone } from '../../lib/questRules';
import type { Action } from '../actions';
import {  recomputeDailyLog, recomputeWeeklyLog, mondayKey, currentProgress, withProgress, withQuestDone, periodKeyOf } from '../state';
import { effectiveQuest, eveningHour, needsProof, photoUsedBefore, timerFinished, verifyRuleFor, PHOTO_HISTORY, PHOTO_MAX_AGE_MS } from '../../lib/verify';
import { syncGen, rerollGen, setGenFav, answerQuest, claimPeriod } from '../genSlice';
import { now, nowDate } from '../../lib/clock';
import { creditGoal, goalCreditsLeft, plausibleSteps, linkedGoalKinds } from '../../lib/fairRewards';
import type { Proven } from '../../lib/types';

/** Highest believable total for typed-in amounts (a day / a week). */
function plausibleMax(unit: string, freq: 'daily' | 'weekly'): number {
  const day: Record<string, number> = { glasses: 30, km: 100, minutes: 1000, pages: 1000, reps: 5000 };
  const max = day[unit] ?? 100000;
  return freq === 'weekly' ? max * 7 : max;
}

export function questsSlice(state: AppState, action: Action): AppState | undefined {
  switch (action.type) {
    case 'PROOF_QUEST': {
      const key = todayKey();
      const log = state.dayLogs[key];
      const text = action.text.trim().slice(0, 500);
      if (!log || !text) return state;
      // The coin bonus is for proving a quest you finished today (not for any quest, done or not).
      const first = !log.proofs?.[action.questId] && log.completedQuestIds.includes(action.questId) && !log.unproven?.includes(action.questId);
      return {
        ...state,
        bonusShards: (state.bonusShards ?? 0) + (first ? PROOF_BONUS : 0),
        dayLogs: { ...state.dayLogs, [key]: { ...log, proofs: { ...(log.proofs ?? {}), [action.questId]: text } } },
      };
    }


    case 'TOGGLE_QUEST': {
      const quest = state.quests.find((q) => q.id === action.questId);
      if (!quest) return state;
      const key = periodKeyOf(quest);
      const log = quest.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
      const isDone = !!log?.completedQuestIds.includes(quest.id);
      const eff = effectiveQuest(state, quest, key);
      // "No junk food"-type quests can only be known at the end of the day.
      const rule = verifyRuleFor(eff);
      if (!isDone && quest.frequency === 'daily' && rule.kind === 'evening' && nowDate().getHours() < eveningHour(rule)) return state;
      // Ticking a quest that needs proof (photo, real steps) without it: done, but no XP.
      let next = withQuestDone(state, quest, !isDone, undefined, needsProof(eff));
      // Unticking stops its timer too.
      if (isDone && next.questTimer?.questId === quest.id) next = { ...next, questTimer: undefined };
      return next;
    }


    case 'VERIFY_QUEST': {
      const quest = state.quests.find((q) => q.id === action.questId);
      if (!quest || quest.archived) return state;
      const key = periodKeyOf(quest);
      const log = quest.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
      // One proven completion per quest per day (or week): repeats change nothing.
      if (log?.verified?.[quest.id]) return state;
      const rule = verifyRuleFor(effectiveQuest(state, quest, key));
      const at = now();
      let proof: Proven;
      let next: AppState = state;
      if (action.proof.kind === 'timer') {
        const t = state.questTimer;
        if (rule.kind !== 'session' || !t || t.questId !== quest.id || t.periodKey !== key || !timerFinished(t, at)) return state;
        proof = { kind: 'timer', at, minutes: t.minutes };
        next = { ...next, questTimer: undefined };
      } else {
        const { hash, takenAt } = action.proof;
        if (rule.kind !== 'photo' || !/^[0-9a-f]{16}$/.test(hash) || at - takenAt > PHOTO_MAX_AGE_MS || takenAt - at > 5 * 60_000) return state;
        if (photoUsedBefore(hash, state.proofHashes)) return state;
        proof = { kind: 'photo', at, hash };
        next = { ...next, proofHashes: [...(state.proofHashes ?? []), hash].slice(-PHOTO_HISTORY) };
      }
      return creditLinkedGoals(withQuestDone(next, quest, true, proof), quest);
    }


    case 'CHECK_IN_QUEST': {
      // Training, reading, study, meditation: you finish with a quick "how did it go?". Full XP,
      // once per quest per day (or week); repeats change nothing.
      const quest = state.quests.find((q) => q.id === action.questId);
      if (!quest || quest.archived || !['easy', 'good', 'tough'].includes(action.feel)) return state;
      const key = periodKeyOf(quest);
      const log = quest.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
      if (log?.verified?.[quest.id]) return state;
      if (verifyRuleFor(effectiveQuest(state, quest, key)).kind !== 'session') return state;
      let next = withQuestDone(state, quest, true, { kind: 'checkin', at: now(), feel: action.feel });
      if (next.questTimer?.questId === quest.id) next = { ...next, questTimer: undefined };
      return creditLinkedGoals(next, quest);
    }


    case 'QUEST_TIMER': {
      const t = state.questTimer;
      const at = now();
      if (action.op === 'start') {
        const quest = state.quests.find((q) => q.id === action.questId);
        if (!quest || quest.archived) return state;
        const key = periodKeyOf(quest);
        const rule = verifyRuleFor(effectiveQuest(state, quest, key));
        const log = quest.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
        if (rule.kind !== 'session' || log?.verified?.[quest.id]) return state;
        // Restarting the same quest keeps its progress; starting another one replaces the timer.
        if (t && t.questId === quest.id && t.periodKey === key) return t.runningSince ? state : { ...state, questTimer: { ...t, runningSince: at } };
        return { ...state, questTimer: { questId: quest.id, periodKey: key, minutes: rule.minutes ?? 10, doneMs: 0, runningSince: at } };
      }
      if (!t) return state;
      if (action.op === 'pause') return t.runningSince ? { ...state, questTimer: { ...t, doneMs: t.doneMs + Math.max(0, at - t.runningSince), runningSince: null } } : state;
      if (action.op === 'resume') return t.runningSince ? state : { ...state, questTimer: { ...t, runningSince: at } };
      return { ...state, questTimer: undefined };
    }


    case 'SET_QUEST_NOTE': {
      const quest = state.quests.find((q) => q.id === action.questId);
      if (!quest) return state;
      // Typing only saves the text. A written quest is completed by the explicit "Mark done" tap
      // (action.done === true), and only if the answer meets the quest's rule. Editing a finished
      // answer below the rule un-completes it again. (2026-11-24: quests used to tick themselves
      // while you were still typing, 0.4 s after the word count was reached.)
      const hasText = action.note.trim().length > 0;
      const passes = checkNote(quest, action.note).done;
      const isDaily = quest.frequency === 'daily';
      const key = isDaily ? todayKey() : weekKey();
      const existing = isDaily ? state.dayLogs[key] : state.weekLogs[key];
      const completed = existing ? [...existing.completedQuestIds] : [];
      const idx = completed.indexOf(quest.id);
      const done = noteDone(idx >= 0, passes, action.done);
      if (done && idx < 0) completed.push(quest.id);
      if (!done && idx >= 0) completed.splice(idx, 1);
      const notes = { ...(existing?.notes ?? {}) };
      if (hasText) notes[quest.id] = action.note;
      else delete notes[quest.id];
      if (isDaily) {
        const newLog = recomputeDailyLog(state.quests, completed, { ...state.dayLogs[key], notes });
        return { ...state, dayLogs: { ...state.dayLogs, [key]: newLog } };
      }
      const newLog = recomputeWeeklyLog(state.quests, completed, { ...state.weekLogs[key], notes });
      return { ...state, weekLogs: { ...state.weekLogs, [key]: newLog } };
    }


    case 'SET_FREE_NOTE': {
      const key = todayKey();
      const existing = state.dayLogs[key];
      const completed = existing?.completedQuestIds ?? [];
      const newLog = recomputeDailyLog(state.quests, completed, { ...existing, freeNote: action.note });
      return { ...state, dayLogs: { ...state.dayLogs, [key]: newLog } };
    }


    case 'ADD_QUICK_TASK': {
      const key = todayKey();
      const existing = state.dayLogs[key];
      const completed = existing?.completedQuestIds ?? [];
      const quickTasks = [
        ...(existing?.quickTasks ?? []),
        { id: `qt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: action.text, done: false },
      ];
      const newLog = recomputeDailyLog(state.quests, completed, { ...existing, quickTasks });
      return { ...state, dayLogs: { ...state.dayLogs, [key]: newLog } };
    }


    case 'TOGGLE_QUICK_TASK': {
      const key = todayKey();
      const existing = state.dayLogs[key];
      if (!existing?.quickTasks) return state;
      const quickTasks = existing.quickTasks.map((t) => (t.id === action.taskId ? { ...t, done: !t.done } : t));
      const newLog = recomputeDailyLog(state.quests, existing.completedQuestIds, { ...existing, quickTasks });
      return { ...state, dayLogs: { ...state.dayLogs, [key]: newLog } };
    }


    case 'DELETE_QUICK_TASK': {
      const key = todayKey();
      const existing = state.dayLogs[key];
      if (!existing?.quickTasks) return state;
      const quickTasks = existing.quickTasks.filter((t) => t.id !== action.taskId);
      const newLog = recomputeDailyLog(state.quests, existing.completedQuestIds, { ...existing, quickTasks });
      return { ...state, dayLogs: { ...state.dayLogs, [key]: newLog } };
    }


    case 'ADD_QUEST': {
      // Library picks keep their difficulty's XP (never more than the built-in quest gives);
      // anything typed by you is a custom quest: exactly 5 XP (master plan task 4).
      const builtIn = action.quest.lib ? builtInXp(action.quest.title) : null;
      const q: Quest = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: action.quest.title,
        description: action.quest.description,
        frequency: action.quest.frequency,
        difficulty: action.quest.difficulty,
        xp: builtIn === null ? CUSTOM_QUEST_XP : Math.min(builtIn, DIFFICULTY_XP[action.quest.difficulty] ?? builtIn),
        icon: action.quest.icon || (action.quest.frequency === 'daily' ? '🎯' : '🏔️'),
        category: action.quest.category || 'Custom',
        custom: builtIn === null,
        archived: false,
        createdAt: new Date().toISOString(),
        promptForNote: action.quest.promptForNote,
        details: action.quest.details,
        noteList: action.quest.noteList,
        noteMinWords: action.quest.noteMinWords,
        measure: action.quest.measure,
        ...(action.quest.stats?.length ? { stats: action.quest.stats } : {}),
        ...(action.quest.verify ? { verify: action.quest.verify } : {}),
      };
      return { ...state, quests: [...state.quests, q] };
    }


    case 'UPDATE_QUEST': {
      return {
        ...state,
        quests: state.quests.map((q) => {
          // Generated challenges are Squzo's: reroll one instead of editing it.
          if (q.id !== action.questId || q.gen) return q;
          // Editing a quest makes what you typed its real version, so drop today's twist.
          const { lib: _lib, ...updates } = action.updates;
          void _lib;
          const updated: Quest = { ...q, ...updates };
          delete updated.twist;
          if (!updates.verify && 'verify' in updates) delete updated.verify;
          // A built-in quest whose title you change becomes your own custom quest (5 XP). Changing
          // the difficulty never takes a quest above its built-in XP, and custom quests stay at 5.
          if (!q.custom && updates.title !== undefined && ![q.title, q.twist?.baseTitle].some((t) => t !== undefined && questSlug(t) === questSlug(updates.title!))) updated.custom = true;
          updated.xp = updated.custom ? CUSTOM_QUEST_XP : builtInXp(updated.title) === null ? q.xp : ruledXp(updated);
          return updated;
        }),
      };
    }


    case 'DELETE_QUEST': {
      return { ...state, quests: state.quests.filter((q) => q.id !== action.questId) };
    }


    case 'TOGGLE_ARCHIVE_QUEST': {
      return {
        ...state,
        quests: state.quests.map((q) => (q.id === action.questId ? { ...q, archived: !q.archived } : q)),
      };
    }


    case 'ADD_GOAL': {
      const g: LongTermGoal = {
        id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: action.goal.title,
        description: action.goal.description,
        timeframe: action.goal.timeframe,
        target: action.goal.target,
        unit: action.goal.unit,
        progress: 0,
        icon: action.goal.icon || '🎯',
        createdAt: new Date().toISOString(),
        ...(action.goal.kind ? { kind: action.goal.kind } : {}),
      };
      return { ...state, goals: [...state.goals, g] };
    }


    case 'UPDATE_GOAL': {
      return {
        ...state,
        goals: state.goals.map((g) => {
          if (g.id !== action.goalId) return g;
          const next = { ...g, ...action.updates };
          next.target = Math.max(1, next.target);
          // Editing can lower progress (fix a mistake) but never raise it: progress is earned day by day
          // with + / the journal / proven quests (overhaul stage 1).
          next.progress = Math.max(0, Math.min(next.target, next.progress, g.progress));
          // Editing the target can finish a goal or reopen a finished one.
          next.completedAt = next.progress >= next.target ? g.completedAt ?? new Date().toISOString() : undefined;
          return next;
        }),
      };
    }


    case 'ADJUST_GOAL_PROGRESS': {
      const day = todayKey();
      return {
        ...state,
        goals: state.goals.map((g) => {
          if (g.id !== action.goalId) return g;
          // Adding is limited per day ("Meditate 100 days" = 1 a day), so a month or year goal
          // can't be finished in one evening by tapping +.
          const delta = action.delta > 0 ? Math.min(action.delta, goalCreditsLeft(g, day)) : Math.max(action.delta, -g.progress);
          if (delta === 0) return g;
          return creditGoal(g, delta, day);
        }),
      };
    }

    case 'DELETE_GOAL': {
      return { ...state, goals: state.goals.filter((g) => g.id !== action.goalId) };
    }


    case 'ADD_GOAL_LOG':
    case 'DELETE_GOAL_LOG': {
      return {
        ...state,
        goals: state.goals.map((g) => {
          if (g.id !== action.goalId) return g;
          const log = g.log ?? [];
          let delta: number;
          let nextLog: GoalLogEntry[];
          if (action.type === 'ADD_GOAL_LOG') {
            // Journal entries count toward the same daily limit as +.
            delta = Math.min(action.entry.amount, goalCreditsLeft(g, todayKey()));
            if (!(delta > 0)) return g;
            nextLog = [...log, { ...action.entry, date: todayKey(), amount: delta }].slice(-500);
          } else {
            const e = log.find((x) => x.id === action.entryId);
            if (!e) return g;
            delta = -e.amount;
            nextLog = log.filter((x) => x.id !== action.entryId);
          }
          return { ...creditGoal(g, delta, todayKey()), log: nextLog };
        }),
      };
    }


    case 'SYNC_DAILY_TWIST': {
      if (state.prefs?.dailyTwists === false) {
        const quests = state.quests.map(untwisted);
        return quests.some((q, i) => q !== state.quests[i]) ? { ...state, quests } : state;
      }
      const quests = applyDailyTwists(state.quests, todayKey());
      return quests === state.quests ? state : { ...state, quests };
    }


    case 'SYNC_WILDCARD': {
      const today = todayKey();
      const thisWeek = weekKey();
      const withoutStale = state.quests.filter(
        (q) => (!q.wildcardDate || q.wildcardDate === today) && (!q.wildcardWeekKey || q.wildcardWeekKey === thisWeek),
      );
      const removedStale = withoutStale.length !== state.quests.length;

      if (!state.wildcardEnabled) {
        // The switch is for the Discover quest only (2026-12-08). It used to remove today's
        // challenges too, and since they're made once a day, switching back on didn't bring them back.
        const withoutDiscover = withoutStale.filter((q) => q.gen || (!q.wildcardDate && !q.wildcardWeekKey));
        const base = withoutDiscover.length !== state.quests.length ? { ...state, quests: withoutDiscover } : state;
        return syncGen(base, today);
      }

      let quests = withoutStale;
      let changed = removedStale;
      let discover = state.discover;
      if (!quests.some((q) => q.wildcardDate === today && !q.gen)) {
        // Today's Discover quest (2026-12-01): categories take turns and quests rarely repeat.
        const pick = pickDiscover(today, discover?.seen);
        quests = [...quests, discoverQuest(today, pick)];
        discover = { ...(discover ?? { seen: [] }), seen: rememberSeen(discover?.seen, pick.id) };
        changed = true;
      }
      // The weekly wild card made way for weekly challenges (2026-12-06); an old one this week stays.
      const base = changed ? { ...state, quests, discover } : state;
      // Today's challenges and this week's and month's (quest overhaul, 2026-12-06).
      return syncGen(base, today);
    }


    case 'SWAP_DISCOVER': {
      // Something else today: the next category's quest, once a day, only before it's done.
      const today = todayKey();
      if (!canSwapDiscover(state, today)) return state;
      const seen = state.discover?.seen ?? [];
      const current = state.quests.find((q) => q.wildcardDate === today && !q.gen);
      const pick = pickDiscover(today, seen, 1);
      if (!current || pick.id === current.discoverId) return state;
      const next = discoverQuest(today, pick);
      return {
        ...state,
        quests: state.quests.map((q) => (q.id === current.id ? { ...next, createdAt: q.createdAt } : q)),
        discover: { seen: rememberSeen(seen, pick.id), swapDay: today },
      };
    }


    case 'ANSWER_DISCOVER': {
      // A learning Discover quest: one question about the short lesson. Right = done (full XP the
      // first time, half after a wrong answer). Wrong = try again. Once proven, nothing changes.
      const quest = state.quests.find((q) => q.id === action.questId);
      const key = todayKey();
      if (!quest || quest.archived || quest.wildcardDate !== key || quest.gen) return state;
      const lesson = discoverById(quest.discoverId)?.learn;
      const log = state.dayLogs[key];
      if (!lesson || log?.verified?.[quest.id] || !Number.isInteger(action.choice) || action.choice < 0 || action.choice > 2) return state;
      const wrong = log?.quizWrong?.[quest.id] ?? 0;
      if (action.choice !== lesson.answer) {
        const base = log ?? recomputeDailyLog(state.quests, []);
        return { ...state, dayLogs: { ...state.dayLogs, [key]: { ...base, quizWrong: { ...(base.quizWrong ?? {}), [quest.id]: wrong + 1 } } } };
      }
      // Lock the XP before ticking, so a retry after a wrong answer earns half.
      const base = log ?? recomputeDailyLog(state.quests, []);
      const lockedXp = { ...(base.lockedXp ?? {}), [quest.id]: quizXp(quest.xp, wrong) };
      const ready = { ...state, dayLogs: { ...state.dayLogs, [key]: { ...base, lockedXp } } };
      return withQuestDone(ready, quest, true, { kind: 'quiz', at: now(), wrong });
    }


    case 'REROLL_GEN':
      return rerollGen(state, action.questId, todayKey());

    case 'SET_GEN_FAV':
      return setGenFav(state, action.fav, todayKey());

    case 'ANSWER_QUEST': {
      const quest = state.quests.find((q) => q.id === action.questId);
      if (!quest) return state;
      const next = answerQuest(state, quest, action.answers);
      return next === state ? state : creditLinkedGoals(next, quest);
    }

    case 'CLAIM_PERIOD':
      return claimPeriod(state, action.key, action.id, todayKey(), action.answer);

    case 'SET_WILDCARD_ENABLED': {
      return { ...state, wildcardEnabled: action.enabled };
    }


    case 'SET_MEASURE': {
      const quest = state.quests.find((q) => q.id === action.questId);
      // A challenge's goal is set by its difficulty: it can't be lowered by hand.
      if (!quest?.measure || quest.gen || action.measure.unit !== quest.measure.unit || !(action.measure.target > 0)) return state;
      const before = currentProgress(state, quest);
      const oldSize = quest.measure.size ?? 250;
      const newSize = action.measure.size ?? 250;
      const updated = { ...quest, measure: { ...action.measure } };
      // "Drink 2L of water" follows a new daily goal (e.g. 2.5L).
      if (quest.measure.unit === 'glasses' && /\d+([.,]\d+)?\s?L\b/.test(quest.title)) {
        const l = Math.round(((action.measure.size ?? 250) * action.measure.target) / 100) / 10;
        updated.title = quest.title.replace(/\d+([.,]\d+)?\s?L\b/, `${l}L`);
      } else if (quest.measure.unit !== 'glasses' && quest.measure.target !== action.measure.target) {
        // "Walk 10,000 steps" → "Walk 8,000 steps" (only when the old goal is written in the title).
        const t = quest.measure.target;
        const forms = [t.toLocaleString('en-US'), String(t), t.toLocaleString('de-DE')];
        const hit = forms.find((f) => new RegExp(`(^|\\D)${f.replace(/[.,]/g, '\\$&')}(?!\\d)`).test(quest.title));
        if (hit) {
          const nt = action.measure.target;
          const repl = hit.includes(',') ? nt.toLocaleString('en-US') : hit.includes('.') && t >= 1000 ? nt.toLocaleString('de-DE') : String(nt);
          updated.title = quest.title.replace(hit, repl);
        }
      }
      let next: AppState = { ...state, quests: state.quests.map((q) => (q.id === quest.id ? updated : q)) };
      // Same amount of water drunk, counted in the new glass size.
      const value = quest.measure.unit === 'glasses' && oldSize !== newSize ? Math.round((before * oldSize) / newSize) : before;
      next = withProgress(next, updated, value);
      return next;
    }


    case 'SET_PROGRESS': {
      const quest = state.quests.find((q) => q.id === action.questId);
      if (!quest?.measure) return state;
      // Steps come from the phone only (sensor or Health sync). By hand you can only lower them.
      if (quest.measure.unit === 'steps' && action.value > currentProgress(state, quest)) return state;
      return withProgress(state, quest, Math.max(0, Math.min(action.value, plausibleMax(quest.measure.unit, quest.frequency))));
    }


    case 'ADD_STEPS': {
      // Counted steps go to every active steps quest (daily and weekly).
      if (!(action.steps > 0)) return state;
      let next = state;
      for (const q of state.quests.filter((x) => x.measure?.unit === 'steps' && !x.archived)) {
        const total = currentProgress(next, q) + Math.round(action.steps);
        // A day's steps can't be more than a person can walk since midnight.
        next = withProgress(next, q, q.frequency === 'daily' ? Math.min(total, plausibleSteps(nowDate())) : total);
      }
      return next;
    }


    case 'SYNC_STEPS_TOTAL': {
      // Today's total from the phone's own step counter (Apple Health via a Shortcut, or a ?steps= link).
      // It already includes steps the app counted itself, so daily quests take the bigger number, and
      // weekly quests only get what's new, so nothing is counted twice.
      const total = Math.min(Math.round(action.steps), plausibleSteps(nowDate()));
      if (!(total > 0)) return state;
      const today = todayKey();
      const before = state.stepSync?.date === today ? state.stepSync.steps : 0;
      const stepQuests = state.quests.filter((x) => x.measure?.unit === 'steps' && !x.archived);
      const daily = stepQuests.find((q) => q.frequency === 'daily');
      const dailyBefore = daily ? currentProgress(state, daily) : before;
      const gained = Math.max(0, total - Math.max(dailyBefore, before));
      let next: AppState = { ...state, stepSync: { date: today, steps: Math.max(total, before), at: new Date().toISOString() } };
      for (const q of stepQuests) {
        if (q.frequency === 'daily') next = withProgress(next, q, Math.max(currentProgress(next, q), total));
        else if (gained > 0) next = withProgress(next, q, currentProgress(next, q) + gained);
      }
      return next;
    }


    case 'SET_STEPS_TOKEN':
      return state.stepsToken ? state : { ...state, stepsToken: action.token };


    case 'ADD_RUN': {
      if (!(action.km > 0)) return state;
      // Runs typed in by hand: at most 60 km a day (GPS runs are measured).
      if (action.source === 'manual' && (state.runs ?? []).filter((r) => r.date === todayKey() && r.source === 'manual').reduce((a, r) => a + r.km, 0) + action.km > 60) return state;
      const km = Math.round(action.km * 100) / 100;
      const run: RunRecord = { id: `run-${Date.now()}`, date: todayKey(), km, seconds: Math.max(0, Math.round(action.seconds)), source: action.source };
      let next: AppState = { ...state, runs: [...(state.runs ?? []), run] };
      // A run counts toward every active distance quest, daily and weekly.
      for (const q of next.quests.filter((x) => x.measure?.unit === 'km' && !x.archived)) {
        next = withProgress(next, q, currentProgress(next, q) + km);
      }
      return next;
    }


    case 'DELETE_RUN': {
      const run = (state.runs ?? []).find((r) => r.id === action.runId);
      if (!run) return state;
      let next: AppState = { ...state, runs: (state.runs ?? []).filter((r) => r.id !== action.runId) };
      if (run.date === todayKey() || run.date >= mondayKey()) {
        for (const q of next.quests.filter((x) => x.measure?.unit === 'km' && !x.archived)) {
          const applies = q.frequency === 'weekly' ? run.date >= mondayKey() : run.date === todayKey();
          if (applies) next = withProgress(next, q, Math.max(0, currentProgress(next, q) - run.km));
        }
      }
      return next;
    }


    case 'USE_QUEST_SWAP': {
      const quest = state.quests.find((q) => q.id === action.questId);
      const today = todayKey();
      const log = state.dayLogs[today];
      if (!quest || quest.frequency !== 'daily' || quest.gen || (state.questSwaps ?? 0) <= 0) return state;
      if (log?.completedQuestIds.includes(quest.id) || log?.swaps?.[quest.id]) return state;
      // A swap must be a genuinely different quest (2026-11-27), not the same goal with a new number.
      if (sameObjective(quest, action.replacement)) return state;
      const swaps = { ...(log?.swaps ?? {}), [quest.id]: action.replacement };
      return {
        ...state,
        questSwaps: (state.questSwaps ?? 0) - 1,
        dayLogs: { ...state.dayLogs, [today]: recomputeDailyLog(state.quests, log?.completedQuestIds ?? [], { ...log, swaps }) },
      };
    }


    case 'USE_SKIP_PASS': {
      const quest = state.quests.find((q) => q.id === action.questId);
      const today = todayKey();
      const log = state.dayLogs[today];
      if (!quest || quest.frequency !== 'daily' || quest.archived || quest.gen || (state.skipPasses ?? 0) <= 0) return state;
      if (log?.completedQuestIds.includes(quest.id)) return state;
      const skipped = [...(log?.skipped ?? []), quest.id];
      return {
        ...state,
        skipPasses: (state.skipPasses ?? 0) - 1,
        dayLogs: { ...state.dayLogs, [today]: recomputeDailyLog(state.quests, log?.completedQuestIds ?? [], { ...log, skipped }) },
      };
    }


    case 'TOGGLE_TASK_TOP': {
      const key = todayKey();
      const log = state.dayLogs[key];
      if (!log?.quickTasks) return state;
      const target = log.quickTasks.find((t) => t.id === action.taskId);
      if (!target) return state;
      // At most three top priorities: starring a fourth is ignored.
      if (!target.top && log.quickTasks.filter((t) => t.top && !t.done).length >= 3) return state;
      const quickTasks = log.quickTasks.map((t) => (t.id === action.taskId ? { ...t, top: !t.top } : t));
      return { ...state, dayLogs: { ...state.dayLogs, [key]: { ...log, quickTasks } } };
    }

    default:
      return undefined;
  }
}

/** A finished meditation / workout / study session also counts once today toward the matching
 * year goal ("Meditate 100 days", "Do sport 150 times"...), within the goal's daily limit. */
function creditLinkedGoals(state: AppState, quest: Quest): AppState {
  let next = state;
  const kinds = linkedGoalKinds(quest);
  for (const g of next.goals) {
    if (g.completedAt || !kinds.includes(g.kind ?? '')) continue;
    if (goalCreditsLeft(g, todayKey()) < 1) continue;
    next = { ...next, goals: next.goals.map((x) => (x.id === g.id ? creditGoal(x, 1, todayKey()) : x)) };
  }
  return next;
}
