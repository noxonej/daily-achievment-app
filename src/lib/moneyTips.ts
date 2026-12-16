import type { Bill, MoneyState } from './types';
import { addDaysToKey, parseKey, todayKey } from './date';
import { dailyLimit, formatMoney, lastNDays, moneyName, spentOn, totalByKind } from './money';
import { L, Lf } from './lang';
import { cryptoTotal } from './crypto';
import { hashString } from './hash';

export interface MoneyTip {
  id: string;
  icon: string;
  title: string;
  text: string;
  tone: 'good' | 'warn' | 'idea';
}

/** Monthly cost of bills and subscriptions, in cents. */
/** What a bill or subscription costs per month, whatever its billing period (in cents). */
export function monthlyCost(b: Pick<Bill, 'amount' | 'cycle'>): number {
  if (b.cycle === 'yearly') return b.amount / 12;
  if (b.cycle === 'weekly') return (b.amount * 52) / 12;
  return b.amount;
}

export function billsPerMonth(money: MoneyState, kind?: Bill['kind']): number {
  return Math.round((money.bills ?? []).filter((b) => !kind || b.kind === kind).reduce((s, b) => s + monthlyCost(b), 0));
}

/** The next date a bill is paid, for its billing period. */
export function billDue(b: Pick<Bill, 'day' | 'cycle' | 'month'>, today: string = todayKey()): string {
  const t = parseKey(today);
  if (b.cycle === 'weekly') {
    const target = Math.min(7, Math.max(1, b.day)) % 7; // 1..7 (Mon..Sun) -> JS 1..6,0
    const diff = (target - t.getDay() + 7) % 7;
    return todayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() + diff));
  }
  if (b.cycle === 'yearly') {
    const m = Math.min(12, Math.max(1, b.month ?? t.getMonth() + 1)) - 1;
    const at = (y: number) => new Date(y, m, Math.min(b.day, new Date(y, m + 1, 0).getDate()));
    const d = at(t.getFullYear()) < new Date(t.getFullYear(), t.getMonth(), t.getDate()) ? at(t.getFullYear() + 1) : at(t.getFullYear());
    return todayKey(d);
  }
  return nextDue(b.day, today);
}

/** Spending per category over a date range (inclusive), biggest first. */
export function spendByCategory(money: MoneyState, from: string, to: string) {
  const totals = new Map<string, number>();
  for (const e of money.expenses) {
    if (e.date < from || e.date > to) continue;
    totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amount);
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount, category: money.categories.find((c) => c.id === categoryId) }))
    .sort((a, b) => b.amount - a.amount);
}

export function monthStart(today: string = todayKey()): string {
  return `${today.slice(0, 8)}01`;
}

/**
 * Tips based on the person's own numbers: where money goes, limits, savings, bills and risk.
 * Ordered most useful first. Amounts are formatted in their currency.
 */
