import { ArrowLeftRight, Plus } from 'lucide-react';
import { SpendingWeek } from '../components/money/SpendingWeek';
import './moneyView.css';
import { PageHeader } from '../components/PageHeader';
import { useEffect, useState } from 'react';
import { WealthPackCard } from '../components/money/WealthPackCard';
import { SavePanel } from '../components/money/SavePanel';
import type { Expense, MoneyAccount, MoneyKind, SavingsGoal, SpendCategory } from '../lib/types';
import { todayKey } from '../lib/date';
import {
  CURRENCIES,
  GOAL_PRESETS,
  MONEY_KINDS,
  centsToInput,
  dailyLimit,
  formatWeeks,
  goalProgress,
  guessCurrency,
  kindMeta,
  moneyId,
  parseMoney,
  spentOn,
  splitDailyLimit,
  totalByKind,
  moneyName,
} from '../lib/money';
import { Segmented } from '../components/Segmented';
import { CryptoPanel } from '../components/money/CryptoPanel';
import { NotAdvice, TipsPanel, TipCard } from '../components/money/TipsPanel';
import { BillsCard, MonthCard, SubscriptionCalculator } from '../components/money/BillsCard';
import { WishlistCard } from '../components/money/WishlistCard';
import { BudgetCard } from '../components/money/BudgetCard';
import { MoneyPlanCard } from '../components/money/MoneyPlanCard';
import { CashCounter } from '../components/money/CashCounter';
import { cryptoTotal } from '../lib/crypto';
import { billsPerMonth, lessonOfTheDay, smartTips } from '../lib/moneyTips';
import { AmountInput, Field, card, inputClass, primaryBtn, secondaryBtn, useMoney } from '../components/money/ui';
import { isOwnFund } from '../store/reducer';
import { useCountUp } from '../lib/useCountUp';
import { useIntent } from '../lib/intents';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon, IconGrid } from '../components/Icon';
import { locale } from '../lib/locale';
import { t } from '../lib/prefs';
import { L, Lp, Lf } from '../lib/lang';

/** A money amount that counts up when a balance changes. */
function CountUp({ value, format }: { value: number; format: (cents: number) => string }) {
  return <>{format(useCountUp(value, 360))}</>;
}

