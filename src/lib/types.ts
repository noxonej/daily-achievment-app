export type MeasureUnit = 'steps' | 'km' | 'glasses' | 'reps' | 'minutes' | 'pages';

export interface QuestMeasure {
  unit: MeasureUnit;
  target: number;
  /** Water: millilitres per glass / bottle (default 250). */
  size?: number;
  /** Your own quick-add buttons (e.g. +20 push-ups). */
  quick?: number[];
}

export type Difficulty = 'easy' | 'medium' | 'hard' | 'epic';

export type Frequency = 'daily' | 'weekly';

export interface Quest {
  id: string;
  title: string;
  description?: string;
  frequency: Frequency;
  difficulty: Difficulty;
  xp: number;
  icon: string;
  category: string;
  custom: boolean;
  archived: boolean;
  createdAt: string;
  /** Set only on the auto-rotating daily wildcard quest; value is the date (YYYY-MM-DD) it belongs to. */
  wildcardDate?: string;
  /** Set only on the auto-rotating weekly wildcard quest; value is the ISO week (YYYY-Www) it belongs to. */
  wildcardWeekKey?: string;
  /** Shows an inline textarea on the card; writing something non-empty is what completes the quest. */
  promptForNote?: boolean;
  /** Longer clarifying explanation, hidden behind a tap/click "more info" affordance on the card. */
  details?: string;
  /** Written quests: number of separate entries required (e.g. 3 for "Gratitude x3"). */
  noteList?: number;
  /** Written quests: minimum number of real words. */
  noteMinWords?: number;
  /** Number-based quests (steps, km, glasses…): completes when today's/this week's total reaches the target. */
  measure?: QuestMeasure;
  /** Today's daily twist (a slightly different amount or version), with what to go back to tomorrow. */
  twist?: { date: string; baseTitle: string; baseDescription?: string; baseTarget?: number; baseNoteList?: number };
  /** IRL stats this quest grows (custom quests; built-in ones use their category). Added round 2, optional. */
  stats?: Array<'body' | 'mind' | 'wealth' | 'discipline' | 'social'>;
  /** How this quest is proven (overhaul stage 1). Missing = worked out from the title (lib/verify.ts). */
  verify?: QuestVerify;
  /** Today's Discover quest (2026-12-01): its id in data/discover.ts (learning ones end with a question). */
  discoverId?: string;
  /**
   * A generated challenge (quest overhaul, 2026-12-06): its pool id, difficulty tier (0 easy …
   * 3 advanced), the day or week it belongs to, and the language its text was written in.
   */
  gen?: GenRef;
}

export interface GenRef {
  id: string;
  tier: 0 | 1 | 2 | 3;
  /** Day key (daily) or week key (weekly) this instance belongs to. */
  key: string;
  lang?: string;
}

/** 'timer' = a session quest (training, reading...) that ends with a "how did it go?" check-in. */
export type QuestVerify = 'timer' | 'photo' | 'check';

/** Proof that a quest was really done (overhaul stage 1). */
export interface Proven {
  kind: 'timer' | 'photo' | 'steps' | 'checkin' | 'quiz' | 'answer';
  /** Quiz: wrong answers before the right one. */
  wrong?: number;
  /** Check-in: how the session went. */
  feel?: 'easy' | 'good' | 'tough';
  /** When it was proven (ms, trusted clock). */
  at: number;
  /** Timer: minutes that ran. */
  minutes?: number;
  /** Photo: fingerprint (also kept in AppState.proofHashes). */
  hash?: string;
}

/** A running quest timer. Only one at a time: you can't meditate and read at once. */
export interface QuestTimer {
  questId: string;
  /** Day key (daily quests) or week key (weekly) it was started for. */
  periodKey: string;
  minutes: number;
  /** Time already done before the current run (pauses). */
  doneMs: number;
  /** When the current run started; null while paused. */
  runningSince: number | null;
}

