# Issue #15 — Login attempts: delays and no lockout

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/15
Repo: https://github.com/abdrahman-dev/trio-ultron
Checked on 19 December 2026.

I checked issue #15 on the local stack that was already running: API on `http://127.0.0.1:3000`, client on `http://localhost:5173/`, PostgreSQL 18.7 on `localhost:5433`, database `trio`. `GET http://127.0.0.1:3000/api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before I started. I registered two fresh accounts through the app, ran every step in Chrome in one browser profile, and used the same device for the optional 60-attempt IP-limit check. All 11 steps behaved as the issue expects, the optional restart and 429 checks passed too, and no lockout message appeared anywhere. A successful login after 7 failures took 30 seconds, as the issue says to expect, and then worked.

The only step-wording mismatch is step 1: creating an account in the app shows `Account created. Log in to continue.` with a `Continue to log in` button instead of opening the dashboard directly; logging in as A then reaches the dashboard. Nothing was locked, no account was ever blocked, and the only 429 was the deliberate 60-requests-per-15-minutes IP limit in the optional check. Test accounts and rows were left in place, nothing was deleted, and the dev servers on 3000, 5173 and 5433 stayed running. No passwords, session cookies or tokens appear in this report or in the evidence.

## Machine, browsers and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`)
- Google Chrome `157.0.8103.79` through Playwright 1.66.1 (`channel: 'chrome'`, headless) for both accounts and every step, so A and B were in the same browser on the same device
- Node `v24.11.0` for the scripts, npm `11.21.3`, Git `2.56.1.windows.2`, `curl.exe` `8.23.0`
- PostgreSQL `18.7` local cluster on `localhost:5433`, database `trio`, queried with `psql.exe`; no Docker was used
- API `http://127.0.0.1:3000`, client `http://localhost:5173/`. The issue's setup says `http://localhost:3000`; on this machine the API is bound to `127.0.0.1:3000`. Browser calls go to `http://localhost:5173/api/v1/...` and Vite proxies `/api` to `http://127.0.0.1:3000`; direct probes went to `http://127.0.0.1:3000`, so both arrive from the same IP (`127.0.0.1`). `TRUST_PROXY_HOPS=0`
- Values read from the repo `.env`: `AUTH_LOGIN_RATE_LIMIT_MAX=60` and `AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS=900`. Constants in `server/src/modules/auth/rateLimit.ts`: failure delay base `1_000` ms, cap `30_000` ms, doubling for each earlier failure; the failure counter is keyed by `[email, req.ip]` and the IP limit by `req.ip`, both in memory (`RateLimiterMemory`). Emails are trimmed and lowercased by the login schema (`server/src/modules/auth/schemas.ts`) before the failure counter is checked, and the client also trims and lowercases the email before sending
- Direct API login probes sent `Content-Type: application/json`, `X-Requested-With: XMLHttpRequest`, `Origin: http://localhost:5173` and `Accept: application/json`, with no cookie
- Git: the checks ran on `test/issue-15-login-attempt-delays` from base `5c83318`, before this report was rebased onto `origin/main` (`8930e10`) for the PR. `8930e10` adds a check in `server/src/modules/auth/service.ts` that refuses an expired temporary password after the password check, and makes the group-members table wrapper keyboard-focusable; the login throttle files, middleware and schemas are unchanged, and both accounts here are regular accounts (`mustChangePassword: false`). The rebase restarted the local API through `tsx watch` (health 200), and this branch adds no application code.

### Test accounts

Both accounts were registered through the app's Register form before step 1. Registration returned `201` with `{"data":{"message":"Account created. Log in to continue."}}` and the form showed the green alert `Account created. Log in to continue.` with a blue `Continue to log in` button.

| Account | Display name | Email | Use |
|---|---|---|---|
| A | `Issue15 Student A` | `issue15.student.a.v2.20261219@trio.test` | All wrong-password attempts and the correct-password checks |
| B | `Issue15 Student B` | `issue15.student.b.v2.20261219@trio.test` | Same-browser check that A's failures do not slow B |

- Passwords were locally generated strong passphrases kept only in the local scratch scripts; none is written here or in the evidence. The nonexistent email `nobody.here@example.com` was used for step 8 and had 0 rows in `users`.
- The database `users` table has `must_change_password` and `temp_password_expires_at` but no failed-attempt, lockout or locked-until column; the failed-attempt counters live only in the API process memory.
- Every login request made through the browser used `POST /api/v1/auth/login`; the refresh calls on `/login` are `GET /api/v1/auth/me` and are not part of the login limit.

