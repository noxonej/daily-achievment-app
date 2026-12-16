import { PageHeader } from '../components/PageHeader';
import { Switch } from '../components/Switch';
import { useEffect, useRef, useState } from 'react';
import { t, useSimple } from '../lib/prefs';
import { useApp } from '../store/AppContext';
import type { PlanCategory, PlanItem, WeekdayId } from '../lib/types';
import {
  PLAN_CATEGORIES,
  STARTER_ROUTINES,
  WEEKDAYS,
  checkedPlanIds,
  dateOfWeekday,
  formatEventDate,
  formatPlanTime,
  planCategory,
  planItemsForDay,
  todayWeekday,
  upcomingEvents,
  weekdayLabel,
  weekdayOfDate,
  weekdayShort,
  categoryLabel,
  localDays,
  planText,
  routineBlurb,
  routineName,
  weekdayIn,
} from '../lib/weekPlan';
import { addDaysToKey, parseKey, todayKey } from '../lib/date';
import { locale } from '../lib/locale';
import {
  countTimedItems,
  downloadPlanIcs,
  loadLiveRemindersEnabled,
  notificationsSupported,
  saveLiveRemindersEnabled,
} from '../lib/planReminders';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { L, Lp, Lf } from '../lib/lang';

type Mode = 'day' | 'week';

const inputClass =
  'rounded-xl bg-white/5 border border-white/10 px-3 h-11 text-[15px] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 focus:bg-white/[0.07] transition';

export function PlanView({ onBack }: { onBack?: () => void } = {}) {
  const { state } = useApp();
  const today = todayWeekday();
  const [day, setDay] = useState<WeekdayId>(today);
  const [mode, setMode] = useState<Mode>('day');
  const checked = checkedPlanIds(state);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [starterOpen, setStarterOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const emptyDays = WEEKDAYS.filter((w) => (state.weekPlan?.days?.[w.id]?.length ?? 0) === 0);
  const weekIsEmpty = emptyDays.length === WEEKDAYS.length;

  function openDay(d: WeekdayId) {
    setDay(d);
    setMode('day');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className={`mx-auto px-4 py-4 space-y-4 stagger ${mode === 'week' ? 'max-w-6xl' : 'max-w-2xl'}`}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <PageHeader
            back={onBack ? { label: t('nav.today'), onClick: onBack } : undefined}
            eyebrow={L('Your routine', 'Tavo dienotvarkė')}
            title={t('plan.title')}
            info={{ title: L('Your week, Monday to Sunday', 'Tavo savaitė nuo pirmadienio iki sekmadienio'), text: L('Add what you do each day, like 7:00 Wake up. It repeats every week, and you tick things off as you do them. For a one-time thing, like the dentist, choose Only once: it disappears after that day.', 'Pridėk, ką darai kiekvieną dieną, pvz. 7:00 Keltis. Tai kartojasi kas savaitę, o atlikus pasižymi. Vienkartiniam dalykui, pvz. odontologui, pasirink „Tik kartą“: jis dings po tos dienos.') }}
          />
        </div>
        <div className="seg shrink-0 grid grid-cols-2 rounded-full bg-white/[0.05] p-1 text-sm font-semibold">
          {(['day', 'week'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-4 py-1.5 rounded-full transition ${
                mode === m ? 'seg-pill seg-on' : 'text-slate-400 hover:text-white'
              }`}
            >
              {m === 'day' ? t('plan.day') : t('plan.week')}
            </button>
          ))}
        </div>
      </div>

      {weekIsEmpty ? (
        <button
          onClick={() => setStarterOpen(true)}
          className="plan-feature relative overflow-hidden w-full rounded-[28px] p-5 text-left transition active:scale-[0.99]"
        >
          <span className="absolute -right-6 -top-8 w-40 h-40 rounded-full bg-[#f3d9b5]/20 blur-2xl" aria-hidden="true" />
          <span className="relative block text-[11px] font-bold uppercase tracking-[0.14em] text-[#f3e2cc]/70">{L('Start here', 'Pradėk čia')}</span>
          <span className="relative block mt-1 font-display text-[24px] leading-tight font-medium text-[#fbf3e8] max-w-[16rem]">{L('Pick a ready-made routine', 'Pasirink paruoštą dienotvarkę')}</span>
          <span className="relative mt-3 flex items-end justify-between gap-3">
            <span className="text-[13px] text-[#f3e2cc]/75 max-w-[15rem]">{L('Student, gym, side hustle, calm and more. Change anything you like.', 'Moksleivis, sporto salė, šalutinis verslas, ramybė ir kt. Keisk ką tik nori.')}</span>
            <span className="shrink-0 w-10 h-10 rounded-full bg-[#f3e2cc] text-[#2a1d12] flex items-center justify-center"><Icon name="›" size={20} /></span>
          </span>
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <ToolbarButton onClick={() => setEventOpen(true)}><Icon name="📆" size="1.15em" className="icon-inline" />{L('One-time event', 'Vienkartinis įvykis')}</ToolbarButton>
          <ToolbarButton onClick={() => setRemindersOpen(true)}><Icon name="🔔" size="1.15em" className="icon-inline" />{L('Reminders', 'Priminimai')}</ToolbarButton>
          <ToolbarButton onClick={() => setStarterOpen(true)}><Icon name="✨" size="1.15em" className="icon-inline" />{L('Routines', 'Dienotvarkės')}</ToolbarButton>
          <CategoryLegend />
        </div>
      )}

      {mode === 'day' ? (
        <>
          <DayPicker selected={day} today={today} onSelect={setDay} />
          <DayPanel key={day} day={day} isToday={day === today} checked={checked} />
        </>
      ) : (
        <WeekOverview today={today} checked={checked} onOpenDay={openDay} />
      )}

      <UpcomingCard onAdd={() => setEventOpen(true)} onOpenDay={openDay} />
      <EventModal open={eventOpen} onClose={() => setEventOpen(false)} defaultDate={dateOfWeekday(day) >= todayKey() ? dateOfWeekday(day) : todayKey()} />

      <RemindersModal open={remindersOpen} onClose={() => setRemindersOpen(false)} />
      <StarterModal open={starterOpen} emptyDays={emptyDays.map((w) => w.id)} onClose={() => setStarterOpen(false)} />
    </div>
  );
}

function ToolbarButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full bg-white/[0.05] hover:bg-white/10 text-sm font-semibold text-slate-200 px-3.5 py-2 transition"
    >
      {children}
    </button>
  );
}

function CategoryLegend() {
  return (
    <div className="hidden sm:flex items-center gap-3 ml-auto text-xs text-slate-400">
      {PLAN_CATEGORIES.map((c) => (
        <span key={c.id} className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${c.dot}`} />
          {categoryLabel(c)}
        </span>
      ))}
    </div>
  );
}

