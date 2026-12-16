import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { friendsConfigured } from '../lib/firebase';
import { googleProfile } from '../lib/google';
import {
  activeDays,
  duoStreak,
  DEFAULT_SHARING,
  acceptRequest,
  addFriendByCode,
  cheer,
  connectFriends,
  declineRequest,
  disconnectFriends,
  hasCheered,
  inviteLink,
  removeFriend,
  blockUser,
  reportPlayer,
  useFriends,
  type ActivityItem,
  type FriendProfile,
} from '../lib/friends';
import { parseLook } from '../data/avatar';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { GoogleButton } from '../components/GoogleConnect';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { ShowcaseEditor, VisitShowcase } from '../components/ShowcaseView';
import { WeeklyBoard } from '../components/friends/WeeklyBoard';
import type { Character, Sharing } from '../lib/types';
import { L, Lp, Lf } from '../lib/lang';

function lookOf(p: { look?: string } | undefined): Character {
  return parseLook(p?.look);
}

export function timeAgo(at: number): string {
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 1) return L('now', 'dabar');
  if (m < 60) return Lf(`${m}m`, `${m} min.`, '{0}m', [m]);
  const h = Math.round(m / 60);
  if (h < 24) return Lf(`${h}h`, `${h} val.`, '{0}h', [h]);
  return Lf(`${Math.round(h / 24)}d`, `${Math.round(h / 24)} d.`, '{0}d', [Math.round(h / 24)]);
}

/** Friends: your code, requests, this week's leaderboard and what your friends got done. */
export function FriendsView() {
  const f = useFriends();
  if (!friendsConfigured()) return <Pitch soon />;
  if (f.status === 'off' || f.status === 'signed-out' || (f.status === 'error' && !f.me)) return <Pitch error={f.error} />;
  if (!f.me) return <p className="text-center text-sm text-slate-400 py-10">{L('Loading friends…', 'Įkeliami draugai…')}</p>;
  return <Connected />;
}

