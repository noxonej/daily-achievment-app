import { DISCOVER, type DiscoverCat, type DiscoverQuest } from '../data/discover';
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
}

export interface QuizDay {
  ids: string[];
  answers: QuizAnswer[];
}

export interface QuizState {
  cards: Record<string, QuizCard>;
  days: Record<string, QuizDay>;
}

export const LEARN: DiscoverQuest[] = DISCOVER.filter((d) => !!d.learn);
const byId = new Map(LEARN.map((d) => [d.id, d]));
export const quizLesson = (id: string) => byId.get(id);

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
  const picks: string[] = [];
  const take = (id: string | undefined) => {
    if (id && !picks.includes(id) && picks.length < DAILY5_COUNT) picks.push(id);
  };
  // Two reviews (more if lots are waiting and there's nothing new left).
  for (const id of due.slice(0, 2)) take(id);
  // Two new, from two different topics.
  const shuffled = optionOrder(`${seed}:${day}:new`, unseen.length).map((i) => unseen[i]);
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

/** Coins for a finished day: a few per right answer plus a finishing bonus. */
export function daily5Coins(day: QuizDay | undefined): number {
  if (!day || day.answers.length < day.ids.length) return 0;
  return day.answers.filter((a) => a.right).length * COINS_PER_RIGHT + COINS_FINISH;
}

/** Answer one of today's questions. Returns the same object when the answer doesn't count. */
export function answerDaily5(quiz: QuizState | undefined, day: string, id: string, choice: number, sure?: boolean, seed = ''): QuizState | undefined {
  const lesson = byId.get(id)?.learn;
  if (!lesson || !Number.isInteger(choice) || choice < 0 || choice >= lesson.options.length) return quiz;
  const base: QuizState = quiz ?? { cards: {}, days: {} };
  const today = base.days[day] ?? { ids: pickDaily5(base, day, seed), answers: [] };
  if (!today.ids.includes(id) || today.answers.some((a) => a.id === id)) return quiz;
  const right = choice === lesson.answer;
  const answers = [...today.answers, { id, choice, right, ...(sure === undefined ? {} : { sure }) }];
  return {
    cards: { ...base.cards, [id]: nextCard(base.cards[id], right, day) },
    days: trimDays({ ...base.days, [day]: { ...today, answers } }, day),
  };
}

function trimDays(days: Record<string, QuizDay>, day: string): Record<string, QuizDay> {
  return Object.fromEntries(Object.entries(days).filter(([d]) => daysBetween(d, day) <= 60));
}

/** Days in a row with a finished Daily 5. Weekends are shielded: a missed Saturday or Sunday doesn't break it. */
export function quizStreak(quiz: QuizState | undefined, today: string): number {
  const finished = (d: string) => {
    const q = quiz?.days[d];
    return !!q && q.answers.length >= q.ids.length;
  };
  let n = finished(today) ? 1 : 0;
  for (let i = 1; i < 400; i++) {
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
