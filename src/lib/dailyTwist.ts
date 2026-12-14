import type { Quest } from './types';
import { hashString } from './hash';
import { parseKey, weekKey } from './date';

/**
 * Daily twists: some days a built-in daily quest asks for a little more, a little less, or
 * the same thing in a different shape (2.5 L of water instead of 2 L, meditate 5 minutes or
 * twice for 5 minutes instead of 10). It keeps the list from feeling the same every day.
 * Picked from the date and quest id, so every device shows the same twist for the day.
 */
export interface Twist {
  title: string;
  description?: string;
  /** New target for number quests (glasses, steps…). */
  target?: number;
  /** New number of entries for list quests (Gratitude x3). */
  noteList?: number;
}

const TWISTS: Record<string, Twist[]> = {
  'Drink 2L of water': [
    { title: 'Drink 2.5L of water', description: 'A bit more than usual today. Keep a bottle close.', target: 10 },
    { title: 'Drink 3L of water', description: 'Big water day. Start with two glasses in the morning.', target: 12 },
  ],
  'Meditate 10 minutes': [
    { title: 'Meditate 5 minutes', description: 'A quick one today. Five calm minutes still count.' },
    { title: 'Meditate 2 × 5 minutes', description: 'Once in the morning, once in the evening.' },
    { title: 'Meditate 15 minutes', description: 'A longer sit today. Use the Breathe tool if it helps.' },
  ],
  'Read 15 pages': [
    { title: 'Read 10 pages', description: 'A lighter reading day. Ten good pages.' },
    { title: 'Read 25 pages', description: 'Get properly into your book today.' },
    { title: 'Read for 20 minutes', description: 'Set a timer and read until it rings.' },
  ],
  'Move your body': [
    { title: 'Move your body for 30 minutes', description: 'A longer session: gym, sport, a long walk or a bike ride.' },
    { title: 'Stretch and mobility, 15 minutes', description: 'Easy day: loosen your hips, back and shoulders.' },
    { title: 'Walk outside for 25 minutes', description: 'Fresh air and daylight, no running needed.' },
  ],
  'Walk 8,000 steps': [
    { title: 'Walk 7,000 steps', description: "A slightly easier step day. Enter today's steps from your phone.", target: 7000 },
    { title: 'Walk 10,000 steps', description: 'A big walking day. Take the long way everywhere.', target: 10000 },
  ],
  'Tidy your space': [
    { title: 'Tidy one drawer or shelf', description: 'Small space, real difference.' },
    { title: 'Clear your desk completely', description: 'Only what you need stays on it.' },
  ],
  'Gratitude x3': [
    { title: 'Gratitude x5', description: 'Five things today, big or small.', noteList: 5 },
  ],
  'No junk food': [
    { title: 'Eat a fruit and a vegetable at every meal', description: 'Add the good stuff instead of only cutting the bad.' },
    { title: 'No sugary drinks today', description: 'Water, tea or milk instead.' },
  ],
  Journal: [
    { title: 'Journal: what did you learn today?', description: 'Write a few lines about one thing you learned.' },
    { title: 'Journal: what are you proud of?', description: 'A few lines about something you did well.' },
  ],
};

/**
 * Rotating quests (2026-12-14). Jonas: "Daily Money" showed the same four quests every day. These
 * quests change every day instead of 2 days in 5: they walk through their versions in order, so
 * two days in a row are never the same, and the usual title comes back once per round. It's still
 * the same quest underneath (same id, streak, "x/12 days", XP), only today's version changes.
 * Every version keeps the quest's goal and effort, and learn versions keep "learn ... money" words
 * so the proof question still asks what you learned.
 */
