/**
 * Task verification (overhaul stage 1, 2026-11-30).
 *
 * Every quest gets a proof rule that fits what it asks for:
 * - steps:  real steps only (phone motion sensor or Apple Health sync). No typing a number in.
 * - timer:  meditation, reading, workouts, study... a timer has to actually run for the time.
 * - photo:  tidying, cleaning, organising, cooking: a fresh photo of the result.
 * - note:   written quests (journal, gratitude): the writing is the proof (questRules.ts).
 * - count:  other number quests (water, km): you log the amount, with sensible daily limits.
 * - evening: "No junk food"-type quests: you can only know you did it at the end of the day,
 *           so they can be checked from 18:00.
 * - check:  everything else that can't be measured (call a friend...). An honest check-in.
 *
 * Quests that need proof (steps, timer, photo) earn no XP when ticked without it. They still count
 * for your streak and the day, so nobody is forced, but XP is only for proven work.
 */
import type { AppState, Quest, QuestVerify } from './types';
import { now } from './clock';
import { todayKey, weekKey } from './date';

export type VerifyKind = 'steps' | 'timer' | 'photo' | 'note' | 'count' | 'evening' | 'check';

export interface VerifyRule {
  kind: VerifyKind;
  /** Timer: minutes that must pass. */
  minutes?: number;
  /** Short label for the chip on the card. */
  chip: string;
  /** One line: how to complete it. */
  how: string;
}

/** Kinds where XP needs proof. */
export const PROOF_KINDS: ReadonlySet<VerifyKind> = new Set(['steps', 'timer', 'photo']);

/** Hour from which "evening" quests can be checked. */
export const EVENING_HOUR = 18;

