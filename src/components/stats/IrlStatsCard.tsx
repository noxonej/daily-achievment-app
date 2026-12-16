import { ShareButton } from '../ShareButton';
import { useMemo, useState } from 'react';
import { useApp } from '../../store/AppContext';
import { STAT_PERK_CAP, activePerks, tierLabel } from '../../lib/perks';
import { legendaryBonus, worldOf } from '../../world/catalog';
import { STAT_IDS, STATS, overallStatLevel, type StatId } from '../../lib/irlStats';
import { Icon } from '../Icon';
import { StatsRadar } from './StatsRadar';
import { useIrlStats } from './useIrlStats';
import { L, Lf } from '../../lib/lang';

/** You tab: the stat chart with each stat's level, rank and progress. */
export function IrlStatsCard() {
  const s = useIrlStats();
  const [open, setOpen] = useState<StatId | null>(null);
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{L('IRL stats', 'IRL rodikliai')}</p>
          <p className="font-display text-xl font-bold text-white">
            {L('Overall', 'Bendras')} <span className="tabular-nums">LV {overallStatLevel(s)}</span>
          </p>
        </div>
        <ShareButton kind="stats" />
      </div>
      <div className="text-slate-300 flex justify-center -my-1">
        <StatsRadar stats={s} size={300} />
      </div>
      <ul className="space-y-2">
        {STAT_IDS.map((id) => {
          const v = s[id];
          const info = STATS[id];
          return (
            <li key={id}>
              <button onClick={() => setOpen(open === id ? null : id)} className="w-full text-left" aria-expanded={open === id}>
                <span className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${info.color}22`, color: info.color }}>
                    <Icon name={info.icon} size={16} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-bold text-white">{L(info.label, info.lt)}</span>
                      <span className="text-xs font-bold tabular-nums" style={{ color: v.rank.color }}>
                        {L(v.rank.name, v.rank.lt)} · LV {v.level}
                      </span>
                    </span>
                    <span className="mt-1 block h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                      <span className="block h-full rounded-full bar-in" style={{ width: `${Math.max(4, v.progress * 100)}%`, background: info.color }} />
                    </span>
                  </span>
                </span>
              </button>
              {open === id && (
                <p className="mt-1.5 ml-[42px] text-xs text-slate-400">
                  {L('Grows from', 'Auga nuo')}: {info.blurb}. {v.points.toLocaleString()} {L('points', 'taškų')}.
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <ItemBonuses />
    </section>
  );
}

/** What your items add right now (rarity bonuses, 2026-12-07). */
function ItemBonuses() {
  const { state } = useApp();
  const perks = useMemo(() => activePerks(state), [state]);
  const legend = legendaryBonus(worldOf(state));
  const on = STAT_IDS.filter((id) => perks.byStat[id] > 0);
  return (
    <div className="mt-4 rounded-2xl bg-white/[0.035] p-3" data-testid="item-bonuses">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{L('Item bonuses', 'Daiktų premijos')}</p>
      {on.length === 0 && legend === 0 ? (
        <p className="mt-1 text-xs text-slate-400">{L('None yet. Rarer things you wear, put in your room or drive give extra XP on matching quests.', 'Kol kas nėra. Retesni daiktai, kuriuos dėvi, laikai kambaryje ar vairuoji, duoda papildomos XP už tinkamas užduotis.')}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {on.map((id) => (
              <span key={id} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold tabular-nums" style={{ color: STATS[id].color, background: `${STATS[id].color}1f` }}>
                <Icon name={STATS[id].icon} size={12} />+{perks.byStat[id]}% {L(STATS[id].label, STATS[id].lt)}
              </span>
            ))}
            {legend > 0 && <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold bg-[#d4a63a]/15 text-[#f3d27a]">+{legend}% {L('all XP (legendaries)', 'visai XP (legendiniai)')}</span>}
          </div>
          {perks.sources.length > 0 && (
            <p className="mt-2 text-[11px] text-slate-400 leading-snug">
              {L('From', 'Iš')}: {perks.sources.map((s) => `${s.name} (${tierLabel(s.perk.tier)})`).join(', ')}
            </p>
          )}
        </>
      )}
      <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">
        {Lf(`Uncommon +1%, Rare +2%, Epic +3%, Legendary +5%. Up to +${STAT_PERK_CAP}% per stat. Only what you use now counts.`, `Neįprastas +1%, retas +2%, epinis +3%, legendinis +5%. Iki +${STAT_PERK_CAP}% vienam rodikliui. Skaičiuojama tik tai, ką naudoji dabar.`, 'Uncommon +1%, Rare +2%, Epic +3%, Legendary +5%. Up to +{0}% per stat. Only what you use now counts.', [STAT_PERK_CAP])}
      </p>
    </div>
  );
}

/** Today: a compact row of the five stats. */
export function StatRow({ onOpen }: { onOpen?: () => void }) {
  const s = useIrlStats();
  return (
    <button onClick={onOpen} className="w-full grid grid-cols-5 gap-1.5" aria-label={L('Your IRL stats', 'Tavo IRL rodikliai')}>
      {STAT_IDS.map((id) => (
        <span key={id} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-1 py-2 flex flex-col items-center gap-0.5 min-w-0">
          <Icon name={STATS[id].icon} size={15} style={{ color: STATS[id].color }} />
          <span className="text-[9px] font-bold uppercase tracking-tight text-slate-400 max-w-full overflow-hidden">{L(STATS[id].label, STATS[id].lt)}</span>
          <span className="font-display text-sm font-extrabold text-white tabular-nums">{s[id].level}</span>
        </span>
      ))}
    </button>
  );
}