export type GoalTimeframe = 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface LongTermGoal {
  id: string;
  title: string;
  description?: string;
  timeframe: GoalTimeframe;
  target: number;
  unit: string;
  progress: number;
  icon: string;
  createdAt: string;
  completedAt?: string;
  /** What sort of goal this is, so the app can offer a journal and tips (books, sport...). */
  kind?: 'books' | 'sport' | 'meditation' | 'skill' | 'art';
  /** Journal: each book read, each session done. Newest last. */
  log?: GoalLogEntry[];
  /** Overhaul stage 1: progress added per day (YYYY-MM-DD → amount), for the daily limit. Last ~400 days. */
  credits?: Record<string, number>;
}

/** One line in a goal's journal: a book, a sport session, a meditation... */
export interface GoalLogEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** Book title, or what you practised. */
  text?: string;
  /** Genre, sport or meditation type. */
  tag?: string;
  minutes?: number;
  /** How much it added to the goal (1 book, 5 km...). */
  amount: number;
}

export interface QuickTask {
  id: string;
  text: string;
  done: boolean;
  /** Starred as one of today's top priorities (at most three). */
  top?: boolean;
}

/** A real-life treat you set yourself and buy with shards (e.g. "1 hour of gaming"). */
export interface CustomReward {
  id: string;
  title: string;
  icon: string;
  /** Price in shards. */
  cost: number;
}

/** A reward bought: kept so the shards spent stay spent even if the reward is edited or deleted. */
export interface Redemption {
  id: string;
  rewardId: string;
  title: string;
  icon: string;
  cost: number;
  at: string;
}

export interface DayLog {
  date: string;
  completedQuestIds: string[];
  xpEarned: number;
  /** XP held back today by the per-type daily cap (B8, round 2). Optional. */
  xpCapped?: number;
  perfectDay: boolean;
  dailyQuestCount: number;
  /** Notes written on individual quests (e.g. Gratitude x3), keyed by quest id. */
  notes?: Record<string, string>;
  /** Freeform journal entry for the day, independent of any quest. */
  freeNote?: string;
  /** One-off, non-recurring to-dos for the day. */
  quickTasks?: QuickTask[];
  /** Progress on number-based quests, keyed by quest id. */
  progress?: Record<string, number>;
  /** XP multiplier for today from a daily-box boost (e.g. 1.5 or 2). */
  xpBoost?: number;
  /** Legendary collection XP bonus (percent) that applied to this day. */
  bonusPct?: number;
  /** Extra XP today from item rarity bonuses (lib/perks.ts). */
  perkXp?: number;
  /** Item bonus percent stamped per quest when it was ticked. */
  perkPct?: Record<string, number>;
  /** Daily quests swapped for something else today (Quest Swap), keyed by the original quest id. */
  swaps?: Record<string, { title: string; description?: string; icon: string }>;
  /** Daily quests skipped with a Skip Pass: they count as done for streaks and perfect days, but give no XP. */
  skipped?: string[];
  /** Proof answers ("what did you read?"), keyed by quest id. */
  proofs?: Record<string, string>;
  /** Overhaul stage 1: quests proven today (timer, photo, real steps), keyed by quest id. */
  verified?: Record<string, Proven>;
  /** Quests ticked without the proof they need: they count for the day and streak, but give no XP. */
  unproven?: string[];
  /** Each quest's XP, fixed when it was ticked (so changing difficulty afterwards can't add XP). */
  lockedXp?: Record<string, number>;
  /** Knowledge checks: wrong answers so far today, by quest. */
  quizWrong?: Record<string, number>;
  /** Quests that repeat an activity already rewarded today (e.g. a second "Meditate"): done, but 0 XP. */
  dupes?: string[];
  /** Quests finished while an XP boost ×2 was on (lib/boosts.ts, 2026-12-03). */
  xpBoosted?: string[];
  /** Quests finished while a coin boost ×2 was on. */
  coinBoosted?: string[];
  /** Extra coins from the coin boost on this day's quests (worked out by recomputeDailyLog). */
  boostCoins?: number;
}

