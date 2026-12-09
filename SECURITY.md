# Squzo security

Last checked: 2026-12-03 (master plan task 9, full review below). Before that: 2026-11-21 (round 2, A1–A11).

## Report a problem

Found a security bug? Please **don't** open a public issue. Use GitHub's private report instead:
https://github.com/noxonej/daily-achievment-app/security/advisories/new
(Repository → Security → Report a vulnerability). We answer within a week.

## What is stored where, and who can read it

| What | Where | Who can read it | Encrypted? |
|---|---|---|---|
| Everything you do in the app (quests, diary, money, plan, character) | Your phone: `localStorage` keys `dayforge-*` | Only this phone (and its PIN, if you set one) | No (phone storage) |
| Safety snapshots (last few days) | Your phone: IndexedDB `squzo-safety` | Only this phone | No |
| Automatic cloud backup | Firestore `backups/{uid}` | Only you | **Yes, end-to-end** (AES-GCM, key only on your phones + your Google Drive's hidden app folder). Google/Firebase can't read it. |
| Backup key / Drive backup | Google Drive hidden "app data" folder | Only your Google account | Key file is the key; backup file is the same encrypted backup |
| Friend card: name, friend code, look, level, streak, weekly XP, active days, Google photo | Firestore `profiles/{uid}` | Signed-in people who know your uid (your friends); profiles can't be listed | No (shared on purpose) |
| Friend code → uid | Firestore `codes/{code}` | Anyone signed in, one code at a time | No |
| Friends, requests, blocks | `friends/`, `requests/`, `blocks/` | You (and the other person for friends/requests); blocks only you | No |
| What you finished (quests, runs, badges) | `activity/{uid}/items` | You and your friends | No |
| Cheers | `cheers/{uid}/items` | Only you | No |
| Public weekly board (only if you turn it on) | `boards/{week}/players/{uid}` | Anyone signed in | No |
| Squads (name, members' first names) and squad feed | `squads/{code}`, `squads/{code}/feed` | Squad doc: anyone signed in who has the code; feed: members only | No |
| Challenges (title, quests) and their boards | `challenges/{code}`, `.../players/{uid}` | Anyone with the link (no sign-in) | No |
| Challenge photo proof (optional, ≤200 KB JPEG, first name, day) | `challenges/{code}/proofs/{uid}_{day}` | Only players on that challenge's board. Deleted after 7 days by the push sender; you can delete yours any time | No |
| Quest proof photo copy for the AI check (~512 px JPEG) | Sent to the `checkPhoto` function, then to Anthropic's API to read; not saved by Squzo. A per-user counter `photoChecks/{uid}/days/{day}` (server only) limits it to 25 a day | Nobody else; server-only collection | No |
| Who invited you, and your invite day counter (first name + up to 3 day numbers) | `invitedBy/{uid}`, `invites/{inviter}/from/{uid}` | You and the person who invited you. These can't be deleted (so one friend can't be paid out twice); "Delete my cloud data" blanks your name in it | No |
| Anonymous usage counts (random install id + event names: open, quest_done, onboarding_done, invite_sent, share) | `stats/{day}/events` | Nobody from the app (write-only). Admin reads with `scripts/analytics/retention.cjs`. Off switch: Settings → About → Your privacy | No |
| Cheating reports | `reports/{player}/from/{reporter}` | Only the admin (push sender) | No |
| Notification plan + push address | `pushQueue/{random token}` | Only the push sender | No (no name or account in it) |
| Apple Health steps (if you set up the Shortcut) | `stepsInbox/{random token}` | Whoever has the 32-character token (your app and Shortcut) | No (one number) |
| Push keys, rules hash | `private/*` | Only the push sender | — |
| Verified quest totals (week, weekly XP, total XP) | `ledger/{uid}` | Only you. Written only by the `claimQuest` function | No |
| Which quests the server accepted per day (quest id or built-in quest slug + XP, no titles) | `claims/{uid}/days/{day}` | Only you. Written only by the server | No |
| Weekly competition score (number of valid quests this week + when) | `weekly/{week}/players/{uid}` | You and your friends. Written only by the server | No |
| Your frozen weekly result (place, quests, top 3 uids) | `results/{uid}/weeks/{week}` | Only you. Written only by the server | No |
| Daily 5 quiz streak count (finished quiz days, streak, best, perfect days; no answers or questions) | `quiz/{uid}` | Only you. Written only by the `claimQuizDay` function; a showcase can feature the 30/60/100-day quiz badges only when this count is high enough | No |

Never sent anywhere: your money numbers, savings, crypto, week plan, diary and notes (except inside
the encrypted backup).

"Delete my cloud data" (Settings → Account) removes all of the above for your account, then the
Firebase sign-in itself.

## How it's protected

- **Database rules** (`firestore.rules`): every write is checked field by field (names, sizes, number
  ranges, times close to the server clock). Tested in the Firestore emulator by `tests/rules` (runs in CI).
- **Push sender** only sends to real push services (Google, Mozilla, Apple, Microsoft), max 2,000
  phones per run, forgets phones after 30 days (`functions/pushSafety.js`).
- **Content Security Policy** in the built `index.html`: scripts only from Squzo, Google sign-in and
  reCAPTCHA; connections only to Firebase/Google APIs and CoinGecko.
- **Links and pictures** from other people or backup files: only `http(s)` links, only Google
  account photos (`src/lib/url.ts`).
- **Fair play**: impossible leaderboard scores are hidden, players can be reported, friends can be
  blocked, one cheer per friend per item.
- **No secrets in the code.** The Firebase web API key and the Google OAuth client ID are public by
  design; the rules decide what they may do.

## Full review, 2026-12-03 (master plan task 9)

Every line says how it was checked. **Verified** = checked in the code or by running something.
**Needs fixing** = a real gap in the code. **Needs manual configuration** = only Jonas can do it, in a
console (steps further down). **Not checked** = can't be seen from the code.

### Verified

| Area | What was checked |
|---|---|
| Secrets | Searched every tracked file for private keys, service-account JSON, GitHub/AWS/OpenAI-style tokens and `.env` files: none. The only keys in the code are the Firebase web API key and the Google OAuth client ID, which are public by design (the rules decide what they can do). `FIREBASE_SERVICE_ACCOUNT` lives only in GitHub Actions secrets. |
| App dependencies | `npm audit --omit=dev` in the app: 0 known vulnerabilities. |
| Server dependencies | `npm audit --omit=dev` in `functions/`: 1 critical (websocket-driver), 1 low (node-forge), fixed in this PR by `npm audit fix` (lockfile only, same major versions). One moderate (`uuid` inside firebase-admin 12) is left, see Needs fixing. |
| Code injection | No `dangerouslySetInnerHTML`, `innerHTML =`, `eval` or `new Function` in the app. Links and pictures from others pass `src/lib/url.ts` (http(s) only, Google photos only). |
| Content Security Policy | Added to the built `index.html` by `vite.config.ts`: scripts only from Squzo (+ hashed inline), Google sign-in and reCAPTCHA; `object-src 'none'`; connections only to Firebase/Google APIs, the Cloud Functions host and CoinGecko. |
| Database rules | Read `firestore.rules` end to end. Private data (`backups`, `push`, `ledger`, `claims`, `results`, `cheers`, `blocks`) is owner-only. Server-owned data (`ledger`, `claims`, `weekly`, `results`) can't be written from the app at all. Every app write is checked field by field (sizes, ranges, server-clock times). Friendship needs a request from the other person, so nobody can add themselves to your friends. Tested in the emulator by `tests/rules` (CI job `rules`). |
| Quest rewards (anti-farming) | `functions/claims.js` (tested in `tests/server/claims.test.ts`): one record per quest per day, server clock only (today or yesterday in your time zone), caps per quest / day / count, built-in quests capped at their catalogue XP, custom quests = 5 XP and max 10 a day, copies of one library quest count once. |
| Weekly competition | `functions/weekly.js` (tested in `tests/server/weekly.test.ts`): score = server-accepted quests only, week locks Monday 12:00 UTC, results frozen once per circle, prizes need 3 real players. The prize amount comes from the app's own table, never from the server document. |
| Duplicate rewards in the app | Each one-time reward has an id that is remembered: gifts (`state.gifts`), weekly prizes (`weeklyPrizes`), car sales (`tx`), chests/boxes/events (per day), outfits (ids from the screen). Tests cover the "same id twice" case. |
| Cost limits | `claimQuest` max 10 instances, 20 s; `weeklyResults` once a week; push sender caps 2,000 phones a run. |
| GitHub Actions | All workflows use `permissions: contents: read` (deploy adds only Pages). No `pull_request_target`. The service-account secret is only used by `push.yml` on schedule / pushes to the default branch, never on pull requests from forks. |
| Account erase | "Delete my cloud data" also removes the new `weekly` and `results` documents. |

### Needs fixing (in code)

| Issue | Risk | Plan |
|---|---|---|
| Rewards live in your own save (local-first app). Someone who edits their phone's storage can give themselves XP or coins. | Low: only affects their own phone. Shared/competitive numbers (weekly competition, verified ledger) are server-checked. | Fine for now. If coins ever buy something real, move the coin balance to the server. |
| Public "Everyone this week" board still trusts the phone's weekly XP until `config/claims.enforce` is on. | Medium: a cheater can top the public board (friends' weekly competition is already safe). | Turn on enforce once most players run the new app (Needs manual configuration). |
| Anonymous writes (`stats`, `pushQueue`, `stepsInbox`) need no sign-in. A bot could spam them. | Medium **on the Blaze plan** (each write costs a little). | App Check (below) + the budget alert. |
| `claimQuest` doesn't require App Check yet. | Low/medium: needs a real Google sign-in anyway. | After App Check works, add `enforceAppCheck: true` to the function. |
| `uuid` < 11.1.1 inside firebase-admin 12 (moderate). Only affects code that passes a buffer to uuid v3/v5/v6, which Squzo never does. | Low. | Upgrade firebase-admin to 13 in a separate PR and test pushes. |
| Two push senders run every 15 minutes (GitHub Actions and the deployed `sendReminders` function) and the "already sent" mark wasn't atomic, so a phone could get the same nudge twice. | Low (annoying, not dangerous). | Fixed in the bug-hunt PR (task 10) with a transaction. Also pick one sender. |

