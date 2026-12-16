import { useApp } from '../store/AppContext';
import { todayKey } from '../lib/date';
import { CARD_COINS, CURIOS, CURIO_COINS, cardFor, cardReadToday, curioCounts, type Curio } from '../lib/curios';
import { TOPIC_LABEL } from '../data/knowledge';
import { L, Lf } from '../lib/lang';
import { Modal } from './Modal';
import { Icon } from './Icon';
import { Coin } from './Coin';

/**
 * Free content (2026-12-01): today's knowledge card and your curio collection.
 * Both reward you a little (coins) and count toward free furniture (world/catalog.ts milestones).
 */

/* ---------------------------------------------------------------- knowledge card */

function Progress({ have, need, label }: { have: number; need: number; label: string }) {
  if (have >= need) return <p className="text-[11px] text-emerald-300">{Lf(`${label} unlocked: claim it free in World.`, `${label} atrakinta: atsiimk nemokamai Pasaulyje.`, '{0} unlocked: claim it free in World.', [label])}</p>;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full bg-amber-400" style={{ width: `${Math.round((have / need) * 100)}%` }} />
      </div>
      <p className="text-[11px] text-slate-400 shrink-0 tabular-nums">
        {have}/{need} · {label}
      </p>
    </div>
  );
}

export function KnowledgeBody() {
  const { state, stats, dispatch } = useApp();
  const day = todayKey();
  const card = cardFor(day);
  const read = cardReadToday(state, day);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-8 h-8 rounded-lg bg-sky-400/15 text-sky-200 flex items-center justify-center">
          <Icon name={card.icon} size={16} />
        </span>
        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-200">{TOPIC_LABEL[card.topic]}</span>
      </div>
      <p className="text-[15px] leading-relaxed text-white">{card.fact}</p>
      <p className="text-[13px] leading-relaxed text-slate-300">
        <b className="text-slate-200">{L('Why it matters: ', 'Kodėl svarbu: ')}</b>
        {card.why}
      </p>
      {read ? (
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-emerald-300">
          <Icon name="✓" size={15} strokeWidth={3} /> {L('Read today. A new card tomorrow.', 'Šiandien perskaityta. Nauja kortelė rytoj.')}
        </p>
      ) : (
        <button onClick={() => dispatch({ type: 'READ_KNOWLEDGE' })} className="w-full rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold py-2.5 flex items-center justify-center gap-1.5">
          {L('Got it', 'Supratau')} · +{CARD_COINS} <Coin size={12} />
        </button>
      )}
      <Progress have={stats.cardsRead} need={10} label={L('Periodic table print', 'Periodinės lentelės plakatas')} />
    </div>
  );
}

/** Today: one small card, folded to a single line once read. */
export function KnowledgeTodayCard() {
  const { state } = useApp();
  const read = cardReadToday(state);
  const card = cardFor(todayKey());
  if (read)
    return (
      <details className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 group">
        <summary className="flex items-center gap-2 cursor-pointer list-none text-[13px] text-slate-300">
          <Icon name="💡" size={15} className="text-sky-300" />
          <span className="flex-1 min-w-0 truncate">{L('Today’s card', 'Šiandienos kortelė')}: {card.fact}</span>
          <Icon name="✓" size={14} className="text-emerald-300" />
        </summary>
        <div className="mt-3">
          <KnowledgeBody />
        </div>
      </details>
    );
  return (
    <section className="rounded-2xl border border-sky-400/20 bg-sky-500/[0.05] p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">{L('Today’s card', 'Šiandienos kortelė')}</p>
      <KnowledgeBody />
    </section>
  );
}

export function KnowledgeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={L('At your desk', 'Prie stalo')}>
      <KnowledgeBody />
    </Modal>
  );
}

/* ---------------------------------------------------------------- curios */

const SHAPES: Record<string, string[]> = {
  round: ['..aaaa..', '.abbbba.', 'abbhbbba', 'abhhbbba', 'abbbbbba', 'abbbbbba', '.abbbba.', '..aaaa..'],
  long: ['......aa', '.....abh', '....abha', '...abba.', '..abba..', '.abba...', 'abba....', 'aa......'],
  rough: ['...aa...', '..abba..', '.abhhba.', 'abhbbbba', 'abbbbbba', '.abbbba.', '..abba..', '...aa...'],
};
const SHAPE_OF: Record<string, keyof typeof SHAPES> = { feather: 'long', key: 'long', bottle: 'long', meteorite: 'rough', crystal: 'rough', stamp: 'rough' };

/** A tiny pixel sprite for a curio (8×8). */
export function CurioSprite({ curio, size = 24, dim = false }: { curio: Curio; size?: number; dim?: boolean }) {
  const map = SHAPES[SHAPE_OF[curio.id] ?? 'round'];
  const col = { a: '#1b1b22', b: curio.c, h: curio.hi } as Record<string, string>;
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true" style={dim ? { opacity: 0.25, filter: 'grayscale(1)' } : undefined}>
      {map.flatMap((row, y) => Array.from(row).map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={col[ch]} />)))}
    </svg>
  );
}

export function CurioSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, stats } = useApp();
  const counts = curioCounts(state);
  const kinds = CURIOS.filter((c) => counts[c.id]).length;
  return (
    <Modal open={open} onClose={onClose} title={L('Curios', 'Radiniai')}>
      <div className="space-y-4">
        <p className="text-[13px] text-slate-300 leading-relaxed">
          {Lf(`Something small is hidden on your floor every day. Walk up to it to pick it up (+${CURIO_COINS} coins). ${kinds}/${CURIOS.length} kinds found.`, `Kasdien ant grindų paslėptas mažas daiktas. Prieik prie jo ir pasiimk (+${CURIO_COINS} monetų). Rasta rūšių: ${kinds}/${CURIOS.length}.`, 'Something small is hidden on your floor every day. Walk up to it to pick it up (+{0} coins). {1}/{2} kinds found.', [CURIO_COINS, kinds, CURIOS.length])}
        </p>
        <ul className="grid grid-cols-3 min-[400px]:grid-cols-4 gap-2">
          {CURIOS.map((c) => {
            const n = counts[c.id] ?? 0;
            return (
              <li key={c.id} className="rounded-xl bg-black/20 border border-white/[0.06] p-2 flex flex-col items-center text-center" title={n ? c.line : undefined}>
                <CurioSprite curio={c} size={32} dim={!n} />
                <span className={`mt-1 text-[11px] leading-tight ${n ? 'text-slate-200' : 'text-slate-500'}`}>{n ? c.name : '???'}</span>
                {n > 1 && <span className="text-[10px] text-slate-400 tabular-nums">×{n}</span>}
              </li>
            );
          })}
        </ul>
        <div className="space-y-2">
          <Progress have={stats.curiosFound} need={7} label={L('Curio cabinet', 'Radinių spintelė')} />
          <Progress have={stats.curiosFound} need={30} label={L('Star chart (rare)', 'Žvaigždėlapis (retas)')} />
          <Progress have={stats.lessonsLearned} need={10} label={L('Explorer’s globe', 'Tyrinėtojo gaublys')} />
        </div>
      </div>
    </Modal>
  );
}
