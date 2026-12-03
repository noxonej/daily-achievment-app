/**
 * Optional: the same push sender as a Firebase scheduled function (needs the Blaze plan).
 * Squzo normally runs it from GitHub Actions instead (free): see SETUP-PUSH.md and scripts/push/run.cjs.
 */
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const webpush = require('web-push');
const { runOnce } = require('./sender');
const { cleanProofs } = require('./cleanup');

initializeApp();

exports.sendReminders = onSchedule({ schedule: 'every 15 minutes', timeZone: 'UTC', memory: '256MiB' }, async () => {
  await cleanProofs(getFirestore()).catch((e) => console.error('cleanup failed', e.message));
  const stats = await runOnce(getFirestore(), webpush);
  console.log('push round', stats);
});

/**
 * Server check for quest rewards (2026-12-01, see claims.js). Signed-in users only. The app calls it
 * after each quest it completes; a duplicate or an impossible claim changes nothing.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { FieldValue } = require('firebase-admin/firestore');
const { validateClaim, applyClaim } = require('./claims');

exports.claimQuest = onCall({ memory: '256MiB', maxInstances: 10, timeoutSeconds: 20 }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  // App Check monitor mode: count calls with and without a valid token in the logs
  // (Logs Explorer: jsonPayload.message="claimQuest appcheck"). Enforce only once nearly all have one.
  require('firebase-functions/logger').info('claimQuest appcheck', { verified: !!req.app });
  const v = validateClaim(req.data, Date.now());
  if (!v.ok) return { ok: false, reason: v.reason };
  return applyClaim(getFirestore(), uid, v.claim, FieldValue.serverTimestamp(), Date.now());
});

/**
 * Weekly friends competition (task 7, see weekly.js): every Monday at 12:10 UTC, right after the
 * week locks, freeze each player's place in their own friend circle. Running it twice is harmless.
 */
const { freezeWeek, lastLockedWeek } = require('./weekly');
const { isoWeek } = require('./claims');

exports.weeklyResults = onSchedule({ schedule: '10 12 * * 1', timeZone: 'UTC', memory: '256MiB', timeoutSeconds: 300 }, async () => {
  const week = lastLockedWeek(Date.now(), isoWeek);
  const out = await freezeWeek(getFirestore(), week, FieldValue.serverTimestamp());
  console.log('weekly results', out);
});
