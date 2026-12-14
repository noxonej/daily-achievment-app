import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import type { GoalTimeframe, LongTermGoal } from '../lib/types';
import { IconGrid } from './Icon';
import { L } from '../lib/lang';
import { goalUnit } from '../lib/contentText';

const ICONS = ['🎯', '📚', '💪', '🧘', '💰', '🎨', '🎵', '🌍', '💻', '🏃', '✍', '🌱', '🗣', '🧠', '🚲', '🏋', '🎸', '✈', '🍳', '🤝'];

/** Ready-made long-term goals, so starting one is a single tap. */
const GOAL_PRESETS: Array<{ title: string; description: string; lt: [string, string]; timeframe: GoalTimeframe; target: number; unit: string; icon: string; kind?: LongTermGoal['kind'] }> = [
  { title: 'Read 12 books', description: 'About one book a month.', lt: ['Perskaityti 12 knygų', 'Maždaug po knygą per mėnesį.'], timeframe: 'yearly', target: 12, unit: 'books', icon: '📚', kind: 'books' },
  { title: 'Do sport 150 times', description: 'About 3 a week. Log each session and get tips for your sport.', lt: ['Sportuoti 150 kartų', 'Maždaug 3 kartus per savaitę. Įrašyk kiekvieną treniruotę ir gauk patarimų savo sportui.'], timeframe: 'yearly', target: 150, unit: 'sessions', icon: '💪', kind: 'sport' },
  { title: 'Learn a high-income skill', description: 'Coding, AI, video editing, sales... skills people pay for.', lt: ['Išmokti gerai apmokamą įgūdį', 'Programavimas, DI, vaizdo montažas, pardavimai... įgūdžiai, už kuriuos moka.'], timeframe: 'yearly', target: 50, unit: 'sessions', icon: '💻', kind: 'skill' },
  { title: 'Learn an art skill', description: 'Drawing, music, photos, animation. One session at a time.', lt: ['Išmokti meninį įgūdį', 'Piešimas, muzika, fotografija, animacija. Po vieną užsiėmimą.'], timeframe: 'yearly', target: 50, unit: 'sessions', icon: '🎨', kind: 'art' },
  { title: 'Run 100 km', description: 'Add every run until you hit 100.', lt: ['Nubėgti 100 km', 'Pridėk kiekvieną bėgimą, kol pasieksi 100.'], timeframe: 'yearly', target: 100, unit: 'km', icon: '🏃' },
  { title: 'Learn 500 new words', description: 'In a language you want to speak.', lt: ['Išmokti 500 naujų žodžių', 'Kalba, kuria nori kalbėti.'], timeframe: 'yearly', target: 500, unit: 'words', icon: '🗣' },
  { title: '50 gym sessions', description: 'Roughly one a week for a year.', lt: ['50 treniruočių sporto salėje', 'Maždaug kartą per savaitę visus metus.'], timeframe: 'yearly', target: 50, unit: 'sessions', icon: '🏋', kind: 'sport' },
  { title: 'Save my first 1,000', description: 'Count each 10 you put aside.', lt: ['Sutaupyti pirmus 1 000', 'Skaičiuok kiekvieną atidėtą 10.'], timeframe: 'yearly', target: 100, unit: 'x 10 saved', icon: '💰' },
  { title: '30 days without junk food', description: 'Days in a row or not, every clean day counts.', lt: ['30 dienų be greito maisto', 'Iš eilės ar ne, skaičiuojasi kiekviena švari diena.'], timeframe: 'monthly', target: 30, unit: 'days', icon: '🥦' },
  { title: 'Learn a song on guitar', description: 'Practice sessions until you can play it.', lt: ['Išmokti dainą gitara', 'Repetuok, kol galėsi ją sugroti.'], timeframe: 'monthly', target: 20, unit: 'practices', icon: '🎸' },
  { title: 'Cook 20 new meals', description: 'Recipes you have never made before.', lt: ['Pagaminti 20 naujų patiekalų', 'Receptai, kurių dar niekada nesi gaminęs.'], timeframe: 'yearly', target: 20, unit: 'meals', icon: '🍳' },
  { title: 'Finish an online course', description: 'Count each lesson you complete.', lt: ['Baigti internetinį kursą', 'Skaičiuok kiekvieną baigtą pamoką.'], timeframe: 'custom', target: 30, unit: 'lessons', icon: '🎓' },
  { title: 'Meditate 100 days', description: 'Build a real calm-mind habit.', lt: ['Medituoti 100 dienų', 'Susikurk tikrą ramaus proto įprotį.'], timeframe: 'yearly', target: 100, unit: 'days', icon: '🧘', kind: 'meditation' },
  { title: 'Build a side project', description: 'Hours spent making your own thing.', lt: ['Sukurti savo projektą', 'Valandos, skirtos kurti savo dalyką.'], timeframe: 'custom', target: 100, unit: 'hours', icon: '💻' },
  { title: 'Make 10 new friends', description: 'Real chats with new people.', lt: ['Susirasti 10 naujų draugų', 'Tikri pokalbiai su naujais žmonėmis.'], timeframe: 'yearly', target: 10, unit: 'friends', icon: '🤝' },
  { title: 'Cycle 500 km', description: 'Every ride adds up.', lt: ['Numinti 500 km dviračiu', 'Kiekvienas pasivažinėjimas skaičiuojasi.'], timeframe: 'yearly', target: 500, unit: 'km', icon: '🚲' },
  { title: 'Visit 3 new places', description: 'Cities, towns or countries you have never been to.', lt: ['Aplankyti 3 naujas vietas', 'Miestai, miesteliai ar šalys, kuriuose dar nebuvai.'], timeframe: 'yearly', target: 3, unit: 'places', icon: '✈' },
];