export interface WeekLog {
  weekKey: string;
  completedQuestIds: string[];
  xpEarned: number;
  perfectWeek: boolean;
  weeklyQuestCount: number;
  notes?: Record<string, string>;
  progress?: Record<string, number>;
  verified?: Record<string, Proven>;
  unproven?: string[];
  lockedXp?: Record<string, number>;
  xpBoosted?: string[];
  coinBoosted?: string[];
  boostCoins?: number;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
}

export type AvatarSlot = 'skin' | 'expression' | 'hair' | 'hairColor' | 'outfit' | 'headwear' | 'face' | 'hands' | 'shoes' | 'backdrop' | 'pet';
export type CosmeticSlot = AvatarSlot;

/** The avatar's look: one item id per slot. */
export type Character = Record<AvatarSlot, string>;

/** A saved outfit: item ids per slot (references, never copies of items). Skin is never part of it. */
export interface SavedOutfit {
  id: string;
  name: string;
  look: Partial<Record<Exclude<AvatarSlot, 'skin'>, string>>;
  /** ISO times. */
  createdAt: string;
  updatedAt: string;
}

export type WeekdayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type PlanCategory = 'health' | 'eating' | 'mind' | 'study' | 'work' | 'money' | 'personal';

export interface PlanItem {
  id: string;
  category?: PlanCategory;
  /** Optional "HH:MM" (24h) start time; items without one sort after timed ones. */
  time?: string;
  text: string;
  /** Set on one-time items ("YYYY-MM-DD"): they show up on that date only and disappear afterwards. */
  date?: string;
  /** Optional short note, e.g. an address or what to bring. */
  note?: string;
}

/** A reusable Monday–Sunday routine. Not tied to any date — the same plan repeats every week. */
export interface WeekPlan {
  days: Record<WeekdayId, PlanItem[]>;
  /** Ticks only count for this ISO week; they clear automatically when a new week starts. */
  checkedWeekKey: string;
  checkedIds: string[];
  /** One-time items (dentist, exam, birthday…), each with a date. Past ones are removed automatically. */
  events?: PlanItem[];
}

export type MoneyKind = 'spending' | 'savings' | 'investing';

/** All money amounts are stored as integer cents to avoid floating-point drift. */
export interface MoneyAccount {
  id: string;
  name: string;
  kind: MoneyKind;
  amount: number;
}

export interface SpendCategory {
  id: string;
  name: string;
  icon: string;
  /** How much may be spent in this category per day, in cents. The daily limit is the sum of these. */
  dailyLimit: number;
  /** Money given to this category for the month (its "envelope"), in cents. */
  monthly?: number;
}

export interface Expense {
  id: string;
  date: string;
  amount: number;
  categoryId: string;
  /** Account the money came out of; refunded there if the expense is deleted. */
  accountId?: string;
  note?: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  icon: string;
  /** Target amount in cents. */
  target: number;
  /** The savings account that holds this goal's money; progress is that account's balance. */
  accountId: string;
  /** Optional planned saving per week, in cents, used to estimate when the goal is reached. */
  weekly?: number;
  createdAt: string;
}

/** Something you want to buy one day (wishlist). */
export interface WishItem {
  id: string;
  name: string;
  /** Price in cents. */
  price: number;
  icon: string;
  link?: string;
  /** YYYY-MM-DD it was added (for the 24-hour "do I still want it?" rule). */
  addedAt: string;
}

