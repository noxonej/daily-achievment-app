# Weekly Firestore backups

Squzo keeps everyone's cloud saves, friends and weekly competition in Firestore. A backup is a full
copy of the database that Google keeps for you. If a bad deploy or a mistake wipes data, you can get
it back.

**Plan:** one automatic backup every Sunday, each kept for 8 weeks (so there are always about 8 to
pick from). Google runs it; no code of ours is involved.

**Cost:** you pay for the storage the backups use and for a restore if you ever do one. Squzo's
database is a few megabytes, so 8 copies cost well under one cent a month. The €1 budget alert still
emails you if anything grows.

## Turn it on (once, about 2 minutes)

1. Open https://console.cloud.google.com/?project=squzo-861ad and click the **>_** (Activate Cloud
   Shell) button at the top right. Wait for the black terminal at the bottom.
2. Paste this and press Enter:

   ```bash
   firebase firestore:backups:schedules:create --project squzo-861ad --database '(default)' --recurrence WEEKLY --day-of-week SUNDAY --retention 8w
   ```

   If it asks you to log in, run `firebase login --no-localhost`, follow the link, then paste the
   command again.
3. Check it worked:

   ```bash
   firebase firestore:backups:schedules:list --project squzo-861ad --database '(default)'
   ```

   You should see one schedule with `WEEKLY` and `SUNDAY`.

You can also see it in the console: Firebase → **Firestore Database** → **Disaster recovery**.

The first backup appears after the next Sunday. To list backups any time:

```bash
firebase firestore:backups:list --project squzo-861ad
```

## Getting data back (only if something went wrong)

A restore never overwrites the live database. It makes a **new** database from the backup, so you can
look at it first and nothing gets worse.

1. List backups (command above) and copy the `name` of the one from *before* the problem. It looks
   like `projects/squzo-861ad/locations/…/backups/…`.
2. Restore it into a new database called `restore-1`:

   ```bash
   firebase firestore:databases:restore --project squzo-861ad --backup 'PASTE_NAME_HERE' --database 'restore-1'
   ```

3. Look at the data in Firebase → Firestore → the database picker at the top → `restore-1`.
4. Ask Claude to copy the missing documents back into `(default)`. Don't delete anything yourself.
5. When done, delete `restore-1` (it costs a little while it exists):
   `firebase firestore:databases:delete restore-1 --project squzo-861ad`

## Change or stop it

- Keep backups longer (max 14 weeks): delete the schedule and create it again with `--retention 14w`.
- Stop: `firebase firestore:backups:schedules:list …` to get the schedule name, then
  `firebase firestore:backups:schedules:delete SCHEDULE_NAME --project squzo-861ad`.
  Old backups stay until they expire.
