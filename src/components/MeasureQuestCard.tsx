import { useEffect, useState, useSyncExternalStore } from 'react';
import { L, Lf } from '../lib/lang';
import { stepCounter } from '../lib/stepCounter';
import { QuestMeta, categoryEdge, questCategory } from './QuestMeta';
import type { QuestMeasure } from '../lib/types';
import { useApp } from '../store/AppContext';
import { Modal } from './Modal';
import type { Quest } from '../lib/types';
import { UNIT_META } from '../lib/measure';
import { useCompletionFx } from '../lib/useCompletionFx';
import { questReward } from '../lib/rewards';
import { runTracker } from '../lib/runTracker';
import { FloatingReward } from './FloatingReward';
import { InfoDisclosure } from './InfoDisclosure';
import { Icon } from './Icon';
import { CompleteBurst } from './fx/CompleteBurst';
import { locale } from '../lib/locale';
import { HealthStepsSetup } from './HealthStepsSetup';
import { todayKey } from '../lib/date';
import { unitName } from '../lib/measure';
import { questTitle, questDesc, questDetails } from '../lib/contentText';


function fmt(n: number, decimals?: boolean) {
  return decimals ? (Math.round(n * 100) / 100).toLocaleString(locale(), { maximumFractionDigits: 2 }) : Math.round(n).toLocaleString(locale());
}

