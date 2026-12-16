import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../store/AppContext';
import { refreshWeeklyNow, useFriends, weekXp, type FriendProfile } from '../../lib/friends';
import { L, Lf } from '../../lib/lang';
import { nowDate } from '../../lib/clock';
import { todayKey, weekKey as weekKeyOf } from '../../lib/date';
import { parseLook } from '../../data/avatar';
import { WEEKLY_PRIZES, countdown, localWeekEnd, lockMs, prizesOf, rankMoves, rankRows, winsOf, type WeeklyResult } from '../../lib/weekly';
import type { Character } from '../../lib/types';
import { Avatar } from '../Avatar';
import { Icon } from '../Icon';
import { Confetti } from '../Confetti';

/**
 * Weekly friends competition (master plan task 7): a podium for the top 3, your own row easy to
 * spot, places moved since yesterday, a countdown, and last week's result with its prize.
 * The score is valid quests the server counted (it can't be typed in on a phone).
 */

type Row = { uid: string; name: string; look?: string; isMe: boolean; n: number; at: number; level?: number };

const lookOf = (p: { look?: string } | undefined): Character => parseLook(p?.look);

function useMoves(week: string, order: string[]): Record<string, number> {
  // Places moved since the last time you looked on an earlier day.
  const key = `squzo-board-moves-${week}`;
  return useMemo(() => {
    let saved: { day: string; prev: string[]; last: string[] } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
      saved = null;
    }
    const today = todayKey();
    const prev = saved ? (saved.day === today ? saved.prev : saved.last) : order;
    try {
      localStorage.setItem(key, JSON.stringify({ day: today, prev, last: order }));
    } catch {
      // private mode: no arrows, nothing else breaks
    }
    return rankMoves(prev, order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, order.join(',')]);
}