export interface MoneyState {
  currency: string;
  setupDone: boolean;
  accounts: MoneyAccount[];
  categories: SpendCategory[];
  expenses: Expense[];
  goals: SavingsGoal[];
  /** Crypto you hold; values come from live prices (or a price you type in). */
  crypto?: CryptoHolding[];
  /** Last prices fetched, per coin id, in the money currency. Kept so values show offline. */
  cryptoPrices?: { currency: string; fetchedAt: string; prices: Record<string, { price: number; change24h?: number }> };
  /** Bills and subscriptions that come out every month. */
  bills?: Bill[];
  /** Wishlist: things you'd like, before they become savings goals. */
  wishlist?: WishItem[];
  /** Money coming in, used by the money plan (cents per month). */
  income?: { monthly: number; kind: 'allowance' | 'salary' };
  /** Share of income to save, 0–1 (the plan suggests one). */
  saveRate?: number;
  /** What your money focuses on right now (sets the save-first share and tips). */
  mode?: 'balanced' | 'saver' | 'goal' | 'safety' | 'debt' | 'grow' | 'enjoy';
}

export interface CryptoHolding {
  id: string;
  /** CoinGecko id, e.g. "bitcoin". */
  coinId: string;
  symbol: string;
  name: string;
  /** How many coins (can be a fraction). */
  amount: number;
  /** What you paid in total, in cents (optional, for profit / loss). */
  invested?: number;
  /** Price per unit in cents, as the user typed it (prices are entered by hand for now). */
  manualPrice?: number;
  /** What kind of asset this is. Older saves have none: crypto. */
  assetType?: 'crypto' | 'stock' | 'metal' | 'other';
  /** When the price was last typed in (ISO date), so it's clear how fresh it is. */
  priceAt?: string;
}

export interface Bill {
  id: string;
  name: string;
  icon: string;
  /** Monthly amount in cents. */
  amount: number;
  /** Day of the month it's paid (1–31). */
  day: number;
  kind: 'bill' | 'subscription';
  /** How often it's paid; `amount` is per period. Older saves have none: monthly. */
  cycle?: 'weekly' | 'monthly' | 'yearly';
  /** Yearly ones: the month it renews (1–12). Weekly ones use `day` as the weekday (1 = Monday). */
  month?: number;
  /** Subscription check-up answer: do you really use it? */
  used?: 'yes' | 'rarely';
}

export interface RunRecord {
  id: string;
  date: string;
  km: number;
  seconds: number;
  source: 'gps' | 'manual';
}

export interface NoteEntry {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  color: 'none' | 'amber' | 'sky' | 'emerald' | 'violet' | 'rose';
  createdAt: string;
  updatedAt: string;
}

/** Which of your activity friends see (all on by default). */
export interface Sharing {
  quests: boolean;
  runs: boolean;
  streak: boolean;
  level: boolean;
  badges: boolean;
  /** Show me on the public weekly leaderboard (first name, level, weekly XP). Off unless turned on. */
  global?: boolean;
}

/**
 * Your profile showcase (2026-11-27): what other players see when they visit you. Your character,
 * level and real milestones always; your room, garage and collection only if you leave them on.
 */
export interface ShowcasePrefs {
  /** Who can open it: friends (default), everyone (also people on the public board), or nobody. */
  who: 'friends' | 'everyone' | 'nobody';
  room: boolean;
  garage: boolean;
  stats: boolean;
  collection: boolean;
  /** Up to 3 achievement ids to show first (unset = your best ones). */
  featured?: string[];
}

