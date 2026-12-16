import { useEffect, useState } from 'react';
import type { Bill } from '../../lib/types';
import { addDaysToKey, parseKey, todayKey } from '../../lib/date';
import { centsToInput, moneyName, parseMoney } from '../../lib/money';
import { billDue, billsPerMonth, monthStart, monthlyCost, spendByCategory } from '../../lib/moneyTips';
import { locale } from '../../lib/locale';
import { Icon, IconGrid } from '../Icon';
import { Modal } from '../Modal';
import { AmountInput, Field, card, inputClass, primaryBtn, secondaryBtn, useMoney } from './ui';
import { L, Lf } from '../../lib/lang';

function dueLabel(date: string, today: string): string {
  if (date === today) return L('today', 'šiandien');
  if (date === addDaysToKey(today, 1)) return L('tomorrow', 'rytoj');
  const days = Math.round((parseKey(date).getTime() - parseKey(today).getTime()) / 86400000);
  if (days < 7) return Lf(`in ${days} days`, `po ${days} d.`, 'in {0} days', [days]);
  return parseKey(date).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

const CYCLE_LABEL: Record<NonNullable<Bill['cycle']>, string> = { weekly: 'a week', monthly: 'a month', yearly: 'a year' };

function BillRow({ b, today, onEdit, share }: { b: Bill; today: string; onEdit: () => void; share?: number }) {
  const { fmt } = useMoney();
  const due = billDue(b, today);
  const soon = due <= addDaysToKey(today, 3);
  const cycle = b.cycle ?? 'monthly';
  return (
    <li>
      <button onClick={onEdit} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.04] text-left">
        <span className="shrink-0 w-9 h-9 rounded-lg bg-white/5 text-sky-300 flex items-center justify-center">
          <Icon name={b.icon} size={17} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="text-[15px] text-slate-200 truncate">{b.name}</span>
            {b.used === 'rarely' && <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-bold text-amber-200">{L('hardly used', 'beveik nenaudojama')}</span>}
          </span>
          <span className={`block text-xs ${soon ? 'text-amber-300 font-semibold' : 'text-slate-500'}`}>
            {cycle === 'monthly' ? 'Monthly' : cycle === 'yearly' ? 'Yearly' : 'Weekly'} {L('· next', '· kitas')} {dueLabel(due, today)}
          </span>
          {share !== undefined && (
            <span className="mt-1.5 block h-1 rounded-full bg-white/[0.06] overflow-hidden">
              <span className="block h-full rounded-full bg-sky-400/70" style={{ width: `${Math.max(4, share * 100)}%` }} />
            </span>
          )}
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-bold text-white tabular-nums">{fmt(b.amount)}</span>
          <span className="block text-[11px] text-slate-500">{L(CYCLE_LABEL[cycle], { weekly: 'per savaitę', monthly: 'per mėnesį', yearly: 'per metus' }[cycle])}</span>
        </span>
      </button>
    </li>
  );
}

/**
 * Subscription calculator: every recurring subscription in one place, with what they really cost per
 * month, per year and per day, the biggest first, and a check-up to cancel the ones you don't use.
 */
export function SubscriptionCalculator() {
  const { money, fmt } = useMoney();
  const [editing, setEditing] = useState<Bill | 'new' | null>(null);
  const [checkup, setCheckup] = useState(false);
  const today = todayKey();
  const subs = (money.bills ?? []).filter((b) => b.kind === 'subscription').sort((a, b) => monthlyCost(b) - monthlyCost(a));
  const monthly = billsPerMonth(money, 'subscription');
  const top = subs.length ? monthlyCost(subs[0]) : 1;
  const unused = subs.filter((b) => b.used === 'rarely');
  const unusedYear = Math.round(unused.reduce((n, b) => n + monthlyCost(b), 0) * 12);

  return (
    <div className={card} id="subscriptions">
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4 pb-1">
        <div className="min-w-[10rem] flex-1 [overflow-wrap:anywhere]">
          <p className="text-sm font-semibold text-white">
            <Icon name="🔁" size="1.15em" className="icon-inline text-sky-300" />
            {L('Subscription calculator', 'Prenumeratų skaičiuoklė')}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{subs.length ? `${subs.length} ${subs.length === 1 ? 'subscription' : 'subscriptions'}` : 'Streaming, music, games, apps, gym…'}</p>
        </div>
        <div className="flex gap-1.5 [&>button]:whitespace-nowrap">
          {subs.length > 0 && (
            <button onClick={() => setCheckup(true)} className={`${secondaryBtn} px-2.5 py-1.5 text-xs`}>
              <Icon name="🔍" size="1.1em" className="icon-inline" />
              {L('Check-up', 'Patikra')}
            </button>
          )}
          <button onClick={() => setEditing('new')} className={`${secondaryBtn} px-2.5 py-1.5 text-xs`}>
            {L('+ Add', '+ Pridėti')}
          </button>
        </div>
      </div>
      {subs.length > 0 ? (
        <>
          <div className="grid grid-cols-3 gap-2 px-5 pt-3">
            {(
              [
                [L('Per month', 'Per mėnesį'), monthly],
                [L('Per year', 'Per metus'), monthly * 12],
                [L('Per day', 'Per dieną'), monthly / 30.44],
              ] as const
            ).map(([label, v], i) => (
              <div key={label} className={`rounded-xl border p-2.5 text-center ${i === 1 ? 'border-sky-400/40 bg-sky-500/10' : 'border-white/10 bg-black/20'}`}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                <p className="font-display text-[17px] font-extrabold text-white tabular-nums mt-0.5">{fmt(Math.round(v), i === 1)}</p>
              </div>
            ))}
          </div>
          <ul className="px-2 py-2">
            {subs.map((b) => (
              <BillRow key={b.id} b={b} today={today} share={monthlyCost(b) / top} onEdit={() => setEditing(b)} />
            ))}
          </ul>
          <button onClick={() => setCheckup(true)} className={`block w-full text-left px-5 pb-4 text-xs ${unused.length ? 'text-amber-200' : 'text-slate-400'}`}>
            <Icon name="💡" size="1.1em" className="icon-inline text-yellow-300" />
            {unused.length ? (
              <>
                {L('You hardly use', 'Beveik nenaudoji')} {unused.length === 1 ? unused[0].name : `${unused.length} of them`}{L('. Cancel and save', '. Atšauk ir sutaupyk')} <b>{fmt(unusedYear, true)} {L('a year', 'per metus')}</b>.
              </>
            ) : subs.some((b) => !b.used) ? (
              L('Do a 30-second check-up: which ones do you really use?', 'Atlik 30 sekundžių patikrą: kurias tikrai naudoji?')
            ) : (
              `In 10 years these cost ${fmt(Math.round(monthly * 120), true)}. Worth it? Keep checking every few months.`
            )}
          </button>
        </>
      ) : (
        <button onClick={() => setEditing('new')} className="m-5 mt-3 w-[calc(100%-2.5rem)] rounded-xl border border-dashed border-white/15 px-4 py-4 text-sm text-slate-400 hover:text-white">
          {L('Add your first subscription to see what they really cost', 'Pridėk pirmą prenumeratą ir pamatyk, kiek jos iš tikrųjų kainuoja')}
        </button>
      )}
      <CheckupModal open={checkup} onClose={() => setCheckup(false)} subs={subs} />
      <BillModal bill={editing} onClose={() => setEditing(null)} defaultKind="subscription" />
    </div>
  );
}

/** Regular bills (phone plan, rent, bus pass…): what's due next and the monthly total. */
export function BillsCard() {
  const { money, fmt } = useMoney();
  const [editing, setEditing] = useState<Bill | 'new' | null>(null);
  const today = todayKey();
  const bills = (money.bills ?? []).filter((b) => b.kind !== 'subscription').sort((a, b) => billDue(a, today).localeCompare(billDue(b, today)));
  const monthly = billsPerMonth(money, 'bill');

  return (
    <div className={card} id="bills">
      <div className="flex items-start justify-between gap-2 px-5 pt-4 pb-2">
        <div>
          <p className="text-sm font-semibold text-white">
            <Icon name="🧾" size="1.15em" className="icon-inline text-sky-300" />
            {L('Bills', 'Sąskaitos')}
          </p>
          {bills.length > 0 ? (
            <p className="text-xs text-slate-400 mt-0.5">
              <b className="text-white">{fmt(monthly)}</b> {L('a month ·', 'per mėnesį ·')} {fmt(monthly * 12, true)} {L('a year', 'per metus')}
            </p>
          ) : (
            <p className="text-xs text-slate-400 mt-0.5">{L('Phone plan, bus pass, rent… things you have to pay.', 'Telefono planas, autobuso bilietas, nuoma… tai, ką privalai mokėti.')}</p>
          )}
        </div>
        <button onClick={() => setEditing('new')} className={`${secondaryBtn} shrink-0 px-2.5 py-1.5 text-xs`}>
          {L('+ Add', '+ Pridėti')}
        </button>
      </div>
      {bills.length > 0 && (
        <ul className="px-2 pb-2">
          {bills.map((b) => (
            <BillRow key={b.id} b={b} today={today} onEdit={() => setEditing(b)} />
          ))}
        </ul>
      )}
      <BillModal bill={editing} onClose={() => setEditing(null)} defaultKind="bill" />
    </div>
  );
}

const BILL_ICONS = ['📱', '🎬', '🎵', '🎮', '🏋', '🏠', '💡', '🚌', '☁', '📰', '🛡', '🧾'];
const BILL_IDEAS: Array<{ name: string; icon: string; kind: Bill['kind'] }> = [
  { name: 'Phone plan', icon: '📱', kind: 'bill' },
  { name: 'Netflix', icon: '🎬', kind: 'subscription' },
  { name: 'Spotify', icon: '🎵', kind: 'subscription' },
  { name: 'Gym', icon: '🏋', kind: 'subscription' },
  { name: 'Game pass', icon: '🎮', kind: 'subscription' },
  { name: 'Bus pass', icon: '🚌', kind: 'bill' },
  { name: 'Cloud storage', icon: '☁', kind: 'subscription' },
];

function BillModal({ bill, onClose, defaultKind = 'subscription' }: { bill: Bill | 'new' | null; onClose: () => void; defaultKind?: Bill['kind'] }) {
  const { dispatch, fmt, undoable } = useMoney();
  const existing = bill && bill !== 'new' ? bill : null;
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState(1);
  const [icon, setIcon] = useState('🧾');
  const [kind, setKind] = useState<Bill['kind']>('subscription');
  const [cycle, setCycle] = useState<NonNullable<Bill['cycle']>>('monthly');
  const [month, setMonth] = useState(1);

  useEffect(() => {
    if (!bill) return;
    setName(existing?.name ?? '');
    setAmount(existing ? centsToInput(existing.amount) : '');
    setDay(existing?.day ?? new Date().getDate());
    setIcon(existing?.icon ?? '🧾');
    setKind(existing?.kind ?? defaultKind);
    setCycle(existing?.cycle ?? 'monthly');
    setMonth(existing?.month ?? new Date().getMonth() + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bill]);

  const cents = parseMoney(amount);
  const valid = name.trim().length > 0 && cents !== null && cents > 0;

  function save() {
    if (!valid || cents === null) return;
    const d = cycle === 'weekly' ? Math.min(7, Math.max(1, day)) : day;
    dispatch({ type: 'MONEY_UPSERT_BILL', bill: { ...(existing ?? {}), id: existing?.id, name, amount: cents, day: d, icon, kind, cycle, month: cycle === 'yearly' ? month : undefined } });
    onClose();
  }

  return (
    <Modal open={!!bill} onClose={onClose} title={existing ? Lf(`Edit ${existing.name}`, `Keisti: ${existing.name}`, 'Edit {0}', [existing.name]) : kind === 'subscription' ? L('Add a subscription', 'Pridėti prenumeratą') : L('Add a bill', 'Pridėti sąskaitą')}>
      <div className="space-y-4">
        {!existing && (
          <div className="flex flex-wrap gap-1.5">
            {BILL_IDEAS.map((i) => (
              <button
                key={i.name}
                onClick={() => {
                  setName(moneyName(i.name));
                  setIcon(i.icon);
                  setKind(i.kind);
                }}
                className="rounded-full bg-white/5 border border-white/10 hover:border-white/25 px-2.5 py-1 text-xs font-semibold text-slate-300"
              >
                {moneyName(i.name)}
              </button>
            ))}
          </div>
        )}
        <Field label={L('Name', 'Pavadinimas')}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L('e.g. Phone plan', 'pvz. Telefono planas')} maxLength={40} className={inputClass} />
        </Field>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.04] border border-white/10 p-1" role="radiogroup" aria-label={L('How often', 'Kaip dažnai')}>
          {(['weekly', 'monthly', 'yearly'] as const).map((c) => (
            <button key={c} role="radio" aria-checked={cycle === c} onClick={() => setCycle(c)} className={`rounded-lg py-2 text-sm font-bold ${cycle === c ? 'bg-amber-600 text-white' : 'text-slate-400'}`}>
              {c === 'weekly' ? 'Weekly' : c === 'monthly' ? 'Monthly' : 'Yearly'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={cycle === 'weekly' ? L('Each week', 'Kas savaitę') : cycle === 'yearly' ? L('Each year', 'Kas metus') : L('Each month', 'Kas mėnesį')}>
            <AmountInput value={amount} onChange={setAmount} invalid={amount !== '' && cents === null} />
          </Field>
          {cycle === 'weekly' ? (
            <Field label={L('Paid on', 'Mokama')}>
              <select value={Math.min(7, day)} onChange={(e) => setDay(Number(e.target.value))} className={inputClass}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w, i) => (
                  <option key={w} value={i + 1}>
                    {w}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label={L('Paid on day', 'Mokama dieną')}>
              <div className="flex gap-1.5">
                <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={inputClass} aria-label={L('Day', 'Diena')}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                {cycle === 'yearly' && (
                  <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={inputClass} aria-label={L('Month', 'Mėnuo')}>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {new Date(2026, i, 1).toLocaleDateString(locale(), { month: 'short' })}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </Field>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] border border-white/10 p-1" role="radiogroup" aria-label={L('Type', 'Tipas')}>
          {(['subscription', 'bill'] as const).map((k) => (
            <button
              key={k}
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-lg py-2 text-sm font-bold ${kind === k ? 'bg-amber-600 text-white' : 'text-slate-400'}`}
            >
              {k === 'subscription' ? 'Subscription' : 'Bill'}
            </button>
          ))}
        </div>
        <IconGrid options={BILL_ICONS} value={icon} onChange={setIcon} size="sm" />
        {cents !== null && cents > 0 && (
          <p className="text-sm text-slate-400">
            {cycle === 'yearly' ? (
              <>
                {L('That\'s', 'Tai')} <b className="text-white">{fmt(Math.round(cents / 12))}</b> {L('a month.', 'per mėnesį.')}
              </>
            ) : (
              <>
                {L('That\'s', 'Tai')} <b className="text-white">{fmt(Math.round(monthlyCost({ amount: cents, cycle }) * 12))}</b> {L('a year.', 'per metus.')}
              </>
            )}
          </p>
        )}
        <div className="flex gap-2">
          {existing && (
            <button
              onClick={() => {
                undoable({ type: 'MONEY_DELETE_BILL', billId: existing.id }, Lf(`${existing.name} removed`, `${existing.name} pašalinta`, '{0} removed', [existing.name]));
                onClose();
              }}
              className="rounded-xl px-4 text-sm font-semibold text-red-300 hover:bg-red-500/10"
            >
              {L('Delete', 'Ištrinti')}
            </button>
          )}
          <button onClick={save} disabled={!valid} className={`${primaryBtn} flex-1 py-3`}>
            {existing ? L('Save', 'Išsaugoti') : L('Add', 'Pridėti')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** This month's spending by category, compared with the same days last month. */
export function MonthCard() {
  const { money, fmt } = useMoney();
  const today = todayKey();
  const from = monthStart(today);
  const rows = spendByCategory(money, from, today);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  if (total === 0) return null;
  const d = parseKey(today);
  const lastFrom = monthStart(todayKey(new Date(d.getFullYear(), d.getMonth() - 1, 1)));
  const lastTo = todayKey(new Date(d.getFullYear(), d.getMonth() - 1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth(), 0).getDate())));
  const lastTotal = spendByCategory(money, lastFrom, lastTo).reduce((s, r) => s + r.amount, 0);
  const diff = total - lastTotal;
  const max = rows[0]?.amount ?? 1;
  const monthName = d.toLocaleDateString(locale(), { month: 'long' });

  return (
    <div className={`${card} p-5`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-white first-letter:uppercase">{L('Spent in', 'Išleista')} {monthName}</p>
        <p className="font-display text-lg font-extrabold text-white tabular-nums">{fmt(total)}</p>
      </div>
      {lastTotal > 0 && (
        <p className={`text-xs mt-0.5 ${diff > 0 ? 'text-red-300' : 'text-emerald-300'}`}>
          {diff > 0 ? '▲' : '▼'} {fmt(Math.abs(diff))} {diff > 0 ? 'more' : 'less'} {L('than this time last month', 'nei tuo pačiu metu praėjusį mėnesį')}
        </p>
      )}
      <ul className="mt-4 space-y-2.5">
        {rows.map((r) => (
          <li key={r.categoryId}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-slate-200 font-semibold truncate">
                <Icon name={r.category?.icon ?? '💸'} size="1.1em" className="icon-inline text-cyan-300" />
                {r.category?.name ?? L('Other', 'Kita')}
              </span>
              <span className="text-xs text-slate-400 tabular-nums shrink-0">
                {fmt(r.amount)} · {Math.round((r.amount / total) * 100)}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.07] mt-1.5 overflow-hidden">
              <div className="h-full rounded-full bg-cyan-500 bar-in" style={{ width: `${(r.amount / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Subscription check-up (like the money apps that hunt down forgotten subscriptions): go through each
 * one, say if you really use it, and see what cancelling the unused ones saves, now and invested.
 */
function CheckupModal({ open, onClose, subs }: { open: boolean; onClose: () => void; subs: Bill[] }) {
  const { dispatch, fmt } = useMoney();
  const unused = subs.filter((b) => b.used === 'rarely');
  const yearly = Math.round(unused.reduce((n, b) => n + monthlyCost(b), 0) * 12);
  // What that yearly saving grows to in 10 years at 7% a year, added once a year.
  let grown = 0;
  for (let i = 0; i < 10; i++) grown = (grown + yearly) * 1.07;
  return (
    <Modal open={open} onClose={onClose} title={L('Subscription check-up', 'Prenumeratų patikra')}>
      <p className="text-sm text-slate-400 -mt-1 mb-3">{L('Be honest: did you really use it in the last month?', 'Būk sąžiningas: ar tikrai naudojai ją per pastarąjį mėnesį?')}</p>
      <ul className="space-y-2">
        {subs.map((b) => (
          <li key={b.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-3">
              <span className="shrink-0 w-9 h-9 rounded-lg bg-white/5 text-sky-300 flex items-center justify-center">
                <Icon name={b.icon} size={17} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-semibold text-white truncate">{b.name}</span>
                <span className="block text-xs text-slate-400">
                  {fmt(Math.round(monthlyCost(b)))} {L('a month ·', 'per mėnesį ·')} {fmt(Math.round(monthlyCost(b) * 12), true)} {L('a year', 'per metus')}
                </span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-2.5" role="radiogroup" aria-label={Lf(`Do you use ${b.name}?`, `Ar naudoji ${b.name}?`, 'Do you use {0}?', [b.name])}>
              {(
                [
                  ['yes', L('I use it', 'Naudoju')],
                  ['rarely', L('Hardly ever', 'Beveik niekada')],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={b.used === v}
                  onClick={() => dispatch({ type: 'MONEY_UPSERT_BILL', bill: { ...b, used: v } })}
                  className={`rounded-lg py-2 text-xs font-bold border ${
                    b.used === v ? (v === 'yes' ? 'bg-emerald-500/15 border-emerald-400 text-emerald-100' : 'bg-amber-500/15 border-amber-400 text-amber-100') : 'border-white/10 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {b.used === 'rarely' && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">{L('Cancel it where you pay (app store, website), then remove it here.', 'Atšauk ją ten, kur moki (programėlių parduotuvėje, svetainėje), tada pašalink čia.')}</p>
                <button onClick={() => dispatch({ type: 'MONEY_DELETE_BILL', billId: b.id })} className="shrink-0 rounded-lg border border-rose-400/40 text-rose-200 text-xs font-bold px-2.5 py-1.5">
                  {L('Cancelled', 'Atšaukta')}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {yearly > 0 ? (
        <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.08] p-4 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">{L('You could save', 'Galėtum sutaupyti')}</p>
          <p className="font-display text-3xl font-extrabold text-white tabular-nums">{fmt(yearly, true)} {L('a year', 'per metus')}</p>
          <p className="text-xs text-slate-300 mt-1">{L('Invested instead, that grows to about', 'Investavus vietoj to, tai išaugtų iki maždaug')} <b className="text-white">{fmt(Math.round(grown), true)}</b> {L('in 10 years.', 'per 10 metų.')}</p>
        </div>
      ) : (
        <p className="mt-4 text-xs text-slate-500 text-center">{L('Mark the ones you hardly use to see what you\'d save.', 'Pažymėk tas, kurių beveik nenaudoji, ir pamatysi, kiek sutaupytum.')}</p>
      )}
      <button onClick={onClose} className={`${primaryBtn} w-full py-3 mt-4`}>
        {L('Done', 'Baigta')}
      </button>
    </Modal>
  );
}
