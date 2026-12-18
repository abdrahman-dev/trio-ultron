# Issue #12 — Codeforces submission sync

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/12
Checked on 18 December 2026.

## Environment

- Local stack: API on `http://127.0.0.1:3001` (isolated port so it did not clash with the running development instance), client on `http://localhost:5173`, PostgreSQL 18.4 on `127.0.0.1:5432`, database `trio`.
- Two accounts: A = `issue12.verified@example.test`, B = `issue12.unverified@example.test`.
- A was developer-verified in the database with handle `AbdrahmanMussa`, registration time `1793561994` from `user.info`. The handle currently has **0 submissions**, so the accumulation/deduplication checks below are based on repeated runs against the same history; the UI and job semantics were exercised end to end.

## Results

| Step | Status | What happened |
|---|---|---|
| 1 | Pass | B dashboard shows the verify-handle banner and no sync button. Direct `POST /users/me/sync` returned `409 {"error":{"code":"CONFLICT","message":"Verify your Codeforces handle before syncing."}}`; no sync job was created. |
| 2 | Pass | A Codeforces page shows `Handle linked: AbdrahmanMussa`, `Last synced: Never`, and a `Sync now` button. |
| 3 | Pass | Before the first real sync: A had 0 submissions; `problems` had 11901 rows. |
| 4 | Pass | `POST /users/me/sync` returned **202** immediately with `{"data":{"id":"…","status":"QUEUED"}}`. The background worker moved the job to `COMPLETED` in **3.6 s** without a page reload. `lastSyncedAt` became `2026-12-18T20:58:33.677Z`. |
| 5 | Pass | A second start immediately after the first returned **429** `A sync is already in progress.` with `Retry-After: 15`. |
| 6 | Pass | `/users/me/sync/status` after completion returned `COMPLETED`, the new `lastSyncedAt`, `errorCode: null`, and `retryAfterSeconds` counting down from ~117. |
| 7 | Pass | After the completed run: 0 submissions stored for A (the handle has no submissions), one finished job in `sync_jobs`, `submissions_seen: 0`, `submissions_stored: 0`. |
| 8 | Pass | During cooldown the same start request returned **429** `Sync is cooling down.` with `Retry-After: 110` and body `retryAfterSeconds: 110`. |
| 9 | Pass | Two starts fired immediately after one another: first **202**, second **429** `A sync is already in progress.`; only one job was created for that attempt. |
| 10 | Pass | A second completed run against the same history added no duplicate submissions (0 before, 0 after). |
| 11 | Pass | The Codeforces page shows the last-synced time and a disabled `Available in …s` button during cooldown; the failed-sync alert is displayed when the job fails. |
| 12 | Pass | Earlier in the test a nonexistent probe handle produced `FAILED` with `errorCode: CODEFORCES_UNAVAILABLE`; `lastSyncedAt` stayed `null` until the first successful run. |
| 13 | Pass | Setting `cf_registration_time_seconds = 1` made the next sync end `FAILED` with `errorCode: ACCOUNT_MISMATCH`; `lastSyncedAt` stayed at the previous successful value and no submissions were added. Restoring the correct value and retrying after cooldown produced another `COMPLETED` run. |
| 14 | Partial | Not exercised with a long history: the test handle has 0 submissions, so each run finishes in about one second and cannot be interrupted mid-flight. The resume path is implemented in `startSync`/`runSyncJob` (`nextFrom` on `FAILED` jobs, re-queuing `RUNNING` jobs on worker start). |
| 15 | Pass | Without a session cookie, both `POST /users/me/sync` and `GET /users/me/sync/status` returned **401** `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`. |

## Raw responses

### 202 start

```
HTTP/1.1 202 Accepted
{"data":{"id":"…","status":"QUEUED"}}
```

### 429 collision (step 5)

```
HTTP/1.1 429 Too Many Requests
Retry-After: 15
{"error":{"code":"TOO_MANY_REQUESTS","message":"A sync is already in progress."},"retryAfterSeconds":15}
```

### 429 cooldown (step 8)

```
HTTP/1.1 429 Too Many Requests
Retry-After: 110
{"error":{"code":"TOO_MANY_REQUESTS","message":"Sync is cooling down."},"retryAfterSeconds":110}
```

### 401 without a session

```
{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}
```

## Sync jobs at the end

```
  status   | submissions_seen | submissions_stored | error
-----------+------------------+--------------------+------------------------
 FAILED    |                0 |                  0 | CODEFORCES_UNAVAILABLE
 COMPLETED |                0 |                  0 |
 FAILED    |                0 |                  0 | ACCOUNT_MISMATCH
 COMPLETED |                0 |                  0 |
```

## Note on step 12 and the nonexistent-handle case

Codeforces returns **HTTP 400** with `{"status":"FAILED","comment":"handle: User with handle … not found"}` for an unknown handle. The shared client classifies any non-2xx HTTP response as `CFUnavailable` before reading the body, so the app reports `Codeforces is unreachable` for that case. This also affects issue #11's handle-verification error message. The owner asked to leave this bug as-is for now because frontend work is in progress.

## Console and Network

- No unexpected console errors.
- Failing API calls: `POST /users/me/sync` 409 for the unverified account; 429 during collision/cooldown; 401 for the no-session sweep.
- The Codeforces page shows the alert `Codeforces is unreachable right now. Try again later.` when the latest job has `CODEFORCES_UNAVAILABLE`.