export function smartTips(money: MoneyState, today: string = todayKey()): MoneyTip[] {
  const fmt = (c: number) => formatMoney(c, money.currency, { compact: true });
  const tips: MoneyTip[] = [];
  const spending = totalByKind(money.accounts, 'spending');
  const savings = totalByKind(money.accounts, 'savings');
  const investing = totalByKind(money.accounts, 'investing');
  const crypto = cryptoTotal(money);
  const total = spending + savings + investing + crypto;
  const limit = dailyLimit(money.categories);
  const week = lastNDays(7, today);
  const weekSpent = week.reduce((s, d) => s + spentOn(money.expenses, d), 0);
  const overDays = limit > 0 ? week.filter((d) => spentOn(money.expenses, d) > limit).length : 0;
  const month = spendByCategory(money, addDaysToKey(today, -29), today);
  const monthSpent = month.reduce((s, x) => s + x.amount, 0);
  const bills = billsPerMonth(money);

  if (money.expenses.length === 0) {
    tips.push({
      id: 'track',
      icon: '✍',
      title: L('Write down every spend for a week', 'Savaitę užrašinėk kiekvieną išlaidą'),
      text: L("Tap \"I spent money\" each time you buy something, even small things. After a week you'll see exactly where your money goes. Most people are surprised.", 'Kaskart ką nors pirkdamas, net smulkmeną, bakstelėk „Išleidau pinigų“. Po savaitės tiksliai matysi, kur dingsta pinigai. Dauguma nustemba.'),
      tone: 'idea',
    });
  }

  if (overDays >= 3) {
    tips.push({
      id: 'over',
      icon: '⚠',
      title: Lf(`Over your limit ${overDays} of the last 7 days`, `Viršijai limitą ${overDays} iš paskutinių 7 dienų`, 'Over your limit {0} of the last 7 days', [overDays]),
      text: L('Either the limit is too tight or spending crept up. Pick one: lower one category you can live without, or raise the limit to something honest you can actually stick to.', 'Arba limitas per griežtas, arba išlaidos pamažu išaugo. Pasirink: sumažink kategoriją, be kurios gali apsieiti, arba pakelk limitą iki sąžiningo, kurio tikrai laikysiesi.'),
      tone: 'warn',
    });
  } else if (limit > 0 && weekSpent > 0 && overDays === 0) {
    tips.push({
      id: 'under',
      icon: '🏆',
      title: L('Under your limit all week', 'Visą savaitę neviršijai limito'),
      text: Lf(`Nice discipline. You could save the difference: at this pace that's about ${fmt(Math.max(0, limit * 7 - weekSpent))} a week you didn't need.`, `Puiki disciplina. Skirtumą galėtum sutaupyti: tokiu tempu tai apie ${fmt(Math.max(0, limit * 7 - weekSpent))} per savaitę, kurių tau nereikėjo.`, 'Nice discipline. You could save the difference: at this pace that\'s about {0} a week you didn\'t need.', [fmt(Math.max(0, limit * 7 - weekSpent))]),
      tone: 'good',
    });
  }

  const top = month[0];
  if (top && monthSpent > 0 && top.amount / monthSpent >= 0.35 && month.length > 1) {
    const share = Math.round((top.amount / monthSpent) * 100);
    tips.push({
      id: 'top',
      icon: top.category?.icon ?? '💸',
      title: Lf(`${share}% of your spending is ${top.category?.name ?? 'one category'}`, `${share} % tavo išlaidų sudaro „${top.category ? moneyName(top.category.name) : 'viena kategorija'}“`, '{0}% of your spending is {1}', [share, top.category ? moneyName(top.category.name) : L('one category', 'viena kategorija')]),
      text: Lf(`That's ${fmt(top.amount)} in 30 days. Cutting it by a quarter would free up about ${fmt(Math.round(top.amount / 4))} a month, or ${fmt(Math.round((top.amount / 4) * 12))} a year.`, `Tai ${fmt(top.amount)} per 30 dienų. Sumažinus ketvirtadaliu, atsilaisvintų apie ${fmt(Math.round(top.amount / 4))} per mėnesį arba ${fmt(Math.round((top.amount / 4) * 12))} per metus.`, 'That\'s {0} in 30 days. Cutting it by a quarter would free up about {1} a month, or {2} a year.', [fmt(top.amount), fmt(Math.round(top.amount / 4)), fmt(Math.round((top.amount / 4) * 12))]),
      tone: 'idea',
    });
  }

  const recent = money.expenses.filter((e) => e.date >= week[0]);
  const small = recent.filter((e) => limit > 0 && e.amount <= limit * 0.25);
  if (small.length >= 6) {
    const sum = small.reduce((s, e) => s + e.amount, 0);
    tips.push({
      id: 'small',
      icon: '☕',
      title: Lf(`${small.length} small buys this week added up to ${fmt(sum)}`, `${small.length} smulkūs pirkiniai šią savaitę sudarė ${fmt(sum)}`, '{0} small buys this week added up to {1}', [small.length, fmt(sum)]),
      text: L('Little things (snacks, drinks, apps) are the easiest to cut because you barely notice them. Try a "no small buys" day twice a week.', 'Smulkmenas (užkandžius, gėrimus, programėles) lengviausia atsisakyti, nes jų beveik nepastebi. Du kartus per savaitę pabandyk dieną be smulkių pirkinių.'),
      tone: 'idea',
    });
  }

  if (bills > 0) {
    tips.push({
      id: 'bills',
      icon: '🧾',
      title: Lf(`Bills & subscriptions: ${fmt(bills)} a month`, `Sąskaitos ir prenumeratos: ${fmt(bills)} per mėnesį`, 'Bills & subscriptions: {0} a month', [fmt(bills)]),
      text: Lf(`That's ${fmt(bills * 12)} a year. Go through them once: cancel anything you didn't use in the last month. You can always sign up again.`, `Tai ${fmt(bills * 12)} per metus. Peržiūrėk jas kartą: atšauk viską, ko nenaudojai per pastarąjį mėnesį. Užsiregistruoti iš naujo visada galėsi.`, 'That\'s {0} a year. Go through them once: cancel anything you didn\'t use in the last month. You can always sign up again.', [fmt(bills * 12)]),
      tone: 'idea',
    });
  }

  if (savings === 0 && spending > 0) {
    tips.push({
      id: 'pay-yourself',
      icon: '🐷',
      title: L('Pay yourself first', 'Pirma sumokėk sau'),
      text: Lf(`Every time money comes in, move 10–20% to savings before you spend anything. With ${fmt(spending)} now, 10% is ${fmt(Math.round(spending / 10))}.`, `Kaskart gavęs pinigų, prieš ką nors išleisdamas perkelk 10–20 % į santaupas. Dabar turi ${fmt(spending)}, tad 10 % yra ${fmt(Math.round(spending / 10))}.`, 'Every time money comes in, move 10–20% to savings before you spend anything. With {0} now, 10% is {1}.', [fmt(spending), fmt(Math.round(spending / 10))]),
      tone: 'warn',
    });
  }

  const monthlySpend = monthSpent + bills;
  if (monthlySpend > 0 && savings < monthlySpend * 3) {
    tips.push({
      id: 'emergency',
      icon: '🛟',
      title: L('Build a safety cushion', 'Susikurk saugumo pagalvę'),
      text: Lf(`Aim for about 3 months of spending in savings (${fmt(monthlySpend * 3)} for you). It turns emergencies into small problems instead of big ones.`, `Siek turėti santaupų maždaug 3 mėnesių išlaidoms (tau tai ${fmt(monthlySpend * 3)}). Tada netikėtumai tampa mažomis, o ne didelėmis problemomis.`, 'Aim for about 3 months of spending in savings ({0} for you). It turns emergencies into small problems instead of big ones.', [fmt(monthlySpend * 3)]),
      tone: 'idea',
    });
  }

  if (money.goals.length === 0) {
    tips.push({
      id: 'goal',
      icon: '🎯',
      title: L('Give your savings a job', 'Duok santaupoms tikslą'),
      text: L('Money saved "for nothing" gets spent. Add a goal (a car, a laptop, a trip) and you will save faster because you can see it growing.', 'Pinigai, taupomi „šiaip sau“, išleidžiami. Pridėk tikslą (automobilį, kompiuterį, kelionę) ir taupysi greičiau, nes matysi, kaip jis auga.'),
      tone: 'idea',
    });
  }

  // Bills coming out in the next 3 days.
  for (const b of money.bills ?? []) {
    const due = billDue(b, today);
    const days = Math.round((parseKey(due).getTime() - parseKey(today).getTime()) / 86400000);
    if (days <= 3) {
      tips.push({
        id: `due-${b.id}`,
        icon: '🧾',
        title: days === 0
          ? Lf(`${b.name} (${fmt(b.amount)}) comes out today`, `${b.name} (${fmt(b.amount)}) bus nuskaičiuota šiandien`, '{0} ({1}) comes out today', [moneyName(b.name), fmt(b.amount)])
          : days === 1
            ? Lf(`${b.name} (${fmt(b.amount)}) comes out tomorrow`, `${b.name} (${fmt(b.amount)}) bus nuskaičiuota rytoj`, '{0} ({1}) comes out tomorrow', [moneyName(b.name), fmt(b.amount)])
            : Lf(`${b.name} (${fmt(b.amount)}) comes out in ${days} days`, `${b.name} (${fmt(b.amount)}) bus nuskaičiuota po ${days} d.`, '{0} ({1}) comes out in {2} {2|day|days}', [moneyName(b.name), fmt(b.amount), days]),
        text: L('Keep that much in your spending money so it does not catch you by surprise.', 'Laikyk tiek pinigų išlaidoms, kad tai tavęs neužkluptų netikėtai.'),
        tone: 'warn',
      });
    }
  }

  // How long a savings goal takes, and how much faster a little more each week would be.
  for (const g of money.goals.slice(0, 2)) {
    const saved = money.accounts.find((a) => a.id === g.accountId)?.amount ?? 0;
    const left = g.target - saved;
    if (left <= 0 || !g.weekly) continue;
    const weeks = Math.ceil(left / g.weekly);
    const faster = Math.ceil(left / (g.weekly * 1.5));
    if (weeks > 8) {
      tips.push({
        id: `pace-${g.id}`,
        icon: g.icon,
        title: Lf(`${g.name}: about ${weeks >= 104 ? `${Math.round(weeks / 52)} years` : `${weeks} weeks`} at ${fmt(g.weekly)} a week`, `${moneyName(g.name)}: apie ${weeks >= 104 ? `${Math.round(weeks / 52)} m.` : `${weeks} sav.`} taupant ${fmt(g.weekly)} per savaitę`, '{0}: about {1} at {2} a week', [g.name, weeks >= 104 ? `${Math.round(weeks / 52)} years` : `${weeks} weeks`, fmt(g.weekly)]),
        text: Lf(`Saving ${fmt(Math.round(g.weekly * 0.5))} more a week gets you there ${weeks - faster} weeks sooner. Small extra jobs or skipping one buy a week does it.`, `Taupydamas ${fmt(Math.round(g.weekly * 0.5))} daugiau per savaitę, tikslą pasieksi ${weeks - faster} sav. anksčiau. Užtenka mažų papildomų darbelių ar vieno praleisto pirkinio per savaitę.`, 'Saving {0} more a week gets you there {1} weeks sooner. Small extra jobs or skipping one buy a week does it.', [fmt(Math.round(g.weekly * 0.5)), weeks - faster]),
        tone: 'idea',
      });
    }
  }

  if (!money.income) {
    tips.push({
      id: 'plan',
      icon: '🧮',
      title: L('Make a money plan', 'Susidaryk pinigų planą'),
      text: L('Tell the app how much you get each month (Overview → Plan my money). It works out what to save and how much you can spend each day, based on your week.', 'Nurodyk programėlei, kiek gauni per mėnesį (Apžvalga → Suplanuok mano pinigus). Ji apskaičiuos, kiek taupyti ir kiek kasdien gali išleisti pagal tavo savaitę.'),
      tone: 'idea',
    });
  }

  if (total > 0 && crypto / total > 0.2) {
    tips.push({
      id: 'crypto-risk',
      icon: '₿',
      title: Lf(`${Math.round((crypto / total) * 100)}% of your money is in crypto`, `${Math.round((crypto / total) * 100)} % tavo pinigų yra kriptovaliutose`, '{0}% of your money is in crypto', [Math.round((crypto / total) * 100)]),
      text: L('Crypto can drop 50% or more in a few months. A common rule: keep it to a small slice (5–10%) of what you have, and only money you could lose without it hurting.', 'Kriptovaliutos per kelis mėnesius gali nukristi 50 % ar daugiau. Įprasta taisyklė: laikyk jose tik nedidelę dalį (5–10 %) to, ką turi, ir tik tokius pinigus, kuriuos galėtum prarasti be skausmo.'),
      tone: 'warn',
    });
  }

  if (investing + crypto === 0 && savings >= Math.max(monthlySpend * 3, 50000)) {
    tips.push({
      id: 'invest',
      icon: '📈',
      title: L('Your savings could be working', 'Tavo santaupos galėtų dirbti'),
      text: L("Once your safety cushion is done, money for 5+ years can go into a low-cost index fund. Time is your biggest advantage when you're young.", 'Kai saugumo pagalvė jau sukaupta, pinigus 5+ metams galima dėti į pigų indeksų fondą. Kol esi jaunas, laikas yra tavo didžiausias pranašumas.'),
      tone: 'idea',
    });
  }

  return tips;
}

