import { useState } from 'react';
import { ArrowDownToLine, Check, Plus, Star, Trash2 } from 'lucide-react';
import { L } from '../lib/lang';
import { useApp } from '../store/AppContext';
import { addDaysToKey, todayKey } from '../lib/date';
import { remainingTasks } from '../lib/dayTools';

export function QuickTaskList() {
  const { state, dispatch } = useApp();
  const [text, setText] = useState('');
  const [removing, setRemoving] = useState<string>();
  const today = todayKey();
  const all = state.dayLogs[today]?.quickTasks ?? [];
  const tasks = [...all].sort((a, b) => Number(a.done) - Number(b.done) || Number(!!b.top) - Number(!!a.top));
  const topCount = all.filter(t => t.top && !t.done).length;
  const previous = remainingTasks(state.dayLogs[addDaysToKey(today, -1)]?.quickTasks ?? [], all);
  const placeholder = L('Add a quick task…', 'Pridėk greitą darbą…');
  const remove = L('Remove', 'Pašalinti');

  function add(value: string) {
    if (!value.trim()) return;
    dispatch({ type: 'ADD_QUICK_TASK', text: value.trim() });
    setRemoving(undefined);
  }
  return (
    <div className="daily-checklist">
      <form className="task-compose" onSubmit={event => {
        event.preventDefault();
        add(text);
        setText('');
      }}>
        <input value={text} onChange={event => setText(event.target.value)} maxLength={240}
          placeholder={placeholder} aria-label={placeholder} enterKeyHint="done" />
        <button type="submit" disabled={!text.trim()} aria-label={L('Add', 'Pridėti')}><Plus size={21} /></button>
      </form>
      {tasks.length > 0 && (
        <p className="priority-count">
          {L('Star your top 3', 'Pažymėk 3 svarbiausius')} <strong>{topCount}/3</strong>
        </p>
      )}
      {tasks.map(task => (
        <div className="daily-task" key={task.id}>
          <button type="button" className="daily-toggle" role="checkbox" aria-checked={task.done}
            onClick={() => {
              setRemoving(undefined);
              dispatch({ type: 'TOGGLE_QUICK_TASK', taskId: task.id });
            }}>
            <span>{task.done && <Check size={16} strokeWidth={3} className="animate-check" />}</span>
            <span>{task.text}</span>
          </button>
          {removing === task.id ? (
            <div className="task-confirm">
              <button type="button" onClick={() => setRemoving(undefined)}>{L('Cancel', 'Atšaukti')}</button>
              <button type="button" onClick={() => {
                dispatch({ type: 'DELETE_QUICK_TASK', taskId: task.id });
                setRemoving(undefined);
              }}>{remove}</button>
            </div>
          ) : (
            <>
              {!task.done && (
                <button type="button" aria-label={task.top ? L('Remove from priorities', 'Nebelaikyti svarbiu') : L('Make a top priority', 'Pažymėti kaip svarbų')}
                  aria-pressed={!!task.top} disabled={!task.top && topCount >= 3}
                  onClick={() => dispatch({ type: 'TOGGLE_TASK_TOP', taskId: task.id })}>
                  <Star size={19} fill={task.top ? 'currentColor' : 'none'} />
                </button>
              )}
              <button type="button" aria-label={remove + ' · ' + task.text} onClick={() => setRemoving(task.id)}>
                <Trash2 size={17} />
              </button>
            </>
          )}
        </div>
      ))}
      {!!previous.length && (
        <div className="task-examples">
          <p>{L('Bring forward from yesterday', 'Perkelk iš vakar dienos')}</p>
          {previous.map(task => (
            <button type="button" key={task.id} onClick={() => add(task.text)}>
              <ArrowDownToLine size={17} /> {task.text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
