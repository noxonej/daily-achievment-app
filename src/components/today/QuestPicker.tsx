import { useState } from 'react';
import { questDesc, questTitle } from '../../lib/contentText';
import { STATS } from '../../lib/irlStats';
import { L, Lf } from '../../lib/lang';
import { unitName } from '../../lib/measure';
import { t } from '../../lib/prefs';
import { questPicks, type QuestPick } from '../../lib/questPicker';
import { formatPlanTime } from '../../lib/weekPlan';
import { useApp } from '../../store/AppContext';
import { Icon } from '../Icon';
import { Modal } from '../Modal';
import { Segmented } from '../Segmented';
import './questPicker.css';

interface QuestPickerProps {
  open: boolean;
  onClose: () => void;
  onPick: (questId: string) => void;
}

export function QuestPicker({ open, onClose, onPick }: QuestPickerProps) {
  return (
    <Modal open={open} onClose={onClose} title={L('How much time do you have?', 'Kiek turi laiko?')}>
      <PickerBody onPick={id => {
        onClose();
        onPick(id);
      }} />
    </Modal>
  );
}

function PickerBody({ onPick }: Pick<QuestPickerProps, 'onPick'>) {
  const { state } = useApp();
  const [budget, setBudget] = useState<number>();
  const [index, setIndex] = useState(0);
  const { choices, partial, slots, limit, plan, opensAt, hasQuests } = questPicks(state, budget);
  const pick = choices.length ? choices[index % choices.length] : undefined;

  if (!hasQuests) {
    const time = opensAt && formatPlanTime(`${opensAt}:00`);
    return (
      <p className="text-center text-sm text-slate-300">
        {time
          ? Lf(`Your next check-in opens at ${time}.`, `Kitą užduotį galėsi pažymėti ${time}.`, 'Your next check-in opens at {0}.', [time])
          : L('No more quests to pick today.', 'Šiandien nebėra užduočių, iš kurių galėtum rinktis.')}
      </p>
    );
  }

  return (
    <div className="quest-picker space-y-4">
      {plan && (
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <Icon name="df:plan" size={16} className="shrink-0" />
          <span className="truncate">{t('now.next')} {formatPlanTime(plan.time)} · {plan.text}</span>
        </p>
      )}
      <Segmented
        value={String(limit)}
        options={[
          ...slots.map(minutes => ({ id: String(minutes), label: `${minutes} ${unitName('minutes')}` })),
          { id: String(Infinity), label: L('All', 'Visos') },
        ]}
        onChange={value => {
          setBudget(Number(value));
          setIndex(0);
        }}
      />
      <div aria-live="polite" aria-atomic="true">
        {pick ? (
          <Suggestion key={pick.quest.id} pick={pick} starter={partial ? limit : undefined} />
        ) : (
          <p className="py-4 text-center text-sm text-slate-300">
            {L('No match for that time. Try a longer slot or see all quests.', 'Per tiek laiko netinka nė viena užduotis. Pasirink ilgesnį laiką arba peržiūrėk visas.')}
          </p>
        )}
      </div>
      {pick && (
        <div className="flex flex-wrap gap-2">
          {choices.length > 1 && (
            <button type="button" className="flex min-h-12 flex-auto items-center justify-center gap-2 rounded-full border border-white/10 px-4 text-sm font-bold text-slate-200" onClick={() => setIndex((index + 1) % choices.length)}>
              <Icon name="🔀" size={16} /> {L('Another', 'Kita')}
            </button>
          )}
          <button type="button" className="pill-light min-h-12 flex-auto px-5 text-sm" onClick={() => onPick(pick.quest.id)}>
            {L('Show quest', 'Rodyti užduotį')} <Icon name="›" size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

function Suggestion({ pick, starter }: { pick: QuestPick; starter?: number }) {
  const { quest, rule, progress, minutes, started } = pick;
  const stat = STATS[pick.stat];
  const time = minutes === undefined ? L('At your pace', 'Savo tempu')
    : minutes === 0 ? L('Ready', 'Paruošta')
    : `≈ ${minutes} ${unitName('minutes')}`;

  return (
    <article className="quest-pick fade-up rounded-3xl p-4" style={{ '--pick-color': stat.color } as React.CSSProperties}>
      <header className="flex items-center gap-3">
        <span className="quest-pick__icon grid size-11 shrink-0 place-items-center rounded-2xl">
          <Icon name={quest.icon} size={23} />
        </span>
        <span className="flex flex-auto flex-wrap items-center justify-between gap-1 text-[13px] font-bold">
          <span>{L(stat.label, stat.lt)}</span>
          <span className="flex items-center gap-1.5 tabular-nums text-slate-300">
            <Icon name="🕐" size={14} /> {time}
          </span>
        </span>
      </header>
      <h3 className="mt-4 font-display text-[22px] font-semibold leading-tight">{questTitle(quest)}</h3>
      {quest.description && <p className="mt-1.5 text-sm text-slate-300">{questDesc(quest)}</p>}
      {starter && (
        <p className="mt-2 text-sm font-semibold">
          {Lf(`Start with ${starter} min and finish later today.`, `Pradžiai skirk ${starter} min., o vėliau šiandien pabaik.`, 'Start with {0} min and finish later today.', [starter])}
        </p>
      )}
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-3 text-xs font-semibold text-slate-300">
        <span>{rule.kind === 'session' ? L('Check-in', 'Pasitikrink') : rule.chip}</span>
        {quest.measure ? (
          <span className="tabular-nums">{progress} / {quest.measure.target} {unitName(quest.measure.unit, quest.measure.target)}</span>
        ) : started && <span>{L('In progress', 'Pradėta')}</span>}
      </footer>
    </article>
  );
}