/** Money basics everyone should know. One is featured each day. */
export const MONEY_LESSONS: Array<{ id: string; icon: string; title: string; text: string }> = [
  { id: '503020', icon: '🧮', title: 'The 50/30/20 rule', text: 'Split money that comes in: about 50% for needs, 30% for wants and 20% for saving and investing. If you live with parents, try saving even more while it is easy.' },
  { id: 'first', icon: '🐷', title: 'Pay yourself first', text: 'Move savings out the moment you get paid, not at the end of the month. What is left is what you can spend, so saving happens automatically.' },
  { id: '24h', icon: '⏳', title: 'The 24-hour rule', text: 'Want something that is not a need? Wait a day (a week for big things). Half the time the urge is gone, and the money stays with you.' },
  { id: 'compound', icon: '📈', title: 'Compound interest', text: 'Growth earns growth. 100 a month at 7% a year becomes about 17,000 in 10 years and 52,000 in 20. You only put in 12,000 and 24,000. Starting early matters more than starting big.' },
  { id: 'emergency', icon: '🛟', title: 'Emergency fund first', text: 'Before investing, save 3 months of spending. A broken phone or a lost job then does not turn into debt.' },
  { id: 'needs', icon: '⚖', title: 'Needs vs wants', text: 'Food, transport and rent are needs. A new hoodie, takeaway and skins are wants. Wants are fine, just decide on them on purpose, not by habit.' },
  { id: 'hours', icon: '⌚', title: 'Price in hours', text: 'Divide a price by what you earn per hour. A 60 jacket at 10 an hour costs 6 hours of your life. Is it worth that?' },
  { id: 'cpu', icon: '👟', title: 'Cost per use', text: 'Good shoes for 100 worn 300 times cost 33 cents a wear. Cheap ones for 30 that break after 30 wears cost 1 each. Quality is often cheaper.' },
  { id: 'debt', icon: '💳', title: 'Avoid expensive debt', text: 'Credit cards and "buy now, pay later" can cost 20–30% a year. If you cannot pay cash for a want, you cannot afford it yet.' },
  { id: 'index', icon: '🌍', title: 'Index funds', text: 'An index fund buys a small piece of hundreds of companies at once. Low fees and no guessing which stock wins. Most professionals do not beat them over time.' },
  { id: 'earn', icon: '🚀', title: 'Grow your income', text: 'Saving has a limit, earning does not. Learn a skill people pay for (design, editing, coding, a trade), and do small jobs. Your skills are your best investment.' },
  { id: 'inflation', icon: '🎈', title: 'Inflation', text: 'Prices rise a few percent a year, so cash under the bed slowly loses value. Savings accounts with interest and long-term investing help you keep up.' },
  { id: 'auto', icon: '🔁', title: 'Automate it', text: 'Set an automatic transfer to savings on payday. Good habits are easier when you do not have to remember them.' },
  { id: 'envelope', icon: '✉', title: 'The envelope method', text: 'Give each category a fixed amount for the week (food, fun, transport). When an envelope is empty, that spending stops until next week. The daily limits here work the same way.' },
  { id: 'scams', icon: '🔐', title: 'Spot money scams', text: 'Guaranteed returns, pressure to act now, or someone asking for passwords, codes or a crypto "seed phrase" are always a scam. No real company asks for those.' },
  { id: 'friends', icon: '🤝', title: 'Lending to friends', text: 'Only lend what you would be okay never getting back. It protects both the money and the friendship.' },
];

