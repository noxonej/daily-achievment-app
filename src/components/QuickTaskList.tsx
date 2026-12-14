import { useState } from 'react';
import { L } from '../lib/lang';
import { useApp } from '../store/AppContext';
import { todayKey } from '../lib/date';
import { Icon } from './Icon';

export function QuickTaskList() {
  const { state, dispatch, undoable } = useApp();
  const [text, setText] = useState('');
  // Top priorities first (at most three, like a "big three" for the day), then the rest; done last.
  const all = state.dayLogs[todayKey()]?.quickTasks ?? [];
  const tasks = [...all].sort((a, b) => Number(a.done) - Number(b.done) || Number(!!b.top) - Number(!!a.top));
  const topCount = all.filter((t) => t.top && !t.done).length;

  function handleAdd() {
    const trimmed = text.trim();
    if (!trimmed) return;
    dispatch({ type: 'ADD_QUICK_TASK', text: trimmed });
    setText('');
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-sm font-semibold text-white mb-3 flex items-center justify-between gap-2">
        <span>
          <Icon name="📋" size="1.15em" className="icon-inline text-amber-300" />
          {L('To-dos', 'Darbai')}
        </span>
        {all.length > 1 && <span className="text-[11px] font-normal text-slate-500">{L('Star your top 3', 'Pažymėk 3 svarbiausius')}</span>}
      </p>

      {tasks.length > 0 && (
        <div className="space-y-2 mb-3">
          {tasks.map((t) => (
            <div
              key={t.id}
              role="button"
              tabIndex={0}
              onClick={() => dispatch({ type: 'TOGGLE_QUICK_TASK', taskId: t.id })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') dispatch({ type: 'TOGGLE_QUICK_TASK', taskId: t.id });
              }}
              className="flex items-center gap-2.5 cursor-pointer -mx-1 px-1 py-0.5 rounded-lg hover:bg-white/5 transition"
            >
              <span
                className={`shrink-0 w-5 h-5 rounded-md border flex items-center justify-center text-xs transition ${
                  t.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-white/20'
                }`}
              >
                {t.done && <Icon name="✓" size={13} strokeWidth={3} className="animate-check" />}
              </span>
              <span className={`flex-1 text-sm ${t.done ? 'text-slate-500 line-through' : t.top ? 'text-white font-semibold' : 'text-slate-200'}`}>
                {t.text}
              </span>
              {!t.done && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    dispatch({ type: 'TOGGLE_TASK_TOP', taskId: t.id });
                  }}
                  disabled={!t.top && topCount >= 3}
                  className={`shrink-0 px-1 disabled:opacity-25 ${t.top ? 'text-amber-300' : 'text-slate-500 hover:text-amber-200'}`}
                  aria-label={t.top ? 'Remove from top priorities' : 'Make a top priority'}
                  aria-pressed={!!t.top}
                >
                  <Icon name="⭐" size={15} fill={t.top ? 'currentColor' : 'none'} />
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  undoable({ type: 'DELETE_QUICK_TASK', taskId: t.id }, 'Task removed');
                }}
                className="shrink-0 text-slate-500 hover:text-red-400 text-xs px-1"
                aria-label={L('Remove', 'Pašalinti')}
              >
                <Icon name="✕" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {tasks.length === 0 && (
        <p className="text-xs text-slate-500 mb-3">{L('Odd little to-dos that don\'t deserve a full quest.', 'Smulkūs darbeliai, kuriems neverta kurti užduoties.')}</p>
      )}

      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd();
          }}
          placeholder={L('Add a quick task…', 'Pridėk greitą darbą…')}
          className="flex-1 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
        />
        <button
          onClick={handleAdd}
          disabled={!text.trim()}
          className="shrink-0 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-30 text-white text-sm font-semibold px-3.5 transition"
        >
          {L('Add', 'Pridėti')}
        </button>
      </div>
    </div>
  );
}