function CategoryPicker({ value, onChange }: { value?: PlanCategory; onChange: (c?: PlanCategory) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={L('Category', 'Kategorija')}>
      {PLAN_CATEGORIES.map((c) => {
        const on = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(on ? undefined : c.id)}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
              on ? c.chip : 'border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/25'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${c.dot}`} />
            {categoryLabel(c)}
          </button>
        );
      })}
    </div>
  );
}

function StarterModal({ open, emptyDays, onClose }: { open: boolean; emptyDays: WeekdayId[]; onClose: () => void }) {
  const { dispatch, undoable } = useApp();
  const all = emptyDays.length === WEEKDAYS.length;
  const [pick, setPick] = useState(STARTER_ROUTINES[0].id);
  const routine = STARTER_ROUTINES.find((r) => r.id === pick) ?? STARTER_ROUTINES[0];
  return (
    <Modal open={open} onClose={onClose} title={L('Starter routines', 'Paruoštos dienotvarkės')}>
      <p className="text-sm text-slate-300 mb-3">{L('Pick the week that sounds most like you.', 'Pasirink savaitę, kuri labiausiai tinka tau.')}</p>
      <div className="flex flex-wrap gap-2 mb-3">
        {STARTER_ROUTINES.map((r) => (
          <button
            key={r.id}
            onClick={() => setPick(r.id)}
            aria-pressed={r.id === pick}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
              r.id === pick ? 'bg-amber-500/20 border-amber-400 text-amber-100' : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <Icon name={r.icon} size={14} className="shrink-0" />
            {routineName(r)}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-300 mb-3">
        {routineBlurb(routine)}
        {!all && emptyDays.length > 0 && Lf(` "Fill empty days" adds it only to ${emptyDays.map(weekdayLabel).join(', ')}; days you've planned stay as they are.`, ` „Užpildyti tuščias dienas“ prideda ją tik ${emptyDays.map(weekdayLabel).join(', ')}; suplanuotos dienos lieka kaip buvo.`, ' "Fill empty days" adds it only to {0}; days you\'ve planned stay as they are.', [emptyDays.map(weekdayLabel).join(', ')])}
      </p>
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 mb-5 space-y-1.5 max-h-56 overflow-y-auto">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{L('Monday–Friday sample', 'Pirmadienio–penktadienio pavyzdys')}</p>
        {routine.days.mon.map((i) => (
          <div key={i.text} className="flex items-center gap-2.5 text-sm">
            <span className={`w-2 h-2 rounded-full shrink-0 ${planCategory(i.category)?.dot ?? 'bg-slate-600'}`} />
            <span className="w-16 shrink-0 text-xs font-bold tabular-nums text-amber-300">{formatPlanTime(i.time!)}</span>
            <span className="min-w-0 text-slate-200">{planText(i.text)}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500 mb-4">{L('You can edit, delete, or add to anything afterwards. It\'s just a starting point.', 'Vėliau viską gali keisti, trinti ar papildyti. Tai tik pradžia.')}</p>
      <div className="space-y-2">
        {(all || emptyDays.length > 0) && (
          <button
            onClick={() => {
              dispatch({ type: 'PLAN_LOAD_STARTER', days: localDays(routine.days) });
              onClose();
            }}
            className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 transition active:scale-[0.98]"
          >
            {all ? Lf(`Use the ${routine.name} week`, `Naudoti „${routineName(routine)}“ savaitę`, 'Use the {0} week', [routine.name]) : Lf(`Fill ${emptyDays.length} empty ${emptyDays.length === 1 ? 'day' : 'days'}`, `Užpildyti ${emptyDays.length} ${Lp(emptyDays.length, ['day', 'days'], ['tuščią dieną', 'tuščias dienas', 'tuščių dienų'])}`, 'Fill {0} empty {0|day|days}', [emptyDays.length])}
          </button>
        )}
        {!all && (
          <button
            onClick={() => {
              undoable({ type: 'PLAN_LOAD_STARTER', days: localDays(routine.days), replace: true }, Lf(`Your week is now ${routine.name}`, `Tavo savaitė dabar „${routineName(routine)}“`, 'Your week is now {0}', [routine.name]));
              onClose();
            }}
            className="w-full rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white font-bold py-3 transition active:scale-[0.98]"
          >
            {Lf(`Replace my whole week with ${routine.name}`, `Pakeisti visą savaitę į „${routineName(routine)}“`, 'Replace my whole week with {0}', [routine.name])}
          </button>
        )}
      </div>
    </Modal>
  );
}

function RemindersModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useApp();
  const [before, setBefore] = useState(5);
  const [live, setLive] = useState(loadLiveRemindersEnabled);
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'unsupported'));
  const timed = countTimedItems(state);

  async function toggleLive() {
    const next = !live;
    if (next && notificationsSupported() && Notification.permission === 'default') {
      try {
        setPermission(await Notification.requestPermission());
      } catch {
        // permission prompt unavailable; the in-app banner still works
      }
    }
    setLive(next);
    saveLiveRemindersEnabled(next);
  }

  return (
    <Modal open={open} onClose={onClose} title={L('Reminders', 'Priminimai')}>
      <div className="space-y-5">
        <section>
          <p className="text-sm font-bold text-white">{L('Phone alarms (recommended)', 'Telefono priminimai (rekomenduojama)')}</p>
          <p className="text-sm text-slate-400 mt-1">
            {L('Adds every timed item to your phone\'s calendar as a weekly repeating event with an alert, so your phone reminds you even when this app is closed.', 'Kiekvieną įrašą su laiku prideda į telefono kalendorių kaip kas savaitę pasikartojantį įvykį su priminimu, todėl telefonas primins net uždarius programėlę.')}
          </p>
          <div className="flex items-center gap-2 mt-3">
            <label htmlFor="remind-before" className="text-sm text-slate-300">
              {L('Remind me', 'Priminti')}
            </label>
            <select
              id="remind-before"
              value={before}
              onChange={(e) => setBefore(Number(e.target.value))}
              className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-amber-400/60"
            >
              <option value={0}>{L('at the time', 'tuo metu')}</option>
              <option value={5}>{L('5 min before', 'prieš 5 min')}</option>
              <option value={10}>{L('10 min before', 'prieš 10 min')}</option>
              <option value={15}>{L('15 min before', 'prieš 15 min')}</option>
              <option value={30}>{L('30 min before', 'prieš 30 min')}</option>
            </select>
          </div>
          <button
            disabled={timed === 0}
            onClick={() => downloadPlanIcs(state, before)}
            className="mt-3 w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold py-3 transition active:scale-[0.98]"
          >
            {timed === 0 ? L('Add times to your items first', 'Pirma pridėk įrašams laiką') : `Add ${timed} reminders to my calendar`}
          </button>
          <ul className="text-xs text-slate-500 mt-2.5 space-y-1 list-disc pl-4">
            <li>{L('iPhone: tap “Add All” when Calendar opens.', 'iPhone: atsidarius Kalendoriui bakstelėk „Pridėti visus“.')}</li>
            <li>{L('Android: open the downloaded file with Google Calendar, or import it at calendar.google.com → Settings → Import.', 'Android: atidaryk atsisiųstą failą su Google Calendar arba importuok jį calendar.google.com → Nustatymai → Importuoti.')}</li>
            <li>{L('Changed your plan? Delete the old “Week Plan” events and add them again, so you don\'t get double alerts.', 'Pakeitei planą? Ištrink senus „Week Plan“ įvykius ir pridėk iš naujo, kad negautum dvigubų priminimų.')}</li>
          </ul>
        </section>

        <section className="border-t border-white/10 pt-5">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-sm font-bold text-white">{L('Alerts while the app is open', 'Priminimai, kol programėlė atidaryta')}</p>
              <p className="text-sm text-slate-400 mt-1">
                {L('Pops up a reminder (and buzzes) when an item\'s time comes, while this app is open on your screen.', 'Atėjus įrašo laikui parodo priminimą (ir suvibruoja), kol programėlė atidaryta ekrane.')}
              </p>
              {live && permission === 'denied' && (
                <p className="text-xs text-amber-300 mt-1.5">
                  {L('Notifications are blocked in your browser settings, so you\'ll only see the in-app pop-up.', 'Naršyklės nustatymuose pranešimai užblokuoti, todėl matysi tik iššokantį langą programėlėje.')}
                </p>
              )}
            </div>
            <Switch on={live} onChange={() => toggleLive()} label={L('Alerts while the app is open', 'Priminimai, kol programėlė atidaryta')} color="bg-emerald-500" className="mt-0.5" />
          </div>
        </section>
      </div>
    </Modal>
  );
}

