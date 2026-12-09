/**
 * Server count for the Daily 5 quiz streak (2026-12-09).
 *
 * The app sends { day, tz, right } once a day, when that day's five questions are answered. The server
 * keeps its own list of finished quiz days in quiz/{uid} and works out the streak from it, so:
 * - a day can only be today or yesterday by the server's clock (no back-dating a month of days),
 * - one day counts once, however often it is sent,
 * - the streak and the best streak are the server's numbers, not the phone's.
 *
 * The rare streak rewards (30, 60, 100 days) need this count when you're signed in, and
 * firestore.rules only lets a showcase feature the rare quiz badges when quiz/{uid}.best is high
 * enough. Weekends never break the streak, the same rule the app uses.
 *
 * Nothing personal is sent: a day, a time zone and a number from 0 to 5.
 */
const { localDay } = require('./claims');

/** Finished days kept per player (a streak can't be counted past this, far beyond the 100-day badge). */
const KEEP = 400;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function dayStartMs(day, tz) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) + tz * 60000;
}

function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

const weekend = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 || w === 6;
};

/** Days in a row ending at `end` (finished days in `fin`); a missed Saturday or Sunday doesn't break it. */
function streakAt(fin, end) {
  const set = new Set(fin);
  let n = set.has(end) ? 1 : 0;
  for (let i = 1; i <= KEEP + 200; i++) {
    const d = addDays(end, -i);
    if (set.has(d)) n++;
    else if (!weekend(d)) break;
  }
  return n;
}

/** Checks the input. Returns { ok: true, claim } or { ok: false, reason }. Pure, so it is unit-tested. */
function validateQuizDay(input, nowMs) {
  const data = input && typeof input === 'object' ? input : {};
  const { day, tz, right } = data;
  if (typeof day !== 'string' || !DAY_RE.test(day)) return { ok: false, reason: 'bad-day' };
  if (!Number.isInteger(tz) || tz < -840 || tz > 840) return { ok: false, reason: 'bad-tz' };
  if (!Number.isInteger(right) || right < 0 || right > 5) return { ok: false, reason: 'bad-right' };
  const today = localDay(nowMs, tz);
  if (day > today) return { ok: false, reason: 'future' };
  if (day < today && day !== localDay(dayStartMs(today, tz) - 12 * 3600000, tz)) return { ok: false, reason: 'too-old' };
  return { ok: true, claim: { day, perfect: right === 5 } };
}

/** Pure: the record after adding a day. Same day again = unchanged (duplicate). */
function addQuizDay(rec, claim) {
  const fin = Array.isArray(rec && rec.fin) ? rec.fin.filter((d) => typeof d === 'string' && DAY_RE.test(d)) : [];
  const best = Number(rec && rec.best) || 0;
  const perfect = Number(rec && rec.perfect) || 0;
  const total = Number(rec && rec.total) || 0;
  if (fin.includes(claim.day)) {
    const last = fin.length ? fin[fin.length - 1] : claim.day;
    return { duplicate: true, fin, streak: streakAt(fin, last), best, perfect, total };
  }
  const next = [...fin, claim.day].sort().slice(-KEEP);
  const last = next[next.length - 1];
  const streak = streakAt(next, last);
  return { duplicate: false, fin: next, streak, best: Math.max(best, streak), perfect: perfect + (claim.perfect ? 1 : 0), total: total + 1 };
}

/** Applies a valid claim in a transaction and returns the server's streak numbers. */
async function applyQuizDay(db, uid, claim, serverTime) {
  const ref = db.doc(`quiz/${uid}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const r = addQuizDay(snap.exists ? snap.data() : null, claim);
    if (!r.duplicate) tx.set(ref, { fin: r.fin, streak: r.streak, best: r.best, perfect: r.perfect, total: r.total, at: serverTime });
    return { ok: true, duplicate: r.duplicate, streak: r.streak, best: r.best, total: r.total };
  });
}

module.exports = { validateQuizDay, addQuizDay, applyQuizDay, streakAt, KEEP };
