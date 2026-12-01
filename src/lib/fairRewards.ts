/**
 * Fair progress rules (overhaul stage 1, 2026-11-30).
 *
 * Year and month goals used to take any amount on any day, so "Meditate 100 days" could be done in
 * one evening by tapping + a hundred times. Now each goal has a daily limit that fits what it
 * measures, and every amount added is remembered by day (goal.credits).
 */
import type { LongTermGoal, Quest } from './types';
import { verifyRuleFor } from './verify';

const DAY_UNITS = /^(days?|mornings?|evenings?|nights?|dienos|dienų|dienas)$/i;

/** Most a goal can grow in one day. */
export function goalDailyCap(g: Pick<LongTermGoal, 'unit' | 'target' | 'timeframe' | 'kind'>): number {
  const unit = g.unit.trim().toLowerCase();
  // "Meditate 100 days": a day is a day.
  if (DAY_UNITS.test(unit) || g.kind === 'meditation') return 1;
  // One book a day is already a lot; sessions: two a day (morning + evening training).
  if (g.kind === 'books' || /^books?$|^knyg/.test(unit)) return 1;
  if (g.kind === 'sport' || g.kind === 'skill' || g.kind === 'art' || /^(sessions?|workouts?|times?|lessons?|classes?)$/.test(unit)) return 2;
  // Anything else (km, pages, € saved...): a fair share of the goal per day.
  const share = g.timeframe === 'weekly' ? 0.5 : g.timeframe === 'monthly' ? 0.25 : 0.1;
  return Math.max(1, Math.ceil(g.target * share));
}

/** How much more can be added today. */
export function goalCreditsLeft(g: LongTermGoal, day: string): number {
  return Math.max(0, Math.min(goalDailyCap(g) - (g.credits?.[day] ?? 0), g.target - g.progress));
}

/** Adds (or removes) progress on a goal for `day`, remembering it in credits (last ~400 days). */
export function creditGoal(g: LongTermGoal, delta: number, day: string): LongTermGoal {
  const progress = Math.max(0, Math.min(g.target, Math.round((g.progress + delta) * 10) / 10));
  const applied = progress - g.progress;
  if (applied === 0) return g;
  const credits = { ...(g.credits ?? {}), [day]: Math.round(((g.credits?.[day] ?? 0) + applied) * 10) / 10 };
  const keys = Object.keys(credits).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete credits[k];
  return { ...g, progress, credits, completedAt: progress >= g.target ? g.completedAt ?? new Date().toISOString() : undefined };
}

/** Year-goal kinds a finished session counts toward (a meditation check-in → "Meditate 100 days"). */
export function linkedGoalKinds(q: Pick<Quest, 'title' | 'description' | 'promptForNote' | 'noteList' | 'measure' | 'verify'>): string[] {
  const rule = verifyRuleFor(q);
  if (rule.kind !== 'session') return [];
  const text = `${q.title} ${q.description ?? ''}`.toLowerCase();
  if (/meditat|breath|mindful/.test(text)) return ['meditation'];
  if (/work ?out|exercise|gym|train|yoga|sport|run|swim|move your body|cardio/.test(text)) return ['sport'];
  if (/skill|code|coding|course|study|learn|practi[cs]e/.test(text)) return ['skill'];
  if (/draw|paint|art|design|instrument|music/.test(text)) return ['art'];
  return [];
}

/**
 * Most steps a person can have walked today by `at`: a brisk 150 steps a minute since 5:00 isn't
 * realistic all day, so this is generous: 130 a minute since midnight, never more than 90,000.
 */
export function plausibleSteps(at: Date): number {
  const minutes = at.getHours() * 60 + at.getMinutes() + 1;
  return Math.min(90_000, Math.max(3000, minutes * 130));
}
