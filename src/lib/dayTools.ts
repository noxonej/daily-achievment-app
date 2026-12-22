import type { PlanItem, QuickTask } from './types';

export const toolKeys = ['add', 'focus', 'tasks', 'spend', 'plan', 'goals', 'weekly', 'diary', 'money', 'breathe', 'sleep', 'run'] as const;
export type ToolKey = (typeof toolKeys)[number];
export const shortcuts = toolKeys.slice(0, 4);

/** Ignore obsolete ids, duplicates and malformed values from an older/imported save. */
export function pinnedTools(ids?: string[]): ToolKey[] {
  const clean = new Set<ToolKey>();
  for (const id of [...(Array.isArray(ids) ? ids : []), ...shortcuts]) {
    if (toolKeys.includes(id as ToolKey)) clean.add(id as ToolKey);
    if (clean.size === shortcuts.length) break;
  }
  return [...clean];
}

export type NextAction = { kind: 'task' | 'plan'; id: string; text: string; time?: string; top?: boolean };
/** Surface imminent commitments before priorities, then any outstanding work.
 * A late event stays in Plan but never blocks all the hours after it. */
export function nextAction(tasks: QuickTask[], plan: PlanItem[], checked: Set<string>, minute: number): NextAction | undefined {
  const pending = tasks.filter(task => !task.done);
  const items = plan.filter(item => !checked.has(item.id));
  const next = items.filter(item => item.time && /^\d{2}:\d{2}$/.test(item.time)).map(item => {
    const [h, m] = item.time!.split(':').map(Number);
    return { item, gap: h * 60 + m - minute };
  }).filter(({gap}) => gap >= -10).sort((a, b) => a.gap - b.gap)[0];
  const task = pending.find(item => item.top) ?? pending[0];
  if (next && next.gap <= 30) return { ...next.item, kind: 'plan' };
  if (task) return { ...task, kind: 'task' };
  const entry = next?.item ?? items.find(item => !item.time);
  if (entry) return { ...entry, kind: 'plan' };
}

export function remainingTasks(previous: QuickTask[], current: QuickTask[]) {
  const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const seen = new Set(current.map(t => normalize(t.text)));
  return previous.filter(t => {
    const text = normalize(t.text);
    if (!text || t.done || seen.has(text)) return false;
    seen.add(text);
    return true;
  });
}