/** A quest with a number goal (steps, km, glasses of water…): log progress, it completes at the target. */
export function MeasureQuestCard({
  quest,
  value,
  completed,
  onSet,
  periodKey,
}: {
  quest: Quest;
  value: number;
  completed: boolean;
  onSet: (v: number) => void;
  periodKey: string;
}) {
  const { state, dispatch } = useApp();
  const setPrefs = (prefs: { stepsAuto: boolean }) => dispatch({ type: 'SET_PREFS', prefs });
  const m = quest.measure!;
  const meta = UNIT_META[m.unit];
  const { justCompleted } = useCompletionFx(completed);
  const { xp, crit } = questReward(periodKey, quest.id, quest.xp);
  const [entry, setEntry] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  const size = m.size ?? 250;
  const quick = m.quick?.length ? m.quick : meta.quick;
  const litres = (n: number) => (n * size) / 1000;
  const pct = Math.min(100, (value / m.target) * 100);
  const entryNum = Number(entry.replace(/[\s,]/g, m.unit === 'km' ? '.' : ''));
  const isSteps = m.unit === 'steps';
  const counting = useSyncExternalStore(stepCounter.subscribe, stepCounter.isRunning, () => false);
  const stepStatus = useSyncExternalStore(stepCounter.subscribe, stepCounter.status, () => 'off' as const);
  const [healthOpen, setHealthOpen] = useState(false);
  const synced = state.stepSync?.date === todayKey() ? state.stepSync : undefined;
  const sessionSteps = useSyncExternalStore(stepCounter.subscribe, stepCounter.session, () => 0);
  const [motionNote, setMotionNote] = useState('');
  // Steps are counted and saved by AutoSteps (App level); this button pauses or resumes it.
  const toggleCounting = async () => {
    if (counting) {
      stepCounter.stop();
      setPrefs({ stepsAuto: false });
      setMotionNote(L('Paused. Tap again to count by itself whenever the app is open.', 'Pristabdyta. Bakstelėk dar kartą, kad skaičiuotų pats, kai programėlė atidaryta.'));
      return;
    }
    setPrefs({ stepsAuto: true });
    const r = await stepCounter.start();
    setMotionNote(
      r === 'ok'
        ? ''
        : r === 'denied'
          ? L('Motion access was blocked. Allow "Motion & Orientation" for this site in your browser settings, or type your total from your phone’s health app.', 'Prieiga prie judesio užblokuota. Naršyklės nustatymuose leisk šiai svetainei „Judesys ir orientacija“ arba įrašyk žingsnių skaičių iš telefono sveikatos programėlės.')
          : L('This device has no motion sensor here. Type your total from your phone’s health app instead.', 'Šiame įrenginyje judesio jutiklio nėra. Įrašyk žingsnių skaičių iš telefono sveikatos programėlės.'),
    );
  };

  return (
    <div style={categoryEdge(quest, completed)} className={`relative rounded-xl border px-4 py-3.5 transition-colors ${justCompleted ? 'qb-bounce ' : ''}${completed ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-white/[0.03] border-white/10'}`}>
      <div className="flex items-center gap-3">
        <div className={`relative shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${completed ? 'bg-emerald-500/20' : 'bg-white/5'} ${justCompleted ? 'animate-pop-in' : ''}`}>{justCompleted && <CompleteBurst />}
          {completed ? <Icon name="✅" size={20} className="text-emerald-300 animate-check" /> : <Icon name={quest.icon} size={19} style={{ color: questCategory(quest).color }} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className={`font-semibold text-[15px] leading-tight ${completed ? 'text-emerald-300' : 'text-white'}`}>{questTitle(quest)}</p>
          {quest.description && <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{questDesc(quest)}</p>}
          <QuestMeta quest={quest} />
          {quest.details && (
            <div className="mt-1">
              <InfoDisclosure text={questDetails(quest)!} />
            </div>
          )}
        </div>
        <span className="shrink-0 self-start mt-0.5 text-[13px] font-display font-bold tabular-nums text-amber-300">+{quest.xp} XP</span>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 text-sm">
          {m.unit === 'glasses' ? (
            <span className="min-w-0 font-display font-bold text-white tabular-nums">
              {fmt(litres(value), true)} L<span className="text-slate-500 font-medium"> / {fmt(litres(m.target), true)} L</span>
              <span className="ml-2 text-[11px] font-sans font-semibold text-slate-500 whitespace-nowrap">
                {value}/{m.target} × {size} ml
              </span>
            </span>
          ) : (
            <span className="min-w-0 font-display font-bold text-white tabular-nums">
              {fmt(value, meta.decimals)}
              <span className="text-slate-500 font-medium"> / {fmt(m.target, meta.decimals)} {unitName(m.unit, m.target)}</span>
            </span>
          )}
          <span className="shrink-0 flex items-center gap-1.5">
            <span className={`text-xs font-bold tabular-nums ${completed ? 'text-emerald-300' : 'text-slate-400'}`}>{Math.floor(pct)}%</span>
            {/* Down here, the settings button no longer squeezes the quest's name on small phones. */}
            {!quest.gen && <button onClick={() => setAdjusting(true)} aria-label={Lf(`Adjust ${quest.title}`, `Keisti: ${questTitle(quest)}`, 'Adjust {0}', [quest.title])} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/10">
              <Icon name="⚙" size={16} />
            </button>}
          </span>
        </div>
        {m.unit === 'glasses' ? (
          <div className={`mt-2 grid gap-1.5`} style={{ gridTemplateColumns: `repeat(${Math.min(m.target, 10)}, minmax(0, 1fr))` }}>
            {Array.from({ length: m.target }, (_, i) => (
              <button
                key={i}
                onClick={() => onSet(i < value ? i : i + 1)}
                aria-label={`${i + 1} ${unitName('glasses', i + 1)}`}
                className={`flex-1 h-8 rounded-lg flex items-center justify-center transition ${i < value ? 'bg-sky-500/80 text-white' : 'bg-white/5 text-slate-600 border border-white/10'}`}
              >
                <Icon name="💧" size={14} fill={i < value ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
        ) : (
          <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-2">
            <div className={`h-full rounded-full transition-all duration-500 ${completed ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>

      {m.unit !== 'glasses' && (
        <div className="flex flex-wrap gap-2 mt-3">
          {isSteps && stepCounter.supported() && (
            <button
              type="button"
              onClick={toggleCounting}
              aria-pressed={counting}
              className={`flex items-center gap-1.5 rounded-lg text-white text-sm font-bold px-3 py-2 ${counting ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-white/10 hover:bg-white/15'}`}
            >
              {counting ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  {L('Counting', 'Skaičiuoja')}{sessionSteps ? ` · +${fmt(sessionSteps)}` : ''}
                </>
              ) : (
                <>
                  <Icon name="▶" size={14} fill="currentColor" />
                  {L('Count steps', 'Skaičiuoti žingsnius')}
                </>
              )}
            </button>
          )}
          {m.unit === 'km' && (
            <button onClick={() => runTracker.open()} className="flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-bold px-3 py-2">
              <Icon name="▶" size={14} fill="currentColor" />
              {L('Start run', 'Pradėti bėgimą')}
            </button>
          )}
          {/* Steps only come from the phone (motion sensor or Health sync), never typed in (overhaul stage 1). */}
          {m.unit !== 'km' && !isSteps &&
            quick.map((q) => (
              <button key={q} onClick={() => onSet(value + q)} className="rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-sm font-semibold text-slate-200 px-3 py-2 tabular-nums">
                +{fmt(q)}
              </button>
            ))}
          {!isSteps && <form
            className="flex flex-1 min-w-[9rem] gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!(entryNum >= 0)) return;
              onSet(m.unit === 'steps' ? entryNum : value + entryNum);
              setEntry('');
            }}
          >
            <input
              inputMode={meta.decimals ? 'decimal' : 'numeric'}
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
              placeholder={m.unit === 'steps' ? L("Today's total", 'Šiandien iš viso') : m.unit === 'km' ? L('Add km', 'Pridėk km') : Lf(`Add ${meta.label}`, `Pridėk (${unitName(m.unit)})`, 'Add {0}', [meta.label])}
              aria-label={m.unit === 'steps' ? L("Today's step total", 'Šiandienos žingsnių skaičius') : Lf(`Add ${meta.label}`, `Pridėk (${unitName(m.unit)})`, 'Add {0}', [meta.label])}
              className="flex-1 min-w-0 rounded-lg bg-black/20 border border-white/10 px-3 h-9 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
            <button type="submit" disabled={!entry || !(entryNum >= 0)} className="shrink-0 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-sm font-bold px-3">
              {m.unit === 'steps' ? L('Set', 'Įrašyti') : L('Add', 'Pridėti')}
            </button>
          </form>}
          {value > 0 && (
            <button onClick={() => onSet(0)} aria-label={L('Reset', 'Iš naujo')} className="rounded-lg text-xs text-slate-500 hover:text-slate-300 px-2">
              {L('Reset', 'Iš naujo')}
            </button>
          )}
        </div>
      )}
      {isSteps && (
        <div className="mt-2.5 flex items-center gap-2">
          <p className="flex-1 min-w-0 text-[11px] text-slate-400 leading-snug" aria-live="polite">
            {motionNote ||
              (synced
                ? Lf(`Apple Health: ${fmt(synced.steps)} at ${new Date(synced.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })}`, `Apple Health: ${fmt(synced.steps)}, ${new Date(synced.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })}`, 'Apple Health: {0} at {1}', [fmt(synced.steps), new Date(synced.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })]) + (counting ? ` · ${L('counting while open', 'skaičiuoja, kol atidaryta')}` : '')
                : stepStatus === 'counting'
                  ? L('Counting by itself while the app is open.', 'Skaičiuoja pats, kol programėlė atidaryta.')
                  : stepStatus === 'needs-tap'
                    ? L('Tap anywhere once to start counting (iPhone asks for Motion the first time).', 'Bakstelėk bet kur, kad pradėtų skaičiuoti (pirmą kartą iPhone paprašys leidimo judesiui).')
                    : stepStatus === 'denied'
                      ? L('Motion access is off. Allow "Motion & Orientation" for this site in Settings → Safari.', 'Prieiga prie judesio išjungta. Leisk šiai svetainei „Judesys ir orientacija“: Nustatymai → Safari.')
                      : stepStatus === 'no-sensor'
                        ? L('No motion sensor here. Sync your steps from Apple Health to count them.', 'Čia nėra judesio jutiklio. Sinchronizuok žingsnius iš Apple Health.')
                        : L('Paused. Tap Count steps to count while the app is open.', 'Pristabdyta. Bakstelėk „Skaičiuoti žingsnius“, kad skaičiuotų, kol programėlė atidaryta.'))}
          </p>
          <button onClick={() => setHealthOpen(true)} className="shrink-0 rounded-full bg-white/[0.06] hover:bg-white/10 text-[11px] font-bold text-amber-300 px-2.5 py-1">
            {state.stepsToken ? L('Health sync', 'Sveikatos sinchr.') : L('Sync all-day steps', 'Visos dienos žingsniai')}
          </button>
        </div>
      )}
      {isSteps && <HealthStepsSetup open={healthOpen} onClose={() => setHealthOpen(false)} />}
      {justCompleted && (
        <span className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none" aria-hidden="true">
          <span className="complete-sweep" />
        </span>
      )}
      {justCompleted && <FloatingReward xp={xp} crit={crit} />}
      <AdjustMeasure open={adjusting} onClose={() => setAdjusting(false)} questId={quest.id} title={questTitle(quest)} measure={m} />
    </div>
  );
}

const SIZES: Array<{ ml: number; label: [string, string] }> = [
  { ml: 150, label: ['Small cup', 'Puodelis'] },
  { ml: 200, label: ['Cup', 'Puodukas'] },
  { ml: 250, label: ['Glass', 'Stiklinė'] },
  { ml: 330, label: ['Can', 'Skardinė'] },
  { ml: 500, label: ['Bottle', 'Butelis'] },
  { ml: 750, label: ['Sport bottle', 'Sportinė gertuvė'] },
  { ml: 1000, label: ['1 L bottle', '1 L butelis'] },
];
const GOALS = [1.5, 2, 2.5, 3, 3.5];

/** Change a number quest: for water, the glass size and daily litres; for others, the goal and quick buttons. */
function AdjustMeasure({ open, onClose, questId, title, measure }: { open: boolean; onClose: () => void; questId: string; title: string; measure: QuestMeasure }) {
  const { dispatch } = useApp();
  const meta = UNIT_META[measure.unit];
  const water = measure.unit === 'glasses';
  const [size, setSize] = useState(measure.size ?? 250);
  const [goalL, setGoalL] = useState(((measure.size ?? 250) * measure.target) / 1000);
  const [target, setTarget] = useState(String(measure.target));
  const [q1, setQ1] = useState(String((measure.quick ?? meta.quick)[0] ?? ''));
  const [q2, setQ2] = useState(String((measure.quick ?? meta.quick)[1] ?? ''));

  useEffect(() => {
    if (!open) return;
    setSize(measure.size ?? 250);
    setGoalL(((measure.size ?? 250) * measure.target) / 1000);
    setTarget(String(measure.target));
    setQ1(String((measure.quick ?? meta.quick)[0] ?? ''));
    setQ2(String((measure.quick ?? meta.quick)[1] ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const glasses = Math.max(1, Math.round((goalL * 1000) / size));
  const num = (v: string) => Number(v.replace(',', '.'));
  const t = num(target);
  const valid = water ? goalL > 0 : t > 0;

  function save() {
    if (!valid) return;
    if (water) dispatch({ type: 'SET_MEASURE', questId, measure: { ...measure, size, target: glasses } });
    else {
      const qs = [num(q1), num(q2)].filter((v) => v > 0);
      dispatch({ type: 'SET_MEASURE', questId, measure: { ...measure, target: meta.decimals ? t : Math.round(t), quick: qs.length ? qs : undefined } });
    }
    onClose();
  }

  const chip = (on: boolean) => `rounded-xl border px-3 py-2 text-sm font-semibold transition ${on ? 'border-amber-400 bg-amber-500/15 text-white' : 'border-white/10 text-slate-300'}`;
  return (
    <Modal open={open} onClose={onClose} title={`Adjust: ${title}`}>
      <div className="space-y-5">
        {water ? (
          <>
            <section>
              <p className="text-sm font-semibold text-slate-300 mb-2">{L('What do you drink from?', 'Iš ko geri?')}</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={L('Glass size', 'Stiklinės dydis')}>
                {SIZES.map((g) => (
                  <button key={g.ml} role="radio" aria-checked={size === g.ml} onClick={() => setSize(g.ml)} className={chip(size === g.ml)}>
                    <span className="block">{L(...g.label)}</span>
                    <span className="block text-[11px] text-slate-400 tabular-nums">{g.ml} ml</span>
                  </button>
                ))}
              </div>
            </section>
            <section>
              <p className="text-sm font-semibold text-slate-300 mb-2">{L('Daily goal', 'Dienos tikslas')}</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={L('Daily goal', 'Dienos tikslas')}>
                {GOALS.map((g) => (
                  <button key={g} role="radio" aria-checked={goalL === g} onClick={() => setGoalL(g)} className={chip(goalL === g)}>
                    {g.toLocaleString(locale())} L
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-2">{L("Most people need about 2–2.5 L a day, more when it's hot or you train.", 'Daugumai žmonių reikia apie 2–2,5 L per dieną, daugiau, kai karšta ar sportuoji.')}</p>
            </section>
            <p className="text-sm text-slate-300">
              {L("That's", 'Tai')} <b className="text-white">{glasses}</b> × {size} ml {L('a day.', 'per dieną.')}
            </p>
          </>
        ) : (
          <>
            <label className="block">
              <span className="text-sm font-semibold text-slate-300">{L('Goal', 'Tikslas')} ({unitName(measure.unit)})</span>
              <input inputMode={meta.decimals ? 'decimal' : 'numeric'} value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1.5 w-full rounded-xl bg-white/5 border border-white/10 px-3 h-11 text-[15px] text-white focus:outline-none focus:border-amber-400/60" />
            </label>
            {measure.unit !== 'km' && (
              <div>
                <span className="text-sm font-semibold text-slate-300">{L('Quick-add buttons', 'Greito pridėjimo mygtukai')}</span>
                <div className="grid grid-cols-2 gap-2 mt-1.5">
                  {[
                    [q1, setQ1],
                    [q2, setQ2],
                  ].map(([v, set], i) => (
                    <input
                      key={i}
                      inputMode="decimal"
                      value={v as string}
                      onChange={(e) => (set as (x: string) => void)(e.target.value)}
                      aria-label={`Quick button ${i + 1}`}
                      placeholder="+"
                      className="w-full rounded-xl bg-white/5 border border-white/10 px-3 h-11 text-[15px] text-white focus:outline-none focus:border-amber-400/60"
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        <button onClick={save} disabled={!valid} className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold py-3">
          {L('Save', 'Išsaugoti')}
        </button>
      </div>
    </Modal>
  );
}
