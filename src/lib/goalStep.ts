import { goalCreditsLeft } from './fairRewards';
import { byPriority, goalKind } from './goalCoach';
import { L } from './lang';
import type { LongTermGoal } from './types';

/** Prefer goals untouched today, then goals with the longest gap since a real credit. */
export function goalChoices(goals: LongTermGoal[], today: string): LongTermGoal[] {
  return goals
    .filter((goal) => !goal.completedAt && goal.progress < goal.target && goal.target > 0)
    .map((goal) => {
      let last = goal.createdAt.slice(0, 10);
      for (const [day, amount] of Object.entries(goal.credits ?? {})) {
        if (amount > 0 && day <= today && day > last) last = day;
      }
      const rank = goalCreditsLeft(goal, today) <= 0 ? 2 : (goal.credits?.[today] ?? 0) > 0 ? 1 : 0;
      return { goal, last, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.last.localeCompare(b.last) || byPriority(a.goal, b.goal))
    .map(({ goal }) => goal);
}

/** Whole-unit checkpoints, including for goals of just one or two books. */
export function nextMilestone(goal: Pick<LongTermGoal, 'progress' | 'target'>): number {
  const scale = Number.isInteger(goal.target) ? 1 : 10;
  for (let quarter = 1; quarter < 4; quarter++) {
    const checkpoint = Math.ceil((goal.target * scale * quarter) / 4) / scale;
    if (checkpoint > goal.progress) return Math.min(goal.target, checkpoint);
  }
  return goal.target;
}

/** Editable starting points. Nothing here changes progress or awards a reward. */
export function suggestedStep(goal: LongTermGoal): string {
  const unit = goal.unit.trim().toLowerCase();
  const title = goal.title.toLowerCase();
  if (/public speaking|presentation|vieš.*kalb|pristatym/.test(title)) return L('Rehearse the opening out loud', 'Garsiai parepetuok pradžią');
  if (unit === 'km') return L('Pick a route', 'Pasirink maršrutą');
  if (/^(words?|žodž)/.test(unit)) return L('Learn five new words', 'Išmok penkis naujus žodžius');
  if (/saved|sutaup/.test(unit) || /^(save |sutaup)/.test(title)) return L('Review one expense', 'Peržiūrėk vieną išlaidą');
  if (/^(meals?|patiekal)/.test(unit)) return L('Choose a recipe', 'Pasirink receptą');
  if (/^(friends?|draug)/.test(unit)) return L('Start a conversation', 'Pradėk pokalbį');
  if (/^(places?|viet)/.test(unit)) return L('Choose a place to visit', 'Pasirink lankytiną vietą');
  if (/junk food|greito maisto/.test(title)) return L('Plan the next meal', 'Suplanuok kitą valgį');
  if (/side project|savo projekt/.test(title)) return L('Build one small feature', 'Sukurk vieną nedidelę funkciją');
  if (/\bsong\b|dainą/.test(title)) return L('Practise one verse', 'Pasimokyk vieną posmą');
  switch (goalKind(goal)) {
    case 'books': return L('Read one chapter', 'Perskaityk vieną skyrių');
    case 'sport': return L('Practise one technique', 'Pasitreniruok vieną judesį');
    case 'meditation': return L('Take a quiet breathing break', 'Ramiai susitelk į kvėpavimą');
    case 'skill': return L('Try one exercise from a lesson', 'Atlik vieną pamokos užduotį');
    case 'art': return L('Make a rough draft', 'Sukurk eskizą');
    default: return L('Write down the first step', 'Užrašyk pirmą žingsnį');
  }
}
