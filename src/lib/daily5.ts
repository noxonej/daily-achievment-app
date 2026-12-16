import { DISCOVER, type DiscoverCat, type DiscoverQuest } from '../data/discover';
import { HARD } from '../data/quizHard';
import { LESSON_USE } from '../data/lessonUse';
import { USEFUL_FACTS, type UsefulFact } from '../data/usefulFacts';
import { addDaysToKey, daysBetween, parseKey } from './date';
import { hashString } from './hash';

/**
 * The Daily 5 quiz (2026-12-08): five questions a day, every day, that explain every answer.
 *
 * Built on what learning research agrees on:
 * - Testing yourself beats rereading, and feedback that explains *why* helps far more than plain
 *   right/wrong. So every answer shows the right one and its "why".
 * - Spaced reviews: a right answer comes back after 1, 3, 7, 14, then 30 days; a wrong one comes
 *   back tomorrow.
 * - A day mixes 2 new questions, 2 reviews that are due and 1 from a related topic.
 *
 * Questions come from the Discover lessons (the same three points + question), so nothing new has
 * to be written for it to work; more questions can be added to a lesson later.
 */

export const DAILY5_COUNT = 5;
/** Days until the next review, by how many times in a row it was answered right. */
export const INTERVALS = [1, 3, 7, 14, 30] as const;
export const COINS_PER_RIGHT = 3;
export const COINS_FINISH = 10;
/** Extra coins when all five are right (2026-12-09). */
export const PERFECT_BONUS = 10;
/** How many finished quiz days are remembered for streaks (the full day records only keep 60 days). */
const FIN_KEEP = 400;

export interface QuizCard {
  /** Right answers in a row (0 after a wrong one). */
  box: number;
  /** Day it's due again. */
  due: string;
  right: number;
  wrong: number;
}

export interface QuizAnswer {
  id: string;
  choice: number;
  right: boolean;
  /** "Sure" or "Guessing", tapped before the reveal (optional). */
  sure?: boolean;
  /** 2 = answered the harder 4-option question (2026-12-10); missing = the lesson's own easy one. */
  v?: 2;
}

export interface QuizDay {
  ids: string[];
  answers: QuizAnswer[];
  /** The lessons were read and the quiz started (2026-12-10): from then on the lessons stay hidden until the end. */
  read?: boolean;
}

export interface QuizState {
  cards: Record<string, QuizCard>;
  days: Record<string, QuizDay>;
  /**
   * Every day a Daily 5 was finished (2026-12-09), sorted, the last 400. The full day records above
   * are trimmed after 60 days, so without this a 60- or 100-day streak could never be counted.
   */
  fin?: string[];
  /** Best quiz streak ever (it stays even if the streak breaks). */
  best?: number;
  /** Days with all five right. */
  perfect?: number;
  /** Streak rewards collected: milestone days → the day it was collected (see quizRewards.ts). */
  claimed?: Record<string, string>;
  /** What the server counted (functions/quiz.js), when signed in: its streak and best. */
  server?: { streak: number; best: number; at: number };
  /** Topics you picked to learn most (2026-12-16, up to FOCUS_MAX): new questions come from them first. */
  focus?: DiscoverCat[];
}

/** How many favourite topics you can pick. */
export const FOCUS_MAX = 3;

export const LEARN: DiscoverQuest[] = DISCOVER.filter((d) => !!d.learn);
const byId = new Map(LEARN.map((d) => [d.id, d]));
export const quizLesson = (id: string) => byId.get(id);
/** "Use it today": one thing to do with a lesson (2026-12-16). */
export const lessonUse = (id: string): string | undefined => LESSON_USE[id];

/** The topics Daily 5 teaches, in the order they're shown. */
export const QUIZ_TOPICS: DiscoverCat[] = ['finance', 'psychology', 'science', 'tech', 'business', 'skills', 'history', 'world'];

/** Favourite topics, cleaned: known topics only, no repeats, at most FOCUS_MAX. */
export function cleanFocus(focus: unknown): DiscoverCat[] {
  if (!Array.isArray(focus)) return [];
  return [...new Set(focus.filter((c): c is DiscoverCat => QUIZ_TOPICS.includes(c as DiscoverCat)))].slice(0, FOCUS_MAX);
}

/** Pick or unpick a favourite topic. Picking a fourth drops the oldest pick. */
export function toggleFocus(quiz: QuizState | undefined, cat: DiscoverCat): QuizState {
  const base: QuizState = quiz ?? { cards: {}, days: {} };
  const now = cleanFocus(base.focus);
  const next = now.includes(cat) ? now.filter((c) => c !== cat) : [...now, cat].slice(-FOCUS_MAX);
  return { ...base, focus: QUIZ_TOPICS.includes(cat) ? next : now };
}

/**
 * Today's useful fact (2026-12-16). Everyone gets the same one on a day; every fact shows once
 * before any comes back (each round of facts is shuffled differently).
 */
