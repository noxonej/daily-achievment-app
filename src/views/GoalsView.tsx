import { useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { goalCreditsLeft, goalDailyCap } from '../lib/fairRewards';
import { todayKey } from '../lib/date';
import { useApp } from '../store/AppContext';
import { ProgressBar } from '../components/ProgressBar';
import { GoalFormModal } from '../components/GoalFormModal';
import type { LongTermGoal } from '../lib/types';
import { Icon } from '../components/Icon';
import { GoalJournal } from '../components/GoalJournal';
import { GoalPlanBox } from '../components/GoalPlanBox';
import { byPriority, goalKind, goalPlan, STATUS_LABEL } from '../lib/goalCoach';
import { t } from '../lib/prefs';
import { L, Lf } from '../lib/lang';
import { contentText, goalUnit } from '../lib/contentText';

const TIMEFRAME_LABEL: Record<string, string> = {
  get weekly() {
    return t('tf.weekly');
  },
  get monthly() {
    return t('tf.monthly');
  },
  get yearly() {
    return t('tf.yearly');
  },
  get custom() {
    return t('tf.custom');
  },
};

export function GoalsView({ embedded = false }: { embedded?: boolean } = {}) {
  const { state, dispatch, undoable } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LongTermGoal | null>(null);

  const active = state.goals.filter((g) => !g.completedAt).sort(byPriority);
  const completed = state.goals.filter((g) => !!g.completedAt);

  function openAdd() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(g: LongTermGoal) {
    setEditing(g);
    setModalOpen(true);
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-5 stagger">
      {!embedded && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">{t('goals.inProgress')}</p>
            <h1 className="font-display text-[30px] leading-tight font-medium tracking-tight text-white mt-1">{t('goals.longTerm')}</h1>
          </div>
          <button
            onClick={openAdd}
            className="shrink-0 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm px-3.5 py-2 transition"
          >
            {t('goals.add')}
          </button>
        </div>
      )}

      {!embedded && active.length === 0 && completed.length === 0 && (
        <div className="text-center py-10 border border-dashed border-white/10 rounded-2xl">
          <div className="flex justify-center mb-2 text-amber-300"><Icon name="🏆" size={30} strokeWidth={1.8} /></div>
          <p className="text-white font-semibold mb-1">{t('goals.none')}</p>
          <p className="text-slate-400 text-sm mb-4 px-6">
            {t('goals.emptySub')}
          </p>
          <button
            onClick={openAdd}
            className="rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm px-4 py-2 transition"
          >
            {t('goals.set')}
          </button>
        </div>
      )}

      <div className="space-y-3">
        {active.map((g) => (
          <GoalCard
            key={g.id}
            goal={g}
            onAdjust={(delta) => dispatch({ type: 'ADJUST_GOAL_PROGRESS', goalId: g.id, delta })}
            onEdit={() => openEdit(g)}
            onDelete={() => undoable({ type: 'DELETE_GOAL', goalId: g.id }, Lf(`${g.title} deleted`, `Ištrinta: ${contentText(g.title)}`, '{0} deleted', [g.title]))}
          />
        ))}
      </div>

      {completed.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 mt-6">
            {L('Completed', 'Pasiekti')} ({completed.length})
          </p>
          <div className="space-y-2">
            {completed.map((g) => (
              <div
                key={g.id}
                className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3"
              >
                <Icon name={g.icon} size={20} className="shrink-0 text-emerald-300" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-emerald-200 truncate">{contentText(g.title)}</span>
                  <span className="block text-xs text-slate-400">
                    {g.target} {goalUnit(g.unit, g.target)} · {t('goals.completed')}
                  </span>
                </span>
                <Icon name="🏆" size={18} className="shrink-0 text-amber-300" />
                <button
                  onClick={() => openEdit(g)}
                  className="shrink-0 text-slate-500 hover:text-white text-sm p-1"
                  aria-label={t('goals.editX', { x: contentText(g.title) })}
                >
                  <Icon name="✎" size={15} />
                </button>
                <button
                  onClick={() => undoable({ type: 'DELETE_GOAL', goalId: g.id }, Lf(`${g.title} deleted`, `Ištrinta: ${contentText(g.title)}`, '{0} deleted', [g.title]))}
                  className="shrink-0 text-slate-500 hover:text-red-400 text-sm p-1"
                  aria-label={t('goals.delete')}
                >
                  <Icon name="✕" size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <GoalFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing ?? undefined}
        onSubmit={(data) => {
          if (editing) {
            dispatch({ type: 'UPDATE_GOAL', goalId: editing.id, updates: data });
          } else {
            dispatch({ type: 'ADD_GOAL', goal: data });
          }
        }}
      />
    </div>
  );
}

function GoalCard({
  goal,
  onAdjust,
  onEdit,
  onDelete,
}: {
  goal: LongTermGoal;
  onAdjust: (delta: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const cap = goalDailyCap(goal);
  const left = goalCreditsLeft(goal, todayKey());
  return (
    <div id={`goal-${goal.id}`} tabIndex={-1} className="goal-card scroll-mt-24 rounded-2xl px-4 pt-4 pb-1">
      <div className="flex items-start gap-2">
        <span className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-sky-400/10 text-cyan-200"><Icon name={goal.icon} size={20} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-white text-[15px]">{contentText(goal.title)}</p>
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 bg-white/5 border border-white/10 rounded-full px-2 py-0.5">
              {TIMEFRAME_LABEL[goal.timeframe]}
            </span>
          </div>
          {goal.description && <p className="text-xs text-slate-400 mt-0.5">{contentText(goal.description)}</p>}
        </div>
        <div className="shrink-0 flex items-center -mr-2">
          <button onClick={onEdit} className="grid place-items-center w-11 h-11 text-slate-400 hover:text-white" aria-label={t('goals.edit')}>
            <Icon name="✎" size={15} />
          </button>
          <button onClick={onDelete} className="grid place-items-center w-11 h-11 text-slate-400 hover:text-red-400" aria-label={t('goals.delete')}>
            <Icon name="✕" size={15} />
          </button>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs text-slate-400">
            {goal.progress} / {goal.target} {goalUnit(goal.unit, goal.target)}
          </span>
          <span className="text-xs font-semibold text-cyan-200">
            {Math.floor((goal.progress / goal.target) * 100)}%
          </span>
        </div>
        <ProgressBar value={goal.progress} max={goal.target} colorClass="bg-sky-400" heightClass="h-1.5" animated={false} />
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        {/* Daily limit (overhaul stage 1): "Meditate 100 days" grows once a day. */}
        <span className="mr-auto text-xs text-slate-400">
          {goal.progress >= goal.target ? '' : left <= 0 ? L('Done for today · more tomorrow', 'Šiandien jau viskas · daugiau rytoj') : Lf(`Up to ${fmtCap(cap)} a day`, `Iki ${fmtCap(cap)} per dieną`, 'Up to {0} a day', [fmtCap(cap)])}
        </span>
        <button
          onClick={() => onAdjust(-1)}
          disabled={goal.progress <= 0}
          aria-label={t('goals.less', { x: contentText(goal.title) })}
          className="grid place-items-center shrink-0 w-11 h-11 rounded-xl bg-white/5 border border-white/10 disabled:opacity-30"
        >
          <Minus size={18} />
        </button>
        <button
          onClick={() => onAdjust(1)}
          disabled={left <= 0}
          aria-label={t('goals.more', { x: contentText(goal.title) })}
          className="grid place-items-center shrink-0 w-11 h-11 rounded-xl bg-sky-200 text-slate-950 disabled:opacity-30"
        >
          <Plus size={18} />
        </button>
      </div>
      <details>
        <summary className="flex items-center gap-2 text-sm font-bold">
          <span>{goalKind(goal) ? L('Plan and journal', 'Planas ir žurnalas') : L('Plan', 'Planas')}</span>
          <span className="ml-auto text-xs text-slate-400 font-semibold">{STATUS_LABEL[goalPlan(goal).status]}</span>
          <ChevronDown size={16} className="goal-disclosure shrink-0" />
        </summary>
        <div>
          <GoalPlanBox goal={goal} />
          <GoalJournal goal={goal} />
        </div>
      </details>
    </div>
  );
}

function fmtCap(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
