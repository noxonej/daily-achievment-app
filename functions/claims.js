/**
 * Server check for quest rewards (2026-12-01).
 *
 * The app sends every quest it completes here: { questId, day, tz, xp, kind }. The server uses its
 * own clock and keeps one record per quest per day, so:
 * - the same quest can never be counted twice on one day (refresh, reconnect, double taps, retries
 *   from an offline queue: all land on the same record),
 * - days are checked against the real date in the user's time zone (no back-dating or future days;
 *   yesterday is still accepted, for phones that were offline over midnight),
 * - a day has hard limits (MAX_DAY_XP, MAX_DAY_QUESTS), and one quest is worth at most MAX_QUEST_XP.
 *
 * The verified totals are kept in ledger/{uid} (week + weekXp + totalXp). The public leaderboard
 * rules can then require that a player's weekly XP is no more than their verified weekly XP (only
 * once config/claims.enforce is true, so deploying in any order is safe).
 *
 * Nothing personal is sent: no quest titles, notes or photos; just an id, a day and a number.
 */
const MAX_QUEST_XP = 200;
const MAX_DAY_XP = 3000;
const MAX_DAY_QUESTS = 40;
/**
 * Custom quests (master plan task 4, 2026-12-03): exactly 5 XP, and at most MAX_CUSTOM_DAY of them
 * count a day, so making, deleting and re-making quests can't farm XP or competition points.
 * Built-in quests send `lib` (a slug of their built-in title); the server caps them at that quest's
 * XP from questCatalog.json (×1.5 for a critical hit). An unknown or missing `lib` = custom.
 * The same `lib` counts once a day, so copies of one library quest don't add up.
 */
const CUSTOM_XP = 5;
const MAX_CUSTOM_DAY = 10;
const CRIT = 1.5;
const CATALOG = require('./questCatalog.json');
const { bumpWeekly } = require('./weekly');
const KINDS = ['check', 'checkin', 'session', 'evening', 'photo', 'steps', 'quiz', 'note', 'count', 'timer'];

const pad = (n) => String(n).padStart(2, '0');

/** YYYY-MM-DD of a moment, in a time zone given as Date.getTimezoneOffset() minutes. */
function localDay(ms, tz) {
  const d = new Date(ms - tz * 60000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function dayStartMs(day, tz) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) + tz * 60000;
}