function DayPicker({
  selected,
  today,
  onSelect,
}: {
  selected: WeekdayId;
  today: WeekdayId;
  onSelect: (d: WeekdayId) => void;
}) {
  const { state } = useApp();
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {WEEKDAYS.map((w) => {
        const items = planItemsForDay(state, w.id);
        const count = items.length;
        const hasEvent = items.some((i) => i.date);
        const date = parseKey(dateOfWeekday(w.id));
        const active = w.id === selected;
        return (
          <button
            key={w.id}
            onClick={() => onSelect(w.id)}
            aria-pressed={active}
            className={`relative flex flex-col items-center justify-center rounded-[20px] py-2.5 transition-all duration-300 ${
              active ? 'plan-day-on -translate-y-0.5' : 'bg-white/[0.035] text-slate-300 hover:bg-white/[0.06]'
            }`}
          >
            <span className={`text-[11px] font-bold ${active ? 'opacity-70' : 'text-slate-400'}`}>{weekdayShort(w.id)}</span>
            <span className="font-display text-[20px] font-normal leading-tight tabular-nums">{date.getDate()}</span>
            <span className={`text-[10px] font-semibold tabular-nums ${active ? 'opacity-70' : 'text-slate-500'}`}>
              {count > 0 ? count : '–'}
            </span>
            {hasEvent && (
              <span className={`absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full ${active ? 'bg-[#2a1d12]' : 'bg-rose-400'}`} aria-label={L('One-time event', 'Vienkartinis įvykis')} />
            )}
            {w.id === today && (
              <span
                className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${active ? 'bg-[#2a1d12]' : 'bg-[var(--mood)]'}`}
                aria-label={L('Today', 'Šiandien')}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

function DayPanel({ day, isToday, checked }: { day: WeekdayId; isToday: boolean; checked: Set<string> }) {
  const { state, dispatch, undoable } = useApp();
  const items = planItemsForDay(state, day);
  const doneCount = items.filter((i) => checked.has(i.id)).length;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-white/[0.06]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold text-white">{weekdayLabel(day)}</h2>
            <span className="text-sm text-slate-500 font-semibold">
              {parseKey(dateOfWeekday(day)).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}
            </span>
            {isToday && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-full px-2 py-0.5">
                {L('Today', 'Šiandien')}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {items.length === 0
              ? L('Nothing planned yet', 'Dar nieko nesuplanuota')
              : `${items.length} ${items.length === 1 ? 'item' : 'items'} · ${doneCount} done this week`}
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex shrink-0 gap-1.5">
            <button
              onClick={() => setCopyOpen(true)}
              className="rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-semibold text-slate-200 px-2.5 py-1.5 transition"
            >
              {L('Copy to…', 'Kopijuoti į…')}
            </button>
            <button
              onClick={() => setClearOpen(true)}
              className="rounded-lg bg-white/5 border border-white/10 hover:bg-red-500/15 hover:border-red-500/30 text-xs font-semibold text-slate-400 hover:text-red-300 px-2.5 py-1.5 transition"
            >
              {L('Clear', 'Išvalyti')}
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <div className="flex justify-center mb-2 text-slate-500"><Icon name="🗓" size={30} strokeWidth={1.8} /></div>
          <p className="text-sm text-slate-300 font-semibold">{Lf(`Plan your ${weekdayLabel(day)}`, `Suplanuok savo ${weekdayIn(day, 'acc')}`, 'Plan your {0}', [weekdayLabel(day)])}</p>
          <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
            {L('Add a time and what you\'ll do — like', 'Pridėk laiką ir ką darysi, pvz.')} <span className="text-slate-300">{L('7:00 Wake up', '7:00 Keltis')}</span>, {L('then', 'tada')}{' '}
            <span className="text-slate-300">{L('7:15 Meditation', '7:15 Meditacija')}</span>.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.06] rows-stagger">
          {items.map((item) =>
            editingId === item.id ? (
              <EditRow key={item.id} day={day} item={item} onDone={() => setEditingId(null)} />
            ) : (
              <ItemRow
                key={item.id}
                item={item}
                done={checked.has(item.id)}
                onToggle={() => dispatch({ type: 'PLAN_TOGGLE', itemId: item.id })}
                onEdit={() => setEditingId(item.id)}
              />
            ),
          )}
        </ul>
      )}

      <AddRow day={day} />

      <CopyDayModal open={copyOpen} from={day} onClose={() => setCopyOpen(false)} />
      <ConfirmDialog
        open={clearOpen}
        title={`Clear ${weekdayLabel(day)}?`}
        message={`This removes all ${items.length} items from ${weekdayLabel(day)}. Other days stay as they are.`}
        confirmLabel={L('Clear day', 'Išvalyti dieną')}
        danger
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          undoable({ type: 'PLAN_CLEAR_DAY', day }, `${weekdayLabel(day)} cleared`);
          setClearOpen(false);
        }}
      />
    </div>
  );
}

function Checkbox({ done, onToggle, small }: { done: boolean; onToggle: () => void; small?: boolean }) {
  return (
    <button
      onClick={onToggle}
      aria-label={done ? L('Mark as not done', 'Pažymėti kaip neatliktą') : L('Mark as done', 'Pažymėti kaip atliktą')}
      aria-pressed={done}
      className={`shrink-0 flex items-center justify-center ${small ? 'w-7 h-7 -m-1' : 'w-10 h-10 -m-2'}`}
    >
      <span
        className={`flex items-center justify-center rounded-md border transition ${small ? 'w-4 h-4 text-[10px]' : 'w-[22px] h-[22px] text-xs'} ${
          done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-white/25 hover:border-white/50'
        }`}
      >
        {done && <Icon name="✓" size={small ? 11 : 14} strokeWidth={3} className="animate-check" />}
      </span>
    </button>
  );
}

function ItemRow({
  item,
  done,
  onToggle,
  onEdit,
}: {
  item: PlanItem;
  done: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  return (
    <li className="group relative flex items-center gap-3 px-4 py-2.5">
      {planCategory(item.category) && (
        <span
          className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full ${planCategory(item.category)!.bar} ${done ? 'opacity-30' : ''}`}
          aria-label={categoryLabel(planCategory(item.category)!)}
        />
      )}
      <Checkbox done={done} onToggle={onToggle} />
      <button onClick={onEdit} className="flex-1 min-w-0 flex items-baseline gap-3 text-left py-1" title={L('Tap to edit', 'Bakstelėk, kad redaguotum')}>
        <span
          className={`shrink-0 w-[4.5rem] text-sm font-bold tabular-nums ${done ? 'text-slate-600' : 'text-amber-300'}`}
        >
          {item.time ? formatPlanTime(item.time) : <span className="text-slate-600 font-medium">{L('Any time', 'Bet kada')}</span>}
        </span>
        <span className="flex-1 min-w-0">
          <span className={`block text-[15px] break-words ${done ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{item.text}</span>
          {(item.date || item.note) && (
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
              {item.date && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-400/30 px-1.5 py-px font-bold text-rose-300">
                  <Icon name="📆" size={11} />
                  {L('Only once', 'Tik kartą')}
                </span>
              )}
              {item.note && <span className="text-slate-400 break-words">{item.note}</span>}
            </span>
          )}
        </span>
      </button>
      <button
        onClick={onEdit}
        aria-label={L('Edit', 'Redaguoti')}
        className="shrink-0 w-8 h-8 -mr-1.5 flex items-center justify-center rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
      >
        <Icon name="✎" size={15} />
      </button>
    </li>
  );
}

function EditRow({ day, item, onDone }: { day: WeekdayId; item: PlanItem; onDone: () => void }) {
  const { dispatch, undoable } = useApp();
  const [time, setTime] = useState(item.time ?? '');
  const [text, setText] = useState(item.text);
  const [category, setCategory] = useState<PlanCategory | undefined>(item.category);
  const [date, setDate] = useState(item.date ?? '');
  const [note, setNote] = useState(item.note ?? '');

  function save() {
    if (!text.trim()) return;
    dispatch({ type: 'PLAN_UPDATE', day, itemId: item.id, text, time, category, note, date: item.date ? date || item.date : undefined });
    onDone();
  }

  return (
    <li className="px-4 py-3 bg-amber-500/[0.04]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onDone();
        }}
        className="space-y-2.5"
      >
        <div className="flex gap-2">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label={L('Time', 'Laikas')}
            className={`${inputClass} w-[7.5rem] shrink-0`}
          />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={L('What', 'Kas')}
            className={`${inputClass} flex-1 min-w-0`}
          />
        </div>
        {item.date && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <Icon name="📆" size={15} className="text-rose-300" />
            {L('Only on', 'Tik')}
            <input type="date" value={date} min={todayKey()} onChange={(e) => setDate(e.target.value)} className={`${inputClass} flex-1 min-w-0`} />
          </label>
        )}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={L('Note (optional), e.g. address or what to bring', 'Pastaba (nebūtina), pvz. adresas ar ką pasiimti')} aria-label={L('Note', 'Pastaba')} maxLength={120} className={`${inputClass} w-full`} />
        <CategoryPicker value={category} onChange={setCategory} />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              undoable({ type: 'PLAN_DELETE', day, itemId: item.id }, `${item.text} removed`);
              onDone();
            }}
            className="rounded-lg text-sm font-semibold text-red-300 hover:bg-red-500/15 px-3 py-2 transition"
          >
            {L('Delete', 'Ištrinti')}
          </button>
          {time && (
            <button
              type="button"
              onClick={() => setTime('')}
              className="rounded-lg text-sm font-semibold text-slate-400 hover:text-white hover:bg-white/10 px-3 py-2 transition"
            >
              {L('No time', 'Be laiko')}
            </button>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={onDone}
            className="rounded-lg text-sm font-semibold text-slate-300 hover:bg-white/10 px-3 py-2 transition"
          >
            {L('Cancel', 'Atšaukti')}
          </button>
          <button
            type="submit"
            disabled={!text.trim()}
            className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-sm font-bold px-4 py-2 transition"
          >
            {L('Save', 'Išsaugoti')}
          </button>
        </div>
      </form>
    </li>
  );
}

/** Suggest a time 15 minutes after the latest timed item, so building a routine is quick. */
function suggestNextTime(items: PlanItem[]): string {
  const last = [...items].reverse().find((i) => i.time)?.time;
  if (!last) return '';
  const [h, m] = last.split(':').map(Number);
  const total = Math.min(h * 60 + m + 15, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function AddRow({ day }: { day: WeekdayId }) {
  const { state, dispatch } = useApp();
  const items = planItemsForDay(state, day);
  const [time, setTime] = useState(() => suggestNextTime(items));
  const [text, setText] = useState('');
  const [category, setCategory] = useState<PlanCategory | undefined>();
  const [once, setOnce] = useState(false);
  const simple = useSimple();
  const [showCat, setShowCat] = useState(false);
  const thisWeek = dateOfWeekday(day);
  const [date, setDate] = useState(() => (thisWeek >= todayKey() ? thisWeek : addDaysToKey(thisWeek, 7)));
  const textRef = useRef<HTMLInputElement>(null);

  function add() {
    if (!text.trim()) return;
    dispatch({ type: 'PLAN_ADD', day, text, time, category, date: once ? date : undefined });
    setText('');
    // Next suggestion builds on what was just added.
    if (time) setTime(suggestNextTime([...items, { id: '', text, time }].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))));
    textRef.current?.focus();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
      className="p-3 border-t border-white/[0.06] bg-black/10 rounded-b-2xl space-y-2.5"
    >
      <div className="flex gap-2">
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label={L('Time (optional)', 'Laikas (nebūtina)')}
          className={`${inputClass} w-[7.5rem] shrink-0`}
        />
        <input
          ref={textRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={L('Add something…', 'Pridėk ką nors…')}
          aria-label={L('What', 'Kas')}
          enterKeyHint="done"
          className={`${inputClass} flex-1 min-w-0`}
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label={L('Add', 'Pridėti')}
          className="shrink-0 w-11 h-11 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:bg-white/10 disabled:text-slate-500 text-white text-xl font-bold transition active:scale-95"
        >
          +
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-2 rounded-lg bg-white/5 border border-white/10 p-0.5 text-xs font-bold" role="radiogroup" aria-label={L('Repeat', 'Kartoti')}>
          {([false, true] as const).map((v) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={once === v}
              onClick={() => setOnce(v)}
              className={`flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 transition ${once === v ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Icon name={v ? '📆' : '🔁'} size={13} />
              {v ? L('Only once', 'Tik kartą') : L('Every week', 'Kas savaitę')}
            </button>
          ))}
        </div>
        {simple && !showCat && (
          <button type="button" onClick={() => setShowCat(true)} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200">
            {L('+ Colour', '+ Spalva')}
          </button>
        )}
        {once && (
          <input
            type="date"
            value={date}
            min={todayKey()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label={L('Date', 'Data')}
            className="rounded-lg bg-white/5 border border-white/10 px-2.5 h-9 text-sm text-white focus:outline-none focus:border-amber-400/60"
          />
        )}
      </div>
      {(!simple || showCat) && <CategoryPicker value={category} onChange={setCategory} />}
    </form>
  );
}

function CopyDayModal({ open, from, onClose }: { open: boolean; from: WeekdayId; onClose: () => void }) {
  const { dispatch } = useApp();
  const others = WEEKDAYS.filter((w) => w.id !== from);
  const [selected, setSelected] = useState<WeekdayId[]>([]);

  useEffect(() => {
    if (open) setSelected([]);
  }, [open]);

  const weekdays: WeekdayId[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  const presets: Array<{ label: string; days: WeekdayId[] }> = [
    { label: L('Weekdays', 'Darbo dienos'), days: weekdays.filter((d) => d !== from) },
    { label: L('Weekend', 'Savaitgalis'), days: (['sat', 'sun'] as WeekdayId[]).filter((d) => d !== from) },
    { label: L('Every day', 'Kasdien'), days: others.map((w) => w.id) },
  ];

  function toggle(d: WeekdayId) {
    setSelected((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]));
  }

  return (
    <Modal open={open} onClose={onClose} title={Lf(`Copy ${weekdayLabel(from)} to…`, `Kopijuoti ${weekdayIn(from, 'acc')} į…`, 'Copy {0} to…', [weekdayLabel(from)])}>
      <p className="text-sm text-slate-400 mb-4">
        {Lf(`Adds ${weekdayLabel(from)}'s items to the days you pick. Anything already there is kept, and exact duplicates are skipped.`, `Prideda ${weekdayIn(from, 'gen')} įrašus į pasirinktas dienas. Tai, kas ten jau yra, lieka, o visiški dublikatai praleidžiami.`, 'Adds {0}\'s items to the days you pick. Anything already there is kept, and exact duplicates are skipped.', [weekdayLabel(from)])}
      </p>
      <div className="flex flex-wrap gap-2 mb-3">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => setSelected(p.days)}
            className="rounded-full bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-semibold text-slate-200 px-3 py-1.5 transition"
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 mb-5">
        {others.map((w) => {
          const on = selected.includes(w.id);
          return (
            <button
              key={w.id}
              onClick={() => toggle(w.id)}
              aria-pressed={on}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-semibold text-left transition ${
                on ? 'bg-amber-500/15 border-amber-400/60 text-white' : 'bg-white/[0.03] border-white/10 text-slate-300'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-md border flex items-center justify-center text-xs ${
                  on ? 'bg-amber-600 border-amber-500 text-white' : 'border-white/25'
                }`}
              >
                {on && <Icon name="✓" size={13} strokeWidth={3} className="animate-check" />}
              </span>
              {weekdayLabel(w.id)}
            </button>
          );
        })}
      </div>
      <button
        disabled={selected.length === 0}
        onClick={() => {
          dispatch({ type: 'PLAN_COPY_DAY', from, to: selected });
          onClose();
        }}
        className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold py-3 transition active:scale-[0.98]"
      >
        {selected.length === 0 ? L('Pick at least one day', 'Pasirink bent vieną dieną') : Lf(`Copy to ${selected.length} ${selected.length === 1 ? 'day' : 'days'}`, `Kopijuoti į ${selected.length} ${Lp(selected.length, ['day', 'days'], ['dieną', 'dienas', 'dienų'])}`, 'Copy to {0} {0|day|days}', [selected.length])}
      </button>
    </Modal>
  );
}

function WeekOverview({
  today,
  checked,
  onOpenDay,
}: {
  today: WeekdayId;
  checked: Set<string>;
  onOpenDay: (d: WeekdayId) => void;
}) {
  const { state, dispatch } = useApp();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {WEEKDAYS.map((w) => {
        const items = planItemsForDay(state, w.id);
        const isToday = w.id === today;
        return (
          <div
            key={w.id}
            className={`flex flex-col rounded-2xl border bg-white/[0.03] ${
              isToday ? 'border-amber-400/50 shadow-[0_0_0_1px_rgba(251,191,36,0.15)]' : 'border-white/10'
            }`}
          >
            <button
              onClick={() => onOpenDay(w.id)}
              className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2 text-left hover:bg-white/[0.03] rounded-t-2xl transition"
            >
              <span className="flex items-center gap-2">
                <span className="font-display font-bold text-white">{weekdayLabel(w.id)}</span>
                {isToday && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" aria-label={L('Today', 'Šiandien')} />}
              </span>
              <span className="text-xs font-semibold text-slate-500">{L('Edit →', 'Redaguoti →')}</span>
            </button>
            {items.length === 0 ? (
              <button
                onClick={() => onOpenDay(w.id)}
                className="mx-3.5 mb-3.5 rounded-xl border border-dashed border-white/10 py-4 text-xs text-slate-500 hover:text-slate-300 hover:border-white/25 transition"
              >
                + {weekdayShort(w.id)}
              </button>
            ) : (
              <ul className="px-3.5 pb-3 space-y-1.5">
                {items.map((item) => {
                  const done = checked.has(item.id);
                  return (
                    <li key={item.id} className="flex items-start gap-2.5 text-sm">
                      <span className="pt-0.5">
                        <Checkbox small done={done} onToggle={() => dispatch({ type: 'PLAN_TOGGLE', itemId: item.id })} />
                      </span>
                      <span className={`shrink-0 w-[3.75rem] font-bold tabular-nums text-xs pt-0.5 ${done ? 'text-slate-600' : 'text-amber-300'}`}>
                        {item.time ? formatPlanTime(item.time) : '—'}
                      </span>
                      <span className={`flex-1 min-w-0 break-words ${done ? 'text-slate-500 line-through' : 'text-slate-200'}`}>
                        {planCategory(item.category) && (
                          <span
                            className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${planCategory(item.category)!.dot}`}
                          />
                        )}
                        {item.text}
                        {item.date && <Icon name="📆" size={12} className="inline ml-1 -mt-0.5 text-rose-300" aria-label={L('Only once', 'Tik kartą')} />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** One-time things coming up (dentist, exams, birthdays): they vanish after their day. */
function UpcomingCard({ onAdd, onOpenDay }: { onAdd: () => void; onOpenDay: (d: WeekdayId) => void }) {
  const { state, undoable } = useApp();
  const events = upcomingEvents(state);
  const today = todayKey();
  const weekEnd = dateOfWeekday('sun');

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
        <div>
          <p className="text-sm font-bold text-white">
            <Icon name="📆" size="1.1em" className="icon-inline text-rose-300" />
            {L('Coming up', 'Artėja')}
          </p>
        </div>
        <button onClick={onAdd} className="shrink-0 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-semibold text-slate-200 px-2.5 py-1.5">
          {L('+ Add', '+ Pridėti')}
        </button>
      </div>
      {events.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-slate-400">
          {L('Nothing yet. Add things like', 'Dar nieko. Pridėk, pvz.')} <span className="text-slate-200">{L('Dentist, Thu 15:30', 'Odontologas, ketv. 15:30')}</span> {L('or a test at school.', 'arba kontrolinį mokykloje.')}
        </p>
      ) : (
        <ul className="px-2 pb-2">
          {events.map((e) => {
            const d = parseKey(e.date!);
            const soon = e.date! <= weekEnd;
            return (
              <li key={e.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
                <button
                  onClick={() => soon && onOpenDay(weekdayOfDate(e.date!))}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left"
                  disabled={!soon}
                >
                  <span className={`w-11 shrink-0 rounded-xl border text-center py-1 ${e.date === today ? 'border-amber-400/60 bg-amber-500/10' : 'border-white/10 bg-white/[0.03]'}`}>
                    <span className="block text-[10px] font-bold uppercase text-slate-500">{d.toLocaleDateString(locale(), { month: 'short' })}</span>
                    <span className="block font-display text-lg font-extrabold text-white leading-none pb-0.5">{d.getDate()}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold text-slate-100 truncate">{e.text}</span>
                    <span className="block text-xs text-slate-400 truncate">
                      {formatEventDate(e.date!)}
                      {e.time ? ` · ${formatPlanTime(e.time)}` : ''}
                      {e.note ? ` · ${e.note}` : ''}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => undoable({ type: 'PLAN_DELETE', day: weekdayOfDate(e.date!), itemId: e.id }, `${e.text} removed`)}
                  aria-label={`Remove ${e.text}`}
                  className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10"
                >
                  <Icon name="🗑" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const EVENT_IDEAS: Array<[string, string]> = [['Dentist', 'Odontologas'], ['Doctor', 'Gydytojas'], ['Haircut', 'Kirpykla'], ['Test at school', 'Kontrolinis mokykloje'], ['Birthday party', 'Gimtadienis'], ['Job interview', 'Darbo pokalbis'], ['Driving lesson', 'Vairavimo pamoka'], ['Pay a bill', 'Apmokėti sąskaitą']];

function EventModal({ open, onClose, defaultDate }: { open: boolean; onClose: () => void; defaultDate: string }) {
  const { dispatch } = useApp();
  const [text, setText] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<PlanCategory | undefined>('personal');

  useEffect(() => {
    if (!open) return;
    setText('');
    setDate(defaultDate);
    setTime('');
    setNote('');
    setCategory('personal');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function save() {
    if (!text.trim() || !date) return;
    dispatch({ type: 'PLAN_ADD', day: weekdayOfDate(date), text, time, category, date, note });
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={L('One-time event', 'Vienkartinis įvykis')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-3"
      >
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={L('What is it?', 'Kas tai?')} aria-label={L('What', 'Kas')} maxLength={80} className={`${inputClass} w-full`} />
        <div className="flex flex-wrap gap-1.5">
          {EVENT_IDEAS.map(([en, lt]) => (
            <button key={en} type="button" onClick={() => setText(L(en, lt))} className="rounded-full bg-white/5 border border-white/10 hover:border-white/25 px-2.5 py-1 text-xs font-semibold text-slate-300">
              {L(en, lt)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs font-semibold text-slate-400">{L('Date', 'Data')}</span>
            <input type="date" value={date} min={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} className={`${inputClass} w-full mt-1`} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-400">{L('Time (optional)', 'Laikas (nebūtina)')}</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${inputClass} w-full mt-1`} />
          </label>
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={L('Note (optional): address, what to bring…', 'Pastaba (nebūtina): adresas, ką pasiimti…')} aria-label={L('Note', 'Pastaba')} maxLength={120} className={`${inputClass} w-full`} />
        <CategoryPicker value={category} onChange={setCategory} />
        <button type="submit" disabled={!text.trim()} className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold py-3">
          {L('Add for', 'Pridėti')} {formatEventDate(date)}
        </button>
      </form>
    </Modal>
  );
}
