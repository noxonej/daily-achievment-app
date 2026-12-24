import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, BookOpen, CalendarDays, Check, ChevronRight, CircleCheckBig, Footprints, LayoutGrid, ListChecks, MoonStar, Pencil, Plus, Receipt, Target, Timer, Wallet, Wind, type LucideIcon } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { nowDate } from '../../lib/clock';
import { todayKey } from '../../lib/date';
import { nextAction, pinnedTools, shortcuts, toolKeys, type ToolKey } from '../../lib/dayTools';
import { focusTimer } from '../../lib/focusTimer';
import { L } from '../../lib/lang';
import { setIntent } from '../../lib/intents';
import { t } from '../../lib/prefs';
import { runTracker } from '../../lib/runTracker';
import { checkedPlanIds, formatPlanTime, planItemsForDay, todayWeekday } from '../../lib/weekPlan';
import { breathe } from '../Breathe';
import { Modal } from '../Modal';
import type { ViewId } from '../NavTabs';
import { QuickTaskList } from '../QuickTaskList';
import { sleepTool } from '../SleepTool';
import { QuickAdd } from './QuickAdd';
import './dayTools.css';

type Sheet = 'tools' | 'tasks' | 'add';
type Tile = { name: string; icon: LucideIcon; color: string; run: () => void };
type Props = { onNavigate: (view: ViewId) => void };

function TileIcon({ tile, count }: { tile: Tile; count?: number }) {
  return (
    <span className="tool-icon" style={{ '--tool-color': tile.color } as CSSProperties}>
      <tile.icon size={22} strokeWidth={2} aria-hidden="true" />
      {!!count && <span className="tool-count">{count > 99 ? '99+' : count}</span>}
    </span>
  );
}