export function factOfDay(day: string): UsefulFact {
  const n = USEFUL_FACTS.length;
  const idx = Math.max(0, daysBetween('2026-01-01', day));
  const round = Math.floor(idx / n);
  return USEFUL_FACTS[optionOrder(`facts:${round}`, n)[idx % n]];
}

/** Per topic: lessons you've met, lessons you know (answered right last time), and all lessons. */
export function topicProgress(quiz: QuizState | undefined): Array<{ cat: DiscoverCat; seen: number; known: number; total: number }> {
  return QUIZ_TOPICS.map((cat) => {
    const ids = LEARN.filter((d) => d.cat === cat).map((d) => d.id);
    const cards = ids.map((id) => quiz?.cards[id]).filter((c): c is QuizCard => !!c && c.right + c.wrong > 0);
    return { cat, seen: cards.length, known: cards.filter((c) => c.box > 0).length, total: ids.length };
  });
}

/** The question for a lesson: the harder one (quizHard.ts), or the old easy one when `answered` was an answer to it. */
export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
  deeper?: string;
  v?: 2;
}
export function quizQuestion(id: string, answered?: { v?: 2 }): QuizQuestion | undefined {
  const lesson = byId.get(id)?.learn;
  if (!lesson) return undefined;
  const hard = HARD[id];
  if (hard && (!answered || answered.v === 2)) return { ...hard, deeper: lesson.deeper, v: 2 };
  return { q: lesson.q, options: lesson.options, answer: lesson.answer, why: lesson.why, deeper: lesson.deeper };
}

/** Today's questions that are new to you: these get a lesson card before the quiz starts. */
export function newToday(quiz: QuizState | undefined, ids: string[]): string[] {
  return ids.filter((id) => {
    const c = quiz?.cards[id];
    return !c || c.right + c.wrong === 0;
  });
}

/** "Start the quiz" after reading the lessons: marks today's lessons as read so they stay hidden until the end. */
export function startDaily5(quiz: QuizState | undefined, day: string, seed = ''): QuizState | undefined {
  const base: QuizState = quiz ?? { cards: {}, days: {} };
  const today = base.days[day] ?? { ids: pickDaily5(base, day, seed), answers: [] };
  if (today.read || !today.ids.length) return quiz;
  return { ...base, days: trimDays({ ...base.days, [day]: { ...today, read: true } }, day) };
}

/** Topics that go together, for the "related topic" question. */
const RELATED: Partial<Record<DiscoverCat, DiscoverCat[]>> = {
  finance: ['business'],
  business: ['finance', 'tech'],
  psychology: ['science', 'skills'],
  science: ['tech', 'world'],
  history: ['world'],
  world: ['history', 'science'],
  tech: ['science', 'business'],
  skills: ['psychology', 'business'],
};

export const TOPIC_NAME: Partial<Record<DiscoverCat, [string, string]>> = {
  finance: ['Money', 'Pinigai'],
  psychology: ['Mind', 'Protas'],
  science: ['Science', 'Mokslas'],
  history: ['History', 'Istorija'],
  business: ['Business', 'Verslas'],
  tech: ['Tech', 'Technologijos'],
  world: ['World', 'Pasaulis'],
  skills: ['Skills', 'Įgūdžiai'],
};

