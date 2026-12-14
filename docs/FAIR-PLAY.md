# Fair play: how Squzo checks quests (overhaul stage 1, 2026-11-30)

## Proof rules (src/lib/verify.ts)

| Kind | Quests | What counts |
|---|---|---|
| Steps | step quests | Only the phone's motion sensor or Apple Health sync. Typing a number is off; a day's total can't exceed what a person can walk since midnight. |
| Timer | meditate, read, workout, study, practise | One quest timer at a time. XP when the minutes really passed (pauses don't count). The Breathe tool proves a breathing quest that fits in its session. |
| Photo | tidy, clean, organise, desk, cook | A new photo (file from the last 15 min), not blank, and not matching a photo used before (64-bit difference hash, ≤ 6 bits apart). Also not a heavy blur. Each try also asks for a random hand sign (thumbs up, peace sign, open hand…) in the same photo, so old, gallery and internet pictures can't pass. Then a ~512 px copy goes to the `checkPhoto` function, where image AI (Claude) checks that it shows what the quest asks for ("a made bed") **and** the hand sign, with at least medium confidence; screenshots, photos of a screen, unrelated or not-done results are refused. The copy isn't stored. Since 2026-12-14 only a clear yes gives XP: if the AI can't be reached (offline, not signed in, not set up, 30 checks a day used), the photo gives no XP and the player can try later or tick without proof (streak, no XP). |
| Write | journal, gratitude | The writing rules in questRules.ts (unchanged). |
| Count | water, km | Logged amounts with daily limits (e.g. 30 glasses, 60 km typed-in runs). |
| Evening | "No junk food", "No social media"… | Can be checked from 18:00. |
| Check-in | everything else | Honest tap. Capped by the 300 XP/day per type rule. |

Custom quests can pick Timer, Photo or Check-in. A quest that needs proof can't be switched to Check-in.

Ticking a proof quest without proof still counts for the streak and the day, but gives **0 XP** (`DayLog.unproven`).

## Rewards can't be farmed

- XP is never stored as a running total. It's worked out from day/week logs, where each quest is in a set once, so tapping again can't add XP.
- One proven completion per quest per day/week (`DayLog.verified`).
- A quest's XP is locked when ticked (`DayLog.lockedXp`), so changing its difficulty afterwards changes nothing.
- Year/month goals grow by a daily limit (`goalDailyCap` in src/lib/fairRewards.ts): 1 a day for "days", meditation and books, 2 for sessions, else 10–50% of the target. Editing a goal can lower progress, never raise it. The journal follows the same limit.
- The daily box needs a quest that really earned XP. The proof coin bonus needs the quest done.
- Time: src/lib/clock.ts compares the phone's clock with the web server's `Date` header and never lets time go backwards, so moving the clock doesn't replay days.

## Honest limits

Everything above runs on the phone. Someone who edits the app's code or its saved data on their own phone can still give themselves XP. Today that only affects their own game; the public board already hides numbers that don't add up (fairPlay.ts) and Firestore rules cap them.

A server would close the rest. The plan, when it's worth it:

1. Firebase Cloud Functions (needs the Blaze plan; at Squzo's size it stays inside the free allowance).
2. The app sends each completion (quest id, day, proof kind, timer start/end, photo hash) to a `completions` function. The function uses server time, keeps one record per quest per day, and adds the XP to a server-side total.
3. The leaderboard and friends read only that server total.
4. Photo content checks ("is this really a tidy desk?") now run in the `checkPhoto` function (2026-12-06, needs the ANTHROPIC_API_KEY secret). Honest limit: a determined cheater can still photograph someone else's tidy desk, and the reward itself is granted on the phone.