export function DayTools({ onNavigate }: Props) {
  const { state, dispatch } = useApp();
  const [sheet, setSheet] = useState<Sheet | null>(() =>
    new URLSearchParams(location.search).get('add') === '1' ? 'add' : null);
  const [draft, setDraft] = useState<ToolKey[] | null>(null);
  const pins = pinnedTools(state.prefs?.homeTools);
  const form = useRef<HTMLDivElement>(null);
  const today = todayKey();
  const tasks = state.dayLogs[today]?.quickTasks ?? [];
  const count = tasks.filter(task => !task.done).length;
  // A plan item can move to the front even if Today has been open for a while.
  const [now, setNow] = useState(nowDate);
  useEffect(() => {
    const refresh = () => setNow(nowDate());
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const next = nextAction(tasks, planItemsForDay(state, todayWeekday(now)), checkedPlanIds(state), now.getHours() * 60 + now.getMinutes());
  const title = L('All tools', 'Visi įrankiai');
  const edit = L('Edit shortcuts', 'Keisti nuorodas');

  useEffect(() => {
    if (sheet !== 'add') return;
    const frame = requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('[data-quick-add]')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [sheet]);

  function close() {
    setSheet(null);
    setDraft(null);
  }
  function navigate(view: ViewId) {
    close();
    onNavigate(view);
  }
  function launch(action: () => void) {
    close();
    action();
  }
  const tools: Record<ToolKey, Tile> = {
    add: { name: L('Quick add', 'Pridėti'), icon: Plus, color: '#75cffa', run: () => setSheet('add') },
    focus: { name: L('Focus', 'Dėmesys'), icon: Timer, color: '#85daca', run: () => launch(() => focusTimer.open()) },
    tasks: { name: L('To-dos', 'Darbai'), icon: ListChecks, color: '#ffc37d', run: () => setSheet('tasks') },
    spend: { name: L('Expense', 'Išlaidos'), icon: Receipt, color: '#bbabff', run: () => { setIntent('add-expense'); navigate('money'); } },
    plan: { name: t('nav.plan'), icon: CalendarDays, color: '#ffac98', run: () => navigate('plan') },
    goals: { name: t('nav.quests'), icon: Target, color: '#ffc37d', run: () => { setIntent('quests-goals'); navigate('quests'); } },
    weekly: { name: t('goals.thisWeek'), icon: CircleCheckBig, color: '#75cffa', run: () => { setIntent('quests-weekly'); navigate('quests'); } },
    diary: { name: L('Diary', 'Dienoraštis'), icon: BookOpen, color: '#93ddac', run: () => { setIntent('you-diary'); navigate('you'); } },
    money: { name: t('nav.money'), icon: Wallet, color: '#85daca', run: () => navigate('money') },
    breathe: { name: t('recharge.breathe'), icon: Wind, color: '#75cffa', run: () => launch(() => breathe.open()) },
    sleep: { name: t('recharge.sleep'), icon: MoonStar, color: '#bbabff', run: () => launch(() => sleepTool.open()) },
    run: { name: t('qa.run'), icon: Footprints, color: '#ffa997', run: () => launch(() => runTracker.open()) },
  };
  function choose(id: ToolKey) {
    if (!draft) return tools[id].run();
    if (draft.includes(id)) setDraft(draft.filter(key => key !== id));
    else if (draft.length < shortcuts.length) setDraft([...draft, id]);
  }
  function save() {
    if (!draft || draft.length !== shortcuts.length) return;
    dispatch({ type: 'SET_PREFS', prefs: { homeTools: draft } });
    setDraft(null);
  }
  return (
    <div className="day-tools">
      <div className="home-shortcuts" role="group" aria-label={title}>
        {pins.map(id => (
          <button key={id} type="button" className="tool-tile" data-tool={id} onClick={tools[id].run}>
            <TileIcon tile={tools[id]} count={id === 'tasks' ? count : 0} />
            <span>{tools[id].name}</span>
          </button>
        ))}
        <button type="button" className="tool-tile" data-tool="all" aria-haspopup="dialog" onClick={() => setSheet('tools')}>
          <span className="tool-icon"><LayoutGrid size={21} /></span>
          <span>{L('Tools', 'Įrankiai')}</span>
        </button>
      </div>
      {next && (
        <div className="day-priority" key={next.id}>
          <button type="button" onClick={() => next.kind === 'task' ? setSheet('tasks') : navigate('plan')}>
            <span>
              <small>{next.kind === 'plan' ? [t('nav.plan'), next.time && formatPlanTime(next.time)].filter(Boolean).join(' · ')
                : next.top ? L('Top priority', 'Svarbiausia šiandien') : L('To-dos', 'Darbai')}</small>
              <strong>{next.text}</strong>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="day-focus" data-focus-next
            onClick={() => focusTimer.open(next.text, { kind: next.kind, id: next.id, date: today })}>
            <Timer size={17} /> {L('Focus', 'Dėmesys')}
          </button>
        </div>
      )}
      <Modal open={!!sheet} onClose={close} title={sheet === 'add' ? tools.add.name : sheet === 'tasks' ? tools.tasks.name : draft ? edit : title}>
        <div className="day-sheet" key={sheet} ref={form}>
          {sheet === 'tools' && (
            <>
              <div className="tool-picker">
                {toolKeys.map(id => {
                  const n = draft?.indexOf(id) ?? -1;
                  return (
                    <button type="button" className="tool-tile" key={id} data-choice={id}
                      disabled={draft !== null && n < 0 && draft.length >= shortcuts.length}
                      aria-pressed={draft ? n >= 0 : undefined} onClick={() => choose(id)}>
                      <TileIcon tile={tools[id]} count={n + 1} />
                      <span>{tools[id].name}</span>
                    </button>
                  );
                })}
              </div>
              {draft ? (
                <div className="tool-actions">
                  <button type="button" onClick={() => setDraft(null)}>{L('Cancel', 'Atšaukti')}</button>
                  <button type="button" className="tool-save" disabled={draft.length !== shortcuts.length} onClick={save}>
                    <Check size={18} /> {L('Save', 'Išsaugoti')} · {draft.length}/{shortcuts.length}
                  </button>
                </div>
              ) : (
                <button type="button" className="edit-tools" onClick={() => setDraft(pins)}>
                  <Pencil size={16} /> {edit} <ArrowUpRight size={16} />
                </button>
              )}
            </>
          )}
          {sheet === 'add' && <QuickAdd />}
          {sheet === 'tasks' && <QuickTaskList />}
        </div>
      </Modal>
    </div>
  );
}