### Needs manual configuration (Jonas)

✅ = done, ❌ = still to do, ❓ = check yourself.

| | Setting | Why |
|---|---|---|
| ✅ | `FIREBASE_SERVICE_ACCOUNT` secret (push works) | Sends notifications, publishes the rules |
| ✅ | Blaze plan with a €1 budget alert (Jonas, 2026-11-30) | You get an email before costs grow. A budget warns, it doesn't stop spending |
| ❌ | Redeploy functions: `firebase deploy --only functions` | Custom-quest limits (task 4), weekly competition + `weeklyResults` (task 7) |
| ❌ | `config/claims.enforce = true` (only when ready, ask Claude first) | Public board only shows verified XP |
| ❌ | Least-privilege service account (below) | A leaked key can do much less |
| ✅ | App Check registered (reCAPTCHA Enterprise), values in the app (2026-12-03, monitor mode) | Blocks bots |
| ❌ | App Check **enforced** for Firestore | Only after the Shortcut question below |
| ❓ | API key restricted to your website | Others can't use your key from their sites |
| ❌ | Private vulnerability reporting turned on in GitHub (below) | So the "Report a problem" link works |
| ✅ | Weekly Firestore backups (Sunday), kept 8 weeks (on since 2026-12-03): one command in [docs/BACKUPS.md](docs/BACKUPS.md) | Get data back after a bad deploy |

