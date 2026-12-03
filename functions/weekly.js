/**
 * Weekly friends competition (master plan task 7, 2026-12-03).
 *
 * Score = valid completed quests this week, as counted by the server in claims.js (one per quest
 * record the server accepted; duplicates, limits and refused claims never count). The score lives in
 * weekly/{week}/players/{uid} = { n, at }, which only the server writes and only you and your friends
 * can read. `at` is when you reached your score, so on a tie whoever got there first is ahead.
 *
 * Time zones: a week is the ISO week of the quest's own day in the user's time zone. It locks on
 * Monday 12:00 UTC: by then Sunday is over everywhere (UTC-12 is the last place), and Monday-morning
 * claims for "yesterday" from Europe still arrive in time. Claims that arrive after the lock still
 * give XP, they just don't change the finished week.
 *
 * Right after the lock a scheduled job ranks every player's own friend circle (you + your friends who
 * played) and freezes it in results/{uid}/weeks/{week}. Removing a friend after the lock can't change
 * a result. Prizes need a real circle: at least MIN_CIRCLE players with MIN_FRIEND_QUESTS quests each,
 * and MIN_WINNER_QUESTS of your own, so a circle of fake or empty accounts wins nothing.
 */
const LOCK_HOURS = 12;
const MIN_CIRCLE = 3;
const MIN_FRIEND_QUESTS = 3;
const MIN_WINNER_QUESTS = 5;
const PRIZES = { 1: { xp: 100, boost: 'xp' }, 2: { xp: 50 }, 3: { xp: 25 } };

/** Monday 00:00 UTC that starts an ISO week ("2026-W49"). */
function weekStartMs(week) {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!m) return NaN;
  const y = Number(m[1]);
  const w = Number(m[2]);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const mon1 = Date.UTC(y, 0, 4) - ((jan4.getUTCDay() + 6) % 7) * 86400000;
  return mon1 + (w - 1) * 7 * 86400000;
}

/** When a week's scores freeze: the Monday after it, 12:00 UTC. */
function lockMs(week) {
  return weekStartMs(week) + 7 * 86400000 + LOCK_HOURS * 3600000;
}

/**
 * Ranks one circle. players: [{ uid, n, at }] (at = ms you reached n). Highest n first, earlier
 * `at` first on a tie, then uid so the order never wobbles. Players with 0 quests aren't ranked.
 */
function rankCircle(players) {
  return players
    .filter((p) => p && typeof p.uid === 'string' && Number(p.n) > 0)
    .map((p) => ({ uid: p.uid, n: Math.floor(Number(p.n)), at: Number(p.at) || 0 }))
    .sort((a, b) => b.n - a.n || a.at - b.at || (a.uid < b.uid ? -1 : 1));
}

/** Your frozen result in your circle: place, whether a prize is earned, and the top 3. Pure. */
function circleResult(uid, players) {
  const ranked = rankCircle(players);
  const i = ranked.findIndex((p) => p.uid === uid);
  const real = ranked.filter((p) => p.n >= MIN_FRIEND_QUESTS).length;
  const place = i >= 0 ? i + 1 : 0;
  const mine = i >= 0 ? ranked[i].n : 0;
  const eligible = place >= 1 && place <= 3 && real >= MIN_CIRCLE && mine >= MIN_WINNER_QUESTS;
  return {
    place,
    n: mine,
    of: ranked.length,
    prize: eligible ? PRIZES[place] : null,
    top: ranked.slice(0, 3).map((p) => ({ uid: p.uid, n: p.n })),
  };
}

/** Adds one valid quest to the week's score inside the claim transaction (only before the lock). */
function bumpWeekly(tx, db, uid, week, nowMs, prev, serverTime) {
  if (nowMs >= lockMs(week)) return null;
  const n = (Number(prev && prev.n) || 0) + 1;
  tx.set(db.doc(`weekly/${week}/players/${uid}`), { n, at: nowMs, t: serverTime });
  return n;
}

/** The week that locked most recently before `nowMs`. */
function lastLockedWeek(nowMs, isoWeek) {
  const d = new Date(nowMs - LOCK_HOURS * 3600000 - 7 * 86400000);
  const day = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  return isoWeek(day);
}

/** Scheduled job: freezes everyone's result for a finished week. Safe to run twice (same output). */
async function freezeWeek(db, week, serverTime) {
  const snap = await db.collection(`weekly/${week}/players`).get();
  const scores = new Map();
  snap.forEach((d) => scores.set(d.id, { uid: d.id, n: Number(d.get('n')) || 0, at: Number(d.get('at')) || 0 }));
  let written = 0;
  for (const uid of scores.keys()) {
    const ref = db.doc(`results/${uid}/weeks/${week}`);
    const old = await ref.get();
    if (old.exists) continue; // frozen once, never recomputed
    const friends = await db.collection(`friends/${uid}/list`).get();
    const circle = [scores.get(uid)];
    friends.forEach((f) => scores.has(f.id) && circle.push(scores.get(f.id)));
    const r = circleResult(uid, circle);
    await ref.set({ ...r, week, at: serverTime });
    written++;
  }
  return { week, players: scores.size, written };
}

module.exports = { weekStartMs, lockMs, rankCircle, circleResult, bumpWeekly, lastLockedWeek, freezeWeek, PRIZES, MIN_CIRCLE, MIN_FRIEND_QUESTS, MIN_WINNER_QUESTS };