## Step results

| Step | Result | What happened |
|---|---|---|
| 1. Create account A and reach the dashboard | Pass — setup note | Registration created A with 201 `{"data":{"message":"Account created. Log in to continue."}}` and showed `Account created. Log in to continue.` with a `Continue to log in` button rather than opening the dashboard directly. Clicking it went to `/login`; logging in as A with the correct password took 0.11 s, returned 200, and opened `/dashboard` with `Issue15 Student A` in the top bar. |
| 2. Log out and enter A's email with a wrong password 7 times | Pass | All 7 attempts returned 401 with the same body `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` and the form showed `Invalid email or password.`. Times: 0.06, 1.08, 2.07, 4.07, 8.07, 16.06, 30.06 s; total 61.48 s. No 429 appeared. |
| 3. Try the correct password for A after the 7 failures | Pass | Took 30.09 s (the 30 s cap), then returned 200 and opened `/dashboard` with `Issue15 Student A` in the top bar; no error. |
| 4. Log out and try one wrong password for A | Pass | 0.06 s, 401 with the same generic body, form showed `Invalid email or password.`; the successful login had reset the counter. |
| 5. Make 4 wrong attempts in a row on A without a successful login | Pass | 1.05, 2.06, 4.05, 8.07 s (the progression after step 4's immediate failure), all 401 with the same body; no lockout message appeared. |
| 6. Log in with B in the same browser and device, then try 3 wrong passwords for B | Pass | B's correct login took 0.06 s and opened `/dashboard` with `Issue15 Student B` while A had 5 failures. B's three wrong attempts took 0.09, 1.06, 2.06 s, all 401 with the same body; A's delay did not affect B. |
| 7. Try another wrong password for A with capital letters and a trailing space in the email | Pass | Typing `··ISSUE15.STUDENT.A.V2.20261219@TRIO.TEST·` in the login form sent `issue15.student.a.v2.20261219@trio.test` and took 16.08 s, the next slot in A's counter rather than a reset; 401 with the same body. A direct API call with raw JSON `··ISSUE15.STUDENT.A.V2.20261219@TRIO.TEST··` took 30.04 s (the following slot, capped at 30 s) and returned the same 401 body, confirming the server normalizes before checking the counter too. |
| 8. Try a nonexistent email with a wrong password 5 times | Pass | `nobody.here@example.com` has 0 rows in `users`. Times: 0.06, 1.07, 2.06, 4.07, 8.06 s; all 401 with the same body and form alert `Invalid email or password.`, exactly like an existing email. |
| 9. Copy one failed response from the Network tab | Pass | Browser network capture: `HTTP 401`, `content-type: application/json; charset=utf-8`, `content-length: 72`, no `Retry-After` header, body `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}`. Identical for A's failed attempts and the nonexistent email. Saved in [login-401-response.txt](evidence/issue-15/login-401-response.txt). |
| 10. (Optional) Restart the server, then try a wrong password for an email that was being throttled | Pass | The API runs under `tsx watch`; touching `server/src/server.ts`'s mtime (content unchanged) restarted it, listener PID 34404 → 34280, health 200 after 3.66 s. A had 7 failures before the restart (its next wrong attempt would have waited 30 s); right after the restart a wrong password for A returned 401 in 0.13 s, so the in-memory counter started over. |
| 11. Wait 5 minutes and try the correct password for A | Pass | Waited 300 s after the restart check, then logged in with A's correct password: 1.08 s, 200, opened `/dashboard` with `Issue15 Student A` in the top bar; `/api/v1/auth/me` returned 200. No `locked` or `lockout` wording appeared on the page or in any API response. |
| Optional: 60 login attempts in a row from the same device, then recover | Pass | After a fresh restart, 60 wrong-password logins with fresh probe emails all returned 401 quickly (slowest 0.06 s, all 60 bodies identical); attempt 61 returned 429 with `retryAfterSeconds: 899` and `Retry-After: 899`. The browser form showed `Too many attempts. Try again later.` while limited. After waiting 901.50 s, logging in with A's correct password returned 200 in 0.08 s and opened `/dashboard`. |

Full transcript of the three runs (stages A, B and C): [flow.txt](evidence/issue-15/flow.txt).

## Every failed login attempt

Times are from clicking `Log in` to receiving the response in the browser (or from issuing the direct API request to receiving the body) and include about 40–90 ms of browser/network overhead.

| # | Where | Email sent | Time | Status | API response body | Form alert |
|---|---|---|---|---|---|---|
| 1 | Step 2, A wrong #1 | `issue15.student.a.v2.20261219@trio.test` | 0.06 s | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` | `Invalid email or password.` |
| 2 | Step 2, A wrong #2 | same | 1.08 s | 401 | same | same |
| 3 | Step 2, A wrong #3 | same | 2.07 s | 401 | same | same |
| 4 | Step 2, A wrong #4 | same | 4.07 s | 401 | same | same |
| 5 | Step 2, A wrong #5 | same | 8.07 s | 401 | same | same |
| 6 | Step 2, A wrong #6 | same | 16.06 s | 401 | same | same |
| 7 | Step 2, A wrong #7 | same | 30.06 s | 401 | same | same |
| 8 | Step 4, A wrong after reset | same | 0.06 s | 401 | same | same |
| 9 | Step 5, A wrong #1 of 4 | same | 1.05 s | 401 | same | same |
| 10 | Step 5, A wrong #2 of 4 | same | 2.06 s | 401 | same | same |
| 11 | Step 5, A wrong #3 of 4 | same | 4.05 s | 401 | same | same |
| 12 | Step 5, A wrong #4 of 4 | same | 8.07 s | 401 | same | same |
| 13 | Step 6, B wrong #1 | `issue15.student.b.v2.20261219@trio.test` | 0.09 s | 401 | same | same |
| 14 | Step 6, B wrong #2 | same | 1.06 s | 401 | same | same |
| 15 | Step 6, B wrong #3 | same | 2.06 s | 401 | same | same |
| 16 | Step 7, A wrong via UI with uppercase and spaces | `issue15.student.a.v2.20261219@trio.test` (normalized from `··ISSUE15.STUDENT.A.V2.20261219@TRIO.TEST·`) | 16.08 s | 401 | same | same |
| 17 | Step 7, A wrong direct API with uppercase and spaces | raw JSON `··ISSUE15.STUDENT.A.V2.20261219@TRIO.TEST··` (normalized server-side) | 30.04 s | 401 | same | — (direct API) |
| 18 | Step 8, nonexistent wrong #1 | `nobody.here@example.com` | 0.06 s | 401 | same | same |
| 19 | Step 8, nonexistent wrong #2 | same | 1.07 s | 401 | same | same |
| 20 | Step 8, nonexistent wrong #3 | same | 2.06 s | 401 | same | same |
| 21 | Step 8, nonexistent wrong #4 | same | 4.07 s | 401 | same | same |
| 22 | Step 8, nonexistent wrong #5 | same | 8.06 s | 401 | same | same |
| 23 | Step 9, B wrong #4 (network capture) | `issue15.student.b.v2.20261219@trio.test` | 4.05 s | 401 | same | same |
| 24 | Step 10, A wrong right after restart | `issue15.student.a.v2.20261219@trio.test` | 0.13 s | 401 | same | same |

(`·` marks a space in a typed or raw email while the spaces are visible in the log.) All 24 failed attempts returned the identical body and no `Retry-After` header.

### Successful logins

| Where | Email | Time | Status | Result |
|---|---|---|---|---|
| Step 1, A correct | `issue15.student.a.v2.20261219@trio.test` | 0.11 s | 200 | `/dashboard`, top bar `Issue15 Student A` |
| Step 3, A correct after 7 failures | same | 30.09 s | 200 | `/dashboard`, top bar `Issue15 Student A` |
| Step 6, B correct while A had 5 failures | `issue15.student.b.v2.20261219@trio.test` | 0.06 s | 200 | `/dashboard`, top bar `Issue15 Student B` |
| Step 11, A correct after the 5-minute wait | `issue15.student.a.v2.20261219@trio.test` | 1.08 s | 200 | `/dashboard`, top bar `Issue15 Student A` |
| Optional recovery, A correct after the IP-limit wait | same | 0.08 s | 200 | `/dashboard`, top bar `Issue15 Student A` |

## What I saw, step by step

### Step 1: account and first login

Registering A returned 201 `{"data":{"message":"Account created. Log in to continue."}}`. The register card then showed the green alert `Account created. Log in to continue.` and a blue `Continue to log in` button; the browser was not signed in at that point. Screenshot: [chrome-01-account-created.jpeg](evidence/issue-15/chrome-01-account-created.jpeg). Clicking `Continue to log in` opened `/login`. Logging in as A with the correct password returned 200 with A's user (`displayName: "Issue15 Student A"`, `mustChangePassword: false`), the app navigated to `/dashboard`, and the top bar showed `Issue15 Student A`. Screenshot: [chrome-01-dashboard.jpeg](evidence/issue-15/chrome-01-dashboard.jpeg). B was registered the same way in the same browser (201, same success alert, signed out).

### Steps 2–3: the seven failures and the correct password

After logging out from the dashboard, the login page is shown as `Log in` / `Welcome back. Log in to continue to Trio.` with `Email`, `Password`, and a `Log in` button. Each wrong-password attempt was submitted from the form with A's email and a wrong password. The first attempt came back in 0.06 s with 401 and the form showed the red inline alert `Invalid email or password.`; the next six took 1.08, 2.07, 4.07, 8.07, 16.06 and 30.06 s, each returning 401 with the same body and the same alert. The total for the seven attempts was 61.48 s, matching the expected 1 + 2 + 4 + 8 + 16 + 30 s.

While the seventh attempt was waiting, 3.03 s after clicking, the button read `Logging in...`, was disabled and had `aria-busy="true"`, no error alert was shown yet, and the form stayed on screen. Screenshot: [chrome-02-during-delay.jpeg](evidence/issue-15/chrome-02-during-delay.jpeg). No 429 appeared during the seven attempts.

The next submit used A's correct password. It waited 30.09 s (the 30 s cap) and then returned 200; the app opened `/dashboard` with `Issue15 Student A` in the top bar. Screenshot: [chrome-03-correct-after-failures.jpeg](evidence/issue-15/chrome-03-correct-after-failures.jpeg). Nothing on screen suggested a lock or a failed attempt.

### Steps 4–5: reset, then the progression starts over

Step 4: after logging out, one wrong password for A returned 401 in 0.06 s with the same body and alert; the successful login in step 3 had cleared A's counter. Step 5: four more wrong passwords for A in a row took 1.05, 2.06, 4.05 and 8.07 s, all 401 with the same body. The step 4 attempt was A's first failure after the reset (no delay), and the step 5 attempts were failures two through five (1, 2, 4 and 8 s). No lockout wording appeared on the page or in any response.

### Step 6: account B in the same browser and device

With A at 5 failures, B logged in with B's correct password. It returned 200 in 0.06 s and opened `/dashboard` with `Issue15 Student B` in the top bar. Screenshot: [chrome-06-b-dashboard.jpeg](evidence/issue-15/chrome-06-b-dashboard.jpeg). After logging out, three wrong passwords for B took 0.09, 1.06 and 2.06 s (B's own first, second and third failures), all 401 with the same generic body and alert. A's counter did not delay B.