function rng(seed: string) {
  let a = hashString(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today's five: reviews that are due (most overdue first), new ones, and one related topic. */
export function pickDaily5(quiz: QuizState | undefined, day: string, seed = ''): string[] {
  const cards = quiz?.cards ?? {};
  const due = Object.entries(cards)
    .filter(([id, c]) => byId.has(id) && c.due <= day)
    .sort(([, a], [, b]) => a.due.localeCompare(b.due) || a.box - b.box)
    .map(([id]) => id);
  const unseen = LEARN.filter((d) => !cards[d.id]);
  const focus = cleanFocus(quiz?.focus);
  const picks: string[] = [];
  const take = (id: string | undefined) => {
    if (id && !picks.includes(id) && picks.length < DAILY5_COUNT) picks.push(id);
  };
  // Two reviews (more if lots are waiting and there's nothing new left).
  for (const id of due.slice(0, 2)) take(id);
  // Two new, from two different topics. Favourite topics (2026-12-16) go first when they have new ones.
  const mixed = optionOrder(`${seed}:${day}:new`, unseen.length).map((i) => unseen[i]);
  const shuffled = focus.length ? [...mixed.filter((d) => focus.includes(d.cat)), ...mixed.filter((d) => !focus.includes(d.cat))] : mixed;
  const first = shuffled[0];
  take(first?.id);
  take(shuffled.find((d) => d.cat !== first?.cat && !picks.includes(d.id))?.id);
  // One from a topic related to today's first new one.
  const rel = first ? RELATED[first.cat] ?? [] : [];
  take(shuffled.find((d) => rel.includes(d.cat) && !picks.includes(d.id))?.id);
  // Fill up: more due reviews, then more new, then the least-known cards.
  for (const id of due) take(id);
  for (const d of shuffled) take(d.id);
  const weakest = Object.entries(cards)
    .filter(([id]) => byId.has(id))
    .sort(([, a], [, b]) => a.box - b.box || a.due.localeCompare(b.due))
    .map(([id]) => id);
  for (const id of weakest) take(id);
  return picks;
}

/** The card after an answer: right moves it a step further out, wrong brings it back tomorrow. */
export function nextCard(card: QuizCard | undefined, right: boolean, day: string): QuizCard {
  const box = right ? Math.min((card?.box ?? 0) + 1, INTERVALS.length) : 0;
  const gap = right ? INTERVALS[box - 1] : 1;
  return { box, due: addDaysToKey(day, gap), right: (card?.right ?? 0) + (right ? 1 : 0), wrong: (card?.wrong ?? 0) + (right ? 0 : 1) };
}

/** Coins for a finished day: a few per right answer, a finishing bonus, and more if all are right. */
export function daily5Coins(day: QuizDay | undefined): number {
  if (!day || day.answers.length < day.ids.length) return 0;
  const right = day.answers.filter((a) => a.right).length;
  return right * COINS_PER_RIGHT + COINS_FINISH + (isPerfect(day) ? PERFECT_BONUS : 0);
}

export const isFinished = (day: QuizDay | undefined) => !!day && day.ids.length > 0 && day.answers.length >= day.ids.length;
export const isPerfect = (day: QuizDay | undefined) => isFinished(day) && day!.answers.every((a) => a.right);

/** Answer one of today's questions. Returns the same object when the answer doesn't count. */
export function answerDaily5(quiz: QuizState | undefined, day: string, id: string, choice: number, sure?: boolean, seed = ''): QuizState | undefined {
  const question = quizQuestion(id);
  if (!question || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) return quiz;
  const base: QuizState = quiz ?? { cards: {}, days: {} };
  const today = base.days[day] ?? { ids: pickDaily5(base, day, seed), answers: [] };
  if (!today.ids.includes(id) || today.answers.some((a) => a.id === id)) return quiz;
  const right = choice === question.answer;
  const answers = [...today.answers, { id, choice, right, ...(sure === undefined ? {} : { sure }), ...(question.v ? { v: question.v } : {}) }];
  const rec = { ...today, answers };
  const next: QuizState = {
    ...base,
    cards: { ...base.cards, [id]: nextCard(base.cards[id], right, day) },
    days: trimDays({ ...base.days, [day]: rec }, day),
  };
  // The day is done: remember it for streaks, and update the best streak and perfect days.
  if (isFinished(rec) && !(base.fin ?? []).includes(day)) {
    next.fin = [...(base.fin ?? []), day].sort().slice(-FIN_KEEP);
    next.best = Math.max(base.best ?? 0, quizStreak(next, day));
    if (isPerfect(rec)) next.perfect = (base.perfect ?? 0) + 1;
  }
  return next;
}

function trimDays(days: Record<string, QuizDay>, day: string): Record<string, QuizDay> {
  return Object.fromEntries(Object.entries(days).filter(([d]) => daysBetween(d, day) <= 60));
}

/** Days in a row with a finished Daily 5. Weekends are shielded: a missed Saturday or Sunday doesn't break it. */
export function quizStreak(quiz: QuizState | undefined, today: string): number {
  const fin = new Set(quiz?.fin ?? []);
  const finished = (d: string) => fin.has(d) || isFinished(quiz?.days[d]);
  let n = finished(today) ? 1 : 0;
  for (let i = 1; i < 420; i++) {
    const d = addDaysToKey(today, -i);
    if (finished(d)) n++;
    else {
      const dow = parseKey(d).getDay();
      if (dow !== 0 && dow !== 6) break;
    }
  }
  return n;
}

/** Right answers per topic (all time), for "how am I doing" and to tune difficulty later. */
export function topicAccuracy(quiz: QuizState | undefined): Array<{ cat: DiscoverCat; right: number; total: number }> {
  const out = new Map<DiscoverCat, { right: number; total: number }>();
  for (const [id, c] of Object.entries(quiz?.cards ?? {})) {
    const d = byId.get(id);
    if (!d) continue;
    const t = out.get(d.cat) ?? { right: 0, total: 0 };
    t.right += c.right;
    t.total += c.right + c.wrong;
    out.set(d.cat, t);
  }
  return [...out.entries()].map(([cat, t]) => ({ cat, ...t })).sort((a, b) => b.total - a.total);
}

/** Answer order for a question: shuffled, stable for the day, any number of options. */
export function optionOrder(seed: string, n: number): number[] {
  const rand = rng(seed);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}