### Not checked

- The Firebase and Google Cloud consoles themselves (which rules version is live, Auth → authorized
  domains, IAM members, OAuth consent screen). Only Jonas can see them.
- The native app builds (Capacitor): signing keys and store settings.
- Live attack testing against the real project (no permission to do that).

## Click-by-click: GitHub private vulnerability reporting

1. Open https://github.com/noxonej/daily-achievment-app/settings/security_analysis
2. Find **Private vulnerability reporting** → click **Enable**.
3. While you're there: **Dependabot alerts** → **Enable** (emails you when a dependency has a known hole).
4. Check: https://github.com/noxonej/daily-achievment-app/security/advisories/new should now show a
   "Report a vulnerability" form.

### Least-privilege service account (A9)

The push job today uses Firebase's admin key, which can do *everything* in the project. It only
needs two things: read/write Firestore and publish rules.

1. Open https://console.cloud.google.com/iam-admin/serviceaccounts?project=squzo-861ad
2. **+ Create service account**. Name: `squzo-push-sender` → **Create and continue**.
3. Role: type **Cloud Datastore User**, pick it. **+ Add another role** → **Firebase Rules Admin**.
   → **Continue** → **Done**.
4. Click the new `squzo-push-sender@…` row → **Keys** tab → **Add key** → **Create new key** → **JSON** →
   **Create**. A file downloads. Treat it like a password.
5. GitHub → https://github.com/noxonej/daily-achievment-app/settings/secrets/actions → click
   `FIREBASE_SERVICE_ACCOUNT` → **Update** → paste the whole new file → **Update secret**.
6. https://github.com/noxonej/daily-achievment-app/actions/workflows/push.yml → **Run workflow**.
   Wait for the green ✓ and check the log says `Push round:` with no "permission" errors.
