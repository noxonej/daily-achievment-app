/**
 * Task verification (overhaul stage 1, 2026-11-30).
 *
 * Every quest gets a proof rule that fits what it asks for:
 * - steps:  real steps only (phone motion sensor or Apple Health sync). No typing a number in.
 * - session: meditation, reading, workouts, study... An app can't see you train, so these end with a
 *           quick "how did it go?" check-in (easy / good / tough). A timer is there if you want one,
 *           but it's never required. (2026-12-01: was a required timer, which felt wrong for training.)
 * - photo:  tidying, cleaning, organising, cooking: a fresh photo of the result.
 * - note:   written quests (journal, gratitude): the writing is the proof (questRules.ts).
 * - count:  other number quests (water, km): you log the amount, with sensible daily limits.
 * - evening: "No junk food"-type quests: you can only know you did it at the end of the day,
 *           so they can be checked from 18:00.
 * - check:  everything else that can't be measured (call a friend...). An honest check-in.
 * - quiz:   learning Discover quests (2026-12-01): a short lesson, then one question about it.
 *
 * Quests that need proof (steps, photo) earn no XP when ticked without it. They still count
 * for your streak and the day, so nobody is forced, but XP is only for proven work.
 */
import type { AppState, Quest, QuestVerify } from './types';
import { now } from './clock';
import { todayKey, weekKey } from './date';
import { discoverById } from '../data/discover';
import { poolQuest } from '../data/questPool';
import { L, Lf } from './lang';

export type VerifyKind = 'steps' | 'session' | 'photo' | 'note' | 'count' | 'evening' | 'check' | 'quiz' | 'answer';

export interface VerifyRule {
  kind: VerifyKind;
  /** Session: a sensible length, used for the optional timer. */
  minutes?: number;
  /** Short label for the chip on the card. */
  chip: string;
  /** One line: how to complete it. */
  how: string;
  /** Evening checks: the hour they open (default EVENING_HOUR). */
  hour?: number;
  /** Photo: what the picture should show (generated challenges). */
  see?: string;
}

/** Kinds where XP needs proof. */
/** 'answer' (2026-12-06): generated challenges with short questions written for them. */
export const PROOF_KINDS: ReadonlySet<VerifyKind> = new Set(['steps', 'photo', 'quiz', 'answer']);

/** How a session went (the check-in for training, reading, study, meditation). */
export type SessionFeel = 'easy' | 'good' | 'tough';
export const SESSION_FEELS: Array<{ id: SessionFeel; label: string; icon: string }> = [
  { id: 'easy', label: 'Easy', icon: '😌' },
  { id: 'good', label: 'Good', icon: '💪' },
  { id: 'tough', label: 'Tough', icon: '🔥' },
];

/** Hour from which "evening" quests can be checked. */
export const EVENING_HOUR = 18;

