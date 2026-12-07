import { memo, useMemo, useState } from 'react';
import type { Quest } from '../../lib/types';
import { useApp } from '../../store/AppContext';
import { L } from '../../lib/lang';
import { Icon } from '../Icon';
import { Modal } from '../Modal';
import { questCategory } from '../QuestMeta';
import { CAT_META, CATS, periodQuest, TIER_LABEL, type QCat } from '../../data/questPool';
import { fitTier, genMeta, ix, periodXp, tx, askField } from '../../lib/questGen';
import { periodProgress } from '../../lib/questTrack';
import { daysOfPeriod, monthKeyOf } from '../../store/genSlice';
import { fieldOk } from '../../lib/proof';
import { addDaysToKey, parseKey, todayKey, weekKey } from '../../lib/date';
import './challenges.css';

/**
 * Today's generated challenges (quest overhaul, 2026-12-06): a header with your favourite category,
 * then each challenge in its category's colour, with its difficulty and a once-a-day reroll.
 * The cards themselves are the normal quest cards (passed in as `render`), so ticking, proof,
 * number logging and timers work the same everywhere.
 */
export function TodayChallenges({ quests, completed, render }: { quests: Quest[]; completed: string[]; render: (q: Quest) => React.ReactNode }) {
  const { state, dispatch } = useApp();
  const [favOpen, setFavOpen] = useState(false);
  const day = todayKey();
  const fav = state.gen?.fav;
  const canReroll = state.gen?.reroll !== day;
  const log = state.dayLogs[day];
  const done = quests.filter((q) => completed.includes(q.id)).length;
  if (!quests.length) return null;
  return (
    <section className="challenges" aria-label={L("Today's challenges", 'Šiandienos iššūkiai')}>
      <div className="challenges__head">
        <div className="min-w-0">
          <p className="challenges__title">{L("Today's challenges", 'Šiandienos iššūkiai')}</p>
          <p className="challenges__sub">
            {done === quests.length ? L('All done. New ones tomorrow.', 'Visi atlikti. Rytoj bus naujų.') : L(`${done} of ${quests.length} done · bonus XP`, `Atlikta ${done} iš ${quests.length} · papildomi XP`)}
          </p>
        </div>
        <button onClick={() => setFavOpen(true)} className="challenges__fav" aria-label={L('Favourite quest type', 'Mėgstamas užduočių tipas')}>
          <Icon name={fav ? CAT_META[fav].icon : '☆'} size={14} />
          <span>{fav ? CAT_META[fav].label[ix(state.prefs?.language)] : L('Favourite', 'Mėgstamas')}</span>
        </button>
      </div>
      <div className="space-y-2.5">
        {quests.map((q) => {
          const meta = genMeta(q);
          const untouched = !completed.includes(q.id) && !log?.verified?.[q.id] && !(log?.progress?.[q.id] ?? 0) && state.questTimer?.questId !== q.id;
          return (
            <div key={q.id} className="challenge" style={{ ['--cat' as string]: meta?.color ?? '#94a3b8' }}>
              <div className="challenge__meta">
                <span className="challenge__cat" data-testid="quest-category" title={L(`Grows your ${questCategory(q).label} stat`, `Augina tavo rodiklį: ${questCategory(q).lt}`)}>
                  <Icon name={meta?.icon ?? '🎯'} size={11} /> {meta ? meta.label[ix(state.prefs?.language)] : ''}
                </span>
                {meta?.cat === fav && <span className="challenge__favtag">{L('Favourite', 'Mėgstamas')}</span>}
                <span className="flex-1" />
                {canReroll && untouched && (
                  <button onClick={() => dispatch({ type: 'REROLL_GEN', questId: q.id })} className="challenge__reroll">
                    <Icon name="↻" size={11} /> {L('Swap (1 a day)', 'Keisti (1 per dieną)')}
                  </button>
                )}
              </div>
              {render(q)}
            </div>
          );
        })}
      </div>
      {favOpen && <FavSheet onClose={() => setFavOpen(false)} />}
    </section>
  );
}

function FavSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useApp();
  const fav = state.gen?.fav;
  const lang = state.prefs?.language;
  const pick = (c: QCat | null) => {
    dispatch({ type: 'SET_GEN_FAV', fav: c });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={L('Favourite quest type', 'Mėgstamas užduočių tipas')}>
      <p className="text-sm text-slate-400 mb-3">
        {L(
          'Every day one challenge comes from this type, a different one each day. You still get the others too. If you haven’t started today’s challenges, they change right away.',
          'Kasdien vienas iššūkis bus iš šio tipo, kiekvieną dieną vis kitas. Kitų tipų iššūkius irgi gausi. Jei šiandienos dar nepradėjai, jie pasikeis iškart.',
        )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {CATS.map((c) => (
          <button key={c} onClick={() => pick(c)} className={`fav-option ${fav === c ? 'is-on' : ''}`} style={{ ['--cat' as string]: CAT_META[c].color }}>
            <Icon name={CAT_META[c].icon} size={18} />
            <span>{CAT_META[c].label[ix(lang)]}</span>
          </button>
        ))}
      </div>
      {fav && (
        <button onClick={() => pick(null)} className="mt-3 w-full text-center text-sm font-semibold text-slate-400 hover:text-white py-1">
          {L('No favourite', 'Be mėgstamo')}
        </button>
      )}
    </Modal>
  );
}

