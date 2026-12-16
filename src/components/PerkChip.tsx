import { Icon } from './Icon';
import { STATS } from '../lib/irlStats';
import { Lf } from '../lib/lang';
import { TIER_META, perkOfId, perkWhy, tierLabel, type Perk, type PerkSource } from '../lib/perks';

/** Tiny "+2% 🧠" for item tiles. Common items show nothing. */
export function PerkBadge({ perk, className = '' }: { perk: Perk; className?: string }) {
  if (perk.pct <= 0) return null;
  const s = STATS[perk.stat];
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-1 py-px text-[9px] font-bold leading-none tabular-nums ${className}`}
      style={{ color: s.color, background: `${s.color}1f` }}
      title={Lf(`+${perk.pct}% ${s.label} XP`, `+${perk.pct}% ${s.lt} XP`, '+{0}% {1} XP', [perk.pct, s.label])}
    >
      +{perk.pct}%
      <Icon name={s.icon} size={9} />
    </span>
  );
}

/** Tier pill + what the bonus does, for buy sheets and item details. */
export function PerkLine({ id, kind, perk, className = '' }: { id?: string; kind?: PerkSource['kind']; perk?: Perk; className?: string }) {
  const found = perk && kind ? { kind, perk } : id ? perkOfId(id) : undefined;
  if (!found) return null;
  const p = found.perk;
  const s = STATS[p.stat];
  const t = TIER_META[p.tier];
  return (
    <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left ${className}`} style={{ background: `${t.hex}14`, boxShadow: `inset 0 0 0 1px ${t.hex}40` }}>
      <span className="px-label shrink-0 text-[9px] leading-none" style={{ color: t.hex }}>
        {tierLabel(p.tier)}
      </span>
      <span className="min-w-0 flex-1 text-[12px] leading-snug text-slate-200">{perkWhy(found.kind, p)}</span>
      {p.pct > 0 && <Icon name={s.icon} size={16} style={{ color: s.color }} />}
    </div>
  );
}