export interface Prefs {
  /** Your own emote (char/anim.ts EMOTES), played when you tap your character (2026-12-02). */
  emote?: string;
  /** A completed Journey chapter chosen for the player's own window, starting at zero. */
  journeyWindow?: number;
  /** Personal races use existing quest history. A teasing voice requires an explicit choice. */
  echoMode?: 'friendly' | 'bold' | 'off';
  /** Home screen shortcuts in the player's chosen order. */
  homeTools?: string[];
  /** Replace one existing motivational reminder, only while a race is enabled. */
  echoReminder?: boolean;
  /** First step saved for a later day. Treat this like diary text in backups. */
  tomorrowNote?: { text: string; day: string };
  /** Some days a quest asks for a bit more, less, or a different version (on unless turned off). */
  dailyTwists?: boolean;
  /** Scroll lock: how many quests to finish before social apps count as unlocked (off when unset or 0). */
  scrollLock?: number;
  /** Count steps by itself whenever the app is open (false = only when you press Count steps). */
  stepsAuto?: boolean;
  language: string;
  theme: 'dark' | 'light' | 'system';
  timeFormat: 'auto' | '12' | '24';
  sounds: boolean;
  haptics: boolean;
  reduceMotion: boolean;
  splash: boolean;
  /** Simple mode: hides the extra cards so the app is easy for a first-timer. */
  simple: boolean;
  /** Daily boost card: famous quotes, Bible verses, both, or hidden. */
  daily: 'quotes' | 'verses' | 'both' | 'off';
  /** Motivational reminders (when the app is installed and notifications are allowed). */
  nudges: boolean;
  /** Evening check time for the "you haven't done a quest yet" reminder, HH:MM. */
  nudgeTime: string;
  /** Motivational notifications a day (1–4, default 4). */
  nudgesPerDay?: number;
  /** Quiet hours: no notifications before nudgeFrom or after nudgeTo ("HH:MM"). */
  nudgeFrom?: string;
  nudgeTo?: string;
  /** Easier reading: bigger gaps, text and line spacing for people who find dense screens hard to read. */
  reading?: 'normal' | 'roomy' | 'extra';
  /** Which side of the room the walk pad sits on (2026-11-27, default right). */
  walkPad?: 'left' | 'right';
}

export type Accent = 'squzo' | 'flame' | 'cyber' | 'amber' | 'ocean' | 'emerald' | 'violet' | 'rose' | 'sunset' | 'pink' | 'teal' | 'lime' | 'indigo';
export type BgTheme = 'obsidian' | 'nebula' | 'graphite' | 'midnight' | 'black' | 'aurora' | 'ember' | 'deepsea' | 'candy';
export interface Appearance {
  accent: Accent;
  background: BgTheme;
  /** True once the user picked a theme themselves (so new defaults don't override it). */
  chosen?: boolean;
}

export type FocusArea = 'health' | 'mind' | 'study' | 'money' | 'work' | 'sleep';

export interface Profile {
  name: string;
  focusAreas: FocusArea[];
  wakeTime: string;
  bedTime: string;
  /** Optional. Tailors a few health tips, the water goal and the starting character. */
  gender?: 'female' | 'male' | 'unsaid';
}

/** One logged night. `date` is the morning you woke up (YYYY-MM-DD). */
export interface SleepEntry {
  id: string;
  date: string;
  start: string;
  end: string;
  hours: number;
  /** How you felt waking up: 1 tired, 2 okay, 3 rested. */
  feel?: 1 | 2 | 3;
}

export interface SleepState {
  band?: 'kid' | 'teen' | 'young' | 'adult' | 'senior';
  /** Your own sleep need in hours (defaults to the middle of your age group's range). */
  needHours?: number;
  /** Minutes it usually takes you to fall asleep. */
  fallAsleep?: number;
  /** Set when you tap "Going to sleep"; cleared when you wake. */
  sleepingSince?: string;
  log?: SleepEntry[];
}

/** 1 = awful … 5 = great */
export type Mood = 1 | 2 | 3 | 4 | 5;

export type DecorSlot =
  | 'wall' | 'floor' | 'window' | 'light' | 'poster' | 'art' | 'shelf'
  | 'bed' | 'lamp' | 'seat' | 'table' | 'rug' | 'plant' | 'desk' | 'tech' | 'chair' | 'collectible';

/** How a car is customised (each part is bought once, then usable on every car). */
export interface CarMods {
  rim?: string;
  spoiler?: string;
  kit?: string;
  stance?: string;
  /** Decals / race livery (added 2026-11-16). */
  livery?: string;
  /** Rim finish: silver, black, white, bronze, gold. */
  rimColor?: string;
  /** Window tint (added 2026-12-04): none, light, dark, limo, ice, mirror. Cars only. */
  tint?: string;
  /** Neon light under the vehicle (added 2026-12-04): none or a colour name. */
  glow?: string;
  /**
   * Garage expansion (2026-12-09). All optional, so older saves keep working unchanged.
   * finish: paint finish (gloss, matte, metallic, pearl, satin, chrome, shift, candy, flake).
   * Two-wheelers only: exhaust, screen, seat (saddle on bicycles), bars, mirrors, decal, fairing, tyre.
   */
  finish?: string;
  exhaust?: string;
  screen?: string;
  seat?: string;
  bars?: string;
  mirrors?: string;
  decal?: string;
  fairing?: string;
  tyre?: string;
}