const RE = {
  meditate: /meditat|breath|mindful|silence|body scan/,
  read: /\bread|pages?\b|book|chapter|article/,
  workout: /work ?out|exercise|gym|train(ing)?\b|yoga|stretch|mobility|move your body|sport|cardio|push-?ups?|pull-?ups?|squats?|plank|hiit|swim|dance|jog|\brun\b|cycl|bike|walk(?! \d)/,
  study: /study|course|lesson|learn|practi[cs]e|deep work|focus|code|coding|instrument|language|draw|design|write a|side project|skill/,
  photo: /tidy|clean|declutter|organi[sz]e|laundry|dishes|make (your|the) bed|desk|wardrobe|closet|vacuum|hoover|meal prep|cook/,
  evening: /^(no|avoid|skip|zero|stay off|don'?t|without)\b|no (junk|sugar|alcohol|soda|social|phone|scroll)|screen ?time under/,
  /**
   * "No ..." quests that end early in the day ("No phone until after breakfast", "No games until the work
   * is done") are done once that moment passes, not at night. They are honest check-ins instead (2026-12-17:
   * the breakfast quest showed "From 18:00").
   */
  endsEarly: /\b(until|till|before (school|work|lunch|noon|breakfast|class))\b|breakfast|morning|\bwake/,
};

/** Parse durations once for the optional timer and the picker. */
export function minutesIn(text: string): number | null {
  const h = text.match(/(\d+(?:[.,]\d+)?)[\s-]*(?:hours?|hrs?|h)(?=\b|\d)(?:\s*(\d{1,2})[\s-]*(?:minutes?|mins?|m)\b)?/i);
  if (h) return Math.round(parseFloat(h[1].replace(',', '.')) * 60) + Number(h[2] ?? 0);
  const m = text.match(/(?:(\d+)\s*[×x]\s*)?(\d+)[\s-]*(?:minutes?|mins?)\b/i);
  if (m) return Number(m[1] ?? 1) * Number(m[2]);
  // Keep compact timers like "read 15m". Treat "500 m" and long track distances
  // like "500m" as metres, even if they precede a duration in the same title.
  const short = text.match(/\b(\d+)m\b/i);
  return short && Number(short[1]) < 100 ? Number(short[1]) : null;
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
export function verifyRuleFor(q: Pick<Quest, 'title' | 'description' | 'promptForNote' | 'noteList' | 'measure' | 'verify'> & { discoverId?: string; gen?: Quest['gen'] }): VerifyRule {
  const gen = genRule(q);
  if (gen) return gen;
  if (discoverById(q.discoverId)?.learn) return { kind: 'quiz', chip: L('Quick question', 'Greitas klausimas'), how: L('Read three short points, then they hide and you answer one question from memory. Right first time = full XP.', 'Perskaityk tris trumpus punktus, tada jie pasislėps ir atsakysi į klausimą iš atminties. Teisingai iš pirmo karto = visas XP.') };
  if (q.measure?.unit === 'steps') return { kind: 'steps', chip: L('Real steps', 'Tikri žingsniai'), how: L('Counted by your phone. Steps can’t be typed in.', 'Skaičiuoja telefonas. Žingsnių įvesti negalima.') };
  if (q.promptForNote || q.noteList) return { kind: 'note', chip: L('Write', 'Rašyk'), how: L('Write it in the card, then tap Mark done.', 'Parašyk kortelėje ir paspausk „Atlikta“.') };
  if (q.measure) return { kind: 'count', chip: L('Log it', 'Žymėk'), how: L('Log the amount as you go. It completes at the goal.', 'Žymėk, kiek padarei. Užduotis baigiasi pasiekus tikslą.') };
  const text = `${q.title} ${q.description ?? ''}`.toLowerCase();
  const own = q.verify;
  if (own === 'photo') return photoRule();
  // 'timer' is the old name of a session quest (kept so saved quests still work).
  if (own === 'timer') {
    const k = RE.meditate.test(text) ? 'meditate' : RE.read.test(text) ? 'read' : RE.workout.test(text) ? 'workout' : 'study';
    return sessionRule(timerMinutes(text, k), k);
  }
  if (own === 'check') {
    // A quest that needs proof can't be switched to a plain check-in (that would skip the proof).
    const auto = verifyRuleFor({ ...q, verify: undefined });
    if (PROOF_KINDS.has(auto.kind)) return auto;
    return { kind: 'check', chip: L('Check-in', 'Pasitikrink'), how: L('Tap when you’ve done it. Be honest with yourself.', 'Pažymėk, kai padarysi. Būk sąžiningas su savimi.') };
  }
  const title = q.title.toLowerCase();
  // "Take a 10-minute walk, no phone": the "no phone" is how you do the walk, so it's still a walk.
  const activity = RE.meditate.test(title) || RE.read.test(title) || RE.workout.test(title);
  if (RE.evening.test(title) && !RE.endsEarly.test(title) && !activity) return { kind: 'evening', chip: Lf(`From ${EVENING_HOUR}:00`, `Nuo ${EVENING_HOUR}:00`, 'From {0}:00', [EVENING_HOUR]), how: Lf(`You’ll know you did it at the end of the day. Check it from ${EVENING_HOUR}:00.`, `Tai paaiškės tik vakare. Pažymėti galėsi nuo ${EVENING_HOUR}:00.`, 'You’ll know you did it at the end of the day. Check it from {0}:00.', [EVENING_HOUR]) };
  if (RE.photo.test(text)) return photoRule();
  if (RE.meditate.test(text)) return sessionRule(timerMinutes(text, 'meditate'), 'meditate');
  if (RE.read.test(text)) return sessionRule(timerMinutes(text, 'read'), 'read');
  if (RE.workout.test(text)) return sessionRule(timerMinutes(text, 'workout'), 'workout');
  if (RE.study.test(text)) return sessionRule(timerMinutes(text, 'study'), 'study');
  return { kind: 'check', chip: L('Check-in', 'Pasitikrink'), how: L('Tap when you’ve done it. Be honest with yourself.', 'Pažymėk, kai padarysi. Būk sąžiningas su savimi.') };
}

/** Generated challenges say how they're proven (data/questPool.ts), so nothing is guessed from words. */
function genRule(q: { gen?: Quest['gen']; measure?: Quest['measure'] }): VerifyRule | null {
  const pq = poolQuest(q.gen?.id);
  if (!pq || !q.gen) return null;
  const n = pq.n?.[q.gen.tier];
  const lt = q.gen.lang === 'lt';
  const p = pq.proof;
  switch (p.k) {
    case 'count':
      if (p.unit === 'steps') return { kind: 'steps', chip: L('Real steps', 'Tikri žingsniai'), how: L('Counted by your phone. Steps can’t be typed in.', 'Skaičiuoja telefonas. Žingsnių įvesti negalima.') };
      return { kind: 'count', chip: L('Log it', 'Žymėk'), how: L('Log the amount as you go. It completes at the goal.', 'Žymėk, kiek padarei. Užduotis baigiasi pasiekus tikslą.') };
    case 'timer': {
      // Pool amounts can be seconds or rounds. The other timed challenges
      // give whole minutes, sometimes as a fixed number in the English title.
      const minutes = pq.fam === 'wall-sit' && n ? n / 60
        : pq.fam === 'pomodoro' && n ? n * (25 + 5)
        : n ?? minutesIn(pq.title[0]) ?? 10;
      return { kind: 'session', minutes, chip: L('How did it go?', 'Kaip sekėsi?'), how: Lf(`About ${minutes} minutes. When you're done, tap how it went. A timer is there if you want one.`, `Apie ${minutes} min. Baigęs pažymėk, kaip sekėsi. Laikmatis yra, bet nebūtinas.`, 'About {0} minutes. When you\'re done, tap how it went. A timer is there if you want one.', [minutes]) };
    }
    case 'photo':
      return { ...photoRule(), see: lt ? p.see[1] : L(p.see[0], p.see[1]) };
    case 'answer':
      return { kind: 'answer', chip: L('Answer', 'Atsakyk'), how: p.asks.length > 1 ? L("When you're done, answer a few short questions. That's your proof.", 'Baigęs trumpai atsakyk į klausimus. Tai ir yra įrodymas.') : L("When you're done, answer one short question. That's your proof.", 'Baigęs trumpai atsakyk į klausimą. Tai ir yra įrodymas.') };
    case 'evening':
      return { kind: 'evening', hour: p.from, chip: Lf(`From ${p.from}:00`, `Nuo ${p.from}:00`, 'From {0}:00', [p.from]), how: Lf(`You'll know at the end of the day. Check it from ${p.from}:00.`, `Tai paaiškės tik vakare. Pažymėti galėsi nuo ${p.from}:00.`, 'You\'ll know at the end of the day. Check it from {0}:00.', [p.from]) };
    case 'check':
      return { kind: 'check', chip: L('Check-in', 'Pasitikrink'), how: L('Tap when you’ve done it. Be honest with yourself.', 'Pažymėk, kai padarysi. Būk sąžiningas su savimi.') };
  }
}

/** The hour an evening check opens. */
export function eveningHour(rule: VerifyRule): number {
  return rule.hour ?? EVENING_HOUR;
}

function photoRule(): VerifyRule {
  return { kind: 'photo', chip: L('Photo proof', 'Nuotrauka'), how: L('Take a photo of the result.', 'Nufotografuok rezultatą.') };
}

function sessionRule(minutes: number, k: 'meditate' | 'read' | 'workout' | 'study'): VerifyRule {
  const what = { meditate: 'Meditate', read: 'Read', workout: 'Train', study: 'Focus' }[k];
  const ltWhat = { meditate: 'Medituok', read: 'Skaityk', workout: 'Treniruokis', study: 'Susikaupk' }[k];
  return {
    kind: 'session',
    minutes,
    chip: L('How did it go?', 'Kaip sekėsi?'),
    how: Lf(`${what} your way, about ${minutes} minutes. When you're done, tap how it went. Want a timer? It's there, but not needed.`, `${ltWhat} savaip, apie ${minutes} min. Baigęs pažymėk, kaip sekėsi. Laikmatis yra, bet nebūtinas.`, '{0} your way, about {1} minutes. When you\'re done, tap how it went. Want a timer? It\'s there, but not needed.', [what, minutes]),
  };
}

/** True when ticking this quest without proof should earn no XP. */
export function needsProof(q: Parameters<typeof verifyRuleFor>[0]): boolean {
  return PROOF_KINDS.has(verifyRuleFor(q).kind);
}

/** The quest as it is today: a Quest Swap shows (and is proven as) the replacement. */
export function effectiveQuest(state: AppState, q: Quest, dayKey: string): Quest {
  const swap = q.frequency === 'daily' ? state.dayLogs[dayKey]?.swaps?.[q.id] : undefined;
  // Saving to JSON removes undefined fields. A replacement with no description
  // must not inherit the previous quest's photo or timer instructions on reload.
  return swap ? { ...q, title: swap.title, icon: swap.icon, description: swap.description, promptForNote: false, measure: undefined, noteList: undefined, noteMinWords: undefined, details: undefined, verify: undefined, discoverId: undefined, gen: undefined } : q;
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
export const PHOTO_MAX_AGE_MS = 15 * 60_000;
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
 * Tapping a quest card: session quests (for the check-in), photo quests and early evening checks open the
 * sheet instead of ticking at once. A ticked quest with proof also opens it (to show it's proven);
 * ticked without proof, a tap unticks as before.
 */
export function opensProofSheet(state: AppState, q: Quest, isDone: boolean): boolean {
  const key = q.frequency === 'daily' ? todayKey() : weekKey();
  const rule = verifyRuleFor(effectiveQuest(state, q, key));
  const log = q.frequency === 'daily' ? state.dayLogs[key] : state.weekLogs[key];
  if (isDone) return !!log?.verified?.[q.id];
  return rule.kind === 'session' || rule.kind === 'photo' || rule.kind === 'quiz' || rule.kind === 'answer' || (rule.kind === 'evening' && new Date(now()).getHours() < eveningHour(rule));
}

export type { QuestVerify };
