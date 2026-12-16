import { useState } from 'react';
import { needsProof, verifyRuleFor } from '../lib/verify';
import type { QuestVerify } from '../lib/types';
import { STAT_IDS, STATS, questStats, type StatId } from '../lib/irlStats';
import { L, Lf } from '../lib/lang';
import { questSlug, ruledXp } from '../lib/questCatalog';
import { Modal } from './Modal';
import type { Difficulty, Frequency, Quest } from '../lib/types';
import { Icon, IconGrid } from './Icon';
import { UNIT_META } from '../lib/measure';
import type { MeasureUnit, QuestMeasure } from '../lib/types';


const ICONS = ['🎯', '📖', '🧘', '🏃', '💧', '🙏', '🥗', '🧹', '📚', '💪', '☎️', '🗓️', '🚀', '💻', '🎨', '🎵'];

interface QuestFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description?: string;
    frequency: Frequency;
    difficulty: Difficulty;
    icon: string;
    category: string;
    promptForNote?: boolean;
    details?: string;
    measure?: QuestMeasure;
    stats?: StatId[];
    verify?: QuestVerify;
  }) => void;
  initial?: Quest;
  defaultFrequency?: Frequency;
}

export function QuestFormModal({ open, onClose, onSubmit, initial, defaultFrequency = 'daily' }: QuestFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [details, setDetails] = useState('');
  const [frequency, setFrequency] = useState<Frequency>(defaultFrequency);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [icon, setIcon] = useState('🎯');
  const [category, setCategory] = useState('Custom');
  const [statPick, setStatPick] = useState<StatId[]>([]);
  const [kind, setKind] = useState<'check' | 'note' | 'number'>('check');
  const [proof, setProof] = useState<QuestVerify | 'auto'>('auto');
  const [unit, setUnit] = useState<MeasureUnit>('reps');
  const [target, setTarget] = useState('');
  const targetNum = Number(target.replace(',', '.'));

  // The modal stays mounted, so load the quest being edited (or a blank form) each time it opens.
  // Without this the form kept whatever it first showed and "Edit" opened an empty quest.
  const [loadedFor, setLoadedFor] = useState<Quest | 'new' | null>(null);
  const want = open ? initial ?? 'new' : null;
  if (want !== loadedFor) {
    setLoadedFor(want);
    if (want) {
      const q = want === 'new' ? undefined : want;
      setTitle(q?.title ?? '');
      setDescription(q?.description ?? '');
      setDetails(q?.details ?? '');
      setFrequency(q?.frequency ?? defaultFrequency);
      setDifficulty(q?.difficulty ?? 'easy');
      setIcon(q?.icon ?? '🎯');
      setCategory(q?.category ?? 'Custom');
      setStatPick(q?.stats ?? []);
      setProof(q?.verify ?? 'auto');
      setKind(q?.measure ? 'number' : q?.promptForNote ? 'note' : 'check');
      setUnit(q?.measure?.unit ?? 'reps');
      setTarget(q?.measure ? String(q.measure.target) : '');
    }
  }
  const icons = ICONS.includes(icon) ? ICONS : [icon, ...ICONS];

  // Editing a built-in quest with its own title kept: it keeps its XP. Anything else is custom (5 XP).
  const keepsTitle = !!initial && [initial.title, initial.twist?.baseTitle].some((t) => t !== undefined && questSlug(t) === questSlug(title.trim()));
  const builtInEdit = initial && !initial.custom && keepsTitle ? ruledXp({ ...initial, difficulty }) : null;
  const numberInvalid = kind === 'number' && !(targetNum > 0);

  function handleSubmit() {
    if (!title.trim() || numberInvalid) return;
    onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      frequency,
      difficulty,
      icon,
      category: category.trim() || 'Custom',
      promptForNote: kind === 'note',
      details: details.trim() || undefined,
      stats: statPick.length ? statPick : undefined,
      verify: kind === 'check' && proof !== 'auto' ? proof : undefined,
      // Keep the glass size and quick buttons you set on the quest when the unit stays the same.
      measure: kind === 'number' ? { ...(initial?.measure?.unit === unit ? initial.measure : {}), unit, target: targetNum } : undefined,
    });
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={initial ? L('Edit Quest', 'Keisti užduotį') : L('New Quest', 'Nauja užduotis')}>
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Icon', 'Ikona')}</label>
          <div className="flex flex-wrap gap-2">
            <IconGrid options={icons} value={icon} onChange={setIcon} size="sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Title', 'Pavadinimas')}</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={L('Read 15 pages', 'Perskaityti 15 puslapių')}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Description (optional)', 'Aprašymas (nebūtina)')}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder={L('A little reminder of what this means', 'Trumpas priminimas, ką tai reiškia')}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            {L('More info (optional)', 'Daugiau informacijos (nebūtina)')}
          </label>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={2}
            placeholder={L('A longer explanation, hidden behind a tap — useful for clearing up anything that could be read differently by different people', 'Ilgesnis paaiškinimas, atsiveriantis bakstelėjus. Naudinga, kai ką nors skirtingi žmonės gali suprasti skirtingai')}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Category', 'Kategorija')}</label>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder={L('Mind, Body, Life...', 'Protas, Kūnas, Gyvenimas...')}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Grows these stats (pick up to 2)', 'Kelia šiuos rodiklius (iki 2)')}</label>
          <div className="flex flex-wrap gap-1.5">
            {STAT_IDS.map((id) => {
              const on = statPick.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStatPick(on ? statPick.filter((x) => x !== id) : [...statPick, id].slice(-2))}
                  className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-bold ${on ? 'border-white/40 bg-white/15 text-white' : 'border-white/10 bg-white/5 text-slate-400'}`}
                >
                  <Icon name={STATS[id].icon} size={13} style={{ color: STATS[id].color }} />
                  {L(STATS[id].label, STATS[id].lt)}
                </button>
              );
            })}
          </div>
          {statPick.length === 0 && (
            <p className="mt-1 text-[11px] text-slate-500">
              {L('Not picked: ', 'Nepasirinkta: ')}
              {questStats({ title, category }).map((id) => (L(STATS[id].label, STATS[id].lt))).join(' + ')}
              {L(' (guessed from the name)', ' (atspėta pagal pavadinimą)')}
            </p>
          )}
        </div>

        {kind === 'check' && (
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('How you finish it', 'Kaip ją užbaigi')}</label>
            <div className="grid grid-cols-4 gap-1.5">
              {(['auto', 'timer', 'photo', 'check'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={proof === p}
                  disabled={p === 'check' && needsProof({ title, description })}
                  onClick={() => setProof(p)}
                  className={`rounded-lg border py-2 text-xs font-bold transition ${proof === p ? 'border-amber-400/60 bg-amber-500/15 text-amber-200' : 'border-white/10 bg-white/5 text-slate-400'} disabled:opacity-35`}
                >
                  {L({ auto: 'Auto', timer: 'Rate it', photo: 'Photo', check: 'Tick' }[p], { auto: 'Auto', timer: 'Įvertink', photo: 'Nuotrauka', check: 'Pažymėk' }[p])}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {verifyRuleFor({ title, description, verify: proof === 'auto' ? undefined : proof }).how}
              {needsProof({ title, description, verify: proof === 'auto' ? undefined : proof }) ? L(' XP needs this proof.', ' XP gausi tik su šiuo įrodymu.') : ''}
            </p>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Frequency', 'Dažnumas')}</label>
          <div className="grid grid-cols-2 gap-2">
            {(['daily', 'weekly'] as Frequency[]).map((f) => (
              <button
                key={f}
                onClick={() => setFrequency(f)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold capitalize transition ${
                  frequency === f
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/20'
                }`}
              >
                {f === 'daily' ? L('Daily quest', 'Dienos užduotis') : L('Weekly quest', 'Savaitės užduotis')}
              </button>
            ))}
          </div>
        </div>

        {/* Master plan task 4: no difficulty picker. Your own quests give 5 XP; library ones keep theirs. */}
        <p className="rounded-xl bg-white/[0.04] px-3 py-2.5 text-[13px] text-slate-300" role="note">
          {builtInEdit
            ? Lf(`Library quest · ${builtInEdit} XP`, `Bibliotekos užduotis · ${builtInEdit} XP`, 'Library quest · {0} XP', [builtInEdit])
            : initial && !initial.custom
              ? L('A new title makes this a custom quest · 5 XP', 'Pakeitus pavadinimą tai taps tavo užduotimi · 5 XP')
              : L('Custom quest · 5 XP — pick from the library for more.', 'Tavo užduotis · 5 XP — daugiau XP gausi pasirinkęs iš bibliotekos.')}
        </p>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('How is it completed?', 'Kaip ji įvykdoma?')}</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['check', '✓', L('Tick it off', 'Pažymėti')],
                ['note', '📝', L('Write something', 'Parašyti')],
                ['number', '📊', L('Reach a number', 'Pasiekti skaičių')],
              ] as const
            ).map(([k, ic, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                aria-pressed={kind === k}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-[11px] font-semibold transition ${
                  kind === k ? 'border-amber-400 bg-amber-500/15 text-white' : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                <Icon name={ic} size={16} />
                {label}
              </button>
            ))}
          </div>
          {kind === 'note' && <p className="text-[11px] text-slate-500 mt-1.5">{L('Needs real words to count. Put a number in the title like "x3" or "top 3" to ask for that many separate answers.', 'Įskaitoma tik parašius tikrų žodžių. Įrašyk skaičių pavadinime, pvz. „x3“ arba „top 3“, kad reikėtų tiek atskirų atsakymų.')}</p>}
          {kind === 'number' && (
            <div className="flex gap-2 mt-2">
              <input
                inputMode="decimal"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder={L('Target, e.g. 50', 'Tikslas, pvz. 50')}
                aria-label={L('Target', 'Tikslas')}
                className={`flex-1 min-w-0 rounded-lg bg-white/5 border px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 ${target && numberInvalid ? 'border-red-400/60' : 'border-white/10'}`}
              />
              <select value={unit} onChange={(e) => setUnit(e.target.value as MeasureUnit)} aria-label={L('Unit', 'Vienetas')} className="rounded-lg bg-white/5 border border-white/10 px-2 py-2 text-sm text-white focus:outline-none">
                {(Object.keys(UNIT_META) as MeasureUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_META[u].label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button
          onClick={handleSubmit}
          disabled={!title.trim() || numberInvalid}
          className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 active:scale-95 transition-all"
        >
          {initial ? L('Save Changes', 'Išsaugoti') : L('Create Quest', 'Sukurti užduotį')}
        </button>
      </div>
    </Modal>
  );
}