/** Your World: home, decor, vehicles. Item lists live in src/world/catalog.ts; only ids are saved. */
export interface WorldState {
  /** The home you live in now. */
  property: string;
  /** What's placed in each spot (unset = the home's own wall/floor or the default). */
  decor: Partial<Record<DecorSlot, string>>;
  /** Coins paid per world item id (homes, decor, vehicles, paint, garage spots). */
  paid: Record<string, number>;
  /** The vehicle shown in the garage. */
  vehicle?: string;
  /** Paint per vehicle id. */
  paints?: Record<string, string>;
  /** Wheels, spoiler, body kit and stance per car id (added 2026-11-14). */
  mods?: Record<string, CarMods>;
  /** Legendary milestone picks already used (ids from LEGENDARY_PICKS). */
  picks?: string[];
  /** The garage place you chose (GARAGE_ENVS id). */
  garage?: string;
  /** Which garage decoration shows in each slot (GarageSlot → upgrade id, or 'none'). Unset = the best one you own (2026-12-09). */
  garageDecor?: Record<string, string>;
  /** Your own wall / floor colour, painted over whatever wall or floor you have (2026-11-16). */
  tints?: { wall?: string; floor?: string };
  /** Size of each wall art piece (2026-11-16). */
  sizes?: Partial<Record<'poster' | 'art', 's' | 'm' | 'l'>>;
  /** Extra shelves and collectibles you placed anywhere in the room (2026-11-17). x/y = top-left in room units. */
  extras?: Array<{ id: string; x: number; y: number }>;
  /** Free decorating (2026-11-27): every movable decoration and where it is. Unset = built from the old spots. */
  layout?: PlacedDecor[];
  /** Last room tidy-up that ran on this save (see tidyLayout, 2026-12-02). */
  tidy?: number;
  /** Vehicles you sold, oldest first (world/sell.ts, 2026-12-03). */
  sales?: VehicleSale[];
}

/** One vehicle sale: what was paid for it and the coins you got back. `tx` makes a repeated request a no-op. */
export interface VehicleSale {
  tx: string;
  id: string;
  paid: number;
  coins: number;
  /** ISO time of the sale. */
  at: string;
  /** Given away for free (coins is 0). A free starter you gave away is no longer owned (2026-12-06). */
  gift?: boolean;
}

/** One decoration placed in the room; x/y = top-left in room units, s = size (wall art). */
export interface PlacedDecor {
  uid: string;
  id: string;
  x: number;
  y: number;
  s?: 's' | 'm' | 'l';
}

/** XP boost ×2 and coin boost ×2 (master plan task 5). */
export type BoostKind = 'xp' | 'coin';
export interface ActiveBoost {
  /** Trusted ms (lib/clock.ts now()) when it was switched on, and when it ends. */
  start: number;
  end: number;
}
export interface Boosts {
  /** Boosts you own and haven't used yet. */
  xp: number;
  coin: number;
  active?: Partial<Record<BoostKind, ActiveBoost>>;
}

