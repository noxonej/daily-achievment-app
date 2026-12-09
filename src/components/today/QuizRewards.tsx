import { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { todayKey } from '../../lib/date';
import { L, isLt } from '../../lib/lang';
import { QUIZ_MILESTONES, milestoneState, quizBest, rareCheck, type QuizMilestone } from '../../lib/quizRewards';
import { syncQuiz } from '../../lib/quizClaims';
import { listAccounts } from '../../lib/accounts';
import { loadSession } from '../../lib/firebase';
import { findItem, RARITY } from '../../data/avatar';
import { PixelAvatar, PetSprite } from '../PixelAvatar';
import { Icon } from '../Icon';

/** The reward item, drawn on your own character (pets on their own). */
function ItemPreview({ id, size = 44 }: { id: string; size?: number }) {
  const { state } = useApp();
  const item = findItem(id);
  if (!item) return null;
  if (item.slot === 'pet') return <PetSprite itemId={id} className="w-11 h-11" />;
  return <PixelAvatar look={{ ...(state.character ?? {}), [item.slot]: id }} size={size} framing="head" />;
}

/**
 * Daily 5 streak rewards ladder (2026-12-09): what each streak length gives, what you've got, and a
 * Collect button for the rare ones (30, 60, 100 days), which the server double-checks when you're
 * signed in.
 */
export function QuizRewards() {
  const { state, dispatch, storageKey } = useApp();
  const day = todayKey();
  const best = quizBest(state.quiz, day);
  const [busy, setBusy] = useState<number | null>(null);
  const [note, setNote] = useState<string>('');
  const [got, setGot] = useState<QuizMilestone | null>(null);

  async function collect(m: QuizMilestone) {
    const accountId = listAccounts().find((a) => a.storageKey === storageKey)?.id;
    const signedIn = !!accountId && !!loadSession(accountId);
    setNote('');
    setBusy(m.days);
    let quiz = state.quiz;
    if (signedIn) {
      const c = await syncQuiz(accountId!, quiz, true);
      if (c) {
        dispatch({ type: 'QUIZ_SERVER', streak: c.streak, best: c.best });
        quiz = quiz ? { ...quiz, server: { ...c, at: Date.now() } } : quiz;
      }
    }
    setBusy(null);
    const check = rareCheck(quiz, m, signedIn);
    if (check.ok) {
      dispatch({ type: 'CLAIM_QUIZ_MILESTONE', days: m.days });
      setGot(m);
      return;
    }
    setNote(
      check.serverBest === null
        ? L("Couldn't reach the server to check your streak. Try again when you're online.", 'Nepavyko pasiekti serverio ir patikrinti serijos. Bandyk dar kartą prisijungęs prie interneto.')
        : L(
            `The server has counted ${check.serverBest} quiz days in a row so far (it counts from the day this update came out). Keep going!`,
            `Serveris kol kas suskaičiavo ${check.serverBest} klausimų dienas iš eilės (skaičiuoja nuo šio atnaujinimo dienos). Tęsk!`,
          ),
    );
  }

  return (
    <section className="quiz-ladder space-y-2 text-left" aria-label={L('Quiz streak rewards', 'Klausimų serijos prizai')}>
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{L('Streak rewards', 'Serijos prizai')}</p>
        <p className="text-[11px] text-slate-500">{L(`Best: ${best} days`, `Geriausia: ${best} d.`)}</p>
      </div>
      {got && (
        <div className="quiz-got" role="status">
          {got.item && <ItemPreview id={got.item} size={56} />}
          <div>
            <p className="font-bold text-white">{L('Unlocked!', 'Atrakinta!')} {got.name[isLt() ? 1 : 0]}</p>
            <p className="text-xs text-slate-300">{L(`+${got.coins} coins · it's in Style now`, `+${got.coins} monetų · jau rasi Stiliuje`)}</p>
          </div>
        </div>
      )}
      <ol className="space-y-1.5">
        {QUIZ_MILESTONES.map((m) => {
          const st = milestoneState(state.quiz, day, m);
          const item = m.item ? findItem(m.item) : undefined;
          const pct = Math.min(100, Math.round((best / m.days) * 100));
          return (
            <li key={m.days} className={`quiz-step is-${st} ${m.rare ? 'is-rare' : ''}`}>
              <span className="quiz-step__days tabular-nums">{m.days}</span>
              <span className="quiz-step__art" aria-hidden="true">
                {m.item ? <ItemPreview id={m.item} /> : <Icon name="🪙" size={20} className="text-amber-300" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-white truncate">
                  {m.name[isLt() ? 1 : 0]}
                  {item && <span className={`ml-1.5 text-[10px] font-bold uppercase ${RARITY[item.rarity].text}`}>{RARITY[item.rarity].label}</span>}
                </span>
                <span className="block text-[11px] text-slate-400">
                  {item ? L(`Exclusive item + ${m.coins} coins`, `Išskirtinis daiktas + ${m.coins} monetų`) : L(`${m.coins} coins`, `${m.coins} monetų`)}
                </span>
                {st === 'locked' && (
                  <span className="quiz-step__bar" aria-label={L(`${best} of ${m.days} days`, `${best} iš ${m.days} d.`)}>
                    <span style={{ width: `${pct}%` }} />
                  </span>
                )}
              </span>
              {st === 'collected' && <span className="shrink-0 text-emerald-300"><Icon name="✓" size={18} /></span>}
              {st === 'ready' && (
                <button className="quiz-step__claim" disabled={busy !== null} onClick={() => void collect(m)}>
                  {busy === m.days ? L('Checking…', 'Tikrinama…') : L('Collect', 'Atsiimti')}
                </button>
              )}
              {st === 'locked' && <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">{m.days - best}d</span>}
            </li>
          );
        })}
      </ol>
      {note && <p className="text-[12px] text-amber-200" role="status">{note}</p>}
      <p className="text-[11px] text-slate-500">
        {L(
          'Weekends never break a quiz streak. Rewards count your best streak, so nothing you reached is lost. The 30, 60 and 100 day prizes can only be won here.',
          'Savaitgaliai klausimų serijos nenutraukia. Prizai skaičiuojami pagal geriausią seriją, tad nieko pasiekto neprarasi. 30, 60 ir 100 dienų prizų niekur kitur negausi.',
        )}
      </p>
    </section>
  );
}
