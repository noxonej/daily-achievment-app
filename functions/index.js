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

/**
 * Photo proof with image AI (quest overhaul stage 4, see photoAi.js). Needs the ANTHROPIC_API_KEY
 * secret (firebase functions:secrets:set ANTHROPIC_API_KEY). Without it the app keeps the phone check.
 */
const { defineSecret } = require('firebase-functions/params');
const { checkPhotoProof } = require('./photoAi');
const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');
let anthropic = null;

exports.checkPhoto = onCall({ memory: '256MiB', maxInstances: 10, timeoutSeconds: 60, secrets: [ANTHROPIC_API_KEY] }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  require('firebase-functions/logger').info('checkPhoto appcheck', { verified: !!req.app });
  const key = ANTHROPIC_API_KEY.value();
  if (key && !anthropic) {
    const Anthropic = require('@anthropic-ai/sdk');
    anthropic = new (Anthropic.default || Anthropic)({ apiKey: key, timeout: 45_000, maxRetries: 1 });
  }
  return checkPhotoProof({ db: getFirestore(), client: key ? anthropic : null, uid, data: req.data, nowMs: Date.now() });
});

/**
 * Daily 5 quiz streak count (2026-12-09, see quiz.js). Signed-in users only. The app calls it once a
 * day after the fifth answer; the rare streak rewards and badges rely on this count.
 */
const { validateQuizDay, applyQuizDay } = require('./quiz');

exports.claimQuizDay = onCall({ memory: '256MiB', maxInstances: 10, timeoutSeconds: 20 }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  require('firebase-functions/logger').info('claimQuizDay appcheck', { verified: !!req.app });
  const v = validateQuizDay(req.data, Date.now());
  if (!v.ok) return { ok: false, reason: v.reason };
  return applyQuizDay(getFirestore(), uid, v.claim, FieldValue.serverTimestamp());
});
