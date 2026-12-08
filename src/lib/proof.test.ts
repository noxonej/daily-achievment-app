import { describe, expect, it } from 'vitest';
import { activityOf, fieldOk, joinAnswers, proofFor } from './proof';
import { countedLogs } from './stats';

const q = (title: string, extra: Record<string, unknown> = {}) => ({ title, ...extra });

describe('completion questions match the quest (2026-12-06)', () => {
  it('reading asks for the book (and pages when the quest is about pages)', () => {
    const a = proofFor(q('Read 15 pages'))!;
    expect(a.fields.map((f) => f.q)).toEqual(['What did you read?', 'How many pages did you read?']);
    expect(a.fields[1].num).toBe(true);
    // A number quest already knows the pages: only the book.
    const m = proofFor(q('Read 20 pages', { measure: { unit: 'pages', target: 20 } }))!;
    expect(m.fields.map((f) => f.q)).toEqual(['What did you read?', 'One thing you remember from it']);
  });

  it('words that only contain "read" are not reading', () => {
    expect(activityOf('Already tidy? Clean the window')).toBeNull();
    expect(activityOf('Get your bag ready')).toBeNull();
    expect(activityOf('Spread out your tasks')).toBeNull();
    expect(activityOf('Bake bread')).toBeNull();
  });

  it('the description is never used (it mentions things in passing)', () => {
    expect(proofFor(q('Assets vs liabilities', { description: 'Read the three points, then answer one quick question.' }))).toBeNull();
  });

  it('money lessons ask what concept you learned, not what you read', () => {
    expect(activityOf('Learn one concept about investing')).toBe('money');
    expect(activityOf('Research compound interest')).toBe('money');
    expect(proofFor(q('Learn something about taxes'))!.fields[0].q).toBe('What money idea did you learn?');
  });

  it('workouts ask which exercise and for how long; named exercises are not asked again', () => {
    expect(proofFor(q('20-minute workout'))!.fields.map((f) => f.q)).toEqual(['Which exercises did you do?', 'How many minutes?']);
    expect(proofFor(q('Do 50 push-ups', { measure: { unit: 'reps', target: 50 } }))).toBeNull();
    expect(proofFor(q('50 squats, any way'))!.fields.map((f) => f.q)).toEqual(['How many did you do?']);
  });

  it('productivity asks what you finished', () => {
    expect(proofFor(q('Finish one important unfinished task'))!.fields[0].q).toBe('What did you finish or work on?');
  });

  it('simple quests ask nothing', () => {
    for (const t of ['Drink 2L of water', 'Tidy your space', 'Call a grandparent or relative', 'Meditate 10 minutes', 'Walk 8,000 steps', 'Run 5 km this week']) expect(proofFor(q(t)), t).toBeNull();
  });

  it('written quests and generated challenges never get this sheet', () => {
    expect(proofFor(q('Read and journal', { promptForNote: true }))).toBeNull();
    expect(proofFor(q('Read 15 pages', { gen: { id: 'x', tier: 1, key: '2026-12-06' } }))).toBeNull();
  });

  it('answers are checked per field', () => {
    const [book, pages] = proofFor(q('Read 15 pages'))!.fields;
    expect(fieldOk(book, 'Dune')).toBe(true);
    expect(fieldOk(book, '.')).toBe(false);
    expect(fieldOk(pages, '15')).toBe(true);
    expect(fieldOk(pages, '0')).toBe(false);
    expect(fieldOk(pages, 'abc')).toBe(false);
    expect(joinAnswers([book, pages], ['Dune', '15'])).toBe('What did you read? Dune · How many pages did you read? 15');
  });
});

describe('future-dated logs', () => {
  it('only logs up to the given day count', () => {
    expect(countedLogs({ '2026-12-05': 1, '2026-12-07': 2, '2026-12-20': 3 }, '2026-12-07')).toEqual([1, 2]);
  });
});