export interface AppState {
  quests: Quest[];
  goals: LongTermGoal[];
  dayLogs: Record<string, DayLog>;
  weekLogs: Record<string, WeekLog>;
  unlockedAchievements: UnlockedAchievement[];
  lastOpenedDate: string;
  wildcardEnabled: boolean;
  character: Character;
  /** Saved outfits (master plan task 8, 2026-12-03): named looks that point at items you own. */
  outfits?: SavedOutfit[];
  /** Weekly friends competition prizes already collected: ISO week → place (task 7). */
  weeklyPrizes?: Record<string, number>;
  /** Avatar items bought with shards. */
  unlockedCosmeticIds: string[];
  /** Shards paid for each bought item, so later price changes don't change your balance. */
  purchases?: Record<string, number>;
  /** Avatar items won from reward chests. */
  wonCosmeticIds: string[];
  chestsOpened: number;
  /** Shards granted by chests once every item is already owned. */
  bonusShards: number;
  /** Seasonal events (overhaul stage 4): calendar doors opened, by event key ("xmas-2026": [1, 2]). */
  events?: Record<string, number[]>;
  /** Overhaul stage 1: the one quest timer that's running or paused. */
  questTimer?: QuestTimer;
  /** Fingerprints of photos used as proof (newest last, capped), so a photo can't be used twice. */
  proofHashes?: string[];
  /** XP earned outside quests, e.g. 10% of what you spend in the shop (2026-11-17). */
  bonusXp?: number;
  /** One-off coin gifts already paid out, by gift id, so a gift can never land twice. */
  gifts?: string[];
  weekPlan: WeekPlan;
  money: MoneyState;
  /** False only for brand-new users who haven't been through first-run setup. */
  onboarded: boolean;
  profile: Profile;
  /** Daily mood check-in, keyed by YYYY-MM-DD. */
  moods: Record<string, Mood>;
  /** Minutes of focus-timer time completed, keyed by YYYY-MM-DD. */
  focusMinutes: Record<string, number>;
  /** Runs recorded with the run tracker (or added by hand). */
  runs: RunRecord[];
  /** Bumped when built-in content changes, so existing saves get new default quests once. */
  contentVersion: number;
  appearance: Appearance;
  prefs: Prefs;
  /** Free-form notes (the Notes side of the diary). */
  notes: NoteEntry[];
  /** Daily box: last date it was opened, and what it gave. */
  dailyBox: { lastOpened: string | null; lastReward: unknown };
  questSwaps: number;
  /** Skip Passes (rare chest / daily box prize): skip one daily quest without breaking the streak. */
  skipPasses: number;
  /** Getting-started progress and tab explainers already seen (e.g. "visit:plan", "hint:money"). */
  guide?: string[];
  /** Last day the streak pop-up was shown (once a day, on the first quest). */
  streakPopDate?: string;
  /** What friends can see. Money, plans, diary and notes are never shared. */
  sharing?: Sharing;
  showcase?: ShowcasePrefs;
  /** Real-life rewards bought with shards. */
  rewards?: CustomReward[];
  /** Rewards bought so far (newest last). */
  redemptions?: Redemption[];
  streakShields: number;
  /** Days a Streak Shield covered; they count as perfect for the streak only. */
  shieldedDates: string[];
  /** Coins spent buying streak shields (in the You tab). */
  shieldCoinsSpent?: number;
  /** Season tiers claimed, by season ("2026-11": [0, 1]). */
  seasonClaims?: Record<string, number[]>;
  /** Extra reward chests won from the daily box. */
  bonusChests: number;
  /** Secret address an iPhone Shortcut uses to send today's Apple Health steps (see healthSteps.ts). */
  stepsToken?: string;
  /** The last step total that came from Apple Health (or a ?steps= link) and when. */
  stepSync?: { date: string; steps: number; at: string };
  /** Daily rewards track: the day (1–7) claimed last, when, and how many in a row this week. */
  checkIn?: { day: number; last: string; inARow: number };
  /** Sleep calculator settings and sleep log. */
  sleep?: SleepState;
  createdAt: string;
  /** Home, garage and vehicles (added in content v4; missing on older saves). */
  world?: WorldState;
  /** Squads you're in, by their join code (round 2, optional). */
  squads?: string[];
  /** Challenges you joined (round 2, optional). */
  challenges?: JoinedChallenge[];
  /** Invite rewards: who invited you, and rewards already paid (round 2, optional). */
  invite?: { by?: string; claimed?: string[] };
  /** Discover quests (2026-12-01): ids already given (oldest first) and the day you last asked for another. */
  discover?: { seen: string[]; swapDay?: string };
  /** Curios found in your home: day → curio id (lib/curios.ts, 2026-12-01). */
  curios?: { found: Record<string, string> };
  /** Knowledge cards read: day → card id (data/knowledge.ts, 2026-12-01). */
  knowledge?: { read: Record<string, string> };
  /** Boosts you own and the ones running (2026-12-03, optional). */
  boosts?: Boosts;
  /** Generated challenges (quest overhaul, 2026-12-06, optional). */
  gen?: GenState;
  /** The Daily 5 quiz: spaced-review cards and each day's answers (2026-12-08, optional). */
  quiz?: import('./daily5').QuizState;
}

