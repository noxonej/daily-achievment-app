import { describe, expect, it } from 'vitest';
import { nextAction, pinnedTools, remainingTasks, shortcuts } from './dayTools';

const tasks = [
  { id: 'a', text: 'Call a friend', done: false },
  { id: 'b', text: 'Pack gym bag', done: false, top: true },
];
const plan = [
  { id: 'x', text: 'Lunch', time: '12:00' },
  { id: 'y', text: 'Dentist', time: '15:30' },
];

describe('Today shortcuts and next action', () => {
  it('repairs malformed imports, deduplicates pins and preserves the chosen order', () => {
    expect(pinnedTools()).toEqual(shortcuts);
    expect(pinnedTools(['sleep','unknown','sleep','goals'])).toEqual(['sleep','goals','add','focus']);
    expect(pinnedTools(['diary','tasks','weekly','breathe','sleep'])).toEqual(['diary','tasks','weekly','breathe']);
  });
  it('surfaces a commitment only near its start, without hiding priorities all day', () => {
    expect(nextAction(tasks, plan, new Set(), 700)?.id).toBe('x');
    expect(nextAction(tasks, plan, new Set(), 731)?.id).toBe('b');
    expect(nextAction(tasks, plan, new Set(['y']), 900)?.id).toBe('b');
    expect(nextAction([], plan, new Set(), 731)?.id).toBe('y');
  });
  it('does not suggest completed actions or days that have already ended', () => {
    expect(nextAction(tasks.map(t => ({ ...t, done: true })), plan, new Set(), 1100)).toBeUndefined();
    expect(nextAction([], [...plan, { id:'z', text:'Post letter' }], new Set(['x','y']), 720)?.id).toBe('z');
  });
  it('carries only explicitly selected unfinished work without duplicating it', () => {
    expect(remainingTasks([...tasks, { ...tasks[0], id:'c', text:'Other', done:true }, tasks[1]], [
      { id:'today', text:' CALL  a friend ', done:true },
    ])).toEqual([tasks[1]]);
  });
});
