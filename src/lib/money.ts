import type { Expense, MoneyAccount, MoneyKind, MoneyState, SpendCategory } from './types';
import { addDaysToKey, todayKey } from './date';
import { locale } from './locale';
import { tl } from './i18n';
import { Lp, isLt } from './lang';

export const MONEY_KINDS: Array<{ id: MoneyKind; label: string; short: string; color: string; hint: string }> = [
  // Getters: the words follow the chosen language.
  {
    id: 'spending',
    color: '#0891b2',
    get label() {
      return tl('kind.spending');
    },
    get short() {
      return tl('kind.spendingShort');
    },
    get hint() {
      return tl('kind.spendingHint');
    },
  },
  {
    id: 'savings',
    color: '#16a34a',
    get label() {
      return tl('kind.savings');
    },
    get short() {
      return tl('kind.savings');
    },
    get hint() {
      return tl('kind.savingsHint');
    },
  },
  {
    id: 'investing',
    color: '#9333ea',
    get label() {
      return tl('kind.investing');
    },
    get short() {
      return tl('kind.investing');
    },
    get hint() {
      return tl('kind.investingHint');
    },
  },
];

export function kindMeta(kind: MoneyKind) {
  return MONEY_KINDS.find((k) => k.id === kind)!;
}

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'PLN', 'CAD', 'AUD', 'CHF', 'SEK', 'NOK', 'DKK', 'CZK', 'UAH', 'TRY', 'INR', 'NGN', 'ZAR', 'PHP', 'BRL', 'MXN'];

const REGION_CURRENCY: Record<string, string> = {
  US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK',
  UA: 'UAH', TR: 'TRY', IN: 'INR', NG: 'NGN', ZA: 'ZAR', PH: 'PHP', BR: 'BRL', MX: 'MXN',
  DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR', PT: 'EUR', FI: 'EUR',
  GR: 'EUR', LT: 'EUR', LV: 'EUR', EE: 'EUR', SK: 'EUR', SI: 'EUR', HR: 'EUR', LU: 'EUR', MT: 'EUR', CY: 'EUR',
};

export function guessCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    return (region && REGION_CURRENCY[region]) || 'USD';
  } catch {
    return 'USD';
  }
}

export const DEFAULT_SPEND_CATEGORIES: SpendCategory[] = [
  { id: 'food', name: 'Food & drinks', icon: '🍔', dailyLimit: 0 },
  { id: 'transport', name: 'Transport', icon: '🚌', dailyLimit: 0 },
  { id: 'fun', name: 'Fun', icon: '🎮', dailyLimit: 0 },
  { id: 'other', name: 'Other', icon: '🛍️', dailyLimit: 0 },
];

/** Default split of a daily limit across the starter categories. */
const DEFAULT_WEIGHTS: Record<string, number> = { food: 50, transport: 20, fun: 20, other: 10 };

export function createEmptyMoney(): MoneyState {
  return {
    currency: 'USD',
    setupDone: false,
    accounts: [],
    categories: DEFAULT_SPEND_CATEGORIES.map((c) => ({ ...c })),
    expenses: [],
    goals: [],
  };
}