function Pitch({ soon, error }: { soon?: boolean; error?: string }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function go() {
    if (!auth) return;
    setBusy(true);
    setErr(null);
    try {
      await connectFriends(auth.account.id, auth.account.google?.email);
      if (!auth.account.google) {
        const p = await googleProfile();
        auth.update({ google: { ...p, auto: true } });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : L('Something went wrong.', 'Kažkas nepavyko.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-center">
      <div className="flex justify-center -space-x-3">
        {['#22d3ee', '#a78bfa', '#fb7185'].map((c, i) => (
          <span key={c} className="w-14 h-14 rounded-full border-4 border-canvas flex items-center justify-center text-[#fff] friends-bob" style={{ background: c, animationDelay: `${i * 0.2}s` }}>
            <Icon name={['🏃', '🔥', '🏆'][i]} size={22} />
          </span>
        ))}
      </div>
      <p className="font-display text-xl font-extrabold text-white mt-4">{L('Better with friends', 'Su draugais smagiau')}</p>
      <p className="text-sm text-slate-400 mt-1.5 max-w-xs mx-auto">
        {L('See when friends finish quests, run or keep their streak, race them on the weekly leaderboard and cheer each other on.', 'Matyk, kai draugai atlieka užduotis, bėga ar išlaiko seriją, lenktyniauk savaitės lentelėje ir palaikykite vieni kitus.')}
      </p>
      <p className="text-xs text-slate-500 mt-3">
        <Icon name="🔒" size="1.1em" className="icon-inline" />
        {L('Your money, plans, diary and notes are never shared.', 'Tavo pinigai, planai, dienoraštis ir užrašai niekada nebendrinami.')}
      </p>
      <div className="mt-5" data-friends-connect>
        {soon ? (
          <p className="rounded-xl bg-white/5 border border-white/10 py-3 text-sm font-semibold text-slate-300">{L('Coming soon', 'Jau greitai')}</p>
        ) : (
          <GoogleButton onClick={go} busy={busy} label={L('Connect with Google', 'Prisijungti su Google')} />
        )}
        {(err || error) && <p className="text-xs text-amber-300 mt-2">{err || error}</p>}
      </div>
    </div>
  );
}

function Connected() {
  const f = useFriends();
  const { state, dispatch } = useApp();
  const auth = useAuth();
  const me = f.me!;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState<FriendProfile | null>(null);
  const [reporting, setReporting] = useState<{ uid: string; name: string } | null>(null);
  // Visiting someone's showcase (2026-11-27), or your own.
  const [visit, setVisit] = useState<{ uid: string; name: string; look?: string } | 'me' | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const share: Sharing = { ...DEFAULT_SHARING, ...(state.sharing ?? {}) };
  const byUid = new Map(f.friends.map((p) => [p.uid, p]));

  async function add() {
    setBusy(true);
    setMsg(null);
    try {
      setMsg({ ok: true, text: await addFriendByCode(code) });
      setCode('');
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : L('Something went wrong.', 'Kažkas nepavyko.') });
    } finally {
      setBusy(false);
    }
  }

  async function invite() {
    const url = inviteLink(me.code);
    const text = `Join me on Squzo! My friend code is ${me.code}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Squzo', text, url });
        return;
      }
    } catch {
      // cancelled: fall back to copying
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMsg({ ok: true, text: url });
    }
  }

  const mine = activeDays(state);

  return (
    <div className="space-y-4">
      {/* Your code */}
      <div className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/[0.10] to-transparent p-4">
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">{L('Your friend code', 'Tavo draugo kodas')}</p>
            <p className="font-display text-2xl font-extrabold text-white tracking-wider mt-0.5">{me.code}</p>
          </div>
          <button onClick={invite} className="shrink-0 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold px-4 py-2.5 flex items-center gap-1.5">
            <Icon name="📤" size={16} />
            {copied ? 'Copied!' : 'Invite'}
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
          className="flex gap-2 mt-3"
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={L('Friend\'s code, e.g. TOM-4821', 'Draugo kodas, pvz. TOM-4821')}
            aria-label={L('Friend\'s code', 'Draugo kodas')}
            autoCapitalize="characters"
            maxLength={9}
            className="flex-1 min-w-0 rounded-xl bg-white/5 border border-white/10 px-3 h-11 text-[15px] text-white tracking-wide placeholder:text-slate-500 placeholder:tracking-normal focus:outline-none focus:border-amber-400/60"
          />
          <button type="submit" disabled={busy || code.trim().length < 7} className="shrink-0 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white text-sm font-bold px-4">
            {busy ? '…' : 'Add'}
          </button>
        </form>
        {msg && <p className={`text-xs mt-2 ${msg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{msg.text}</p>}
      </div>

      {/* Requests */}
      {f.requests.length > 0 && (
        <section className="rounded-2xl border border-sky-400/30 bg-sky-500/[0.06] p-2">
          <p className="px-2 pt-1.5 pb-1 text-xs font-bold uppercase tracking-wider text-sky-300">{L('Friend requests', 'Draugystės kvietimai')}</p>
          {f.requests.map((r) => (
            <div key={r.uid} className="flex items-center gap-3 px-2 py-2 animate-row-in">
              <span className="w-10 h-10 rounded-full bg-sky-500/20 text-sky-200 flex items-center justify-center font-display font-bold">{r.name.slice(0, 1).toUpperCase()}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-white truncate">{r.name}</span>
                <span className="block text-xs text-slate-400">{r.code}</span>
              </span>
              <button onClick={() => void acceptRequest(r.uid)} className="rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold px-3 py-2">
                {L('Accept', 'Priimti')}
              </button>
              <button onClick={() => void declineRequest(r.uid)} aria-label={`Decline ${r.name}`} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <Icon name="✕" size={15} />
              </button>
              <button onClick={() => void blockUser(r.uid)} aria-label={`Block ${r.name}`} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-300 hover:bg-white/10">
                <Icon name="🚫" size={14} />
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Duo streaks */}
      {f.friends.length > 0 && (
        <section className="rounded-2xl border border-orange-400/25 bg-orange-500/[0.05] p-2">
          <p className="px-2 pt-1.5 text-sm font-bold text-white">
            <Icon name="🔥" size="1.1em" className="icon-inline text-orange-300" fill="currentColor" />
            {L('Duo streaks', 'Bendros serijos')}
          </p>
          <p className="px-2 pb-1 text-xs text-slate-400">{L('Both finish one quest a day to keep your streak together.', 'Abu kasdien atlikite po užduotį, kad išlaikytumėte bendrą seriją.')}</p>
          <ul className="rows-stagger">
            {f.friends
              .map((p) => ({ p, duo: duoStreak(mine, p.active) }))
              .sort((x, y) => y.duo.days - x.duo.days)
              .map(({ p, duo }) => (
                <li key={p.uid} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <span className="w-9 h-9 rounded-full overflow-hidden bg-raised shrink-0">
                    <Avatar look={lookOf(p)} size={36} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-white truncate">{L('You', 'Tu')} + {p.name}</span>
                    <span className="block text-xs text-slate-400">
                      {p.active === undefined
                        ? `${p.name} needs to open the new Squzo once`
                        : duo.meToday && duo.themToday
                          ? L('Both done today ✓', 'Abu šiandien atlikote ✓')
                          : duo.meToday
                            ? `Waiting for ${p.name}. Send a cheer!`
                            : duo.themToday
                              ? `${p.name} did theirs. Your turn!`
                              : L('Nobody yet today', 'Šiandien dar niekas')}
                    </span>
                  </span>
                  <span className={`font-display font-bold tabular-nums ${duo.days > 0 ? 'text-orange-300' : 'text-slate-500'}`}>{duo.days}d</span>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* Weekly friends competition (task 7) */}
      <WeeklyBoard
        me={me}
        friends={f.friends}
        onVisit={(p, isMe) => setVisit(isMe ? 'me' : { uid: p.uid, name: p.name, look: p.look })}
        onOptions={(p) => setRemoving(p)}
      />

      {/* Everyone */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
        <div className="px-4 pt-4 pb-1">
          <p className="text-sm font-bold text-white">
            <Icon name="🌍" size="1.1em" className="icon-inline text-sky-300" />
            {L('Everyone this week', 'Visi šią savaitę')}
          </p>
          {f.rarity && f.rarity.players >= 2 && (
            <p className="text-xs text-slate-400 mt-0.5">
              {Lf(`${f.rarity.players} players on Squzo.`, `${f.rarity.players} ${Lp(f.rarity.players, ['player', 'players'], ['žaidėjas', 'žaidėjai', 'žaidėjų'])} Squzo.`, '{0} players on Squzo.', [f.rarity.players])}{' '}
              {f.rarity.players >= 20
                ? Lf(`Your rank: top ${Math.max(1, Math.round((f.rarity.atOrAbove / f.rarity.players) * 100))}% (real numbers).`, `Tavo vieta: geriausi ${Math.max(1, Math.round((f.rarity.atOrAbove / f.rarity.players) * 100))} % (tikri skaičiai).`, 'Your rank: top {0}% (real numbers).', [Math.max(1, Math.round((f.rarity.atOrAbove / f.rarity.players) * 100))])
                : Lf(`${f.rarity.atOrAbove} of them are at your rank or higher.`, `${f.rarity.atOrAbove} iš jų yra tavo vietoje arba aukščiau.`, '{0} of them are at your rank or higher.', [f.rarity.atOrAbove])}
            </p>
          )}
        </div>
        {!share.global && (
          <div className="px-4 py-2 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">{L('Join to race everyone. Only your first name, level and weekly XP are shown.', 'Prisijunk ir lenktyniauk su visais. Rodomas tik tavo vardas, lygis ir savaitės XP.')}</p>
            <button onClick={() => dispatch({ type: 'SET_SHARING', sharing: { global: true } })} className="shrink-0 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold px-3 py-2">
              {L('Join', 'Prisijungti')}
            </button>
          </div>
        )}
        <ol className="px-2 pb-2">
          {(f.global ?? []).slice(0, 50).map((p, i) => (
            <li key={p.uid} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${p.uid === me.uid ? 'bg-sky-500/[0.10]' : ''}`}>
              <span className={`w-6 text-center font-display font-extrabold tabular-nums ${i === 0 ? 'text-yellow-300' : i === 1 ? 'text-slate-300' : i === 2 ? 'text-orange-300' : 'text-slate-500'}`}>{i + 1}</span>
              <button
                onClick={() => setVisit(p.uid === me.uid ? 'me' : { uid: p.uid, name: p.name, look: p.look })}
                aria-label={p.uid === me.uid ? 'Your showcase' : `Visit ${p.name}`}
                className="sc-visit flex-1 min-w-0 flex items-center gap-3 text-left"
              >
                <span className="w-8 h-8 rounded-full overflow-hidden bg-raised shrink-0">
                  <Avatar look={lookOf(p)} size={32} />
                </span>
                <span className="flex-1 min-w-0 text-sm font-semibold text-white truncate">
                  {p.uid === me.uid ? `${p.name} (you)` : p.name}
                  <span className="text-xs text-slate-500 font-normal"> · LV {p.level}</span>
                </span>
              </button>
              <span className="font-display font-bold text-white tabular-nums text-sm">{p.weekXp} XP</span>
              {p.uid !== me.uid && (
                <button onClick={() => setReporting({ uid: p.uid, name: p.name })} aria-label={`Report ${p.name} for cheating`} className="w-7 h-7 -mr-1 rounded-lg flex items-center justify-center text-slate-600 hover:text-amber-300">
                  <Icon name="🏁" size={13} />
                </button>
              )}
            </li>
          ))}
        </ol>
        {share.global && (f.global ?? []).length === 0 && <p className="px-4 pb-4 text-xs text-slate-400">{L('You\'re on the board. It fills up as more people join.', 'Tu esi lentelėje. Ji pildysis, kai prisijungs daugiau žmonių.')}</p>}
      </section>

      {/* Feed */}
      {f.feed.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-white/[0.03]">
          <p className="px-4 pt-4 pb-1 text-sm font-bold text-white">{L('What friends did', 'Ką veikė draugai')}</p>
          <ul className="px-2 pb-2 rows-stagger">
            {f.feed.map((item) => (
              <FeedRow key={item.id} item={item} who={byUid.get(item.uid)} />
            ))}
          </ul>
        </section>
      )}

      {/* Cheers received */}
      {f.cheers.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm font-bold text-white mb-2">
            <Icon name="🙌" size="1.1em" className="icon-inline text-amber-300" />
            {L('Cheers for you', 'Palaikymas tau')}
          </p>
          <ul className="space-y-1.5">
            {f.cheers.slice(0, 6).map((c) => (
              <li key={c.id} className="text-sm text-slate-300">
                <b className="text-white">{c.fromName}</b> {L('cheered', 'palaikė')} “{c.text.replace(/^Finished “|”$/g, '')}” <span className="text-slate-500 text-xs">· {timeAgo(c.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Privacy */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.03]">
        <button onClick={() => setPrivacyOpen((o) => !o)} aria-expanded={privacyOpen} className="w-full flex items-center gap-2 p-4 text-left">
          <Icon name="🔒" size={16} className="text-emerald-300" />
          <span className="flex-1 text-sm font-bold text-white">{L('What friends can see', 'Ką mato draugai')}</span>
          <Icon name="›" size={18} className={`text-slate-500 transition-transform duration-300 ${privacyOpen ? 'rotate-90' : ''}`} />
        </button>
        <div className="reveal-rows" data-open={privacyOpen}>
          <div>
            <div className="px-4 pb-2 divide-y divide-white/[0.06]">
              {(
                [
                  ['quests', L('Finished quests and weekly XP', 'Atliktos užduotys ir savaitės XP')],
                  ['runs', 'Runs'],
                  ['streak', 'Streak'],
                  ['level', 'Level'],
                  ['badges', L('New badges', 'Nauji ženkleliai')],
                  ['global', L('Public leaderboard (first name, level, weekly XP)', 'Vieša lentelė (vardas, lygis, savaitės XP)')],
                ] as Array<[keyof Sharing, string]>
              ).map(([k, label]) => (
                <label key={k} className="flex items-center justify-between gap-3 py-2.5 text-sm text-slate-200">
                  {label}
                  <input type="checkbox" checked={!!share[k]} onChange={(e) => dispatch({ type: 'SET_SHARING', sharing: { [k]: e.target.checked } })} className="w-5 h-5 accent-amber-500" />
                </label>
              ))}
            </div>
            <p className="px-4 pb-3 text-xs text-slate-500">{L('Never shared: your money, savings, investments, crypto, week plan, diary and notes.', 'Niekada nebendrinama: tavo pinigai, santaupos, investicijos, kriptovaliutos, savaitės planas, dienoraštis ir užrašai.')}</p>
            {auth && (
              <button onClick={() => disconnectFriends(auth.account.id)} className="w-full border-t border-white/[0.06] py-3 text-xs font-semibold text-slate-500 hover:text-red-300">
                {L('Disconnect from friends', 'Atsijungti nuo draugų')}
              </button>
            )}
          </div>
        </div>
      </section>

      {visit === 'me' && <ShowcaseEditor onClose={() => setVisit(null)} />}
      {visit && visit !== 'me' && <VisitShowcase uid={visit.uid} name={visit.name} look={visit.look} onClose={() => setVisit(null)} />}

      <ConfirmDialog
        open={!!reporting}
        title={`Report ${reporting?.name}?`}
        message={L('If these numbers look fake, we\'ll hide this player on your phone right away and check the report. Fair play keeps the race fun.', 'Jei šie skaičiai atrodo netikri, iškart paslėpsime šį žaidėją tavo telefone ir patikrinsime pranešimą. Sąžiningas žaidimas palaiko lenktynių smagumą.')}
        confirmLabel={L('Report', 'Pranešti')}
        danger
        onCancel={() => setReporting(null)}
        onConfirm={() => {
          if (reporting) void reportPlayer(reporting.uid);
          setReporting(null);
        }}
      />

      <Modal open={!!removing} onClose={() => setRemoving(null)} title={removing?.name ?? ''}>
        <p className="text-sm text-slate-300 mb-4">
          <b className="text-white">{L('Remove', 'Pašalinti')}</b>{L(': you stop seeing each other\'s activity, and can add each other again with your codes.', ': nebematysite vienas kito veiklos, bet galėsite vėl pasidaryti draugais su kodais.')}
          <br />
          <b className="text-white">{L('Block', 'Užblokuoti')}</b>{L(': also stops them from sending you requests or cheers.', ': be to, jis nebegalės siųsti tau kvietimų ar palaikymo.')}
        </p>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => {
              if (removing) void removeFriend(removing.uid);
              setRemoving(null);
            }}
            className="rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold py-2.5"
          >
            {L('Remove friend', 'Pašalinti draugą')}
          </button>
          <button
            onClick={() => {
              if (removing) void blockUser(removing.uid);
              setRemoving(null);
            }}
            className="rounded-xl bg-red-500/15 border border-red-400/40 hover:bg-red-500/25 text-red-200 font-semibold py-2.5"
          >
            {L('Block', 'Užblokuoti')} {removing?.name}
          </button>
          <button onClick={() => setRemoving(null)} className="py-2 text-sm text-slate-400">
            {L('Cancel', 'Atšaukti')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export function FeedRow({ item, who, compact }: { item: ActivityItem; who?: FriendProfile; compact?: boolean }) {
  const [done, setDone] = useState(() => hasCheered(item.id));
  return (
    <li className="flex items-center gap-3 rounded-xl px-2 py-2">
      <span className="relative w-10 h-10 shrink-0">
        <span className="absolute inset-0 rounded-full overflow-hidden bg-raised">
          <Avatar look={lookOf(who)} size={40} />
        </span>
        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-raised border border-white/10 text-amber-300 flex items-center justify-center">
          <Icon name={item.icon} size={11} />
        </span>
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block text-sm text-slate-200 ${compact ? 'truncate' : ''}`}>
          <b className="text-white">{who?.name ?? 'Friend'}</b> {item.text.charAt(0).toLowerCase() + item.text.slice(1)}
        </span>
        <span className="block text-[11px] text-slate-500">{Lf(`${timeAgo(item.at)} ago`, `prieš ${timeAgo(item.at)}`, '{0} ago', [timeAgo(item.at)])}</span>
      </span>
      {!compact && (
        <button
          onClick={() => {
            setDone(true);
            void cheer(item);
          }}
          disabled={done}
          aria-label={done ? 'Cheered' : `Cheer ${who?.name ?? 'friend'}`}
          className={`shrink-0 h-9 px-3 rounded-full border text-sm font-bold transition ${done ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 cheer-pop' : 'border-white/10 text-slate-300 hover:border-amber-400/50 hover:text-white'}`}
        >
          👏{done ? '' : ' Cheer'}
        </button>
      )}
    </li>
  );
}