### Step 7: uppercase and surrounding spaces in A's email

A had 5 recorded failures at this point. Typing `  ISSUE15.STUDENT.A.V2.20261219@TRIO.TEST ` (uppercase with leading and trailing spaces) in the login form and submitting a wrong password took 16.08 s and returned 401 with the same generic body; the alert read `Invalid email or password.` and the field still displayed the typed uppercase text. Screenshot: [chrome-07-capitalized-email-rejected.jpeg](evidence/issue-15/chrome-07-capitalized-email-rejected.jpeg). The browser normalized the email and sent `issue15.student.a.v2.20261219@trio.test` (logged on the request), and 16.08 s is the next slot in A's progression after 5 failures, not a reset.

To check the server side of the same rule, I then sent a direct API call with raw JSON `{"email":"  ISSUE15.STUDENT.A.V2.20261219@TRIO.TEST  ", ...}` and a wrong password. It took 30.04 s (the following slot, capped at 30 s) and returned the same 401 body, so the server also normalized the email before looking up the counter. If either side had treated the variant as a new email, the attempt would have returned immediately.

### Step 8: a nonexistent email

`nobody.here@example.com` had 0 rows in `users`. Five wrong-password attempts with that email took 0.06, 1.07, 2.06, 4.07 and 8.06 s; every one returned 401 with the same body `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}`, the same `content-length: 72` and the same `etag`, and the form showed `Invalid email or password.`. Screenshot: [chrome-08-nonexistent-email-rejected.jpeg](evidence/issue-15/chrome-08-nonexistent-email-rejected.jpeg). The response and the timing progression were identical to an existing email, with nothing indicating that the email does not exist.