7. Only when step 6 is green: back in the service accounts list, click the old
   `firebase-adminsdk-…@squzo-861ad.iam.gserviceaccount.com` → **Keys** → delete the key whose ID matches
   `private_key_id` in your *old* downloaded file (if you don't have it any more, delete every key on
   that account; Firebase itself doesn't need them). **Don't delete the account itself.**
8. Delete both downloaded `.json` files from your computer.

### App Check (A2)

The code is ready (`src/lib/appCheck.ts`) and does nothing until it has two public values. It runs in
**monitor mode**: Firebase only counts which requests carry a token, it blocks nobody.

1. https://console.cloud.google.com/security/recaptcha?project=squzo-861ad → enable the API if asked →
   **Create key**. Name `Squzo web`, platform **Website** (Web), domain `noxonej.github.io` (add your own
   domain later). Leave the checkbox challenge **off**. **Create**. Copy the **key ID** (about 40
   letters and numbers).
2. https://console.firebase.google.com/project/squzo-861ad/settings/general → **Your apps**. If there is no
   web app (`</>`), click **Add app → Web**, name it `Squzo web`, don't tick Hosting, **Register app**.
   Copy the **App ID** (looks like `1:505583941780:web:abc123…`).
3. https://console.firebase.google.com/project/squzo-861ad/appcheck → **Apps** → your web app →
   **reCAPTCHA Enterprise** → paste the key ID. Set **Token time to live** to **1 day** (fewer reCAPTCHA
   checks, see cost below) → **Save**.
4. Send Claude both values (they're public). Claude puts them in `src/lib/appCheck.ts`
   (`APPCHECK_SITE_KEY_DEFAULT`, `FIREBASE_APP_ID_DEFAULT`) and the next deploy turns App Check on.
5. Leave **App Check → APIs → Cloud Firestore** on **Unenforced** (= monitor mode). After a week,
   open that page: "Verified requests" should be nearly all requests. For the quest reward function,
   Logs Explorer → `jsonPayload.message="claimQuest appcheck"` shows `verified: true/false` per call.
6. **Before enforcing, read this:** enforcement is for the whole of Firestore. The iPhone steps Shortcut
   can't get an App Check token, so enforcing would stop step sync, and so would anyone on an old
   cached version of the app. So: keep monitor mode, check the chart weekly, and enforce if you see
   abuse or once step sync moves somewhere else. Ask Claude first.

**Cost:** reCAPTCHA gives 10,000 free checks a month (per Google organization). One check = one new
token. The app keeps its token on the phone until it expires, so with a 1-day token time to live each
player uses about 30 checks a month: the free allowance covers about 300 daily players. Beyond that,
Google charges a flat $8 for up to 100,000 checks, so watch the reCAPTCHA page once you grow.

### API key restriction

How to check: https://console.cloud.google.com/apis/credentials?project=squzo-861ad → **API keys** →
the "Browser key (auto created by Firebase)" (starts with `AIzaSyDUDT`). If *Application restrictions*
says **None**, it isn't done yet.

1. Click the key. **Application restrictions → Websites** → **Add**: `https://noxonej.github.io/*`
   (add `http://localhost:5173/*` if you run the app on your computer).
2. **API restrictions → Restrict key** → tick: Cloud Firestore API, Identity Toolkit API, Token
   Service API, Firebase App Check API. **Save**.
3. **Shortcut**: website-restricted keys only answer requests that say they come from your site. In
   the Shortcut, open **Get Contents of URL → Show More → Headers → Add new header**: key `Referer`,
   value `https://noxonej.github.io/`. Run it once, then in Squzo tap **Test** in the steps setup.
   Do this step *before* step 1, so step sync never breaks. (The app's setup screen now shows it too.)

### Billing / budget alert

Squzo is on **Blaze** (pay as you go) since 2026-11-30, with a €1 budget alert. To check or change it:

1. https://console.cloud.google.com/billing/budgets → pick the billing account linked to `squzo-861ad`.
2. Click the budget. Check: **Projects** = `squzo-861ad`, amount €1 (or raise it to €5 once real
   users arrive), alerts at **50%, 90%, 100%**, and **Email alerts to billing admins** ticked.
3. **Save**. A budget only *warns*, it doesn't stop spending. To also cap it, keep `maxInstances` on
   the functions (already set) and turn on App Check.

## Leaderboard server check (A7, proposal, not built)

Idea: in the push job (it has admin access), once an hour, for each player on this week's board, add up
their `activity/{uid}/items` for the week and delete the board entry if `weekXp` is far above what the
activity explains.

- Pro: cheaters can't stay on the board even if they edit their app.
- Con 1: activity items don't carry XP today (only a text and kind), so the check could only be rough
  ("40 quests ≈ at most 40 × 135 XP"). Honest players who share less (sharing switched off) would look
  like cheaters, so they'd need to be skipped.
- Con 2: it reads every item of every board player every hour: more Firestore reads (fine now, matters
  with thousands of players).
- Con 3: cheaters can also post fake activity, so it raises the bar but doesn't make cheating impossible.

Recommendation: the in-app filter + reports are enough until the board has real traffic. Then build
the check, starting with players who were reported.