/** ISO week, same as the app's weekKey(): "2026-W49". */
function isoWeek(day) {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3);
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${date.getUTCFullYear()}-W${pad(week)}`;
}

/** Checks a claim. Returns { ok: true, claim } or { ok: false, reason }. Pure, so it is unit-tested. */
function validateClaim(input, nowMs) {
  const data = input && typeof input === 'object' ? input : {};
  const { questId, day, tz, xp, kind, lib } = data;
  if (typeof questId !== 'string' || !/^[A-Za-z0-9_.:-]{1,80}$/.test(questId)) return { ok: false, reason: 'bad-quest' };
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, reason: 'bad-day' };
  if (!Number.isInteger(tz) || tz < -840 || tz > 840) return { ok: false, reason: 'bad-tz' };
  if (!Number.isFinite(xp) || xp < 0) return { ok: false, reason: 'bad-xp' };
  if (typeof kind !== 'string' || !KINDS.includes(kind)) return { ok: false, reason: 'bad-kind' };
  if (lib !== undefined && (typeof lib !== 'string' || !/^[a-z0-9-]{1,60}$/.test(lib))) return { ok: false, reason: 'bad-lib' };
  const today = localDay(nowMs, tz);
  if (day > today) return { ok: false, reason: 'future' };
  // Yesterday is still accepted (a phone that was offline over midnight); anything older is not.
  if (day < today && day !== localDay(dayStartMs(today, tz) - 12 * 3600000, tz)) return { ok: false, reason: 'too-old' };
  // The phone says how much XP; the server decides how much counts.
  const builtIn = typeof lib === 'string' && Object.prototype.hasOwnProperty.call(CATALOG, lib) ? CATALOG[lib] : null;
  const cap = builtIn === null ? CUSTOM_XP : Math.round(builtIn * CRIT);
  // Weekly quests ("w.<week>.<id>") and monthly ones ("m.<month>.<id>") are recorded once per week or
  // month (2026-12-06). Before, they were kept in the day's record, so a weekly quest the app sent
  // again the next day counted again, every day of the week. The period in the id must be the
  // claim day's own week or month, so a made-up period can't open a fresh record either.
  const weekly = questId.startsWith('w.');
  const monthly = questId.startsWith('m.');
  const week = isoWeek(day);
  let period = null;
  if (weekly || monthly) {
    period = questId.split('.')[1] || '';
    if (period !== (weekly ? week : day.slice(0, 7))) return { ok: false, reason: 'bad-period' };
  }
  const tag = weekly ? 'w' : 'm';
  // One record per built-in quest a day (copies count once); custom quests keep their own id.
  const key = builtIn === null ? questId : period ? `${tag}.${period}.lib.${lib}`.slice(0, 80) : `lib.${lib}`;
  return { ok: true, claim: { questId: key, day, week, xp: Math.min(MAX_QUEST_XP, cap, Math.round(xp)), kind, custom: builtIn === null, ...(period ? { period } : {}) } };
}

/** Applies a valid claim in a transaction. Same quest + day again = no change ("duplicate"). */
async function applyClaim(db, uid, claim, serverTime, nowMs = Date.now()) {
  const dayRef = db.doc(`claims/${uid}/days/${claim.day}`);
  const ledgerRef = db.doc(`ledger/${uid}`);
  const weeklyRef = db.doc(`weekly/${claim.week}/players/${uid}`);
  // Weekly and monthly quests: their own record for the whole week or month.
  const periodRef = claim.period ? db.doc(`claims/${uid}/periods/${claim.period}`) : null;
  return db.runTransaction(async (tx) => {
    const [daySnap, ledSnap, wkSnap, perSnap] = await Promise.all([tx.get(dayRef), tx.get(ledgerRef), tx.get(weeklyRef), periodRef ? tx.get(periodRef) : null]);
    const perQuests = perSnap && perSnap.exists && perSnap.data().quests && typeof perSnap.data().quests === 'object' ? perSnap.data().quests : {};
    const dayData = daySnap.exists ? daySnap.data() : {};
    const quests = dayData.quests && typeof dayData.quests === 'object' ? dayData.quests : {};
    const dayXp = Number(dayData.xp) || 0;
    const n = Number(dayData.n) || 0;
    const nCustom = Number(dayData.nc) || 0;
    const led = ledSnap.exists ? ledSnap.data() : {};
    const ledWeek = typeof led.week === 'string' ? led.week : '';
    const ledWeekXp = Number(led.weekXp) || 0;
    if (quests[claim.questId] !== undefined || perQuests[claim.questId] !== undefined) return { ok: true, duplicate: true, dayXp, week: ledWeek || claim.week, weekXp: ledWeekXp };
    if (n >= MAX_DAY_QUESTS || dayXp + claim.xp > MAX_DAY_XP) return { ok: false, reason: 'daily-limit', dayXp, week: ledWeek || claim.week, weekXp: ledWeekXp };
    if (claim.custom && nCustom >= MAX_CUSTOM_DAY) return { ok: false, reason: 'custom-limit', dayXp, week: ledWeek || claim.week, weekXp: ledWeekXp };
    if (periodRef) tx.set(periodRef, { quests: { ...perQuests, [claim.questId]: claim.xp }, at: serverTime });
    tx.set(dayRef, { quests: periodRef ? quests : { ...quests, [claim.questId]: claim.xp }, xp: dayXp + claim.xp, n: n + 1, nc: nCustom + (claim.custom ? 1 : 0), at: serverTime });
    // A late claim for last week doesn't move this week's total.
    let week = ledWeek;
    let weekXp = ledWeekXp;
    if (!ledWeek || claim.week > ledWeek) {
      week = claim.week;
      weekXp = claim.xp;
    } else if (claim.week === ledWeek) weekXp = ledWeekXp + claim.xp;
    tx.set(ledgerRef, { week, weekXp, totalXp: (Number(led.totalXp) || 0) + claim.xp, at: serverTime }, { merge: true });
    // Weekly friends competition (task 7): one valid quest = one point, until the week locks.
    const weekQuests = bumpWeekly(tx, db, uid, claim.week, nowMs, wkSnap.exists ? wkSnap.data() : null, serverTime);
    return { ok: true, duplicate: false, dayXp: dayXp + claim.xp, week, weekXp, ...(weekQuests ? { weekQuests } : {}) };
  });
}

module.exports = { validateClaim, applyClaim, localDay, isoWeek, MAX_QUEST_XP, MAX_DAY_XP, MAX_DAY_QUESTS, CUSTOM_XP, MAX_CUSTOM_DAY };