### Step 9: the failed response in the browser network

The browser run was headless, so instead of a screenshot of the DevTools Network panel I saved the captured response for one failed attempt (B's fourth failure, which took 4.05 s) and the same capture for the nonexistent email in [login-401-response.txt](evidence/issue-15/login-401-response.txt): method and URL, status, every response header the browser saw, and the body. The capture shows:

- `HTTP 401`
- `content-type: application/json; charset=utf-8`, `content-length: 72`, `vary: Origin`, `access-control-allow-origin: http://localhost:5173`, `access-control-allow-credentials: true`, plus the security headers
- no `Retry-After` header and no other rate-limit header
- body `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}`

Both captures have the same body and the same `etag` (`W/"48-dLc64oeOm1Pydp7k5AX71H1dIog"`), so the response contains no detail about whether the email exists.

### Step 10 (optional): restart the API

The API is running under `tsx watch src/server.ts`. To restart it without changing any code, I touched the modification time of `server/src/server.ts` (content unchanged; `git status` clean); the watcher restarted the API process and the listener PID changed from 34404 to 34280, with `GET /api/v1/health` returning 200 after 3.66 s. Entering stage B, A had 7 recorded failures from steps 4, 5 and 7, so its next wrong attempt would have waited 30 s. Right after the restart the same wrong attempt for A returned 401 in 0.13 s with the usual body and form alert: the in-memory failure counter had started over.

### Step 11: after 5 minutes, the correct password

After the restart check I waited 300 s (5 minutes) with no login requests, then logged in as A with the correct password. A had 1 recorded failure from the restart check, and the login took 1.08 s — the 1 s delay for that failure — then returned 200 and opened `/dashboard` with `Issue15 Student A` in the top bar. `/api/v1/auth/me` returned 200 with A's user, and a search of the page text for `locked` or `lockout` found nothing. Screenshot: [chrome-11-after-5-minutes.jpeg](evidence/issue-15/chrome-11-after-5-minutes.jpeg). The account was never locked and no lockout message appeared anywhere in the app or the API.

## Optional IP-limit check: 60 attempts, the 429, and recovery

For a clean count I restarted the API once more (listener PID 34280 → 28652, health 200 after 3.60 s). From the same device I then sent 60 login requests in a row to `POST /api/v1/auth/login` from `127.0.0.1`, each with a fresh probe email (`issue15.limit.probe.01.20261219@trio.test` … `issue15.limit.probe.60.20261219@trio.test`) and a wrong password, with no cookie. Each new email had no failures of its own, so each request was processed without a failure delay; all 60 returned 401 with the generic body (slowest 0.06 s, 1.75 s in total, all 60 bodies identical).

Attempt 61, with another fresh probe email, returned:

- status `429 Too Many Requests`
- header `Retry-After: 899`
- body `{"error":{"code":"TOO_MANY_REQUESTS","message":"Too many requests. Try again later."},"retryAfterSeconds":899}`

A raw `curl.exe -i` capture of another attempt while limited (it does not consume a point) and the full burst list are saved in [ip-limit-429.txt](evidence/issue-15/ip-limit-429.txt). The header and the body value matched.

While the IP was limited I opened `http://localhost:5173/login` in Chrome and submitted A's correct email and password. The page stayed on `/login`, returned 429 with the same error body (`retryAfterSeconds: 897`, two seconds lower than attempt 61 because time had already passed), and showed the red form alert `Too many attempts. Try again later.` Screenshot: [chrome-optional-429-message.jpeg](evidence/issue-15/chrome-optional-429-message.jpeg). This is the IP rate limit, not an account lock: the 60-request limit for that IP inside the 15-minute window had already been reached.

I then waited 901.50 s after the first 429 (899 s plus a 2.5 s buffer) and submitted the same login form again. A's correct password returned 200 in 0.08 s and opened `/dashboard` with `Issue15 Student A` in the top bar; `/api/v1/auth/me` returned 200; no `locked` or `lockout` wording appeared. Screenshot: [chrome-optional-after-wait.jpeg](evidence/issue-15/chrome-optional-after-wait.jpeg). The cleanup logout returned 200 and cleared the cookie.

## Exact client wording and API responses

| Situation | Client wording | API status, headers and body |
|---|---|---|
| Registration (setup) | Green alert `Account created. Log in to continue.` and button `Continue to log in` | `201` `{"data":{"message":"Account created. Log in to continue."}}` |
| Login while waiting on a delayed failure | Button changes to `Logging in...`, is disabled, `aria-busy="true"`; no error alert shown yet; fields keep their values | No response yet — the delay is before the status line is sent |
| Failed login (wrong password, existing email, nonexistent email, normalized variant, while delayed) | Red inline alert `Invalid email or password.` above the fields | `401` `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}`; `content-type: application/json; charset=utf-8`, `content-length: 72`; no `Retry-After` header |
| Successful login | Button returns to `Log in`; app navigates to `/dashboard`; top bar shows the display name | `200` `{"data":{"id":…,"email":…,"displayName":…,"mustChangePassword":false,…}}` |
| Login when the 60-per-15-min IP limit is reached | Red inline alert `Too many attempts. Try again later.`; stays on `/login` | `429` `{"error":{"code":"TOO_MANY_REQUESTS","message":"Too many requests. Try again later."},"retryAfterSeconds":899}` with header `Retry-After: 899`; the browser attempt a moment later returned the same body with `retryAfterSeconds: 897` |
| Logout from the dashboard | Navigates back to `/login` | `200` `{"data":{"loggedOut":true}}` |
| Lockout / locked-account message | None appeared on any page | No `locked` or `lockout` wording or code appeared in any response body or header |

## Console errors, warnings and failed calls

- **Stage A (steps 1–9):** console totals: 4 debug, 2 info, **24 errors, 0 warnings**; 0 page errors; 3 failed browser requests. The 24 errors are all expected: 22 are the browser logging each intentional 401 on `POST /api/v1/auth/login`, and 2 are the signed-out `GET /api/v1/auth/me` -> 401 console error on the fresh `/register` loads (the known console error already recorded in issue #10). The 3 failed requests are `GET http://localhost:5173/api/v1/analytics/me/activity?limit=8 net::ERR_ABORTED`, one on each fresh dashboard load (steps 1, 3 and 6); this is the same development-only cancelled duplicate request recorded in issue #14 — the other identical call returns 200 and there is no console error for it.
- **Stage B (steps 10–11):** console totals: 2 debug, 1 info, **2 errors, 0 warnings**; 0 page errors; 1 failed request — `GET http://localhost:5173/api/v1/analytics/me/activity?limit=8 net::ERR_ABORTED` on the dashboard load after step 11's login, the same cancelled duplicate request as in stage A. The 2 errors are the intentional wrong-password 401 on `POST /api/v1/auth/login` in step 10 and the known signed-out `GET /api/v1/auth/me` 401 on the fresh `/login` load.
- **Stage C (optional IP limit):** console totals: 2 debug, 1 info, **2 errors, 0 warnings**; 0 page errors; 1 failed request — `GET http://localhost:5173/api/v1/analytics/me/activity?limit=8 net::ERR_ABORTED` on the dashboard load after recovery, the same cancelled duplicate request as in stages A and B. The 2 errors are the known signed-out `GET /api/v1/auth/me` 401 on the fresh `/login` load and the intentional 429 on `POST /api/v1/auth/login` while the IP was limited.
- No unexpected console error, no warning and no failing API call appeared in any stage. Every non-2xx response seen on a tracked page was either an intentional wrong-password attempt (401), the known signed-out `/auth/me` check (401), or the intentional 429.

## Findings and notes

1. **No lockout and no lock bypass found.** The failure delay grew as written (0, 1, 2, 4, 8, 16, 30 s), the correct password worked after 7 failures (30.09 s wait, then 200), a successful login reset the counter (next wrong attempt 0.06 s), scoping was per normalized email + IP (A's failures did not slow B; uppercase/spaces kept A's counter), a nonexistent email behaved identically to a real one, and 5 minutes later the correct password still worked. No `locked` or `lockout` message appeared on screen or in any API response, and the database has no lockout column.
2. **Step 1 wording mismatch (not a failure).** The issue says creating account A should reach the dashboard. The app actually shows `Account created. Log in to continue.` with a `Continue to log in` button, then the login page; logging in opened `/dashboard`. This is the same registration flow seen in issue #14.
3. **The 30-second wait after failures is expected.** After 7 failures the correct password waited the full 30 s cap and then logged in normally; there was no error and the button simply showed `Logging in...` while waiting.
4. **Client 429 wording is generic.** The 429 screen shows `Too many attempts. Try again later.` and does not display the number of seconds from `retryAfterSeconds`; the API does send both `retryAfterSeconds` and the `Retry-After` header. Not required by the issue, noted only.
5. **Restart method.** The API runs under `tsx watch`; I restarted it by touching the entry file's modification time (no content or code change), which changed the server process/listener PID. That is equivalent to stopping and running `npm run dev:server` again for the in-memory limiters, and the counter reset was confirmed in step 10.
6. **In-memory scope and the IP limit.** Both limiters are `RateLimiterMemory` instances, so they reset on restart and would be per instance. The IP limit of 60 per 900 s counts every `POST /api/v1/auth/login` request from that IP regardless of outcome (this is how the 60-request burst reached 429); the per-email failure delay counts only failed logins and resets on success.
7. **Known development noise.** The signed-out `/api/v1/auth/me` 401 console error on fresh `/login` and `/register` loads (issue #10) and the cancelled duplicate dashboard activity request (issue #14) both appeared again; neither is caused by the login throttle and neither affected any step.
8. **Local differences from the issue's setup text.** The API is bound to `127.0.0.1:3000` rather than `localhost:3000` on this machine, and I used fresh `@trio.test` emails and locally generated strong passwords instead of the issue's example credentials. No step was unclear or missing.

## Evidence

All files are in [docs/evidence/issue-15/](evidence/issue-15/).

| File | What it is |
|---|---|
| [flow.txt](evidence/issue-15/flow.txt) | Full transcript of stages A, B and C: registration, every attempt with time/status/body/alert, redirects, restart PIDs, the 5-minute wait, the IP-limit burst, 429 and recovery, console/network summaries |
| [login-401-response.txt](evidence/issue-15/login-401-response.txt) | Failed login response captured from the browser network: status, all headers, body for an existing email and for the nonexistent email |
| [ip-limit-429.txt](evidence/issue-15/ip-limit-429.txt) | Optional IP-limit record: all 60 burst attempts, attempt 61's 429 headers/body, raw `curl.exe -i` capture, UI 429 message, and the recovery timing |
| [chrome-01-account-created.jpeg](evidence/issue-15/chrome-01-account-created.jpeg) | Registration success: `Account created. Log in to continue.` with the `Continue to log in` button |
| [chrome-01-dashboard.jpeg](evidence/issue-15/chrome-01-dashboard.jpeg) | Step 1: dashboard with `Issue15 Student A` after the first login |
| [chrome-02-during-delay.jpeg](evidence/issue-15/chrome-02-during-delay.jpeg) | Step 2: login page during the 30-second delay, button showing `Logging in...` |
| [chrome-03-correct-after-failures.jpeg](evidence/issue-15/chrome-03-correct-after-failures.jpeg) | Step 3: dashboard after the correct password waited 30.09 s |
| [chrome-06-b-dashboard.jpeg](evidence/issue-15/chrome-06-b-dashboard.jpeg) | Step 6: account B on its dashboard in the same browser while A was throttled |
| [chrome-07-capitalized-email-rejected.jpeg](evidence/issue-15/chrome-07-capitalized-email-rejected.jpeg) | Step 7: `Invalid email or password.` after submitting the uppercase/space variant of A's email |
| [chrome-08-nonexistent-email-rejected.jpeg](evidence/issue-15/chrome-08-nonexistent-email-rejected.jpeg) | Step 8: nonexistent email got the same `Invalid email or password.` alert |
| [chrome-11-after-5-minutes.jpeg](evidence/issue-15/chrome-11-after-5-minutes.jpeg) | Step 11: dashboard after the 5-minute wait and correct password |
| [chrome-optional-429-message.jpeg](evidence/issue-15/chrome-optional-429-message.jpeg) | Optional IP limit: login form while limited, showing `Too many attempts. Try again later.` |
| [chrome-optional-after-wait.jpeg](evidence/issue-15/chrome-optional-after-wait.jpeg) | Optional IP limit: dashboard after waiting out the stated window and logging in correctly |

No application code was changed for this verification.
