/** Reducer slice: Achievements, coins, daily box, check-in, rewards shop, seasons and streak shields. Returns undefined for actions it doesn't handle. */
import type { AppState, CustomReward, Redemption } from '../../lib/types';
import { claimCheckIn } from '../../lib/checkIn';
import { SEASON_TIERS, claimedTiers, seasonKey, seasonPoints } from '../../lib/seasons';
import { addDaysToKey, todayKey, weekKey } from '../../lib/date';
import { WEEKLY_PRIZES, prizesOf } from '../../lib/weekly';
import {  boxPool } from '../../data/avatar';
import { MAX_SHIELDS, SHIELD_PRICE, computeDerivedStats, dayCountsForStreak, graceDays } from '../../lib/stats';
import type { Action } from '../actions';
import { answerDaily5, daily5Coins, startDaily5, toggleFocus } from '../../lib/daily5';
import { collectAuto, collectMilestone } from '../../lib/quizRewards';
import { activateBoost, grantBoost } from '../../lib/boosts';
import { CARD_COINS, CURIO_COINS, cardFor, curioFor, trimDays } from '../../lib/curios';
import { activeEvent, calendarDay, eventKey } from '../../lib/events';
import { boxParts, owns, worldOf } from '../../world/catalog';
import { BOX_SHIELD_CAP } from '../../lib/dailyBox';
import { MAX_PLACED, freeSpot, layoutOf } from '../../world/room/layout';
import {  ownership, recomputeDailyLog, doneByHand } from '../state';

