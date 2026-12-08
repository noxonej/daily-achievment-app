import type { Quest } from './types';
import { L } from './lang';

/**
 * Completion questions ("What did you read?") for quests where writing it down helps (2026-12-06).
 *
 * The old version matched one list of patterns against the title AND the description, so words
 * used in passing picked the wrong question: "already" contains "read", a Discover lesson says
 * "Read the three points", "words" was taken as a language lesson. Now:
 *
 * - Generated challenges bring their own questions (data/questPool.ts), so they always match.
 * - Other quests are matched on the TITLE only, on whole words, in a fixed order of activities.
 * - Simple quests get no question at all (water, tidying, calls, runs, meditation...), and number
 *   quests never ask for the number again (the progress bar already has it).
 * - A quest that names its exercise ("Do 50 push-ups") isn't asked which exercise it was.
 *
 * It's honour-based (nobody grades the answer), but writing it down makes you remember more, and
 * answering gives a small coin bonus once per quest a day.
 */
export interface ProofField {
  /** The question. */
  q: string;
  placeholder: string;
  /** A number answer (pages, reps...). */
  num?: boolean;
  /** Text: real words needed. Number: smallest accepted value. */
  min: number;
  /** Number: largest believable value. */
  max?: number;
}

export interface ProofAsk {
  /** Short name of what's being checked, e.g. "Reading". */
  topic: string;
  fields: ProofField[];
}

type Activity = 'read' | 'language' | 'money' | 'study' | 'exercise' | 'workout' | 'task' | 'business';

/** Order matters: the first activity whose pattern matches the title wins. */
const ACTIVITIES: Array<[Activity, RegExp]> = [
  ['language', /\b(language|vocabulary|new words|english words|words in)\b/],
  ['money', /\b(invest\w*|compound interest|finance|financial|tax(es)?|stocks?|index fund|budget\w*|money)\b.*\b(learn|research|lesson|read|study|concept)\b|\b(learn|research|lesson|study)\b.*\b(invest\w*|interest|financ\w*|tax(es)?|money|saving)\b/],
  ['read', /\b(read|reading|pages?|book|chapters?|article)\b/],
  ['study', /\b(study|studying|course|lesson|learn|learning|documentary|podcast|educational|tutorial)\b/],
  ['exercise', /\b(push-?ups?|pull-?ups?|squats?|sit-?ups?|lunges?|burpees?|crunches|plank|jumping jacks)\b/],
  ['workout', /\b(work ?out|gym|exercise|training|train|yoga|mobility|stretch\w*|sport|cardio|hiit)\b/],
  ['business', /\b(business|sales?|sell|pitch|customers?|side hustle|offer)\b/],
  ['task', /\b(task|finish|unfinished|project|deep work|focus\w*|putting off|postponed?|avoiding|procrastinat\w*)\b/],
];

/** The activity a quest title asks for, or null when it's a simple quest that needs no question. */
export function activityOf(title: string): Activity | null {
  const t = title.toLowerCase();
  return ACTIVITIES.find(([, re]) => re.test(t))?.[0] ?? null;
}

const TOPIC: Record<Activity, () => string> = {
  read: () => L('Reading', 'Skaitymas'),
  language: () => L('New words', 'Nauji žodžiai'),
  money: () => L('Money lesson', 'Pinigų pamoka'),
  study: () => L('Learning', 'Mokymasis'),
  exercise: () => L('Exercise', 'Pratimas'),
  workout: () => L('Workout', 'Treniruotė'),
  task: () => L('Task', 'Užduotis'),
  business: () => L('Business', 'Verslas'),
};