interface GoalFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description?: string;
    timeframe: GoalTimeframe;
    target: number;
    unit: string;
    icon: string;
    kind?: LongTermGoal['kind'];
    progress?: number;
  }) => void;
  initial?: LongTermGoal;
}

export function GoalFormModal({ open, onClose, onSubmit, initial }: GoalFormModalProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [timeframe, setTimeframe] = useState<GoalTimeframe>(initial?.timeframe ?? 'yearly');
  const [target, setTarget] = useState(initial?.target ?? 10);
  const [unit, setUnit] = useState(initial?.unit ?? 'times');
  const [icon, setIcon] = useState(initial?.icon ?? '🎯');
  const [progress, setProgress] = useState(initial?.progress ?? 0);
  const [kind, setKind] = useState<LongTermGoal['kind']>(initial?.kind);

  // The modal stays mounted, so fill the form again every time it opens (a new goal or a
  // different one). Before, it kept the first goal's values and editing looked broken.
  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? '');
    setDescription(initial?.description ?? '');
    setTimeframe(initial?.timeframe ?? 'yearly');
    setTarget(initial?.target ?? 10);
    setUnit(initial?.unit ?? 'times');
    setIcon(initial?.icon ?? '🎯');
    setProgress(initial?.progress ?? 0);
    setKind(initial?.kind);
  }, [open, initial]);

  const valid = !!title.trim() && target > 0 && Number.isFinite(target) && progress >= 0;

  function handleSubmit() {
    if (!valid) return;
    onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      timeframe,
      target,
      unit: unit.trim() || 'times',
      icon,
      kind,
      progress: Math.min(progress, target),
    });
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={initial ? L('Edit Goal', 'Keisti tikslą') : L('New Long-Term Goal', 'Naujas ilgalaikis tikslas')}>
      <div className="space-y-4">
        {!initial && (
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Pick one or make your own', 'Pasirink vieną arba susikurk savo')}</label>
            <div className="flex flex-wrap gap-2">
              {GOAL_PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.title}
                  onClick={() => {
                    setTitle(L(p.title, p.lt[0]));
                    setDescription(L(p.description, p.lt[1]));
                    setTimeframe(p.timeframe);
                    setTarget(p.target);
                    setUnit(p.unit);
                    setIcon(p.icon);
                    setKind(p.kind);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    title === L(p.title, p.lt[0]) ? 'border-amber-400 bg-amber-500/20 text-amber-100' : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  {L(p.title, p.lt[0])}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Icon', 'Ikona')}</label>
          <div className="flex flex-wrap gap-2">
            <IconGrid options={ICONS} value={icon} onChange={setIcon} size="sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Title', 'Pavadinimas')}</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={L('Read 12 books', 'Perskaityti 12 knygų')}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Description (optional)', 'Aprašymas (nebūtina)')}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder={L('Why this matters to you', 'Kodėl tau tai svarbu')}
            className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Target', 'Tikslas')}</label>
            <input
              type="number"
              min={1}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Unit', 'Vienetas')}</label>
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder={L('books, days...', 'knygos, dienos...')}
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {initial && (
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Done so far', 'Jau padaryta')}</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={Math.min(target, initial.progress ?? 0)}
                value={progress}
                onChange={(e) => setProgress(Math.max(0, Math.min(initial.progress ?? 0, Number(e.target.value) || 0)))}
                className="flex-1 min-w-0 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-white tabular-nums focus:outline-none focus:border-amber-400"
              />
              <span className="shrink-0 text-sm text-slate-400">{L('of', 'iš')} {target} {goalUnit(unit, target)}</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{L('You can lower this to fix a mistake. Progress goes up day by day with + or your journal.', 'Gali sumažinti, jei suklydai. Progresas auga kasdien per + arba dienoraštį.')}</p>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">{L('Timeframe', 'Laikotarpis')}</label>
          <div className="grid grid-cols-4 gap-2">
            {(['weekly', 'monthly', 'yearly', 'custom'] as GoalTimeframe[]).map((tf) => (
              <button
                type="button"
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold capitalize transition ${
                  timeframe === tf
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/20'
                }`}
              >
                {L(tf, { weekly: 'savaitė', monthly: 'mėnuo', yearly: 'metai', custom: 'savas' }[tf])}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleSubmit}
          disabled={!valid}
          className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 active:scale-95 transition-all"
        >
          {initial ? L('Save Changes', 'Išsaugoti') : L('Create Goal', 'Sukurti tikslą')}
        </button>
      </div>
    </Modal>
  );
}