export const CRYPTO_LESSONS: Array<{ icon: string; title: string; text: string }> = [
  { icon: '🎢', title: 'It moves a lot', text: 'Bitcoin has fallen more than 70% several times and recovered. Only put in money you will not need for years and could lose without it hurting.' },
  { icon: '🥧', title: 'Keep it a small slice', text: 'Many people keep crypto to 5–10% of their money, with the rest in savings and regular investments.' },
  { icon: '🔐', title: 'Your seed phrase is the key', text: 'Whoever has the 12–24 recovery words owns the coins. Never type them into a website or share them. Support staff will never ask for them.' },
  { icon: '📅', title: 'Buy slowly (DCA)', text: 'Putting in the same small amount every week or month means you do not have to guess the right moment.' },
  { icon: '🧾', title: 'Taxes may apply', text: 'In many countries selling crypto for a profit is taxed. Keep a note of what you paid (you can enter it here).' },
  { icon: '🔞', title: 'Age rules', text: 'Most exchanges need you to be 18 or older. Under 18? Learning how it works now is still a great head start.' },
];

/** Same lesson all day, a different one tomorrow. */
export function lessonOfTheDay(today: string = todayKey()) {
  return MONEY_LESSONS[hashString(`lesson:${today}`) % MONEY_LESSONS.length];
}

/** Future value of saving `monthly` cents each month for `years` at `ratePct` a year (monthly compounding). */
export function futureValue(monthly: number, years: number, ratePct: number, start = 0): number {
  const r = ratePct / 100 / 12;
  const n = Math.round(years * 12);
  if (r === 0) return start + monthly * n;
  return start * Math.pow(1 + r, n) + monthly * ((Math.pow(1 + r, n) - 1) / r);
}

/** Next date ("YYYY-MM-DD") a bill paid on day `day` of the month comes out, from today. */
export function nextDue(day: number, today: string = todayKey()): string {
  const d = parseKey(today);
  const clamp = (y: number, m: number) => Math.min(day, new Date(y, m + 1, 0).getDate());
  let y = d.getFullYear();
  let m = d.getMonth();
  if (clamp(y, m) < d.getDate()) {
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(clamp(y, m)).padStart(2, '0')}`;
}