export function moneyId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatMoney(cents: number, currency: string, opts: { compact?: boolean } = {}): string {
  // Compact mode shortens big numbers ($12.5K) and drops ".00" on whole amounts, but never shows "$110.5".
  const useCompact = opts.compact && Math.abs(cents) >= 1000000;
  const whole = cents % 100 === 0;
  try {
    return new Intl.NumberFormat(locale(), {
      style: 'currency',
      currency,
      notation: useCompact ? 'compact' : 'standard',
      ...(useCompact
        ? { maximumFractionDigits: 1 }
        : { minimumFractionDigits: opts.compact && whole ? 0 : 2, maximumFractionDigits: opts.compact && whole ? 0 : 2 }),
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/** "12,50" / "12.5" / "1 200" → cents. Returns null for anything that isn't a non-negative number. */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[\s ]/g, '').replace(',', '.');
  if (!cleaned || !/^\d*\.?\d{0,2}$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function totalByKind(accounts: MoneyAccount[], kind: MoneyKind): number {
  return accounts.filter((a) => a.kind === kind).reduce((s, a) => s + a.amount, 0);
}

export function dailyLimit(categories: SpendCategory[]): number {
  return categories.reduce((s, c) => s + c.dailyLimit, 0);
}

export function expensesOn(expenses: Expense[], date: string): Expense[] {
  return expenses.filter((e) => e.date === date);
}

export function spentOn(expenses: Expense[], date: string, categoryId?: string): number {
  return expensesOn(expenses, date)
    .filter((e) => !categoryId || e.categoryId === categoryId)
    .reduce((s, e) => s + e.amount, 0);
}

export function lastNDays(n: number, today: string = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDaysToKey(today, i - (n - 1)));
}

/** Split a daily total across categories: in proportion to their current limits if any are set, else the default weights. */
export function splitDailyLimit(categories: SpendCategory[], total: number): SpendCategory[] {
  if (categories.length === 0) return categories;
  const useCurrent = dailyLimit(categories) > 0;
  const weights = categories.map((c) => (useCurrent ? c.dailyLimit : (DEFAULT_WEIGHTS[c.id] ?? 10)));
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const amounts = weights.map((w) => Math.floor((total * w) / weightSum));
  amounts[0] += total - amounts.reduce((a, b) => a + b, 0);
  return categories.map((c, i) => ({ ...c, dailyLimit: amounts[i] }));
}

export const GOAL_PRESETS: Array<{ name: string; icon: string }> = [
  { name: 'Car', icon: '🚗' },
  { name: 'Emergency fund', icon: '🛟' },
  { name: 'Phone', icon: '📱' },
  { name: 'Laptop', icon: '💻' },
  { name: 'Trip', icon: '✈️' },
];

export interface GoalProgress {
  saved: number;
  remaining: number;
  pct: number;
  reached: boolean;
  /** Weeks left at the planned weekly amount, if one is set. */
  weeksLeft: number | null;
  eta: Date | null;
}

export function goalProgress(saved: number, target: number, weekly: number | undefined, now: Date = new Date()): GoalProgress {
  const remaining = Math.max(0, target - saved);
  const pct = target > 0 ? Math.min(100, Math.max(0, (saved / target) * 100)) : 0;
  const reached = target > 0 && saved >= target;
  const weeksLeft = !reached && weekly && weekly > 0 ? Math.ceil(remaining / weekly) : null;
  const eta = weeksLeft !== null ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + weeksLeft * 7) : null;
  return { saved, remaining, pct, reached, weeksLeft, eta };
}

export function formatWeeks(weeks: number): string {
  const w = (n: number) => `${n} ${Lp(n, ['week', 'weeks'], ['savaitės', 'savaičių', 'savaičių'])}`;
  const mo = (n: number) => `${n} ${Lp(n, ['month', 'months'], ['mėnesio', 'mėnesių', 'mėnesių'])}`;
  const y = (n: number) => `${n} ${Lp(n, ['year', 'years'], ['metų', 'metų', 'metų'])}`;
  if (weeks < 9) return w(weeks);
  const months = Math.round(weeks / 4.345);
  if (months < 24) return mo(months);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest ? `${y(years)} ${mo(rest)}` : y(years);
}

/**
 * The app's own default names (starter categories, accounts, goal ideas) in the app's language.
 * They're saved in English; names you typed yourself are shown as you wrote them (2026-12-14 audit).
 */
const MONEY_NAMES_LT: Record<string, string> = {
  'Food & drinks': 'Maistas ir gėrimai', Transport: 'Transportas', Fun: 'Pramogos', Other: 'Kita', Wallet: 'Piniginė', Savings: 'Santaupos', Investments: 'Investicijos',
  Car: 'Automobilis', 'Emergency fund': 'Rezervinis fondas', Phone: 'Telefonas', Laptop: 'Nešiojamas kompiuteris', Trip: 'Kelionė', Cash: 'Grynieji', '52-week challenge': '52 savaičių iššūkis', 'Phone plan': 'Telefono planas', 'Game pass': 'Žaidimų prenumerata', 'Bus pass': 'Autobuso bilietas', 'Cloud storage': 'Debesų saugykla', Gym: 'Sporto salė',
};
export const moneyName = (name: string): string => (isLt() ? MONEY_NAMES_LT[name] ?? name : name);