const ROTATE: Record<string, Twist[]> = {
  // Daily Money (the Wealth pack)
  'Spend nothing today': [
    { title: 'No-spend day: wants wait until tomorrow', description: 'Only real needs today. Write down anything you wanted to buy.' },
    { title: "Don't open any shopping app today", description: 'No browsing, no carts, no "just looking". Spend nothing.' },
    { title: 'Spend nothing: find a free way to have fun', description: 'A walk, a game at home, friends over. Fun without paying.' },
    { title: 'Zero-spend day: use what you already have', description: 'Snacks from home, your own bottle, what is in your room.' },
    { title: 'No-spend day: no snacks or drinks bought', description: 'Small buys add up the fastest. Bring them from home.' },
  ],
  'Save something today, even 1': [
    { title: 'Put 1 € (or your coins) in savings today', description: 'A jar or your savings account. Small and every day wins.' },
    { title: "Save the price of one thing you didn't buy", description: 'Skipped a drink or a snack? Move that money to savings.' },
    { title: 'Save something before lunch', description: 'Do it early, before the day gets busy.' },
    { title: 'Add something to your savings goal today', description: 'Even 1 € moves the bar. Watch it grow in the Money tab.' },
    { title: "Round up: save today's spare change", description: 'Spent 3.40? Save the 0.60. Coins count.' },
  ],
  'Stay under my daily limit': [
    { title: 'Stay under my limit: check before every buy', description: 'Open the Money tab before you pay for anything.' },
    { title: 'Stay under my limit and note every euro', description: 'Write down each thing you spend on today.' },
    { title: 'Keep a fifth of my daily limit unspent', description: 'Spend less than 80% of your limit today.' },
    { title: 'Stay under my limit: ask "need or want?"', description: 'Before each buy, ask yourself. Wants can wait.' },
    { title: 'Stay under my limit with a plan', description: 'Decide this morning what you will spend money on, and stick to it.' },
  ],
  'Learn one money lesson': [
    { title: 'Learn one money lesson: compound interest', description: 'How money grows on money over time. Money → Tips can help.' },
    { title: 'Learn one money lesson: needs vs wants', description: 'Sort 5 things you bought lately into needs and wants.' },
    { title: 'Learn one money lesson: what inflation does', description: 'Why things cost more every year, and what it means for savings.' },
    { title: 'Learn one money lesson: an emergency fund', description: 'What it is, and how many months of costs people keep in it.' },
    { title: 'Learn one money lesson: how taxes work', description: 'Where taxes go and why your pay is lower than the price of your work.' },
    { title: 'Learn one money lesson: a budget', description: 'Money in, money out, what is left. Try the 50/30/20 idea.' },
  ],
  // Other money quests from the library
  'Save something today': [
    { title: 'Save 1 € or more today', description: 'A jar or your savings account. The habit matters most.' },
    { title: "Save the price of one thing you didn't buy", description: 'Skipped a snack? Move that money to savings.' },
    { title: 'Save something before lunch', description: 'Do it early, before the day gets busy.' },
  ],
  'Track today’s spending': [
    { title: 'Track every euro you spend today', description: 'Write each one down, even the small ones.' },
    { title: "Track today's spending and add it up tonight", description: 'One total for the day. Was it more than you thought?' },
    { title: "Track today's spending: mark needs and wants", description: 'Put an N or a W next to each thing.' },
  ],
  'No impulse purchases': [
    { title: 'No impulse buys: wait 24 hours first', description: 'Want something? Write it down and decide tomorrow.' },
    { title: 'No impulse buys: walk past the checkout snacks', description: 'Shops put them there on purpose.' },
    { title: 'No impulse buys: close the shopping app', description: 'No browsing today, no "just looking".' },
  ],
  // Discipline
  'Morning without the phone': [
    { title: 'No phone until after breakfast', description: 'Wash, dress, eat before you look at a screen.' },
    { title: 'Morning without the phone: no feeds till school or work', description: 'Messages if you must, no scrolling.' },
    { title: 'Phone stays off the table at breakfast', description: 'Eat and wake up without a screen.' },
  ],
  'Plan tomorrow tonight': [
    { title: "Plan tomorrow tonight: write tomorrow's top 3", description: 'Three things that would make tomorrow a good day.' },
    { title: "Plan tomorrow tonight: put tomorrow's hard thing first", description: 'Decide now what you start with.' },
    { title: 'Plan tomorrow tonight: pack your bag', description: 'Bag, clothes, what you need, ready by the door.' },
  ],
  'Max 1 hour of social media': [
    { title: 'Max 45 minutes of social media', description: 'A bit less today. Check your screen time tonight.' },
    { title: 'Social media only after your tasks are done', description: 'Work first, scroll later, max 1 hour.' },
    { title: 'Max 1 hour of social media, none in bed', description: 'Scroll time ends before bedtime.' },
  ],
  // Social
  'Message someone you care about': [
    { title: 'Message a friend you haven’t talked to in a while', description: 'A simple "how are you?" is enough.' },
    { title: 'Message a family member something kind', description: 'A thank you, a memory, a "proud of you".' },
    { title: 'Send someone a voice message', description: 'Your voice feels closer than text.' },
  ],
  'Say thank you to someone': [
    { title: 'Thank someone and say exactly why', description: '"Thanks for helping me with..." means more than "thanks".' },
    { title: 'Thank someone who usually gets no thanks', description: 'A cleaner, a bus driver, a cook, a teacher.' },
    { title: 'Write a short thank-you message', description: 'A text or a note to someone who helped you.' },
  ],
};

/**
 * Weekly quests get a new version every week (2026-12-14, Jonas: "weekly has to change a bit too").
 * Same idea as ROTATE: in order, the usual title once per round, never the same two weeks running.
 * The version is fixed for the whole week, so a weekly quest you're halfway through doesn't change.
 */