const RE = {
  meditate: /meditat|breath|mindful|silence|body scan/,
  read: /\bread|pages?\b|book|chapter|article/,
  workout: /work ?out|exercise|gym|train(ing)?\b|yoga|stretch|mobility|move your body|sport|cardio|push-?ups?|pull-?ups?|squats?|plank|hiit|swim|dance|jog|\brun\b|cycl|bike|walk(?! \d)/,
  study: /study|course|lesson|learn|practi[cs]e|deep work|focus|code|coding|instrument|language|draw|design|write a|side project|skill/,
  photo: /tidy|clean|declutter|organi[sz]e|laundry|dishes|make (your|the) bed|desk|wardrobe|closet|vacuum|hoover|meal prep|cook/,
  evening: /^(no|avoid|skip|zero|stay off|don'?t|without)\b|no (junk|sugar|alcohol|soda|social|phone|scroll)|screen ?time under/,
};

/** Minutes written in a title: "10 minutes", "20 min", "1 hour", "1.5h". */
export function minutesIn(text: string): number | null {
  const h = text.match(/(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hours?)\b/);
  if (h) return Math.round(parseFloat(h[1].replace(',', '.')) * 60);
  const m = text.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  return m ? parseInt(m[1], 10) : null;
}

const clampMin = (n: number) => Math.max(5, Math.min(120, Math.round(n)));

function timerMinutes(text: string, kind: 'meditate' | 'read' | 'workout' | 'study'): number {
  const written = minutesIn(text);
  if (written) return clampMin(written);
  const pages = text.match(/(\d+)\s*pages?/);
  // About a minute a page, but a timer for 50 pages would be too much: reading 50 pages is still ~45 min.
  if (kind === 'read' && pages) return clampMin(Math.min(45, parseInt(pages[1], 10)));
  return { meditate: 10, read: 15, workout: 20, study: 20 }[kind];
}

/** The proof rule for a quest (its own setting first, else worked out from what it asks). */
export function verifyRuleFor(q: Pick<Quest, 'title' | 'description' | 'promptForNote' | 'noteList' | 'measure' | 'verify'>): VerifyRule {
  if (q.measure?.unit === 'steps') return { kind: 'steps', chip: 'Real steps', how: 'Counted by your phone. Steps can’t be typed in.' };
  if (q.promptForNote || q.noteList) return { kind: 'note', chip: 'Write', how: 'Write it in the card, then tap Mark done.' };
  if (q.measure) return { kind: 'count', chip: 'Log it', how: 'Log the amount as you go. It completes at the goal.' };
  const text = `${q.title} ${q.description ?? ''}`.toLowerCase();
  const own = q.verify;
  if (own === 'photo') return photoRule();
  if (own === 'timer') {
    const k = RE.meditate.test(text) ? 'meditate' : RE.read.test(text) ? 'read' : RE.workout.test(text) ? 'workout' : 'study';
    return timerRule(timerMinutes(text, k), k);
  }
  if (own === 'check') {
    // A quest that needs proof can't be switched to a plain check-in (that would skip the proof).
    const auto = verifyRuleFor({ ...q, verify: undefined });
    if (PROOF_KINDS.has(auto.kind)) return auto;
    return { kind: 'check', chip: 'Check-in', how: 'Tap when you’ve done it. Be honest with yourself.' };
  }
  if (RE.evening.test(q.title.toLowerCase())) return { kind: 'evening', chip: `From ${EVENING_HOUR}:00`, how: `You’ll know you did it at the end of the day. Check it from ${EVENING_HOUR}:00.` };
  if (RE.photo.test(text)) return photoRule();
  if (RE.meditate.test(text)) return timerRule(timerMinutes(text, 'meditate'), 'meditate');
  if (RE.read.test(text)) return timerRule(timerMinutes(text, 'read'), 'read');
  if (RE.workout.test(text)) return timerRule(timerMinutes(text, 'workout'), 'workout');
  if (RE.study.test(text)) return timerRule(timerMinutes(text, 'study'), 'study');
  return { kind: 'check', chip: 'Check-in', how: 'Tap when you’ve done it. Be honest with yourself.' };
}

function photoRule(): VerifyRule {
  return { kind: 'photo', chip: 'Photo proof', how: 'Take a photo of the result. It stays on your phone.' };
}

function timerRule(minutes: number, k: 'meditate' | 'read' | 'workout' | 'study'): VerifyRule {
  const what = { meditate: 'Start the timer and meditate', read: 'Start the timer and read', workout: 'Start the timer when you start training', study: 'Start the timer and focus' }[k];
  return { kind: 'timer', minutes, chip: `${minutes} min timer`, how: `${what}. It counts when ${minutes} minutes have passed.` };
}

/** True when ticking this quest without proof should earn no XP. */
export function needsProof(q: Parameters<typeof verifyRuleFor>[0]): boolean {
  return PROOF_KINDS.has(verifyRuleFor(q).kind);
}

/** The quest as it is today: a Quest Swap shows (and is proven as) the replacement. */
export function effectiveQuest(state: AppState, q: Quest, dayKey: string): Quest {
  const swap = q.frequency === 'daily' ? state.dayLogs[dayKey]?.swaps?.[q.id] : undefined;
  return swap ? { ...q, ...swap, promptForNote: false, measure: undefined, noteList: undefined, noteMinWords: undefined, details: undefined, verify: undefined } : q;
}

// ---------- Timers ----------

/** Minutes done on a quest timer so far. */
export function timerElapsedMs(t: NonNullable<AppState['questTimer']>, at = now()): number {
  return t.doneMs + (t.runningSince ? Math.max(0, at - t.runningSince) : 0);
}

export function timerFinished(t: NonNullable<AppState['questTimer']> | undefined, at = now()): boolean {
  return !!t && timerElapsedMs(t, at) >= t.minutes * 60_000 - 1000;
}

// ---------- Photos ----------

/** A photo older than this (by its file date) doesn't count as "just taken". */
export const PHOTO_MAX_AGE_MS = 3 * 60 * 60_000;
/** Two photos whose fingerprints differ by this many bits or fewer are the same picture. */
export const SAME_PHOTO_BITS = 6;
/** How many past photo fingerprints are kept to stop re-using a photo. */
export const PHOTO_HISTORY = 120;

/** Bits that differ between two 64-bit fingerprints (16 hex chars). */
export function hammingHex(a: string, b: string): number {
  if (a.length !== b.length) return 64;
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      n += x & 1;
      x >>= 1;
    }
  }
  return n;
}

/** True when this fingerprint matches a photo already used as proof. */
export function photoUsedBefore(hash: string, history: string[] | undefined): boolean {
  return (history ?? []).some((h) => hammingHex(h, hash) <= SAME_PHOTO_BITS);
}

/**
 * Tapping a quest card: quests with real proof (timer, photo) or an evening check open the proof
 * sheet instead of ticking at once. A ticked quest with proof also opens it (to show it's proven);
 * ticked without proof, a tap unticks as before.
 */
export function opensProofSheet(state: AppState, q: Quest, isDone: boolean): boolean {
  const key = q.frequency === 'daily' ? todayKey() : weekKey();
  const rule = verifyRuleFor(effectiveQuest(state, q, key));
  const log = q.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
  if (isDone) return !!log?.verified?.[q.id];
  return rule.kind === 'timer' || rule.kind === 'photo' || (rule.kind === 'evening' && new Date(now()).getHours() < EVENING_HOUR);
}

export type { QuestVerify };