/** This week's and this month's challenges, with real progress and a Collect button. */
export const PeriodChallenges = memo(function PeriodChallenges({ compact = false }: { compact?: boolean }) {
  const { state, dispatch } = useApp();
  const today = todayKey();
  const lang = state.prefs?.language;
  const wk = weekKey(parseKey(today));
  const mo = monthKeyOf(today);
  const prevWk = weekKey(parseKey(addDaysToKey(today, -7)));
  const [asking, setAsking] = useState<{ key: string; id: string } | null>(null);
  const rows = useMemo(() => {
    const out: Array<{ key: string; id: string; per: 'week' | 'month'; title: string; what: string; icon: string; color: string; tier: number; target: number; value: number; xp: number; claimed: boolean; late: boolean }> = [];
    const periods = state.gen?.periods ?? {};
    for (const key of [prevWk, wk, mo]) {
      const p = periods[key];
      if (!p) continue;
      for (const item of p.items) {
        const pq = periodQuest(item.id);
        if (!pq) continue;
        const tier = fitTier(pq.tiers, item.tier);
        const target = pq.n[tier];
        const claimed = p.claimed?.[item.id] !== undefined;
        const value = periodProgress(state, pq, daysOfPeriod(key, today));
        const late = key === prevWk;
        // Last week's only shows while it's ready to collect.
        if (late && (claimed || value < target)) continue;
        out.push({ key, id: item.id, per: pq.per, title: tx(pq.title, lang, target), what: tx(pq.what, lang, target), icon: pq.icon, color: CAT_META[pq.cat].color, tier, target, value: Math.min(value, target), xp: periodXp(pq.per, tier), claimed, late });
      }
    }
    return out;
  }, [state, today, lang, wk, mo, prevWk]);
  if (!rows.length) return null;
  const askingPq = asking ? periodQuest(asking.id) : undefined;
  return (
    <section className={`period-challenges ${compact ? 'is-compact' : ''}`} aria-label={L('Weekly and monthly challenges', 'Savaitės ir mėnesio iššūkiai')}>
      {rows.map((r) => {
        const ready = !r.claimed && r.value >= r.target;
        const pct = Math.round((r.value / r.target) * 100);
        return (
          <div key={`${r.key}-${r.id}`} className={`period-card ${r.claimed ? 'is-claimed' : ''} ${ready ? 'is-ready' : ''}`} style={{ ['--cat' as string]: r.color }}>
            <div className="flex items-start gap-3">
              <span className="period-card__icon"><Icon name={r.icon} size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="period-card__kicker">
                  {r.per === 'week' ? (r.late ? L('Last week', 'Praėjusi savaitė') : L('This week', 'Ši savaitė')) : L('This month', 'Šis mėnuo')} · {TIER_LABEL[r.tier as 0][ix(lang)]}
                </p>
                <p className="period-card__title">{r.title}</p>
                {!compact && <p className="period-card__what">{r.what}</p>}
              </div>
              <span className="period-card__xp">+{r.xp} XP</span>
            </div>
            <div className="period-card__bar" role="progressbar" aria-valuemin={0} aria-valuemax={r.target} aria-valuenow={r.value}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="period-card__foot">
              <span className="tabular-nums">{r.value} / {r.target}</span>
              {r.claimed ? (
                <span className="period-card__done"><Icon name="✓" size={12} /> {L('Collected', 'Atsiimta')}</span>
              ) : ready ? (
                <button
                  className="period-card__collect"
                  onClick={() => (periodQuest(r.id)?.ask ? setAsking({ key: r.key, id: r.id }) : dispatch({ type: 'CLAIM_PERIOD', key: r.key, id: r.id }))}
                >
                  {L(`Collect +${r.xp} XP`, `Atsiimti +${r.xp} XP`)}
                </button>
              ) : (
                <span className="text-slate-500">{L(`${r.target - r.value} to go`, `Liko ${r.target - r.value}`)}</span>
              )}
            </div>
          </div>
        );
      })}
      {asking && askingPq?.ask && <CollectAsk ask={askingPq.ask} onClose={() => setAsking(null)} onDone={(a) => {
        dispatch({ type: 'CLAIM_PERIOD', key: asking.key, id: asking.id, answer: a });
        setAsking(null);
      }} />}
    </section>
  );
});

function CollectAsk({ ask, onClose, onDone }: { ask: NonNullable<ReturnType<typeof periodQuest>>['ask'] & object; onClose: () => void; onDone: (a: string) => void }) {
  const { state } = useApp();
  const f = askField(ask, state.prefs?.language);
  const [v, setV] = useState('');
  return (
    <Modal open onClose={onClose} title={L('One last thing', 'Paskutinis dalykas')}>
      <label className="block">
        <span className="block font-semibold text-white">{f.q}</span>
        <input value={v} onChange={(e) => setV(e.target.value.slice(0, 120))} placeholder={f.placeholder} className="verify-input mt-2 w-full" />
      </label>
      <button disabled={!fieldOk(f, v)} onClick={() => onDone(v)} className="verify-primary mt-3">
        <Icon name="✓" size={18} /> {L('Collect', 'Atsiimti')}
      </button>
    </Modal>
  );
}