function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => nowDate());
  useEffect(() => {
    const t = setInterval(() => setNow(nowDate()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const placeName = (n: number) => (n === 1 ? L('1st', '1-a') : n === 2 ? L('2nd', '2-a') : n === 3 ? L('3rd', '3-a') : Lf(`${n}th`, `${n}-a`, '{0}th', [n]));
const quests = (n: number) => L(n === 1 ? '1 quest' : `${n} quests`, `${n} užd.`);

export function WeeklyBoard({ me, friends, onVisit, onOptions }: { me: FriendProfile; friends: FriendProfile[]; onVisit: (p: FriendProfile, isMe: boolean) => void; onOptions: (p: FriendProfile) => void }) {
  const f = useFriends();
  const { state, dispatch } = useApp();
  const now = useNow();
  const w = f.weekly;
  const live = !!w?.live;
  const lastChampion = w?.results[0]?.top[0]?.uid;
  const wins = winsOf(state);

  const rows: Row[] = useMemo(() => {
    const all = [
      { ...me, isMe: true, xp: weekXp(state) },
      ...friends.map((p) => ({ ...p, isMe: false, xp: p.weekXp ?? 0 })),
    ];
    // Until the server check is deployed there are no counted quests yet: rank by weekly XP as before.
    const out = all.map((p) => ({ uid: p.uid, name: p.name, look: p.look, isMe: p.isMe, level: p.level, n: live ? (w?.scores[p.uid]?.n ?? 0) : p.xp, at: live ? (w?.scores[p.uid]?.at ?? 0) : 0 }));
    return rankRows(out);
  }, [me, friends, state, live, w]);
  const moves = useMoves(w?.week ?? 'x', rows.map((r) => r.uid));
  const myIndex = rows.findIndex((r) => r.isMe);
  const mine = rows[myIndex];
  const ahead = myIndex > 0 ? rows[myIndex - 1] : null;
  const podium = rows.filter((r) => r.n > 0).slice(0, 3);
  const end = localWeekEnd(now);
  const lock = new Date(lockMs(w?.week ?? weekKeyOf(now)));
  const resultsAt = Number.isNaN(lock.getTime()) ? '14:00' : lock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const unit = (n: number) => (live ? quests(n) : `${n} XP`);
  const lookFor = (r: Row) => (r.isMe ? state.character : lookOf(r));

  return (
    <section className="weekly-board rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
      <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-1">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white flex items-center gap-1.5">
            <Icon name="🏆" size="1.1em" className="text-yellow-300" />
            {L('Weekly challenge', 'Savaitės iššūkis')}
            {wins > 0 && (
              <span className="weekly-crown ml-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold" title={L('Weeks you won', 'Laimėtos savaitės')}>
                <Icon name="👑" size={11} />×{wins}
              </span>
            )}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {live ? L('Most quests done this week wins', 'Laimi atlikęs daugiausia užduočių per savaitę') : L('Weekly XP (quest counts appear once the server check is on)', 'Savaitės XP (užduočių skaičius atsiras įjungus serverio patikrą)')}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="weekly-timer flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tabular-nums" aria-label={L('Time left this week', 'Liko laiko šią savaitę')}>
            <Icon name="⏳" size={11} />
            {countdown(end.getTime() - now.getTime())}
          </span>
          <button onClick={() => void refreshWeeklyNow()} aria-label={L('Refresh', 'Atnaujinti')} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/10">
            <Icon name="🔄" size={15} className={f.status === 'loading' ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {w && <LastWeek result={w.results[0]} week={w.week} paid={prizesOf(state)} onClaim={(r) => dispatch({ type: 'CLAIM_WEEKLY_PRIZE', week: r.week, place: r.place })} />}

      {podium.length >= 2 && (
        <div className="weekly-podium grid grid-cols-3 items-end gap-2 px-3 pt-3" aria-label={L('Top 3', 'Trejetukas')}>
          {[podium[1], podium[0], podium[2]].map((r, i) => {
            const place = i === 1 ? 1 : i === 0 ? 2 : 3;
            if (!r) return <div key={`empty-${i}`} />;
            return (
              <div key={r.uid} className={`flex flex-col items-center min-w-0 podium-${place}`}>
                <div className="relative">
                  {place === 1 && <Icon name="👑" size={20} className="podium-crown absolute -top-4 left-1/2 -translate-x-1/2 text-yellow-300" />}
                  <span className={`block rounded-full overflow-hidden bg-raised podium-ring ${r.isMe ? 'is-me' : ''}`}>
                    <Avatar look={lookFor(r)} size={place === 1 ? 64 : 50} />
                  </span>
                </div>
                <span className="mt-1 max-w-full truncate text-[12px] font-bold text-white">{r.isMe ? L('You', 'Tu') : r.name.split(' ')[0]}</span>
                <span className="text-[11px] text-slate-400 tabular-nums">{unit(r.n)}</span>
                <div className={`podium-step mt-1.5 w-full rounded-t-xl flex items-start justify-center pt-1 font-display font-extrabold ${place === 1 ? 'h-16 text-2xl' : place === 2 ? 'h-11 text-xl' : 'h-8 text-lg'}`}>
                  {place}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {mine && rows.length > 1 && (
        <p className="weekly-you mx-3 mt-3 rounded-xl px-3 py-2 text-[12px] font-semibold">
          {myIndex === 0 && mine.n > 0
            ? L(`You're in 1st place. Keep it up!`, 'Tu pirmas! Taip ir toliau!')
            : ahead && mine.n < ahead.n
              ? live
                ? Lf(`You're #${myIndex + 1}. ${ahead.n - mine.n + 1} more quests to pass ${ahead.name.split(' ')[0]}.`, `Tu #${myIndex + 1}. Dar ${ahead.n - mine.n + 1} užd. ir aplenksi ${ahead.name.split(' ')[0]}.`, "You're #{0}. {1} more {1|quest|quests} to pass {2}.", [myIndex + 1, ahead.n - mine.n + 1, ahead.name.split(' ')[0]])
                : Lf(`You're #${myIndex + 1}. ${ahead.n - mine.n + 1} more XP to pass ${ahead.name.split(' ')[0]}.`, `Tu #${myIndex + 1}. Dar ${ahead.n - mine.n + 1} XP ir aplenksi ${ahead.name.split(' ')[0]}.`, "You're #{0}. {1} more XP to pass {2}.", [myIndex + 1, ahead.n - mine.n + 1, ahead.name.split(' ')[0]])
              : Lf(`You're #${myIndex + 1}. Finish a quest to climb.`, `Tu #${myIndex + 1}. Atlik užduotį ir kilk aukštyn.`, 'You\'re #{0}. Finish a quest to climb.', [myIndex + 1])}
        </p>
      )}

      <ol className="px-2 py-2 rows-stagger">
        {rows.map((r, i) => {
          const mv = moves[r.uid] ?? 0;
          const p = r.isMe ? me : friends.find((x) => x.uid === r.uid);
          return (
            <li key={r.uid} className={`flex items-center gap-3 rounded-xl px-2 py-2 ${r.isMe ? 'weekly-me' : ''}`}>
              <span className={`w-6 text-center font-display font-extrabold tabular-nums ${r.n > 0 && i === 0 ? 'text-yellow-300' : r.n > 0 && i === 1 ? 'text-slate-300' : r.n > 0 && i === 2 ? 'text-orange-300' : 'text-slate-500'}`}>{i + 1}</span>
              <button onClick={() => p && onVisit(p, r.isMe)} aria-label={r.isMe ? L('Your showcase', 'Tavo vitrina') : Lf(`Visit ${r.name}`, `Aplankyti: ${r.name}`, 'Visit {0}', [r.name])} className="sc-visit flex-1 min-w-0 flex items-center gap-3 text-left">
                <span className="w-10 h-10 rounded-full overflow-hidden bg-raised shrink-0">
                  <Avatar look={lookFor(r)} size={40} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1 text-sm font-bold text-white min-w-0">
                    <span className="truncate">{r.isMe ? Lf(`${r.name} (you)`, `${r.name} (tu)`, '{0} (you)', [r.name]) : r.name}</span>
                    {lastChampion === r.uid && <Icon name="👑" size={13} className="shrink-0 text-yellow-300" aria-label={L("Last week's winner", 'Praėjusios savaitės nugalėtojas')} />}
                  </span>
                  <span className="block text-xs text-slate-400">
                    {r.level ? `LV ${r.level}` : ''}
                    {mv !== 0 && (
                      <span className={`ml-1.5 font-semibold ${mv > 0 ? 'text-emerald-400' : 'text-rose-400'}`} aria-label={mv > 0 ? Lf(`Up ${mv}`, `Pakilo ${mv}`, 'Up {0}', [mv]) : Lf(`Down ${-mv}`, `Nukrito ${-mv}`, 'Down {0}', [-mv])}>
                        {mv > 0 ? '▲' : '▼'}
                        {Math.abs(mv)}
                      </span>
                    )}
                  </span>
                </span>
              </button>
              <span className="font-display font-bold text-white tabular-nums text-right">
                {r.n > 0 ? r.n : '–'}
                <span className="block text-[10px] font-semibold text-slate-500 leading-none">{live ? L('quests', 'užd.') : 'XP'}</span>
              </span>
              {!r.isMe && p && (
                <button onClick={() => onOptions(p)} aria-label={Lf(`Options for ${r.name}`, `Parinktys: ${r.name}`, 'Options for {0}', [r.name])} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-300">
                  <Icon name="⋮" size={15} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {friends.length === 0 ? (
        <p className="px-4 pb-4 -mt-1 text-xs text-slate-400">{L('Add a friend with their code, or tap Invite and send them your link.', 'Pridėk draugą pagal kodą arba paspausk Pakviesti ir nusiųsk nuorodą.')}</p>
      ) : (
        <p className="px-4 pb-3 -mt-1 text-[11px] text-slate-500">
          {Lf(`Prizes: 1st ${WEEKLY_PRIZES[1].xp} XP + 2× XP boost, 2nd ${WEEKLY_PRIZES[2].xp} XP, 3rd ${WEEKLY_PRIZES[3].xp} XP. Needs 3 players with 3+ quests. Results on Monday at ${resultsAt}.`, `Prizai: 1-a vieta ${WEEKLY_PRIZES[1].xp} XP + 2× XP, 2-a ${WEEKLY_PRIZES[2].xp} XP, 3-ia ${WEEKLY_PRIZES[3].xp} XP. Reikia 3 žaidėjų su 3+ užd. Rezultatai pirmadienį ${resultsAt}.`, 'Prizes: 1st {0} XP + 2× XP boost, 2nd {1} XP, 3rd {2} XP. Needs 3 players with 3+ quests. Results on Monday at {3}.', [WEEKLY_PRIZES[1].xp, WEEKLY_PRIZES[2].xp, WEEKLY_PRIZES[3].xp, resultsAt])}
        </p>
      )}
      {w && w.results.length > 0 && <History results={w.results} paid={prizesOf(state)} />}
    </section>
  );
}

function LastWeek({ result, week, paid, onClaim }: { result?: WeeklyResult; week: string; paid: Record<string, number>; onClaim: (r: WeeklyResult) => void }) {
  const key = result ? `squzo-weekly-closed-${result.week}` : '';
  const [closed, setClosed] = useState(() => {
    try {
      return !!key && localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const [party, setParty] = useState(false);
  if (!result || result.week >= week || result.place === 0) return null;
  const collected = result.week in paid;
  if (closed && (collected || !result.prize)) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(key, '1');
    } catch {
      // fine
    }
  };
  const won = result.place === 1;
  return (
    <div className={`weekly-result relative mx-3 mt-3 overflow-hidden rounded-2xl p-3.5 ${won ? 'is-win' : ''}`} role="status">
      {party && <Confetti count={36} />}
      <div className="flex items-center gap-3">
        <span className="weekly-medal shrink-0 w-11 h-11 rounded-full flex items-center justify-center font-display text-xl font-extrabold">
          {result.place <= 3 ? <Icon name={won ? '👑' : '🏅'} size={22} /> : result.place}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-bold text-white leading-tight">
            {won ? L('You won last week!', 'Laimėjai praėjusią savaitę!') : Lf(`Last week you came ${placeName(result.place)}`, `Praėjusią savaitę buvai ${placeName(result.place)}`, 'Last week you came {0}', [placeName(result.place)])}
          </p>
          <p className="text-[12px] text-slate-400 mt-0.5">
            {Lf(`${quests(result.n)} · ${result.of} players`, `${quests(result.n)} · ${result.of} žaid.`, '{0} · {1} players', [quests(result.n), result.of])}
            {!result.prize && result.place <= 3 && L(' · no prize: needs 3 players with 3+ quests and 5 of yours', ' · be prizo: reikia 3 žaidėjų su 3+ užd. ir 5 tavo')}
          </p>
        </div>
        {(collected || !result.prize) && (
          <button onClick={close} aria-label={L('Close', 'Uždaryti')} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-white/10">
            <Icon name="✕" size={15} />
          </button>
        )}
      </div>
      {result.prize && !collected && (
        <button
          onClick={() => {
            onClaim(result);
            setParty(true);
            try {
              navigator.vibrate?.([12, 40, 20]);
            } catch {
              // optional
            }
          }}
          className="mt-3 w-full rounded-xl bg-amber-500 text-[#fff] font-bold text-sm py-2.5"
        >
          {result.prize.boost ? Lf(`Collect ${result.prize.xp} XP + 2× XP boost`, `Atsiimti ${result.prize.xp} XP + 2× XP`, 'Collect {0} XP + 2× XP boost', [result.prize.xp]) : Lf(`Collect ${result.prize.xp} XP`, `Atsiimti ${result.prize.xp} XP`, 'Collect {0} XP', [result.prize.xp])}
        </button>
      )}
      {result.prize && collected && <p className="mt-2 text-[12px] font-semibold text-emerald-400">{L('Prize collected ✓', 'Prizas atsiimtas ✓')}</p>}
    </div>
  );
}

function History({ results, paid }: { results: WeeklyResult[]; paid: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-white/10">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center justify-between px-4 py-3 text-[12px] font-semibold text-slate-300">
        {L('Past weeks', 'Ankstesnės savaitės')}
        <Icon name="›" size={14} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <ul className="px-4 pb-3 space-y-1.5">
          {results.map((r) => (
            <li key={r.week} className="flex items-center gap-2 text-[12px]">
              <span className="w-16 text-slate-500 tabular-nums">{r.week.replace(/^\d{4}-/, '')}</span>
              <span className="flex-1 text-white font-semibold">
                {r.place > 0 ? Lf(`${placeName(r.place)} of ${r.of}`, `${placeName(r.place)} iš ${r.of}`, '{0} of {1}', [placeName(r.place), r.of]) : L('Not ranked', 'Be vietos')}
                {r.place === 1 && <Icon name="👑" size={12} className="icon-inline ml-1 text-yellow-300" />}
              </span>
              <span className="text-slate-400 tabular-nums">{quests(r.n)}</span>
              {r.week in paid && <span className="text-emerald-400">✓</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