const WEEKLY_ROTATE: Record<string, Twist[]> = {
  // Built-in weekly quests
  'Finish a book chapter set': [
    { title: 'Read 3 chapters of your book this week', description: 'A few pages every evening gets you there.' },
    { title: 'Finish a book chapter set, then tell someone about it', description: 'Explaining what you read makes it stick.' },
    { title: 'Read 3 chapters and write the best idea down', description: 'One line per chapter: what will you remember?' },
  ],
  'Deep clean your space': [
    { title: 'Deep clean your room: under the bed too', description: 'The places you usually skip. Floors, corners, shelves.' },
    { title: 'Deep clean and clear out 10 things', description: 'Clean properly, and give away or bin 10 things you never use.' },
    { title: 'Deep clean your desk and your bag', description: 'Every drawer, every pocket. Start the next week fresh.' },
  ],
  'Connect with someone': [
    { title: 'Meet a friend in person this week', description: 'Not just messages: a walk, a game, food together.' },
    { title: 'Call a family member for 10 minutes', description: 'A grandparent, an aunt, a cousin. Ask about their week.' },
    { title: 'Reconnect with someone you lost touch with', description: 'A friend from an old class or team. Just say hi.' },
  ],
  'Plan next week': [
    { title: 'Plan next week: pick your 3 big wins', description: 'What would make next week a great one? Write them down.' },
    { title: 'Plan next week: put workouts in the calendar', description: 'Pick the days and times now, so you don\'t have to decide later.' },
    { title: 'Plan next week: look back first', description: 'What went well this week, what didn\'t, then plan the next one.' },
  ],
  'Workout 3 times': [
    { title: 'Workout 3 times: try one new exercise', description: 'Three workouts, and one of them has something you have never done.' },
    { title: 'Workout 3 times: one outside', description: 'A run, a park workout, a sport. Fresh air counts.' },
    { title: 'Workout 3 times with a friend once', description: 'Training together is more fun and harder to skip.' },
  ],
  'Step outside your comfort zone': [
    { title: 'Talk to someone you never talk to', description: 'At school, work or training. A question is enough.' },
    { title: 'Try something you are bad at', description: 'A new sport, an instrument, a skill. Being a beginner is brave.' },
    { title: 'Speak up once in front of a group', description: 'A question in class, an idea at practice, a short talk.' },
  ],
  'Run 5 km this week': [
    { title: 'Run 5 km this week in 2 runs or more', description: 'Split it up. Every tracked run counts.' },
    { title: 'Run 5 km this week: one run without stopping', description: 'Pick an easy pace you can hold the whole time.' },
    { title: 'Run 5 km this week on a new route', description: 'A new park, a new street. Explore while you run.' },
  ],
  // Weekly quests from the library
  'Review your budget': [
    { title: 'Review your budget: find your biggest spend', description: 'What took the most money this week? Was it worth it?' },
    { title: 'Review your budget: count the small buys', description: 'Snacks, drinks, apps. Add them up. Small buys add up fast.' },
    { title: 'Review your budget and set next week\'s limit', description: 'Look back, then pick a number for next week.' },
  ],
  'Move money to savings': [
    { title: 'Move 10% of this week\'s money to savings', description: 'Pay yourself first, before you spend.' },
    { title: 'Move money to savings for your goal', description: 'Check how close your savings goal is after.' },
    { title: 'Move money to savings, a bit more than last week', description: 'Even 50 cents more. Growing the habit counts.' },
  ],
  'Work out 4 times this week': [
    { title: 'Work out 4 times: one of them a sport', description: 'Football, basketball, swimming, anything with a game in it.' },
    { title: 'Work out 4 times: two mornings', description: 'Two of them before school or work.' },
    { title: 'Work out 4 times: track every session', description: 'Log them in the app so you see your week.' },
  ],
  'Earn some money': [
    { title: 'Earn some money: sell one thing you don\'t use', description: 'Clothes, games, gadgets. Ask a parent before posting it.' },
    { title: 'Earn some money: offer a small job', description: 'Car wash, dog walk, help a neighbour. Ask, then do it well.' },
    { title: 'Earn some money with a skill', description: 'Tutoring, editing, fixing a phone setting. Skills pay.' },
  ],
  'Weekly retrospective': [
    { title: 'Weekly retrospective: 3 wins, 1 lesson', description: 'Write them down. Wins first.' },
    { title: 'Weekly retrospective: what to stop doing', description: 'One thing that wasted your time this week.' },
    { title: 'Weekly retrospective: rate your week 1 to 10', description: 'Then write what would make next week one point higher.' },
  ],
};