export function rewardsSlice(state: AppState, action: Action): AppState | undefined {
  switch (action.type) {
    case 'UNLOCK_ACHIEVEMENTS': {
      const now = new Date().toISOString();
      const existingIds = new Set(state.unlockedAchievements.map((a) => a.id));
      const newOnes = action.ids.filter((id) => !existingIds.has(id)).map((id) => ({ id, unlockedAt: now }));
      if (newOnes.length === 0) return state;
      return { ...state, unlockedAchievements: [...state.unlockedAchievements, ...newOnes] };
    }


    case 'CLAIM_EVENT_DAY': {
      // One door a day, only today's, only while the event runs, and only after a quest that really
      // counted today (so it's a reward for showing up, not a free button). Changing the date can't
      // open other doors: the day comes from the trusted clock.
      const ev = activeEvent();
      const day = ev ? calendarDay(ev) : 0;
      if (!ev || !day || doneByHand(state.dayLogs[todayKey()]) === 0) return state;
      const key = eventKey(ev);
      const opened = state.events?.[key] ?? [];
      if (opened.includes(day)) return state;
      const r = ev.calendar![day - 1];
      let next: AppState = { ...state, events: { ...(state.events ?? {}), [key]: [...opened, day] } };
      if (r.coins) next = { ...next, bonusShards: (next.bonusShards ?? 0) + r.coins };
      if (r.chest) next = { ...next, bonusChests: (next.bonusChests ?? 0) + 1 };
      if (r.boost) next = grantBoost(next, r.boost);
      if (r.item) {
        const world = worldOf(next);
        if (owns(world, r.item)) next = { ...next, bonusShards: (next.bonusShards ?? 0) + 100 };
        else {
          // It's yours for good, and it goes straight into the room (you can move it or put it away).
          const layout = layoutOf(world);
          const placed = layout.length < MAX_PLACED ? [...layout, { uid: `ev-${key}-${day}`, id: r.item, ...freeSpot(world, layout, r.item) }] : layout;
          next = { ...next, world: { ...world, paid: { ...world.paid, [r.item]: 0 }, layout: placed } };
        }
      }
      return next;
    }


    case 'ACTIVATE_BOOST': {
      return activateBoost(state, action.kind);
    }

    case 'CLAIM_WEEKLY_PRIZE': {
      // Once per finished week, only for a podium place, amount from our own table (task 7).
      const prize = WEEKLY_PRIZES[action.place];
      const paid = prizesOf(state);
      if (!prize || !/^\d{4}-W\d{2}$/.test(action.week) || action.week >= weekKey() || action.week in paid) return state;
      const next = { ...state, bonusXp: (state.bonusXp ?? 0) + prize.xp, weeklyPrizes: { ...paid, [action.week]: action.place } };
      return prize.boost ? grantBoost(next, prize.boost) : next;
    }

    case 'GIFT_COINS': {
      if ((state.gifts ?? []).includes(action.id)) return state;
      const chests = Math.max(0, Math.min(10, Math.floor(action.chests ?? 0)));
      return {
        ...state,
        bonusShards: (state.bonusShards ?? 0) + action.amount,
        ...(chests ? { bonusChests: (state.bonusChests ?? 0) + chests } : {}),
        gifts: [...(state.gifts ?? []), action.id],
      };
    }

    case 'FIND_CURIO': {
      // One a day, today's only (trusted day key), so it can't be farmed.
      const day = todayKey();
      if (state.curios?.found?.[day]) return state;
      const found = trimDays({ ...(state.curios?.found ?? {}), [day]: curioFor(day).curio.id });
      return { ...state, curios: { found }, bonusShards: (state.bonusShards ?? 0) + CURIO_COINS };
    }

    case 'READ_KNOWLEDGE': {
      const day = todayKey();
      if (state.knowledge?.read?.[day]) return state;
      const read = trimDays({ ...(state.knowledge?.read ?? {}), [day]: cardFor(day).id });
      return { ...state, knowledge: { read }, bonusShards: (state.bonusShards ?? 0) + CARD_COINS };
    }

    case 'START_DAILY5': {
      // Lessons read: the quiz starts and the lessons stay hidden until it's done.
      const quiz = startDaily5(state.quiz, todayKey(), state.createdAt ?? '');
      return quiz === state.quiz || !quiz ? state : { ...state, quiz };
    }

    case 'ANSWER_DAILY5': {
      // Five questions a day; coins once the fifth is answered (a few per right answer + a bonus).
      const day = todayKey();
      const quiz = answerDaily5(state.quiz, day, action.id, action.choice, action.sure, state.createdAt ?? '');
      if (quiz === state.quiz || !quiz) return state;
      const was = daily5Coins(state.quiz?.days[day]);
      const now = daily5Coins(quiz.days[day]);
      const paid = { ...state, quiz, bonusShards: (state.bonusShards ?? 0) + Math.max(0, now - was) };
      // Streak milestones of 3, 7 and 14 days pay out by themselves (lib/quizRewards.ts).
      return collectAuto(paid, day);
    }

    case 'TOGGLE_DAILY5_TOPIC':
      // Favourite topics (2026-12-16): new questions come from them first. Today's set stays once started.
      return { ...state, quiz: toggleFocus(state.quiz, action.topic) };

    case 'CLAIM_QUIZ_MILESTONE':
      // Rare ones (30, 60, 100 days). The screen checks the server's count first when signed in.
      return collectMilestone(state, todayKey(), action.days);

    case 'QUIZ_SERVER': {
      // What the server counted (functions/quiz.js). Numbers only, kept sane.
      if (!state.quiz) return state;
      const n = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(3650, Math.round(v))) : 0);
      return { ...state, quiz: { ...state.quiz, server: { streak: n(action.streak), best: n(action.best), at: Date.now() } } };
    }

    case 'OPEN_DAILY_BOX': {
      const today = todayKey();
      const log = state.dayLogs[today];
      if (state.dailyBox?.lastOpened === today || !log || doneByHand(log) === 0) return state;
      let next: AppState = { ...state, dailyBox: { lastOpened: today, lastReward: action.reward } };
      const r = action.reward;
      switch (r.kind) {
        case 'shards':
          next = { ...next, bonusShards: (next.bonusShards ?? 0) + Math.max(0, Math.min(500, r.amount)) };
          break;
        case 'xpBoost': {
          const boost = Math.max(log.xpBoost ?? 1, Math.min(2, r.multiplier));
          next = { ...next, dayLogs: { ...next.dayLogs, [today]: recomputeDailyLog(next.quests, log.completedQuestIds, { ...log, xpBoost: boost }) } };
          break;
        }
        case 'swap':
          next = { ...next, questSwaps: (next.questSwaps ?? 0) + 1 };
          break;
        case 'shield':
          // a full belt gets a swap instead (rollBox does the same, this keeps it honest)
          if ((next.streakShields ?? 0) >= BOX_SHIELD_CAP) next = { ...next, questSwaps: (next.questSwaps ?? 0) + 1, dailyBox: { lastOpened: today, lastReward: { kind: 'swap' } } };
          else next = { ...next, streakShields: (next.streakShields ?? 0) + 1 };
          break;
        case 'part': {
          const world = worldOf(state);
          const part = boxParts(world).find((p) => p.id === r.partId);
          if (!part) return state;
          // paid 0: it's yours, and selling or refunds never pay out coins you didn't spend
          next = { ...next, world: { ...world, paid: { ...world.paid, [part.id]: 0 } } };
          break;
        }
        case 'skip':
          next = { ...next, skipPasses: (next.skipPasses ?? 0) + 1 };
          break;
        case 'chest':
          next = { ...next, bonusChests: (next.bonusChests ?? 0) + 1 };
          break;
        case 'cosmetic': {
          const stats = computeDerivedStats(state);
          if (!boxPool(ownership(state, stats)).some((i) => i.id === r.itemId)) return state;
          next = { ...next, wonCosmeticIds: [...(next.wonCosmeticIds ?? []), r.itemId] };
          break;
        }
      }
      return next;
    }


    case 'CLAIM_CHECK_IN': {
      const claim = claimCheckIn(state, todayKey());
      if (!claim) return state;
      let next: AppState = { ...state, checkIn: claim.record };
      const r = claim.reward;
      if (r.kind === 'shards') next = { ...next, bonusShards: (next.bonusShards ?? 0) + r.amount };
      if (r.kind === 'swap') next = { ...next, questSwaps: (next.questSwaps ?? 0) + 1 };
      if (r.kind === 'shield') next = { ...next, streakShields: (next.streakShields ?? 0) + 1 };
      if (r.kind === 'chest') next = { ...next, bonusChests: (next.bonusChests ?? 0) + 1 };
      if (claim.perfectBonus) next = { ...next, bonusShards: (next.bonusShards ?? 0) + claim.perfectBonus };
      return next;
    }


    case 'UPSERT_REWARD': {
      const r = action.reward;
      const cost = Math.round(r.cost);
      if (!r.title.trim() || !(cost > 0)) return state;
      const list = state.rewards ?? [];
      const id = r.id ?? `rw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: CustomReward = { id, title: r.title.trim().slice(0, 60), icon: r.icon || '🎁', cost: Math.min(100000, cost) };
      return { ...state, rewards: list.some((x) => x.id === id) ? list.map((x) => (x.id === id ? item : x)) : [...list, item] };
    }


    case 'DELETE_REWARD':
      return { ...state, rewards: (state.rewards ?? []).filter((x) => x.id !== action.rewardId) };


    case 'REDEEM_REWARD': {
      const r = (state.rewards ?? []).find((x) => x.id === action.rewardId);
      if (!r) return state;
      // Only if there are enough coins.
      if (computeDerivedStats(state).availableShards < r.cost) return state;
      const red: Redemption = { id: `rd-${Date.now()}`, rewardId: r.id, title: r.title, icon: r.icon, cost: r.cost, at: new Date().toISOString() };
      return { ...state, redemptions: [...(state.redemptions ?? []), red].slice(-500) };
    }


    case 'CLAIM_SEASON_TIER': {
      const key = seasonKey();
      const tier = SEASON_TIERS[action.tier];
      const claimed = claimedTiers(state, key);
      if (!tier || claimed.includes(action.tier) || seasonPoints(state, key) < tier.points) return state;
      return {
        ...state,
        bonusShards: (state.bonusShards ?? 0) + tier.reward.coins,
        bonusChests: (state.bonusChests ?? 0) + (tier.reward.chest ? 1 : 0),
        seasonClaims: { ...(state.seasonClaims ?? {}), [key]: [...claimed, action.tier] },
      };
    }


    case 'BUY_STREAK_SHIELD': {
      if ((state.streakShields ?? 0) >= MAX_SHIELDS) return state;
      if (computeDerivedStats(state).availableShards < SHIELD_PRICE) return state;
      return { ...state, streakShields: (state.streakShields ?? 0) + 1, shieldCoinsSpent: (state.shieldCoinsSpent ?? 0) + SHIELD_PRICE };
    }


    case 'CHECK_STREAK_SHIELDS': {
      let shields = state.streakShields ?? 0;
      if (shields <= 0) return state;
      const shielded = new Set(state.shieldedDates ?? []);
      // A rest day (one missed day in any 7) already keeps the streak: don't spend a shield on it.
      const rest = graceDays(state.dayLogs, shielded);
      const good = (k: string) => shielded.has(k) || rest.has(k) || dayCountsForStreak(state.dayLogs[k]);
      // Walk back over missed days (yesterday first), as far as the shields go.
      const missed: string[] = [];
      let cursor = addDaysToKey(todayKey(), -1);
      while (!good(cursor) && missed.length < shields && missed.length < 7) {
        missed.push(cursor);
        cursor = addDaysToKey(cursor, -1);
      }
      // Only spend shields if there's a streak behind the gap to protect.
      if (missed.length === 0 || !good(cursor)) return state;
      shields -= missed.length;
      return { ...state, streakShields: shields, shieldedDates: [...(state.shieldedDates ?? []), ...missed] };
    }

    default:
      return undefined;
  }
}