function fieldsFor(act: Activity, title: string, measured: boolean): ProofField[] {
  const t = title.toLowerCase();
  switch (act) {
    case 'read': {
      const out: ProofField[] = [
        { q: L('What did you read?', 'Ką skaitei?'), placeholder: L('Book or article title', 'Knygos ar straipsnio pavadinimas'), min: 1 },
      ];
      if (!measured && /\bpages?\b/.test(t)) out.push({ q: L('How many pages did you read?', 'Kiek puslapių perskaitei?'), placeholder: '15', num: true, min: 1 });
      else out.push({ q: L('One thing you remember from it', 'Vienas dalykas, kurį įsiminei'), placeholder: L('A sentence is enough.', 'Užtenka vieno sakinio.'), min: 4 });
      return out;
    }
    case 'language':
      return [{ q: L('Which words did you learn?', 'Kokius žodžius išmokai?'), placeholder: L('word = meaning, word = meaning…', 'žodis = reikšmė, žodis = reikšmė…'), min: 3 }];
    case 'money':
      return [
        { q: L('What money idea did you learn?', 'Kokią pinigų idėją sužinojai?'), placeholder: L('e.g. compound interest', 'pvz. sudėtinės palūkanos'), min: 1 },
        { q: L('Your main takeaway', 'Svarbiausia mintis tau'), placeholder: L('In one sentence, in your own words.', 'Vienu sakiniu, savais žodžiais.'), min: 5 },
      ];
    case 'study':
      return [
        { q: L('What did you study?', 'Ką mokeisi?'), placeholder: L('Subject or topic', 'Dalykas ar tema'), min: 1 },
        { q: L('Explain one thing you learned', 'Paaiškink vieną dalyką, kurį išmokai'), placeholder: L('Like you would to a friend.', 'Taip, kaip paaiškintum draugui.'), min: 6 },
      ];
    case 'exercise':
      // The title already names the exercise; a number quest already has the count.
      return measured ? [] : [{ q: L('How many did you do?', 'Kiek padarei?'), placeholder: '30', num: true, min: 1 }];
    case 'workout':
      return [
        { q: L('Which exercises did you do?', 'Kokius pratimus darei?'), placeholder: L('e.g. squats, push-ups, plank', 'pvz. pritūpimai, atsispaudimai, lenta'), min: 1 },
        ...(measured ? [] : [{ q: L('How many minutes?', 'Kiek minučių?'), placeholder: '20', num: true, min: 1 }]),
      ];
    case 'task':
      return [{ q: L('What did you finish or work on?', 'Ką užbaigei ar ką darei?'), placeholder: L('e.g. Finished my history essay', 'pvz. Baigiau istorijos rašinį'), min: 3 }];
    case 'business':
      return [{ q: L('What did you do, and what happened?', 'Ką padarei ir kas nutiko?'), placeholder: L('Who did you talk to, or what did you post?', 'Su kuo kalbėjai ar ką paskelbei?'), min: 5 }];
  }
}

/** The completion questions for a quest, or null if it doesn't need any (written quests already are proof). */
export function proofFor(q: Pick<Quest, 'title' | 'promptForNote' | 'noteList' | 'measure'> & { gen?: Quest['gen'] }): ProofAsk | null {
  // Generated challenges are proven in the quest sheet with their own questions (lib/questGen.ts).
  if (q.gen) return null;
  if (q.promptForNote || q.noteList) return null;
  const act = activityOf(q.title);
  if (!act) return null;
  const fields = fieldsFor(act, q.title, !!q.measure);
  return fields.length ? { topic: TOPIC[act](), fields } : null;
}

export function countWords(s: string): number {
  return s.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]{2,}/u.test(w)).length;
}

/** True when one answer is good enough for its field. */
export function fieldOk(f: ProofField, value: string): boolean {
  if (f.num) {
    const n = Number(value.replace(',', '.'));
    return value.trim() !== '' && Number.isFinite(n) && n >= f.min && n <= (f.max ?? 100000);
  }
  // A one-word answer (a book title) needs at least two letters; longer answers count real words.
  return f.min <= 1 ? /[\p{L}\p{N}]{2,}/u.test(value) : countWords(value) >= f.min;
}

/** All answers as one line to keep in the day's log: "What did you read? Dune · How many pages? 20". */
export function joinAnswers(fields: ProofField[], values: string[]): string {
  return fields.map((f, i) => `${f.q} ${(values[i] ?? '').trim()}`).join(' · ').slice(0, 500);
}

/** Coins for answering a proof question. */
export const PROOF_BONUS = 5;