export function MoneyView() {
  const { money, dispatch } = useMoney();
  const startExpense = useIntent('add-expense');
  const [expenseDraft, setExpenseDraft] = useState<Expense | 'new' | null>(startExpense ? 'new' : null);
  const [ledgerRevision, setLedgerRevision] = useState(0);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState<TransferPreset | null>(null);
  const [editing, setEditing] = useState<MoneyAccount | 'new' | null>(null);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | 'new' | null>(null);
  // Simple by design: Home has only what you use every day. Everything else is one tap away in Tools.
  const [tab, setTab] = useState<'home' | 'tools' | 'learn'>('home');
  const [tool, setTool] = useState<ToolId | null>(null);
  function goTo(id: string) {
    const map: Record<string, ToolId> = { 'money-plan': 'plan', budget: 'budget', bills: 'bills', wishlist: 'wishlist' };
    setTab('tools');
    setTool(map[id] ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const [countOpen, setCountOpen] = useState(false);

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-4 stagger">
      <div className="flex items-end justify-between gap-3">
        <PageHeader eyebrow={t('money.eyebrow')} title={t('nav.money')} info={{ title: t('money.infoTitle'), text: t('money.infoText') }} />
        {money.setupDone && (
          <select
            value={money.currency}
            onChange={(e) => dispatch({ type: 'MONEY_SET_CURRENCY', currency: e.target.value })}
            aria-label={t('money.currency')}
            className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-sm font-semibold text-slate-200 focus:outline-none focus:border-amber-400/60"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>

      {!money.setupDone ? (
        <SetupCard />
      ) : (
        <>
          <MoneyHero onExpense={() => setExpenseDraft('new')} onMove={() => setTransferOpen({})} />
          <Segmented
            value={tab}
            onChange={(v) => {
              setTab(v);
              setTool(null);
            }}
            options={[
              { id: 'home', label: L('Overview', 'Apžvalga'), icon: '💰' },
              { id: 'tools', label: L('Tools', 'Įrankiai'), icon: '🔧' },
              { id: 'learn', label: L('Learn', 'Mokykis'), icon: '💡' },
            ]}
          />
          {tab === 'learn' ? (
            <div className="animate-view-in">
              <TipsPanel />
            </div>
          ) : tab === 'tools' ? (
            <div key={tool ?? 'grid'} className="animate-view-in space-y-4">
              {!tool ? (
                <ToolGrid onOpen={setTool} />
              ) : (
                <>
                  <button onClick={() => setTool(null)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-white">
                    <Icon name="‹" size={18} /> {L('All tools', 'Visi įrankiai')}
                  </button>
                  {tool === 'month' && (
                    <>
                      <MonthSummary />
                      <MonthCard />
                      <SpendingWeek key={ledgerRevision} onRepeat={setExpenseDraft} />
                    </>
                  )}
                  {tool === 'plan' && <MoneyPlanCard onChangeMode={() => setTool('save')} />}
                  {tool === 'budget' && <BudgetCard />}
                  {tool === 'bills' && (
                    <>
                      <BillsCard />
                      <SubscriptionCalculator />
                    </>
                  )}
                  {tool === 'wishlist' && <WishlistCard />}
                  {tool === 'save' && <SavePanel onGo={goTo} />}
                  {tool === 'assets' && <CryptoPanel />}
                  {tool === 'accounts' && (
                    <AccountsCard
                      onCount={() => setCountOpen(true)}
                      onEdit={(a) => setEditing(a)}
                      onAdd={() => setEditing('new')}
                      onTransfer={() => setTransferOpen({})}
                    />
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="animate-view-in space-y-4">
              <SpendingWeek key={ledgerRevision} onRepeat={setExpenseDraft} />
              <TodayCard
                onEditLimits={() => setLimitsOpen(true)}
                onSaveLeftover={(amount) => setTransferOpen({ fromKind: 'spending', toKind: 'savings', amount })}
              />
              <GoalsCard
                onAdd={() => setEditingGoal('new')}
                onEdit={(g) => setEditingGoal(g)}
                onAddMoney={(g) => setTransferOpen({ fromKind: 'spending', toId: g.accountId })}
                onTakeOut={(g) => setTransferOpen({ fromId: g.accountId, toKind: 'spending' })}
              />
              <MonthSummary onSetIncome={() => goTo('money-plan')} />
              <WealthPackCard />
              <TopTip onMore={() => setTab('learn')} />
              <button
                onClick={() => setTab('tools')}
                className="w-full flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-white/20 px-4 py-3.5 text-left transition"
              >
                <span className="w-9 h-9 rounded-xl bg-[color-mix(in_srgb,var(--mood)_15%,transparent)] text-[var(--mood)] flex items-center justify-center">
                  <Icon name="🧰" size={18} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-semibold text-white">{L('More money tools', 'Daugiau pinigų įrankių')}</span>
                  <span className="block text-xs text-slate-400 truncate">{L('Budget, bills, wishlist, accounts, month report, investing', 'Biudžetas, sąskaitos, norų sąrašas, sąskaitos banke, mėnesio ataskaita, investavimas')}</span>
                </span>
                <Icon name="›" size={18} className="text-slate-400" />
              </button>
            </div>
          )}
        </>
      )}

      <ExpenseModal
        open={!!expenseDraft && money.setupDone}
        preset={expenseDraft && expenseDraft !== 'new' ? expenseDraft : undefined}
        onClose={() => setExpenseDraft(null)}
        onSave={() => setLedgerRevision(revision => revision + 1)}
      />
      <CashCounter open={countOpen} onClose={() => setCountOpen(false)} />
      <LimitsModal open={limitsOpen} onClose={() => setLimitsOpen(false)} />
      <TransferModal preset={transferOpen} onClose={() => setTransferOpen(null)} />
      <AccountModal account={editing} onClose={() => setEditing(null)} />
      <GoalModal goal={editingGoal} onClose={() => setEditingGoal(null)} />
    </div>
  );
}

/* ---------------- Tools ---------------- */

type ToolId = 'month' | 'plan' | 'budget' | 'bills' | 'wishlist' | 'save' | 'accounts' | 'assets';

const TOOLS: Array<{ id: ToolId; icon: string; title: string; text: string; lt: [string, string] }> = [
  { id: 'month', icon: '📊', title: 'This month', text: 'In, out and what is left', lt: ['Šis mėnuo', 'Gauta, išleista ir kas liko'] },
  { id: 'plan', icon: '🧭', title: 'Money plan', text: 'How much to save each month', lt: ['Pinigų planas', 'Kiek taupyti kas mėnesį'] },
  { id: 'budget', icon: '🎯', title: 'Budget', text: 'Limits per category', lt: ['Biudžetas', 'Limitai pagal kategoriją'] },
  { id: 'bills', icon: '🧾', title: 'Bills & subs', text: 'What you pay every month', lt: ['Sąskaitos ir prenumeratos', 'Ką moki kas mėnesį'] },
  { id: 'wishlist', icon: '🛍', title: 'Wishlist', text: 'Wait before you buy', lt: ['Norų sąrašas', 'Palauk prieš pirkdamas'] },
  { id: 'save', icon: '🐷', title: 'Save more', text: 'Proven saving methods', lt: ['Taupyk daugiau', 'Patikrinti taupymo būdai'] },
  { id: 'accounts', icon: '🏦', title: 'Accounts', text: 'Cash, bank, savings', lt: ['Sąskaitos', 'Grynieji, bankas, santaupos'] },
  { id: 'assets', icon: '📈', title: 'Investing', text: 'Stocks and crypto', lt: ['Investavimas', 'Akcijos ir kriptovaliutos'] },
];

function ToolGrid({ onOpen }: { onOpen: (id: ToolId) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {TOOLS.map((tl) => (
        <button
          key={tl.id}
          onClick={() => onOpen(tl.id)}
          className="rounded-2xl border border-white/10 bg-white/[0.03] hover:border-white/20 p-3.5 text-left transition active:scale-[0.98]"
        >
          <span className="w-9 h-9 rounded-xl bg-[color-mix(in_srgb,var(--mood)_14%,transparent)] text-[var(--mood)] flex items-center justify-center">
            <Icon name={tl.icon} size={18} />
          </span>
          <span className="block mt-2.5 text-[15px] font-semibold text-white">{L(tl.title, tl.lt[0])}</span>
          <span className="block text-xs text-slate-400">{L(tl.text, tl.lt[1])}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Setup ---------------- */

function SetupCard() {
  const { dispatch } = useMoney();
  const [currency, setCurrency] = useState(guessCurrency);
  const [values, setValues] = useState<Record<MoneyKind, string>>({ spending: '', savings: '', investing: '' });
  const parsed = Object.fromEntries(MONEY_KINDS.map((k) => [k.id, values[k.id] ? parseMoney(values[k.id]) : 0])) as Record<
    MoneyKind,
    number | null
  >;
  const invalid = Object.values(parsed).some((v) => v === null);

  return (
    <div className={`${card} p-5`}>
      <div className="mb-2"><WalletArt /></div>
      <h2 className="font-display text-xl font-bold text-white">{t('money.countTitle')}</h2>
      <p className="text-sm text-slate-400 mt-1">
        {t('money.countText')}
      </p>

      <label className="block mt-5">
        <span className="text-sm font-semibold text-slate-300">{t('money.currency')}</span>
        <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputClass} mt-1.5`}>
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-4 space-y-4">
        {MONEY_KINDS.map((k) => (
          <label key={k.id} className="block">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: k.color }} />
              {k.label}
            </span>
            <span className="block text-xs text-slate-500 mt-0.5">{k.hint}</span>
            <input
              inputMode="decimal"
              placeholder="0"
              value={values[k.id]}
              onChange={(e) => setValues((v) => ({ ...v, [k.id]: e.target.value }))}
              className={`${inputClass} mt-1.5 ${parsed[k.id] === null ? 'border-red-400/60' : ''}`}
            />
          </label>
        ))}
      </div>

      <button
        disabled={invalid}
        onClick={() => {
          dispatch({
            type: 'MONEY_SETUP',
            currency,
            amounts: { spending: parsed.spending ?? 0, savings: parsed.savings ?? 0, investing: parsed.investing ?? 0 },
          });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className={`${primaryBtn} w-full py-3 mt-5`}
      >
        {t('money.show')}
      </button>
    </div>
  );
}

/* ---------------- This month at a glance ---------------- */

/** Income, what's gone out (spending + fixed costs) and what's left, for the current month. */
function MonthSummary({ onSetIncome }: { onSetIncome?: () => void } = {}) {
  const { money, fmt } = useMoney();
  const today = todayKey();
  const from = `${today.slice(0, 8)}01`;
  const spent = money.expenses.filter((e) => e.date >= from && e.date <= today).reduce((n, e) => n + e.amount, 0);
  const fixed = billsPerMonth(money);
  const income = money.income?.monthly ?? 0;
  const left = income - spent - fixed;
  const monthName = new Date().toLocaleDateString(locale(), { month: 'long' });
  const tiles: Array<{ label: string; value: string; tone: string }> = [
    { label: L('Money in', 'Gauta'), value: income ? fmt(income, true) : '—', tone: 'text-emerald-300' },
    { label: L('Spent', 'Išleista'), value: fmt(spent, true), tone: 'text-white' },
    { label: L('Fixed costs', 'Pastovios išlaidos'), value: fmt(fixed, true), tone: 'text-sky-200' },
    { label: income ? L('Left over', 'Liko') : L('Out total', 'Išleista iš viso'), value: income ? fmt(left, true) : fmt(spent + fixed, true), tone: income && left < 0 ? 'text-red-300' : 'text-amber-200' },
  ];
  return (
    <section aria-label={L('This month', 'Šis mėnuo')} className={`${card} p-4`}>
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400 first-letter:uppercase">{Lf(`${monthName} at a glance`, `${monthName}: apžvalga`, '{0} at a glance', [monthName])}</p>
      <div className="grid grid-cols-2 min-[400px]:grid-cols-4 gap-2 mt-2.5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-black/20 border border-white/[0.06] p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{t.label}</p>
            <p className={`font-display text-base font-extrabold tabular-nums mt-0.5 ${t.tone}`}>{t.value}</p>
          </div>
        ))}
      </div>
      {!income && onSetIncome && (
        <button onClick={onSetIncome} className="mt-2.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200">
          {L('+ Add your monthly income (salary or pocket money)', '+ Pridėk mėnesio pajamas (atlyginimą ar kišenpinigius)')}
        </button>
      )}
    </section>
  );
}

/* ---------------- Overview ---------------- */

function WalletArt() {
  return (
    <svg className="money-wallet" aria-hidden="true" viewBox="0 0 42 35" shapeRendering="crispEdges">
      <path fill="#091525" d="M3 11h2V9h5V7h5V5h5V3h8v2h2v4h2v4h5v2h2v5h2v8h-2v4h-2v2H5v-2H3z" />
      <path fill="#4886b5" d="M5 11h25v2H5zM5 13h2v3H5z" />
      <path fill="#69c2a8" d="M7 13h3v-2h5V9h5V7h5V5h3v4h2v4z" />
      <path fill="#a9f6c6" d="M7 13v-2h5V9h5V7h5V5h5v2h-4v2h-5v2h-5v2z" />
      <path fill="#33816e" d="M20 13v-2h2V9h4v2h2v2z" />
      <path fill="#4384b8" d="M5 15h32v15h-2v2H7v-2H5z" />
      <path fill="#88c6f3" d="M5 15h32v14h-2v1H7v-1H5z" />
      <path fill="#d2edff" d="M5 15h30v2H7v10H5z" />
      <path fill="#286693" d="M26 21h2v-2h10v9H28v-2h-2z" />
      <path fill="#3c5378" d="M28 20h11v6H28z" />
      <path fill="#c6e8ff" d="M30 22h3v2h-3z" />
      <path fill="#4879ab" d="M9 27h3v1H9zM14 27h3v1h-3zM19 27h3v1h-3z" />
      <path fill="#f3b35f" d="M0 21h2v-2h2v-2h7v2h2v2h2v7h-2v2h-2v2H4v-2H2v-2H0z" />
      <path fill="#ffe5a0" d="M0 21h2v-2h2v-2h7v2H5v2H3v7H2v-1H0zM6 20h2v2h2v1h2v2h-2v1H8v2H6v-2H5v-1H4v-2h1v-1h1z" />
      <path fill="#ffc26b" d="M35 2h2v3h3v2h-3v3h-2V7h-3V5h3z" />
    </svg>
  );
}

function MoneyHero({ onExpense, onMove }: { onExpense: () => void; onMove: () => void }) {
  const { money, fmt } = useMoney();
  const parts = MONEY_KINDS.map(kind => ({
    ...kind,
    amount: totalByKind(money.accounts, kind.id) + (kind.id === 'investing' ? cryptoTotal(money) : 0),
  }));
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  const title = L('Everything you have', 'Viskas, ką turi');

  return (
    <section aria-label={title} className="money-balance">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2>{title}</h2>
          <p className="money-total" data-negative={total < 0}>
            <CountUp value={total} format={(v) => fmt(v, true)} />
          </p>
        </div>
        <WalletArt />
      </div>
      {total > 0 && parts.every(p => p.amount >= 0) && (
        <div className="money-split" aria-hidden="true">
          {parts.map(p => p.amount > 0 && <span key={p.id} data-kind={p.id} style={{ width: `${100 * p.amount / total}%` }} />)}
        </div>
      )}
      <dl>
        {parts.map(p => (
          <div key={p.id}>
            <dt><span data-kind={p.id} />{p.short}</dt>
            <dd data-negative={p.amount < 0}>{fmt(p.amount, true)}</dd>
          </div>
        ))}
      </dl>
      <div className="money-actions">
        <button type="button" onClick={onExpense}>
          <Plus size={18} strokeWidth={2.5} />
          {L('I spent money', 'Išleidau pinigų')}
        </button>
        {money.accounts.length > 1 && (
          <button type="button" onClick={onMove}>
            <ArrowLeftRight size={16} />
            {L('Move money', 'Perkelti pinigus')}
          </button>
        )}
      </div>
    </section>
  );
}

/** The most useful tip right now (or the lesson of the day), with a link to all tips. */
function TopTip({ onMore }: { onMore: () => void }) {
  const { money } = useMoney();
  const tip = smartTips(money)[0];
  const lesson = lessonOfTheDay();
  return (
    <div>
      <button onClick={onMore} className="block w-full text-left" aria-label={L('Open money tips', 'Atidaryti pinigų patarimus')}>
        <TipCard tip={tip ?? { id: 'lesson', icon: lesson.icon, title: lesson.title, text: lesson.text, tone: 'idea' }} />
      </button>
      <NotAdvice className="mt-1.5" />
    </div>
  );
}

/* ---------------- Today ---------------- */

function TodayCard({
  onEditLimits,
  onSaveLeftover,
}: {
  onEditLimits: () => void;
  onSaveLeftover: (amount: number) => void;
}) {
  const { money, fmt } = useMoney();
  const today = todayKey();
  const limit = dailyLimit(money.categories);
  const spent = spentOn(money.expenses, today);
  const left = limit - spent;
  const spendable = totalByKind(money.accounts, 'spending');
  const daysItLasts = limit > 0 ? Math.floor(Math.max(spendable, 0) / limit) : null;
  const hasSavings = money.accounts.some((a) => a.kind === 'savings');
  const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
  const barColor = left < 0 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500';

  return (
    <div className={card}>
      <div className="p-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-300">{L('Today\'s limit', 'Šiandienos limitas')}</p>
            {limit === 0 ? (
              <p className="text-sm text-slate-400 mt-1">{L('Set a daily limit so you know how much you can spend each day.', 'Nusistatyk dienos limitą, kad žinotum, kiek gali išleisti kasdien.')}</p>
            ) : left >= 0 ? (
              <p className="mt-1">
                <span className="font-display text-3xl font-extrabold text-white tabular-nums"><CountUp value={left} format={(v) => fmt(v)} /></span>
                <span className="block text-sm text-slate-400">{Lf(`left to spend today, out of ${fmt(limit)}`, `liko išleisti šiandien iš ${fmt(limit)}`, 'left to spend today, out of {0}', [fmt(limit)])}</span>
              </p>
            ) : (
              <p className="mt-1">
                <span className="font-display text-3xl font-extrabold text-red-300 tabular-nums"><CountUp value={-left} format={(v) => fmt(v)} /></span>
                <span className="block text-sm text-red-300/80">{L("over today's limit. Try to spend less tomorrow.", 'virš šiandienos limito. Rytoj pabandyk išleisti mažiau.')}</span>
              </p>
            )}
          </div>
          <button onClick={onEditLimits} className={`${secondaryBtn} shrink-0 px-3 py-2`}>
            {limit === 0 ? L('Set limit', 'Nustatyti limitą') : L('Edit limit', 'Keisti limitą')}
          </button>
        </div>

        {limit > 0 && (
          <>
            <div className="h-2.5 rounded-full bg-white/[0.07] mt-4 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 bar-in ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            {daysItLasts !== null && (
              <p className="text-xs text-slate-400 mt-2">
                <Icon name="⏳" size="1.15em" className="icon-inline" />{L('At this limit, your spending money lasts about', 'Su šiuo limitu pinigų išlaidoms užteks maždaug')}{' '}
                <span className="font-bold text-white">
                  {daysItLasts} {Lp(daysItLasts, ['day', 'days'], ['dienai', 'dienoms', 'dienų'])}
                </span>
                .
              </p>
            )}
          </>
        )}
      </div>

      {limit > 0 && (
        <details className="px-5 pb-4 space-y-3">
          <summary className="text-sm cursor-pointer font-semibold text-slate-300">{L('Where you can spend it', 'Kur gali išleisti')}</summary>
          {money.categories.map((c) => {
            const s = spentOn(money.expenses, today, c.id);
            const over = s > c.dailyLimit;
            const w = c.dailyLimit > 0 ? Math.min(100, (s / c.dailyLimit) * 100) : s > 0 ? 100 : 0;
            return (
              <div key={c.id}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-slate-200 font-semibold">
                    <Icon name={c.icon} size="1.1em" className="icon-inline text-cyan-300" />
                    {moneyName(c.name)}
                  </span>
                  <span className={`tabular-nums text-xs ${over ? 'text-red-300 font-bold' : 'text-slate-400'}`}>
                    {fmt(s)} / {fmt(c.dailyLimit)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.07] mt-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 bar-in ${over ? 'bg-red-500' : 'bg-cyan-500'}`}
                    style={{ width: `${w}%` }}
                  />
                </div>
              </div>
            );
          })}
        </details>
      )}

      {limit > 0 && left > 0 && hasSavings && (
        <div className="px-5 pb-5">
          <button
            onClick={() => onSaveLeftover(left)}
            className="w-full mt-2 text-sm font-semibold text-emerald-300 hover:text-emerald-200 py-1.5"
          >
            {Lf(`End of the day? Move today's ${fmt(left)} leftover to savings →`, `Diena baigiasi? Perkelk šiandienos likutį ${fmt(left)} į santaupas →`, 'End of the day? Move today\'s {0} leftover to savings →', [fmt(left)])}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Savings goals ---------------- */

function GoalsCard({
  onAdd,
  onEdit,
  onAddMoney,
  onTakeOut,
}: {
  onAdd: () => void;
  onEdit: (g: SavingsGoal) => void;
  onAddMoney: (g: SavingsGoal) => void;
  onTakeOut: (g: SavingsGoal) => void;
}) {
  const { money, fmt } = useMoney();
  const goals = money.goals.filter((g) => money.accounts.some((a) => a.id === g.accountId));

  if (goals.length === 0) {
    return (
      <button
        onClick={onAdd}
        className="w-full flex items-center gap-3 rounded-2xl border border-dashed border-emerald-400/30 bg-emerald-500/[0.04] px-4 py-4 text-left hover:border-emerald-400/60 transition"
      >
        <span className="shrink-0 w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center"><Icon name="🚗" size={26} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold text-white">{L('Saving up for something?', 'Taupai kažkam?')}</span>
          <span className="block text-xs text-slate-400">{L('Add a goal, like a car, and watch it fill up as you save', 'Pridėk tikslą, pvz. automobilį, ir stebėk, kaip jis pildosi taupant')}</span>
        </span>
        <span className="text-emerald-300 font-bold">+</span>
      </button>
    );
  }

  return (
    <div className={card}>
      <div className="flex items-center justify-between px-5 pt-4 pb-1">
        <p className="text-sm font-semibold text-white"><Icon name="🎯" size="1.15em" className="icon-inline text-emerald-300" />{L('Savings goals', 'Taupymo tikslai')}</p>
        <button onClick={onAdd} className={`${secondaryBtn} px-2.5 py-1.5 text-xs`}>
          {L('+ Goal', '+ Tikslas')}
        </button>
      </div>
      <div className="divide-y divide-white/[0.06]">
        {goals.map((g) => {
          const account = money.accounts.find((a) => a.id === g.accountId)!;
          const p = goalProgress(account.amount, g.target, g.weekly);
          return (
            <div key={g.id} className="px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center"><Icon name={g.icon} size={26} /></span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-lg font-bold text-white truncate">{moneyName(g.name)}</p>
                    <p className="text-sm font-bold text-emerald-300 tabular-nums">{Math.floor(p.pct)}%</p>
                  </div>
                  <p className="text-sm text-slate-400 tabular-nums">
                    <span className="font-bold text-white"><CountUp value={p.saved} format={(v) => fmt(v, true)} /></span> {L('of', 'iš')} {fmt(g.target, true)}
                  </p>
                </div>
              </div>
              <div className="h-3 rounded-full bg-white/[0.07] mt-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-700 bar-in"
                  style={{ width: `${p.pct}%` }}
                />
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {p.reached ? (
                  <span className="font-bold text-emerald-300"><Icon name="🎉" size="1.15em" className="icon-inline" />{Lf(`You did it! You've saved enough for your ${g.name.toLowerCase()}.`, `Pavyko! Sutaupei pakankamai: ${moneyName(g.name)}.`, 'You did it! You\'ve saved enough for your {0}.', [g.name.toLowerCase()])}</span>
                ) : (
                  <>
                    <span className="font-bold text-white">{fmt(p.remaining, true)}</span> {L('to go', 'dar liko')}
                    {p.weeksLeft !== null && p.eta && g.weekly ? (
                      <>
                        {' '}
                        · {Lf(`saving ${fmt(g.weekly, true)}/week gets you there in about`, `taupydamas ${fmt(g.weekly, true)} per savaitę pasieksi maždaug per`, 'saving {0}/week gets you there in about', [fmt(g.weekly, true)])}{' '}
                        <span className="font-bold text-white">{formatWeeks(p.weeksLeft)}</span> (
                        {p.eta.toLocaleDateString(locale(), { month: 'short', year: 'numeric' })})
                      </>
                    ) : (
                      <> · {L("set how much you'll save per week to see when you'll get there", 'nustatyk, kiek taupysi per savaitę, ir matysi, kada pasieksi')}</>
                    )}
                  </>
                )}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <button onClick={() => onAddMoney(g)} className={`${primaryBtn} flex-1 min-w-[7.5rem] py-2.5 text-sm`}>
                  {L('+ Add money', '+ Pridėti pinigų')}
                </button>
                {account.amount > 0 && (
                  <button onClick={() => onTakeOut(g)} className={`${secondaryBtn} shrink-0 px-3 text-sm`}>
                    {L('Take out', 'Išimti')}
                  </button>
                )}
                <button onClick={() => onEdit(g)} className={`${secondaryBtn} shrink-0 px-4 text-sm`}>
                  {L('Edit', 'Keisti')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Accounts ---------------- */

function AccountsCard({
  onEdit,
  onAdd,
  onTransfer,
  onCount,
}: {
  onCount: () => void;
  onEdit: (a: MoneyAccount) => void;
  onAdd: () => void;
  onTransfer: () => void;
}) {
  const { money, fmt } = useMoney();
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-2">
        <p className="text-sm font-semibold text-white whitespace-nowrap">{L('Where your money is', 'Kur tavo pinigai')}</p>
        <div className="flex flex-wrap gap-1.5 [&>button]:whitespace-nowrap">
          <button onClick={onCount} className={`${secondaryBtn} px-2.5 py-1.5 text-xs`}>
            <Icon name="🧮" size="1.1em" className="icon-inline" />
            {L('Count cash', 'Suskaičiuoti grynuosius')}
          </button>
          {money.accounts.length > 1 && (
            <button onClick={onTransfer} className={`${secondaryBtn} px-2.5 py-1.5 text-xs`}>
              {L('⇄ Move money', '⇄ Perkelti pinigus')}
            </button>
          )}
          <button onClick={onAdd} className={`${secondaryBtn} px-2.5 py-1.5 text-xs`}>
            {L('+ Add', '+ Pridėti')}
          </button>
        </div>
      </div>
      {MONEY_KINDS.map((k) => {
        const accounts = money.accounts.filter((a) => a.kind === k.id);
        if (accounts.length === 0) return null;
        return (
          <div key={k.id} className="px-2 pb-2">
            <p className="flex items-center gap-2 px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <span className="w-2 h-2 rounded-full" style={{ background: k.color }} />
              {k.short}
            </p>
            {accounts.map((a) => (
              <button
                key={a.id}
                onClick={() => onEdit(a)}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.04] text-left transition"
              >
                <span className="text-[15px] text-slate-200">{moneyName(a.name)}</span>
                <span className="flex items-center gap-2">
                  <span className={`font-bold tabular-nums ${a.amount < 0 ? 'text-red-300' : 'text-white'}`}>{fmt(a.amount)}</span>
                  <Icon name="✎" size={14} className="text-slate-500" />
                </span>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Modals ---------------- */

function ExpenseModal({ open, preset, onClose, onSave }: {
  open: boolean;
  preset?: Expense;
  onClose: () => void;
  onSave: () => void;
}) {
  const { money, dispatch, fmt } = useMoney();
  const spendingAccounts = money.accounts.filter((a) => a.kind === 'spending');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(money.categories[0]?.id ?? '');
  const [accountId, setAccountId] = useState(spendingAccounts[0]?.id ?? '');
  const [note, setNote] = useState('');
  const cents = parseMoney(amount);

  useEffect(() => {
    if (!open) return;
    setAmount(preset ? centsToInput(preset.amount) : '');
    setNote(preset?.note ?? '');
    setCategoryId(id => money.categories.find(c => c.id === (preset?.categoryId ?? id))?.id ?? money.categories[0]?.id ?? '');
    setAccountId(id => spendingAccounts.find(a => a.id === (preset?.accountId ?? id))?.id ?? spendingAccounts[0]?.id ?? '');
    // Preserve in-progress input if balances change while the form is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preset]);

  const today = todayKey();
  const cat = money.categories.find((c) => c.id === categoryId);
  const catLeft = cat ? cat.dailyLimit - spentOn(money.expenses, today, cat.id) : 0;
  const totalLeft = dailyLimit(money.categories) - spentOn(money.expenses, today);
  const wouldExceed = cents !== null && cents > 0 && cat && cat.dailyLimit > 0 && cents > catLeft;

  function save() {
    if (!cents || cents <= 0) return;
    dispatch({ type: 'MONEY_ADD_EXPENSE', amount: cents, categoryId, accountId: accountId || undefined, note });
    onSave();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={preset ? L('Repeat today', 'Pakartoti šiandien') : L('I spent money', 'Išleidau pinigų')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="money-expense space-y-4"
      >
        <Field label={L('How much?', 'Kiek?')}>
          <AmountInput value={amount} onChange={setAmount} autoFocus big invalid={amount !== '' && cents === null} />
        </Field>

        <div>
          <p className="text-sm font-semibold text-slate-300 mb-1.5">{L('On what?', 'Kam?')}</p>
          <div className="grid grid-cols-2 gap-2">
            {money.categories.map((c) => {
              const left = c.dailyLimit - spentOn(money.expenses, today, c.id);
              const on = c.id === categoryId;
              return (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  aria-pressed={on}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    on ? 'bg-amber-500/15 border-amber-400/60' : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                  }`}
                >
                  <span className="block text-sm font-semibold text-white">
                    <Icon name={c.icon} size="1.1em" className="icon-inline text-cyan-300" />
                    {moneyName(c.name)}
                  </span>
                  {c.dailyLimit > 0 && (
                    <span className={`block text-[11px] tabular-nums ${left < 0 ? 'text-red-300' : 'text-slate-400'}`}>
                      {fmt(c.dailyLimit - left)} / {fmt(c.dailyLimit)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {wouldExceed && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            <Icon name="⚠" size="1.15em" className="icon-inline" />{Lf(`This goes ${fmt(cents - catLeft)} over your ${moneyName(cat!.name)} limit for today`, `Tai ${fmt(cents - catLeft)} viršija šiandienos limitą kategorijai „${moneyName(cat!.name)}“`, 'This goes {0} over your {1} limit for today', [fmt(cents - catLeft), moneyName(cat!.name)])}
            {totalLeft - cents < 0 ? L(' and over your whole daily limit', ' ir visą dienos limitą') : ''}.
          </p>
        )}

        {spendingAccounts.length > 1 && (
          <Field label={L('Paid from', 'Mokėta iš')}>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
              {spendingAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {moneyName(a.name)} ({fmt(a.amount)})
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label={L('Note (optional)', 'Pastaba (nebūtina)')}>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={L('e.g. lunch with friends', 'pvz. pietūs su draugais')} className={inputClass} />
        </Field>

        <button type="submit" disabled={!cents || cents <= 0} className={`${primaryBtn} w-full py-3`}>
          {cents && cents > 0 ? L('Save', 'Išsaugoti') + ' ' + fmt(cents) : L('Enter an amount', 'Įvesk sumą')}
        </button>
        {spendingAccounts.length > 0 && (
          <p className="text-xs text-slate-500 text-center -mt-1">
            {L('This is taken off', 'Bus nuskaičiuota iš:')} {moneyName(spendingAccounts.find((a) => a.id === accountId)?.name ?? L('your spending money', 'pinigų išlaidoms'))}.
          </p>
        )}
      </form>
    </Modal>
  );
}

const GOAL_ICONS = ['🚗', '🏍️', '🛟', '📱', '💻', '✈️', '🏠', '🎓', '🎮', '👟', '⌚', '🎸', '💍', '🎯'];

function GoalModal({ goal, onClose }: { goal: SavingsGoal | 'new' | null; onClose: () => void }) {
  const { money, dispatch, fmt, undoable } = useMoney();
  const existing = goal && goal !== 'new' ? goal : null;
  const savingsAccounts = money.accounts.filter((a) => a.kind === 'savings');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🚗');
  const [target, setTarget] = useState('');
  const [weekly, setWeekly] = useState('');
  const [where, setWhere] = useState<string>('new');
  const [start, setStart] = useState('');
  const [saved, setSaved] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fund = existing ? money.accounts.find((a) => a.id === existing.accountId) : undefined;
  const ownFund = !!existing && isOwnFund(money, existing);

  useEffect(() => {
    if (!goal) return;
    if (goal === 'new') {
      setName('Car');
      setIcon('🚗');
      setTarget('');
      setWeekly('');
      setWhere('new');
      setStart('');
    } else {
      setName(goal.name);
      setIcon(goal.icon);
      setTarget(centsToInput(goal.target));
      setWeekly(goal.weekly ? centsToInput(goal.weekly) : '');
      setWhere(goal.accountId);
      setSaved(centsToInput(money.accounts.find((a) => a.id === goal.accountId)?.amount ?? 0));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal]);

  const targetCents = parseMoney(target);
  const weeklyCents = weekly ? parseMoney(weekly) : 0;
  const startCents = start ? parseMoney(start) : 0;
  const moveFrom = savingsAccounts[0];
  const tooMuch = !!moveFrom && startCents !== null && startCents > Math.max(0, moveFrom.amount);
  const savedCents = existing ? (saved.trim() === '' ? 0 : parseMoney(saved)) : 0;
  const valid =
    !!targetCents && targetCents > 0 && weeklyCents !== null && startCents !== null && savedCents !== null && !tooMuch && name.trim() !== '';
  const savedNow = existing ? (savedCents ?? 0) : where === 'new' ? (startCents ?? 0) : (money.accounts.find((a) => a.id === where)?.amount ?? 0);
  const preview = targetCents ? goalProgress(savedNow, targetCents, weeklyCents ?? undefined) : null;

  function save() {
    if (!valid) return;
    dispatch({
      type: 'MONEY_UPSERT_GOAL',
      goal: { id: existing?.id, name, icon, target: targetCents!, weekly: weeklyCents || undefined, accountId: where === 'new' ? undefined : where },
      newAccount:
        where === 'new' && !existing ? { name: `${name.trim()} fund`, amount: startCents ?? 0, fromAccountId: moveFrom?.id } : undefined,
    });
    if (existing && fund && savedCents !== null && savedCents !== fund.amount) {
      dispatch({ type: 'MONEY_SET_GOAL_SAVED', goalId: existing.id, amount: savedCents });
    }
    // Renaming a goal renames its own fund too, so both places show the same name.
    if (existing && fund && ownFund && name.trim() && name.trim() !== existing.name) {
      dispatch({ type: 'MONEY_UPSERT_ACCOUNT', account: { ...fund, amount: savedCents ?? fund.amount, name: `${name.trim()} fund` } });
    }
    onClose();
  }

  return (
    <>
      <Modal open={!!goal && !confirmDelete} onClose={onClose} title={existing ? Lf(`Edit ${existing.name} goal`, `Keisti tikslą „${moneyName(existing.name)}“`, 'Edit {0} goal', [existing.name]) : L('New savings goal', 'Naujas taupymo tikslas')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="space-y-4"
        >
          {!existing && (
            <div className="flex flex-wrap gap-2">
              {GOAL_PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.name}
                  onClick={() => {
                    setName(p.name);
                    setIcon(p.icon);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    name === p.name ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100' : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Icon name={p.icon} size="1.15em" className="icon-inline" />
                  {moneyName(p.name)}
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <span className="shrink-0 w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
              <Icon name={icon} size={22} />
            </span>
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label={L('Goal name', 'Tikslo pavadinimas')} placeholder={L('What are you saving for?', 'Kam taupai?')} className={inputClass} />
          </div>

          <IconGrid options={Array.from(new Set([icon, ...GOAL_ICONS]))} value={icon} onChange={setIcon} size="sm" />

          <Field label={L('How much does it cost?', 'Kiek tai kainuoja?')} hint={L('For a car, add a bit extra for insurance, tax and the first repairs.', 'Automobiliui pridėk šiek tiek daugiau draudimui, mokesčiams ir pirmiems remontams.')}>
            <AmountInput value={target} onChange={setTarget} autoFocus={!existing} invalid={target !== '' && !targetCents} />
          </Field>

          {!existing && (
            <div>
              <p className="text-sm font-semibold text-slate-300 mb-1.5">{L('Where will you keep this money?', 'Kur laikysi šiuos pinigus?')}</p>
              <select value={where} onChange={(e) => setWhere(e.target.value)} className={inputClass}>
                <option value="new">{Lf(`A new “${name.trim() || 'Goal'} fund” in savings`, `Naujas fondas „${name.trim() || 'Tikslas'}“ santaupose`, 'A new “{0} fund” in savings', [name.trim() || L('Goal', 'Tikslas')])}</option>
                {savingsAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {moneyName(a.name)} ({fmt(a.amount)})
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1.5">
                {Lf(`A separate fund is best: you can see exactly how much is for the ${name.trim().toLowerCase() || 'goal'}.`, `Geriausia atskiras fondas: tiksliai matysi, kiek skirta tikslui „${name.trim() || 'tikslas'}“.`, 'A separate fund is best: you can see exactly how much is for the {0}.', [name.trim().toLowerCase() || L('goal', 'tikslas')])}
              </p>
            </div>
          )}

          {!existing && where === 'new' && (
            <Field
              label={moveFrom ? L('Move some savings into it now (optional)', 'Perkelk dalį santaupų dabar (nebūtina)') : L('Already saved for it (optional)', 'Jau sutaupyta tam (nebūtina)')}
              hint={moveFrom ? Lf(`Taken out of ${moveFrom.name} (${fmt(moveFrom.amount)}), so nothing is counted twice.`, `Paimama iš ${moneyName(moveFrom.name)} (${fmt(moveFrom.amount)}), kad niekas nebūtų skaičiuojama du kartus.`, 'Taken out of {0} ({1}), so nothing is counted twice.', [moveFrom.name, fmt(moveFrom.amount)]) : undefined}
            >
              <AmountInput value={start} onChange={setStart} invalid={startCents === null || tooMuch} />
            </Field>
          )}

          {existing && fund && (
            <Field
              label={L('Saved so far', 'Jau sutaupyta')}
              hint={ownFund ? Lf(`This is the money in ${fund.name}. Change it if you saved or spent some outside the app.`, `Tai pinigai fonde „${moneyName(fund.name)}“. Pakeisk, jei dalį sutaupei ar išleidai ne programėlėje.`, 'This is the money in {0}. Change it if you saved or spent some outside the app.', [fund.name]) : Lf(`This is everything in ${fund.name}, which other money may share.`, `Tai viskas, kas yra „${moneyName(fund.name)}“, kur gali būti ir kitų pinigų.`, 'This is everything in {0}, which other money may share.', [fund.name])}
            >
              <AmountInput value={saved} onChange={setSaved} invalid={savedCents === null} />
            </Field>
          )}

          <Field label={L('How much can you save per week? (optional)', 'Kiek gali sutaupyti per savaitę? (nebūtina)')} hint={L('Used to work out when you\'ll reach your goal.', 'Pagal tai apskaičiuojama, kada pasieksi tikslą.')}>
            <AmountInput value={weekly} onChange={setWeekly} invalid={weeklyCents === null} />
          </Field>

          {preview && !preview.reached && preview.weeksLeft !== null && preview.eta && (
            <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2.5 text-sm text-emerald-100">
              <Icon name="📅" size="1.15em" className="icon-inline" />{L("You'll have it in about", 'Turėsi maždaug po')} <span className="font-bold">{formatWeeks(preview.weeksLeft)}</span>, {L('around', 'apie')}{' '}
              <span className="font-bold">{preview.eta.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</span>.
            </p>
          )}

          <button type="submit" disabled={!valid} className={`${primaryBtn} w-full py-3`}>
            {existing ? L('Save goal', 'Išsaugoti tikslą') : L('Create goal', 'Sukurti tikslą')}
          </button>
          {existing && (
            <button type="button" onClick={() => setConfirmDelete(true)} className="w-full text-sm font-semibold text-red-300 hover:text-red-200 py-1">
              {L('Delete goal', 'Ištrinti tikslą')}
            </button>
          )}
        </form>
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete the ${existing?.name ?? ''} goal?`}
        message={
          ownFund && fund
            ? Lf(`The goal and its ${fund.name} are removed everywhere. The ${fmt(fund.amount)} in it moves back to your other money, so nothing is lost.`, `Tikslas ir jo fondas „${moneyName(fund.name)}“ pašalinami visur. Jame buvę ${fmt(fund.amount)} grįžta prie kitų tavo pinigų, todėl niekas neprarandama.`, 'The goal and its {0} are removed everywhere. The {1} in it moves back to your other money, so nothing is lost.', [fund.name, fmt(fund.amount)])
            : L('Only the goal is removed. The money you saved stays in your savings.', 'Pašalinamas tik tikslas. Sutaupyti pinigai lieka santaupose.')
        }
        confirmLabel={L('Delete goal', 'Ištrinti tikslą')}
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (existing) undoable({ type: 'MONEY_DELETE_GOAL', goalId: existing.id, closeFund: true }, Lf(`${existing.name} goal deleted`, `Tikslas „${moneyName(existing.name)}“ ištrintas`, '{0} goal deleted', [existing.name]));
          setConfirmDelete(false);
          onClose();
        }}
      />
    </>
  );
}

const ICON_CHOICES = ['🍔', '☕', '🚌', '⛽', '🎮', '🎬', '🛍️', '👕', '📱', '🎁', '💊', '📚', '🏋️', '🐶', '💸'];

function LimitsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { money, dispatch, fmt } = useMoney();
  const [cats, setCats] = useState<Array<SpendCategory & { input: string }>>([]);
  const [days, setDays] = useState('7');
  const [picking, setPicking] = useState<number | null>(null);
  const spendable = Math.max(0, totalByKind(money.accounts, 'spending'));

  useEffect(() => {
    if (open) setCats(money.categories.map((c) => ({ ...c, input: c.dailyLimit ? centsToInput(c.dailyLimit) : '' })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const dayCount = Math.max(0, Math.floor(Number(days) || 0));
  const suggested = dayCount > 0 ? Math.floor(spendable / dayCount) : 0;
  const parsedCats = cats.map((c) => ({ ...c, dailyLimit: c.input ? parseMoney(c.input) : 0 }));
  const invalid = parsedCats.some((c) => c.dailyLimit === null || !c.name.trim());
  const total = parsedCats.reduce((s, c) => s + (c.dailyLimit ?? 0), 0);

  function applySuggestion() {
    const split = splitDailyLimit(
      parsedCats.map((c) => ({ id: c.id, name: c.name, icon: c.icon, dailyLimit: c.dailyLimit ?? 0 })),
      suggested,
    );
    setCats(split.map((c) => ({ ...c, input: c.dailyLimit ? centsToInput(c.dailyLimit) : '' })));
  }

  function update(i: number, patch: Partial<SpendCategory & { input: string }>) {
    setCats((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  }

  function save() {
    if (invalid) return;
    dispatch({
      type: 'MONEY_SET_CATEGORIES',
      categories: parsedCats.map(({ id, name, icon, dailyLimit }) => ({ id, name: name.trim(), icon, dailyLimit: dailyLimit ?? 0 })),
    });
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={L('Daily limit', 'Dienos limitas')}>
      <div className="space-y-5">
        <section className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.06] p-4">
          <p className="text-sm font-bold text-white"><Icon name="🧮" size="1.15em" className="icon-inline text-cyan-300" />{L('Work it out for me', 'Apskaičiuok už mane')}</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {L('You have', 'Turi')} <span className="font-bold text-slate-200">{fmt(spendable)}</span> {L('spending money. How many days until you get more (allowance, pay day)?', 'išlaidoms. Po kiek dienų gausi daugiau (kišenpinigiai, atlyginimas)?')}
          </p>
          <div className="flex items-center gap-2 mt-3">
            <input
              inputMode="numeric"
              value={days}
              onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 3))}
              aria-label={L('Days', 'Dienos')}
              className={`${inputClass} !w-20 text-center font-bold`}
            />
            <span className="text-sm text-slate-300">{L('days', 'd.')}</span>
            <span className="flex-1 text-right text-sm text-slate-300">
              = <span className="font-bold text-white">{fmt(suggested)}</span>{L('/day', ' per dieną')}
            </span>
          </div>
          <button
            type="button"
            disabled={suggested <= 0 || cats.length === 0}
            onClick={applySuggestion}
            className={`${secondaryBtn} w-full mt-3 py-2.5 disabled:opacity-40`}
          >
            {Lf(`Use ${fmt(suggested)} a day and split it for me`, `Naudoti ${fmt(suggested)} per dieną ir paskirstyti už mane`, 'Use {0} a day and split it for me', [fmt(suggested)])}
          </button>
        </section>

        <section>
          <div className="flex items-baseline justify-between mb-2">
            <p className="text-sm font-bold text-white">{L('Where you can spend it, per day', 'Kur gali išleisti per dieną')}</p>
            <p className="text-sm text-slate-300 tabular-nums">
              {L('Total', 'Iš viso')} <span className="font-bold text-white">{fmt(total)}</span>
            </p>
          </div>
          <div className="space-y-2">
            {cats.map((c, i) => (
              <div key={c.id}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPicking(picking === i ? null : i)}
                  aria-label={Lf(`Change icon for ${c.name}`, `Keisti ikoną: ${c.name}`, 'Change icon for {0}', [c.name])}
                  aria-expanded={picking === i}
                  className={`shrink-0 w-11 h-11 rounded-xl border flex items-center justify-center transition ${
                    picking === i ? 'border-amber-400 bg-amber-500/15 text-amber-200' : 'border-white/10 bg-white/5 text-cyan-300 hover:border-white/25'
                  }`}
                >
                  <Icon name={c.icon} size={19} />
                </button>
                <input
                  value={c.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                  aria-label={L('Category name', 'Kategorijos pavadinimas')}
                  className={`${inputClass} flex-1 min-w-0`}
                />
                <input
                  inputMode="decimal"
                  placeholder="0"
                  value={c.input}
                  onChange={(e) => update(i, { input: e.target.value })}
                  aria-label={Lf(`${c.name} daily limit`, `${c.name}: dienos limitas`, '{0} daily limit', [c.name])}
                  className={`${inputClass} !w-24 shrink-0 text-right ${parsedCats[i]?.dailyLimit === null ? '!border-red-400/60' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setCats((cs) => cs.filter((_, j) => j !== i))}
                  disabled={cats.length <= 1}
                  aria-label={Lf(`Remove ${c.name}`, `Pašalinti ${c.name}`, 'Remove {0}', [c.name])}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-red-400 disabled:opacity-20"
                >
                  <Icon name="✕" size={15} />
                </button>
              </div>
              {picking === i && (
                <div className="mt-2 mb-1 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <IconGrid
                    options={Array.from(new Set([c.icon, ...ICON_CHOICES]))}
                    value={c.icon}
                    onChange={(ic) => {
                      update(i, { icon: ic });
                      setPicking(null);
                    }}
                    size="sm"
                  />
                </div>
              )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCats((cs) => [...cs, { id: moneyId('cat'), name: L('New category', 'Nauja kategorija'), icon: '💸', dailyLimit: 0, input: '' }])}
            className="mt-2 text-sm font-semibold text-amber-300 hover:text-amber-200 py-1"
          >
            {L('+ Add a category', '+ Pridėti kategoriją')}
          </button>
        </section>

        <button onClick={save} disabled={invalid} className={`${primaryBtn} w-full py-3`}>
          {Lf(`Save daily limit (${fmt(total)})`, `Išsaugoti dienos limitą (${fmt(total)})`, 'Save daily limit ({0})', [fmt(total)])}
        </button>
      </div>
    </Modal>
  );
}

type TransferPreset = { fromKind?: MoneyKind; toKind?: MoneyKind; fromId?: string; toId?: string; amount?: number };

function TransferModal({ preset, onClose }: { preset: TransferPreset | null; onClose: () => void }) {
  const { money, dispatch, fmt } = useMoney();
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const cents = parseMoney(amount);

  useEffect(() => {
    if (!preset) return;
    const fixedTo = preset.toId ? money.accounts.find((a) => a.id === preset.toId) : undefined;
    const from =
      (preset.fromId ? money.accounts.find((a) => a.id === preset.fromId) : undefined) ??
      money.accounts.find((a) => a.kind === (preset.fromKind ?? 'spending') && a.id !== fixedTo?.id) ??
      money.accounts.find((a) => a.id !== fixedTo?.id);
    const to =
      fixedTo ??
      money.accounts.find((a) => a.kind === (preset.toKind ?? 'savings') && a.id !== from?.id) ??
      money.accounts.find((a) => a.id !== from?.id);
    setFromId(from?.id ?? '');
    setToId(to?.id ?? '');
    setAmount(preset.amount ? centsToInput(preset.amount) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const label = (a: MoneyAccount) => `${moneyName(a.name)} · ${kindMeta(a.kind).short} (${fmt(a.amount)})`;

  return (
    <Modal open={!!preset} onClose={onClose} title={L('Move money', 'Perkelti pinigus')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!cents || fromId === toId) return;
          dispatch({ type: 'MONEY_TRANSFER', fromId, toId, amount: cents });
          onClose();
        }}
        className="space-y-4"
      >
        <Field label={L('From', 'Iš')}>
          <select value={fromId} onChange={(e) => setFromId(e.target.value)} className={inputClass}>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {label(a)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="To">
          <select value={toId} onChange={(e) => setToId(e.target.value)} className={inputClass}>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {label(a)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={L('How much?', 'Kiek?')}>
          <AmountInput value={amount} onChange={setAmount} invalid={amount !== '' && cents === null} />
        </Field>
        <button type="submit" disabled={!cents || fromId === toId} className={`${primaryBtn} w-full py-3`}>
          {fromId === toId ? L('Pick two different places', 'Pasirink dvi skirtingas vietas') : cents ? `Move ${fmt(cents)}` : L('Enter an amount', 'Įvesk sumą')}
        </button>
      </form>
    </Modal>
  );
}

function AccountModal({ account, onClose }: { account: MoneyAccount | 'new' | null; onClose: () => void }) {
  const { money, dispatch, undoable } = useMoney();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<MoneyKind>('spending');
  const [amount, setAmount] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const cents = amount.trim().startsWith('-') ? parseMoney(amount.trim().slice(1)) : parseMoney(amount || '0');
  const signed = cents === null ? null : amount.trim().startsWith('-') ? -cents : cents;
  const existing = account && account !== 'new' ? account : null;

  useEffect(() => {
    if (!account) return;
    if (account === 'new') {
      setName('');
      setKind('savings');
      setAmount('');
    } else {
      setName(account.name);
      setKind(account.kind);
      setAmount(centsToInput(account.amount));
    }
  }, [account]);

  return (
    <>
      <Modal open={!!account && !confirmDelete} onClose={onClose} title={existing ? Lf(`Edit ${existing.name}`, `Keisti: ${moneyName(existing.name)}`, 'Edit {0}', [existing.name]) : L('Add a place for money', 'Pridėk vietą pinigams')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (signed === null) return;
            dispatch({ type: 'MONEY_UPSERT_ACCOUNT', account: { id: existing?.id, name, kind, amount: signed } });
            onClose();
          }}
          className="space-y-4"
        >
          <Field label={L('Name', 'Pavadinimas')}>
            <input
              autoFocus={!existing}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={L('e.g. Bank card, Piggy bank, Stocks app', 'pvz. Banko kortelė, Taupyklė, Akcijų programėlė')}
              className={inputClass}
            />
          </Field>
          <div>
            <p className="text-sm font-semibold text-slate-300 mb-1.5">{L('Type', 'Tipas')}</p>
            <div className="grid grid-cols-3 gap-2">
              {MONEY_KINDS.map((k) => (
                <button
                  type="button"
                  key={k.id}
                  onClick={() => setKind(k.id)}
                  aria-pressed={kind === k.id}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                    kind === k.id ? 'bg-white/10 border-white/40 text-white' : 'bg-white/[0.03] border-white/10 text-slate-400'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full" style={{ background: k.color }} />
                  {k.short}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-1.5">{kindMeta(kind).hint}</p>
          </div>
          <Field label={L('How much is in it now?', 'Kiek ten dabar yra?')}>
            <AmountInput value={amount} onChange={setAmount} invalid={signed === null} />
          </Field>
          <button type="submit" disabled={signed === null} className={`${primaryBtn} w-full py-3`}>
            {L('Save', 'Išsaugoti')}
          </button>
          {existing && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full text-sm font-semibold text-red-300 hover:text-red-200 py-1"
            >
              {L('Delete this', 'Ištrinti')}
            </button>
          )}
        </form>
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${existing?.name ?? ''}?`}
        message={
          (money.accounts.length <= 1
            ? L('This is your only account. Your expenses stay in the history.', 'Tai tavo vienintelė sąskaita. Išlaidos lieka istorijoje.')
            : L('It will be removed from your total. Your expenses stay in the history.', 'Ji bus pašalinta iš bendros sumos. Išlaidos lieka istorijoje.')) +
          (existing && money.goals.some((g) => g.accountId === existing.id)
            ? L(' The savings goal that uses it will be removed too.', ' Taip pat bus pašalintas ją naudojantis taupymo tikslas.')
            : '')
        }
        confirmLabel={L('Delete', 'Ištrinti')}
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (existing) undoable({ type: 'MONEY_DELETE_ACCOUNT', accountId: existing.id }, Lf(`${existing.name} deleted`, `${moneyName(existing.name)} ištrinta`, '{0} deleted', [existing.name]));
          setConfirmDelete(false);
          onClose();
        }}
      />
    </>
  );
}