/** Generated challenges: your favourite category, what was offered, and weekly/monthly sets. */
export interface GenState {
  /** Favourite category: one challenge a day comes from it. */
  fav?: 'fitness' | 'discipline' | 'education' | 'finance' | 'productivity' | 'health' | 'social';
  /** Pool ids offered per day (last 60 days), including ones rerolled away. */
  offers: Record<string, string[]>;
  /** The day the daily reroll was used. */
  reroll?: string;
  /** Weekly ("2026-W49") and monthly ("2026-12") challenge sets. */
  periods?: Record<string, GenPeriod>;
}

export interface GenPeriod {
  items: Array<{ id: string; tier: 0 | 1 | 2 | 3 }>;
  /** Collected challenges: id → XP given. */
  claimed?: Record<string, number>;
  /** Answers given when collecting (e.g. the book you finished). */
  notes?: Record<string, string>;
}

/** A challenge quest: what to do each day. */
export interface ChallengeQuest {
  title: string;
  icon: string;
}

/** A challenge someone hosts (e.g. an athlete): fixed quests for 7, 14 or 30 days. */
export interface Challenge {
  code: string;
  title: string;
  hostName: string;
  days: 7 | 14 | 30;
  /** First day, YYYY-MM-DD. */
  start: string;
  quests: ChallengeQuest[];
  /** Finish badge icon. */
  badge: string;
}

/** A challenge you joined, with what you ticked each day (quest indexes). */
export interface JoinedChallenge extends Challenge {
  joinedAt: string;
  done: Record<string, number[]>;
  finishedAt?: string;
}

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'legend';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  tier: AchievementTier;
  category: string;
  metric: NumericStat;
  target: number;
  check: (stats: DerivedStats) => boolean;
}

export interface DerivedStats {
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  totalQuestsCompleted: number;
  totalPerfectDays: number;
  goalsCompleted: number;
  daysActive: number;
  availableShards: number;
  /** Reward chests earned so far: one per perfect day, perfect week and level reached. */
  chestsEarned: number;
  chestsAvailable: number;
  /** Days this week (Monday to today) with at least one quest done. */
  activeThisWeek: number;
  /** Missed days forgiven as rest days (one in any 7) so the streak carries on. */
  graceDates: string[];
  /** For badges: total focus minutes, km run, chests opened, nights of sleep logged, mood check-ins, money goals reached, perfect weeks. */
  focusTotal: number;
  kmRun: number;
  chestsOpened: number;
  nightsLogged: number;
  moodDays: number;
  savingsReached: number;
  perfectWeeks: number;
  /** Free-content milestones (2026-12-01): curios found, knowledge cards read, lessons passed. */
  curiosFound: number;
  cardsRead: number;
  lessonsLearned: number;
  /** Daily 5 quiz (2026-12-09): best streak, finished quiz days, days with all five right. */
  quizBest: number;
  quizDays: number;
  quizPerfect: number;
}

/** The stats that are plain numbers (what achievements can count). */
export type NumericStat = { [K in keyof DerivedStats]: DerivedStats[K] extends number ? K : never }[keyof DerivedStats];
