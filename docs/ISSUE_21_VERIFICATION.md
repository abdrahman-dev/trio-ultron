# Issue #21 — Catalogue import: UTC-day guard, --force and upsert

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/21
Checked on 18 December 2026.

## Environment

- Windows 11 Home Single Language
- Node `v25.2.1`, npm `11.6.2` (the repo pins Node 24 in `.nvmrc`; npm prints `EBADENGINE` on Node 25, the commands still ran)
- PostgreSQL `18.4`, an isolated temporary cluster on `127.0.0.1:55433` created with `initdb` for this test, both migrations applied with `prisma migrate deploy`. The cluster was removed after the test, so the developer's own databases were untouched.
- Root `.env` present. Instead of editing `CF_API_BASE_URL` in it for step 2, I set the variable for that one command (`$env:CF_API_BASE_URL = "http://127.0.0.1:9/api"`). `server/src/config/env.ts` loads `.env` with `process.loadEnvFile`, which does not override variables that are already set, so the per-command value reached the app and `.env` was never modified.

## Results

| Step | Status | What happened |
|---|---|---|
| 1 | Pass | Fresh database: `catalogue_imports` 0, `problems` 0. |
| 2 | Pass | With an unreachable Codeforces URL: exit 1, stderr `Catalogue import failed: Codeforces is unreachable`, no stack trace. |
| 3 | Pass | After the failed run: `catalogue_imports` 0 (the run row was removed), `problems` 0 (untouched). |
| 4 | Pass | Real import: exit 0, `Catalogue import completed { imported: 11598, skipped: 0, startedAt: '2026-12-18T20:34:23.543Z' }`, 44.2 seconds. |
| 5 | Pass | One row, completed, `problem_count` 11598 = N; `problems` 11598. |
| 6 | Pass | Second run the same UTC day: exit 1, `Catalogue import failed: Catalogue already imported today. Use --force to import again.`; still 1 row and 11598 problems. |
| 7 | Pass | `-- --force`: exit 0, `imported: 11598`; now 2 completed rows and `problems` still 11598 (updated, not inserted). |
| 8 | Pass | Duplicate `(cf_contest_id, cf_index)` groups: 0. |
| 9 | Pass | Damaged contest 1988 index F to `WRONG NAME` / rating 1 / tags `{wrong}` (`UPDATE 1`); after `--force` it read `Heartbeat`, rating 3000, tags `{combinatorics,dp,fft,math}` again. |
| 10 | Pass | Inserted a local-only problem (contest 999999999); after `--force` it was still there (`count(*)` 1). Nothing is deleted. |
| 11 | Pass | `-- --bogus`: exit 1, `Usage: npm run catalogue:import --workspace server -- --force`, no Codeforces call (the URL was still unreachable and no unreachable error appeared), no new row (still 4). |
| 12 | Pass | `DELETE 1` for the local-only problem; the temporary cluster was stopped and removed. |

## Exact command output

Step 2 (exit code 1):

```
Catalogue import failed: Codeforces is unreachable
```

Step 4 (exit code 0, N = 11598, M = 0, 44.2 s):

```
Catalogue import completed { imported: 11598, skipped: 0, startedAt: '2026-12-18T20:34:23.543Z' }
```

Step 6 (exit code 1):

```
Catalogue import failed: Catalogue already imported today. Use --force to import again.
```

Step 7 (exit code 0):

```
Catalogue import completed { imported: 11598, skipped: 0, startedAt: '2026-12-18T20:35:28.768Z' }
```

Step 11 (exit code 1):

```
Usage: npm run catalogue:import --workspace server -- --force
```

On PowerShell the stderr lines of steps 2, 6 and 11 appear wrapped as `NativeCommandError` records; that is PowerShell formatting of stderr, not an unhandled rejection.

## psql output

Step 3, after the failed run:

```
 catalogue_imports | problems
-------------------+----------
                 0 |        0
```

Step 5, after the first successful run:

```
 runs | completed | max_count
------+-----------+-----------
    1 |         1 |     11598
```

Step 8, duplicates:

```
 count
-------
     0
```

Step 9, the same row before and after the forced re-import:

```
-- after the damage
 cf_contest_id | cf_index |    name     | rating | tags
---------------+----------+-------------+--------+------
          1988 | F        | WRONG NAME  |      1 | {wrong}
-- after --force
          1988 | F        | Heartbeat   |   3000 | {combinatorics,dp,fft,math}
```

Step 10, the local-only problem after `--force`:

```
 count
-------
     1
```

## Notes

- Nothing was wrong, missing or unclear in the issue; every expectation matched the code.
- The optional steps (UTC-day boundary, Ctrl+C interruption) were not run.
- `npm run catalogue:import` exits through the npm lifecycle wrapper, so the npm error block (`code 1`) also appears on failures; the script's own message is the first line.