/** Weeks counted from a fixed point, for a YYYY-MM-DD key. */
function weekNumber(date: string): number {
  return Math.floor((dayNumber(date) + 3) / 7); // 1970-01-01 was a Thursday: +3 starts weeks on Monday
}

/** This week's version of a weekly quest, or null for its usual title. */
export function weeklyTwistFor(baseTitle: string, questId: string, date: string): Twist | null {
  const turns = WEEKLY_ROTATE[baseTitle];
  if (!turns) return null;
  const n = turns.length + 1;
  const slot = (weekNumber(date) + (hashString(`rotate-w|${questId}`) % n)) % n;
  return slot < turns.length ? turns[slot] : null;
}

/** Days since 1970 for a YYYY-MM-DD key (the same everywhere). */
function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86_400_000);
}

/** Titles that change every day (see ROTATE). */
export function rotatesDaily(baseTitle: string): boolean {
  return !!ROTATE[baseTitle];
}

/** Roughly 2 days in 5 a quest gets a twist. */
const TWIST_CHANCE = 40;

export function twistFor(baseTitle: string, questId: string, date: string): Twist | null {
  const turns = ROTATE[baseTitle];
  if (turns) {
    // Versions in order, then the usual title, then again. Each quest starts at its own point.
    const n = turns.length + 1;
    const slot = (dayNumber(date) + (hashString(`rotate|${questId}`) % n)) % n;
    return slot < turns.length ? turns[slot] : null;
  }
  const options = TWISTS[baseTitle];
  if (!options) return null;
  const h = hashString(`${date}|twist|${questId}`);
  if (h % 100 >= TWIST_CHANCE) return null;
  return options[Math.floor(h / 100) % options.length];
}

/** The quest as it is without today's twist (its own title, target and text). */
export function untwisted(q: Quest): Quest {
  if (!q.twist) return q;
  const { twist, ...rest } = q;
  return {
    ...rest,
    title: twist.baseTitle,
    description: twist.baseDescription,
    measure: rest.measure && twist.baseTarget !== undefined ? { ...rest.measure, target: twist.baseTarget } : rest.measure,
    // 0 means "the quest had no list size of its own" (saves drop `undefined`, so we store 0).
    noteList: twist.baseNoteList !== undefined ? twist.baseNoteList || undefined : listSizeFix(twist.baseTitle, rest.noteList),
  };
}

/**
 * Older saves could keep a twist's list size after the twist ended ("Gratitude x3" asking for 5
 * things), because the base quest had no list size saved. The title says how many it wants.
 */
function listSizeFix(title: string, noteList: number | undefined): number | undefined {
  if (!noteList) return noteList;
  const m = title.match(/\bx\s?(\d+)\b/i);
  return m && TWISTS[title] ? Number(m[1]) : noteList;
}

/** Fixes a quest left with the wrong list size by an earlier twist (see listSizeFix). */
function repaired(q: Quest): Quest {
  if (q.twist) return q;
  const n = listSizeFix(q.title, q.noteList);
  return n === q.noteList ? q : { ...q, noteList: n };
}

/** Puts today's twist on every built-in daily quest that has one, and takes yesterday's off. */
export function applyDailyTwists(quests: Quest[], date: string): Quest[] {
  let changed = false;
  const week = weekKey(parseKey(date));
  const next = quests.map((q) => {
    // Daily twists are stamped with the day, weekly ones with the week.
    const stamp = q.frequency === 'weekly' ? week : date;
    if (q.twist?.date === stamp) return q;
    const base = repaired(untwisted(q));
    const weekly = base.frequency === 'weekly' && !!WEEKLY_ROTATE[base.title];
    if (base.custom || (base.frequency !== 'daily' && !weekly) || base.wildcardDate || base.wildcardWeekKey || base.gen) {
      if (base !== q) changed = true;
      return base;
    }
    const t = weekly ? weeklyTwistFor(base.title, base.id, date) : twistFor(base.title, base.id, date);
    if (!t) {
      if (base !== q) changed = true;
      return base;
    }
    changed = true;
    return {
      ...base,
      title: t.title,
      description: t.description ?? base.description,
      measure: base.measure && t.target !== undefined ? { ...base.measure, target: t.target } : base.measure,
      noteList: t.noteList ?? base.noteList,
      twist: {
        date: weekly ? week : date,
        baseTitle: base.title,
        baseDescription: base.description,
        baseTarget: base.measure && t.target !== undefined ? base.measure.target : undefined,
        baseNoteList: t.noteList !== undefined ? base.noteList ?? 0 : undefined,
      },
    };
  });
  return changed ? next : quests;
}
