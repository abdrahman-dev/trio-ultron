# Issue #14 — Temporary-password accounts: forced password change and API lock

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/14
Repo: https://github.com/abdrahman-dev/trio-ultron
Checked on 19 December 2026.

I checked issue #14 on the local stack that was already running: API on `http://127.0.0.1:3000`, client on `http://localhost:5173/`, PostgreSQL 18.7 on `localhost:5433`, database `trio`. `GET http://127.0.0.1:3000/api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before I started. I registered two fresh accounts through the app, turned account A's temporary-password flag on by hand in the database, and ran all 13 steps: Chrome carried the main A flow and Edge checked that B was unaffected while A was locked and that a second A session was signed out by the password change. All 13 steps behaved as the issue expects. The one finding is step 12: the expired temporary-password value was ignored and the account logged in and landed on the forced change screen as usual. No lock bypass turned up. The dev servers were left running, the test accounts were left in place, and nothing was deleted. No passwords, session cookies or tokens appear in this report or in the evidence.

## Machine, browsers and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`)
- Google Chrome `157.0.8103.79` for the main A flow and Microsoft Edge `159.0.4402.55` for account B and A's second session, both headless through Playwright 1.66.1 (`channel: 'chrome'` and `channel: 'msedge'`)
- Node `v24.11.0` for the browser scripts, npm `11.21.3`, Git `2.56.1.windows.2`, `curl.exe` `8.23.0`
- PostgreSQL `18.7` local cluster, accessed with `psql.exe` against `localhost:5433`, database `trio`; no Docker was used
- Client `http://localhost:5173/`. In the browser the API calls go to `http://localhost:5173/api/v1/...` and Vite proxies them to the API. Direct probes went to `http://127.0.0.1:3000`
- Allowed origin `http://localhost:5173`. Direct non-GET probes sent the CSRF headers the API requires (`X-Requested-With: XMLHttpRequest`, `Content-Type: application/json`, `Origin: http://localhost:5173`), so CSRF never got in the way of the lock checks
- Session cookie name `trio_session` (`HttpOnly; Secure; SameSite=Strict`). Cookie values are omitted from every log; the direct probes sent the cookie by header and the committed curl outputs have the request cookie removed
- `flow.txt` says `Set-Cookie header present: false` after browser logins because browser pages and Playwright cannot read `Set-Cookie` on an `HttpOnly` cookie; it does not mean the header was missing. The cookie was confirmed from the browser context after login, and step 9's rotation was confirmed by comparing the cookie before and after the change and by replaying the old value against the API

### Test accounts

Both accounts were registered through the app's own Register form before step 2. Registration returned `201` with `{"data":{"message":"Account created. Log in to continue."}}`, and the form showed `Account created. Log in to continue.` with a `Continue to log in` button in both browsers.

| Account | Browser | Display name | Email | Use |
|---|---|---|---|---|
| A | Chrome (main), Edge (second session) | `Issue14 Student A` | `issue14.student.a.20261219@trio.test` | Main flow in steps 1–13 |
| B | Edge | `Issue14 Student B` | `issue14.student.b.20261219@trio.test` | Unaffected check while A was locked |

- After registration both rows had `must_change_password = false` and `temp_password_expires_at = null`.
- The table and column names in the database matched the issue exactly: `users.must_change_password` (boolean, not null, default false) and `users.temp_password_expires_at` (`timestamptz(3)`, nullable). Every `UPDATE users ...` in the steps returned `UPDATE 1`.
- The issue's setup shows the API on `http://localhost:3000` and suggests example emails and password. On this machine the API is bound to `127.0.0.1:3000`, so direct probes targeted that, and I registered fresh `@trio.test` mailboxes for A and B through the UI. Passwords were locally generated strong passphrases kept only in the local scratch scripts (the new password is 8+ characters and not a common password); none is written here or in the evidence.
- A's final database row after the run: `must_change_password = false`, `temp_password_expires_at` null, 0 sessions. B's row: `must_change_password = false`, `temp_password_expires_at` null, 1 session (B was left signed in).

## Step results

| Step | Result | What happened |
|---|---|---|
| 1. Log in as A normally and open the dashboard | Pass | Login returned 200 with `mustChangePassword: false`; the app opened `/dashboard` with `Issue14 Student A` in the top bar, no forced change, and `GET /api/v1/auth/me` returned 200 with `mustChangePassword: false`. |
| 2. Give A a temporary password in psql | Pass | `UPDATE users SET must_change_password = true, temp_password_expires_at = now() + interval '1 hour' ...` returned `UPDATE 1`; the row had the flag set and an expiry 3600 seconds ahead. |
| 3. Log out, then log in again with the same password | Pass | Logout returned 200 `{"data":{"loggedOut":true}}` and went to `/login`. Logging in again returned 200 with a new session and `mustChangePassword: true`; the app sent the browser to `/change-password` and showed `Your account uses a temporary password. Choose a new password before continuing.` `GET /api/v1/auth/me` returned 200 with `mustChangePassword: true`. |
| 4. Try the dashboard and other app screens while locked | Pass | Direct loads of 10 app paths all ended on `/change-password` with the forced wording; every one of the 8 visible workspace link targets bounced back to `/change-password` too. No screen other than the change-password screen rendered. |
| 5. Call protected routes directly with the locked cookie | Pass | `GET /api/v1/auth/me` returned 200 `mustChangePassword: true`. `GET /api/v1/groups` returned 403 `{"error":{"code":"PASSWORD_CHANGE_REQUIRED","message":"Change your password before continuing."}}`, and all 28 protected routes returned the same 403. `POST /users/me/sync`, `GET /users/me/sync/status` and the other side-effecting calls left no rows behind (0 sync jobs, 0 handle verifications, 0 owned groups). |
| 6. Call the protected route with no cookie | Pass | `GET /api/v1/groups`, `GET /api/v1/auth/me` and `POST /api/v1/users/me/sync` with no cookie all returned 401 `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`, not 403. |
| 7. Log out from the UI while locked | Pass | Logout returned 200 `{"data":{"loggedOut":true}}` and the browser landed on `/login` with no cookie left. Replaying the pre-logout cookie got 401 on `/api/v1/groups` and `/api/v1/auth/me`, not 403. |
| 8. Log in again and submit a wrong current password | Pass | Change-password returned 400 `{"error":{"code":"CURRENT_PASSWORD_INCORRECT","message":"Current password is incorrect."}}`; the inline error `Current password is incorrect.` appeared under Current password, focus moved to that field, and the app stayed on `/change-password` with `/auth/me` still `mustChangePassword: true`. |
| 9. Submit the temporary password as current and a valid new password | Pass | Change returned 200 with `mustChangePassword: false`, rotated the session cookie, and landed on `/dashboard` with `Password updated.` The new cookie's `/auth/me` returned 200 with `mustChangePassword: false`; the pre-change cookie returned 401 on `/auth/me` and `/groups`; the new cookie got 200 on `/groups`. The database row became flag false, expiry null, 1 session. A's second Edge session was signed out; B stayed signed in. |
| 10. Reload the dashboard, then open another app screen | Pass | Reload stayed on `/dashboard` with no forced wording; clicking My groups opened `/groups`. API calls returned 200 (`/auth/me`, `/groups`, `/analytics/me/activity?limit=8` on reload; `/groups` on the groups page) with no 4xx/5xx and no redirect to `/change-password`. |
| 11. Log out, try the temporary password, then log in with the new password | Pass | The temporary password returned 401 `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` and the form showed `Invalid email or password.` The new password returned 200 and opened `/dashboard` with the display name visible and `/auth/me` `mustChangePassword: false`. |
| 12. Reset the flag with an expiry one hour in the past and log in | Pass — finding recorded | The database row had the flag true and the expiry 3600 seconds in the past. Login with the current password still returned 200 with `mustChangePassword: true`, created a session, and sent the app to `/change-password` with the forced wording; `/auth/me` returned 200 `mustChangePassword: true` and `/groups` returned 403 `PASSWORD_CHANGE_REQUIRED`. Recorded as a finding below, not a step failure. |
| 13. Clear the flag and expiry, then log in again | Pass | `UPDATE users SET must_change_password = false, temp_password_expires_at = NULL ...` returned `UPDATE 1`. After logging out, logging in with the new password returned 200 with `mustChangePassword: false`, opened `/dashboard` with no forced wording, `/auth/me` returned 200 with `mustChangePassword: false` and `/groups` returned 200. |

Full step-by-step transcript with psql output: [flow.txt](evidence/issue-14/flow.txt).

## What I saw, step by step

### Steps 1–3: control, flag, forced screen

Step 1 was the control. A normal login returned 200, landed on `/dashboard`, showed the top-bar name `Issue14 Student A`, and `GET /api/v1/auth/me` returned 200 with `mustChangePassword: false`. Screenshot: [chrome-01-control-dashboard.jpeg](evidence/issue-14/chrome-01-control-dashboard.jpeg).

The psql update in step 2 returned `UPDATE 1`, and the row read back with `must_change_password = true` and an expiry 3600 seconds in the future. After logging out, the next login returned 200 with `mustChangePassword: true`, and the app went to `/change-password` instead of the dashboard. The forced screen showed:

- heading `Change password` and lede `Your account uses a temporary password. Choose a new password before continuing.`
- the `Security` panel with the note `Choose a long passphrase you do not use anywhere else.`, fields `Current password`, `New password`, `Confirm new password`, hint `At least 8 characters. A passphrase works well.`, and button `Update password`
- the `Good to know` side panel with `Changing your password signs out your other sessions. You stay signed in here.`
- no `Back to profile` link (it is hidden on the forced screen)

`GET /api/v1/auth/me` returned 200 with `mustChangePassword: true`. Screenshot: [chrome-03-forced-change-password.jpeg](evidence/issue-14/chrome-03-forced-change-password.jpeg).

### Step 4: redirect loop and dead ends

While locked, loading each of these paths directly in the address bar ended on `/change-password` with the forced wording and nothing else rendered:

`/dashboard`, `/practice`, `/analytics`, `/problems`, `/groups`, `/team-builder`, `/profile`, `/codeforces`, `/groups/00000000-0000-4000-8000-000000000001`, and `/groups/00000000-0000-4000-8000-000000000001/plans/00000000-0000-4000-8000-000000000002`.

The page document itself returned 200 each time and the client redirected to `/change-password`. Screenshot after the `/dashboard` attempt: [chrome-04-redirect-dashboard.jpeg](evidence/issue-14/chrome-04-redirect-dashboard.jpeg).

The workspace shell is still drawn around the forced screen, so I clicked every visible workspace link target other than `/change-password`: `/dashboard` (sidebar and logo), `/practice` (My Practice), `/analytics` (Analytics), `/problems` (Problem Hub), `/groups` (My groups), `/team-builder` (Team Builder), `/codeforces` (Connect Codeforces) and `/profile` (Profile). All eight bounced straight back to `/change-password` with the forced wording; none showed a blank or 404 screen, and none was a way out of the lock. That is the optional dead-end check: the navigation is noisy but harmless. Log out works (step 7) and the forced screen correctly drops the `Back to profile` link.

### Steps 5–6: API lock and no-cookie response

With the locked session cookie, `GET /api/v1/auth/me` returned 200 with `mustChangePassword: true`. `GET /api/v1/groups` returned:

- status `403 Forbidden`
- body `{"error":{"code":"PASSWORD_CHANGE_REQUIRED","message":"Change your password before continuing."}}`

I repeated it with `curl.exe` against `http://127.0.0.1:3000` (output in [api-locked.txt](evidence/issue-14/api-locked.txt); the request cookie is omitted) and in the browser through `http://localhost:5173/api/v1/groups`, which showed the raw JSON on its own page. Screenshot: [chrome-05-403-groups-response.jpeg](evidence/issue-14/chrome-05-403-groups-response.jpeg).

I then repeated the locked cookie against every other protected route in the API. The API has 33 routes under `/api/v1` (excluding `/health`): 2 public (`POST /auth/register`, `POST /auth/login`), 3 allowed while locked (`GET /auth/me`, `POST /auth/logout`, `POST /auth/change-password`), and 28 blocked. All 28 blocked routes returned 403 with the same `PASSWORD_CHANGE_REQUIRED` body:

| Module | Requests made with the locked cookie | Result |
|---|---|---|
| Users | `PATCH /users/me`, `POST /users/me/codeforces/challenge`, `POST /users/me/codeforces/verify`, `POST /users/me/sync`, `GET /users/me/sync/status` | 5 of 5 returned 403 `PASSWORD_CHANGE_REQUIRED` |
| Analytics | `GET /analytics/me`, `GET /analytics/me/activity`, `GET /analytics/me/rating-history`, `GET /analytics/users/:id` | 4 of 4 returned 403 `PASSWORD_CHANGE_REQUIRED` |
| Problems | `GET /problems`, `GET /problems/recommended`, `GET /problems/tags`, `GET /problems/:id` | 4 of 4 returned 403 `PASSWORD_CHANGE_REQUIRED` |
| Groups and coaching | `POST /groups`, `GET /groups`, `GET /groups/:id`, `POST /groups/:id/members`, `DELETE /groups/:id/members/:userId`, `POST /groups/:id/plans`, `GET /groups/:id/plans`, `POST /groups/:id/tasks`, `GET /groups/:id/progress` | 9 of 9 returned 403 `PASSWORD_CHANGE_REQUIRED` |
| Team Builder | `GET /groups/:id/team-candidates`, `POST /groups/:id/team-score`, `GET /groups/:id/team-suggestion` | 3 of 3 returned 403 `PASSWORD_CHANGE_REQUIRED` |
| Plans | `GET /plans/:id`, `POST /plans/:id/tasks`, `GET /plans/:id/progress` | 3 of 3 returned 403 `PASSWORD_CHANGE_REQUIRED` |

All paths in the table are prefixed with `/api/v1`; the exact method, path, status and body for each request are in [api-locked.txt](evidence/issue-14/api-locked.txt). Before and after this matrix, database counts for A were unchanged: 0 `sync_jobs`, 0 `handle_verifications`, 0 `training_groups` owned by A, 1 session. The blocked route check runs in the session middleware before the route's own validation or controller, so even invalid IDs and empty bodies got the lock response and nothing was written.

With no cookie, `GET /api/v1/groups` returned 401 `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`; `GET /api/v1/auth/me` and `POST /api/v1/users/me/sync` with no cookie returned the same 401. The browser view of `http://localhost:5173/api/v1/groups` with no cookie showed the same JSON. Screenshot: [chrome-06-401-no-cookie-response.jpeg](evidence/issue-14/chrome-06-401-no-cookie-response.jpeg). A signed-out caller gets no hint that the account is locked.

### Steps 7–9: logout, wrong current password, password change

Step 7: clicking Log out while locked returned 200 `{"data":{"loggedOut":true}}`, cleared the cookie, and landed on `/login` (screenshot: [chrome-07-logged-out-login.jpeg](evidence/issue-14/chrome-07-logged-out-login.jpeg)). The pre-logout cookie then got 401 `UNAUTHORIZED` on `/api/v1/groups` and `/api/v1/auth/me`, not 403.

Step 8: logging in again put A back on `/change-password`. Submitting the wrong current password with a valid new password and confirmation returned 400 `{"error":{"code":"CURRENT_PASSWORD_INCORRECT","message":"Current password is incorrect."}}`. The page showed `Current password is incorrect.` under the Current password field, moved focus to that field, and stayed on `/change-password`; `/auth/me` still returned `mustChangePassword: true`. Screenshot: [chrome-08-wrong-current-password.jpeg](evidence/issue-14/chrome-08-wrong-current-password.jpeg).

Step 9: submitting the temporary password as current and a valid new password returned 200 with the updated user (`mustChangePassword: false`), rotated the session cookie, and landed on `/dashboard` with the green `Password updated.` alert. With the new cookie, `/api/v1/auth/me` returned 200 with `mustChangePassword: false` and `/api/v1/groups` returned 200 `{"data":[]}`. The pre-change cookie returned 401 `UNAUTHORIZED` on both endpoints, so the old session could not be replayed. The database row showed `must_change_password = false`, `temp_password_expires_at` null, and 1 session. Screenshot: [chrome-09-password-updated.jpeg](evidence/issue-14/chrome-09-password-updated.jpeg).

Two extra checks around step 9:

- **A's second session (Edge):** A had signed in on Edge with the temporary password while still locked; that browser sat on `/change-password` with its own session (2 session rows for A at that point). After Chrome completed step 9, reloading Edge landed on `/login` with the login form visible — that session was signed out by the password change. Screenshot: [edge-a2-signed-out.jpeg](evidence/issue-14/edge-a2-signed-out.jpeg).
- **B unaffected (Edge):** while A was locked, B signed in on Edge and got `/dashboard` with no forced wording, `GET /api/v1/auth/me` returned 200 with `mustChangePassword: false`, and `/api/v1/groups` returned 200 `{"data":[]}`. B clicked through to `/groups` normally while A's concurrent `/groups` call got 403. After A's password change, B reloaded still signed in as `Issue14 Student B` at `/groups` with no forced wording. Screenshot: [edge-b-unaffected-dashboard.jpeg](evidence/issue-14/edge-b-unaffected-dashboard.jpeg).

### Steps 10–11: normal use after the change, old password rejected

Step 10: a browser reload of `/dashboard` stayed on `/dashboard` with `Issue14 Student A` in the top bar. The reload's API calls were all 200: `GET /api/v1/auth/me`, `GET /api/v1/groups`, `GET /api/v1/analytics/me/activity?limit=8`. Clicking My groups opened `/groups` with the normal empty state (`No groups yet` / `Create a group...`); the only call was `GET /api/v1/groups` -> 200, and no step-10 call returned 4xx/5xx or redirected to `/change-password`. Screenshots: [chrome-10-dashboard-reloaded.jpeg](evidence/issue-14/chrome-10-dashboard-reloaded.jpeg) and [chrome-10-groups.jpeg](evidence/issue-14/chrome-10-groups.jpeg).

Step 11: after logging out, logging in with the temporary password returned 401 `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` and the form showed `Invalid email or password.`; the browser stayed on `/login`. Logging in with the new password returned 200 and opened `/dashboard` with the display name visible, no forced wording, and `GET /api/v1/auth/me` returning `mustChangePassword: false`. Screenshots: [chrome-11-old-password-rejected.jpeg](evidence/issue-14/chrome-11-old-password-rejected.jpeg) and [chrome-11-new-password-dashboard.jpeg](evidence/issue-14/chrome-11-new-password-dashboard.jpeg).

### Steps 12–13: expired temporary password, then clearing the flag

Step 12: after logging out, I set `must_change_password = true` and `temp_password_expires_at = now() - interval '1 hour'` (the row read back with the expiry 3600 seconds in the past), then logged in with A's current password. The login returned 200 with `mustChangePassword: true` and a new session; the app went to `/change-password` and showed the forced wording. `GET /api/v1/auth/me` returned 200 with `mustChangePassword: true`, and `GET /api/v1/groups` with that session returned 403 `PASSWORD_CHANGE_REQUIRED`. Screenshot: [chrome-12-expired-temp-forced.jpeg](evidence/issue-14/chrome-12-expired-temp-forced.jpeg). The exact responses are also in [api-locked.txt](evidence/issue-14/api-locked.txt) under "Step 12 expired temporary-password login".

Step 13: I cleared the flag and set the expiry to NULL (`UPDATE 1`; row read back false and null). After logging out and back in with the current password, login returned 200 with `mustChangePassword: false`, the app landed on `/dashboard` with the display name visible and no forced wording, `/api/v1/auth/me` returned 200 with `mustChangePassword: false`, and `/api/v1/groups` returned 200 `{"data":[]}`. Screenshot: [chrome-13-cleared-dashboard.jpeg](evidence/issue-14/chrome-13-cleared-dashboard.jpeg). A final cleanup logout returned 200 and left `/login` with no cookie.

### Optional: Codeforces routes while locked

`POST /api/v1/users/me/sync` and `GET /api/v1/users/me/sync/status` both returned 403 `{"error":{"code":"PASSWORD_CHANGE_REQUIRED","message":"Change your password before continuing."}}` with the locked cookie (the POST was also captured with full headers in [api-locked.txt](evidence/issue-14/api-locked.txt)). The challenge and verify routes returned the same 403. The side-effect counts for A — `sync_jobs`, `handle_verifications`, `training_groups` owned, and `sessions` — were `0 | 0 | 0 | 1` before the locked calls and `0 | 0 | 0 | 1` after, so there was no partial action.

## Step 12 finding: the expiry column is ignored

**What happened.** With `must_change_password = true` and `temp_password_expires_at` one hour in the past, login with the current password returned 200 and created a session for an account the API reported as `mustChangePassword: true`; the client went to `/change-password`, `/api/v1/auth/me` returned 200 with `mustChangePassword: true`, and `/api/v1/groups` returned 403 `PASSWORD_CHANGE_REQUIRED`. The login and `/auth/me` payloads have no expiry field at all.

**Where it comes from.** `tempPasswordExpiresAt` is never read by application logic. Its only reference in server application code is `server/src/modules/auth/service.ts` line 234, where changing the password sets it to `null`; `loginUser` and the session middleware do not look at it. `server/tests/auth.test.ts` sets the field in fixtures and checks that a password change clears it, but nothing exercises an expired value.

**What it means.** The timestamp currently has no effect. An account whose temporary-password expiry is already in the past behaves exactly like one with a future expiry: it can still log in and is forced through the same lock before it can reach anything else. The column therefore cannot act as a deadline that stops a stale temporary password from being used. This is not a lock bypass — the account still gets 403 on every protected route and cannot reach the dashboard — and it is the behaviour the issue predicted for step 12; I am recording it as a finding rather than a failed step. If the expiry is meant to block login or change the lock once it passes, that behaviour still needs to be implemented and tested; otherwise the column is dead schema.

## Exact client wording and API responses

| Where | Client wording | API status and body |
|---|---|---|
| Registration (setup) | `Account created. Log in to continue.` with button `Continue to log in` | `201` `{"data":{"message":"Account created. Log in to continue."}}` |
| Forced change screen (steps 3, 8, 12) | Heading `Change password`; lede `Your account uses a temporary password. Choose a new password before continuing.`; button `Update password`; no `Back to profile` link | Login `200` with `mustChangePassword: true`; `GET /api/v1/auth/me` `200` with `mustChangePassword: true` |
| Change-password panel | `Security`; `Choose a long passphrase you do not use anywhere else.`; fields `Current password`, `New password`, `Confirm new password`; hint `At least 8 characters. A passphrase works well.`; side panel `Good to know` / `Changing your password signs out your other sessions. You stay signed in here.` | — |
| Wrong current password (step 8) | Inline error under Current password: `Current password is incorrect.` Focus stays on that field and the page stays on `/change-password` | `400` `{"error":{"code":"CURRENT_PASSWORD_INCORRECT","message":"Current password is incorrect."}}` |
| Password changed (step 9) | Green alert on the dashboard: `Password updated.` | `200` with user data and `mustChangePassword: false`; new session cookie; old cookie now `401` |
| Locked protected route (step 5) | Browser page shows the raw JSON | `403 Forbidden` `{"error":{"code":"PASSWORD_CHANGE_REQUIRED","message":"Change your password before continuing."}}` |
| Locked logout (steps 3, 7) | Returns to `/login` | `200` `{"data":{"loggedOut":true}}` |
| No cookie (step 6) | Browser page shows the raw JSON | `401 Unauthorized` `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Old temporary password at login (step 11) | Form error `Invalid email or password.` | `401` `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` |
| Password change with the temporary password as current (step 9) | Lands on `/dashboard` with `Password updated.` | `200` with user data and `mustChangePassword: false` |

The full raw `curl.exe` responses for the 403 and 401 pages (status line, headers, body) are in [api-locked.txt](evidence/issue-14/api-locked.txt).

## Console errors, warnings and failed calls

I recorded every console message, page error, failed request and API response with status >= 400 on the tracked browser pages.

- **Console totals:** 38 debug, 19 info, 23 verbose, 9 error, 0 warning. **Page errors:** 0. **Failed browser requests:** 6.
- **The 9 console errors are all from intentional negative checks or the known signed-out `/auth/me` probe:**
  - Four are the signed-out `GET /api/v1/auth/me` -> 401 (`{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`) on a fresh `/register` or `/login` page load: both registration pages in setup and Edge's two sign-ins for B and for A's second session. This is the same signed-out console error already recorded in issue #10, appears in Chrome and Edge, and does not affect any step here. It is not caused by the temporary-password lock.
  - Five are expected responses during the steps: the intentional browser visit to `/api/v1/groups` with the locked cookie (403, step 5); the same URL with no cookie (401, step 6); the wrong current password attempt (400 on `POST /api/v1/auth/change-password`, step 8); A's invalidated Edge session reloading `/change-password` after Chrome changed the password (`GET /api/v1/auth/me` -> 401, then it was sent to `/login`, step 9); and the old temporary-password login attempt (`POST /api/v1/auth/login` -> 401, step 11). Each is the browser logging the response shown in the tables above.
- **No other console errors and no warnings.** All nine API responses with status >= 400 seen on tracked pages are the same nine events above; no unexpected 4xx/5xx appeared in a normal signed-in step, and steps 10 and 13 had none.
- **Failed requests:** six `GET http://localhost:5173/api/v1/analytics/me/activity?limit=8 net::ERR_ABORTED`, one on each fresh dashboard load (steps 1, 9, 10, 11, 13 and B's Edge dashboard). They are not server failures: the same page load still renders and the data request completes. A short probe on two fresh `/dashboard` reloads as a normal account ([dashboard-activity-probe.txt](evidence/issue-14/dashboard-activity-probe.txt)) shows two identical `GET /api/v1/analytics/me/activity?limit=8` requests starting in the same millisecond; one is cancelled with `net::ERR_ABORTED` a moment later and the other returns `200`, with 0 console errors. `client/src/main.tsx` wraps the app in `StrictMode`, which double-runs effects in development; either way this is a cancelled duplicate request in the dev client, not a failing API call and not visible to the user.

## Findings and notes

1. **Expiry ignored (step 12 finding, see above).** `temp_password_expires_at` is written in the database and cleared on password change, but neither login nor the lock reads it; an expired value behaves exactly like a future one and the account is still locked and forced to change.
2. **No lock bypass found.** All 13 steps passed; every one of the 28 blocked API routes returned 403 `PASSWORD_CHANGE_REQUIRED` with the locked cookie, including routes with invalid IDs and empty bodies, and no side effects were written. Requests with no cookie or an old logged-out cookie got 401. The API refuses before the route's validation or controller, the client only ever rendered the change-password screen while locked, and the password change rotated the session and invalidated the old cookie and A's second session. Nothing let a locked account reach the dashboard or any other data.
3. **Dead-end navigation while locked (optional check note).** The full workspace shell stays visible around the forced screen, so the sidebar and top bar show links to `/dashboard`, `/practice`, `/analytics`, `/problems`, `/groups`, `/team-builder`, `/codeforces` and `/profile` (and the logo). All eight link targets send the browser back to `/change-password`; there is no blank or 404. This is harmless UX noise rather than a security gap, and the forced screen correctly hides `Back to profile`. Log out works normally while locked.
4. **Signed-out `/api/v1/auth/me` 401 console error (known from issue #10).** Fresh signed-out loads of `/login` and `/register` still log one 401 console error for `/api/v1/auth/me` in both browsers. It appears four times in this run's setup and second-browser sign-ins and did not affect any step.
5. **Duplicate cancelled activity request on fresh dashboard loads (dev client).** Each fresh `/dashboard` load fires two identical `GET /api/v1/analytics/me/activity?limit=8` requests; one is aborted in the browser and the other returns 200 with no console error. Seen in development with `StrictMode`; no visible effect.
6. **Setup wording notes.** The issue's setup says the API is on `http://localhost:3000`; on this machine it is bound to `127.0.0.1:3000`, and browsers reach it through the Vite proxy at `http://localhost:5173/api/v1/...`. I used fresh `@trio.test` emails registered through the UI and locally generated strong passwords instead of the issue's example values, and omitted all credential values from the report and evidence. The `users` table and both column names matched the issue exactly; no step was unclear or missing.

## Evidence

All files are in [docs/evidence/issue-14/](evidence/issue-14/).

| File | What it is |
|---|---|
| [flow.txt](evidence/issue-14/flow.txt) | Full transcript of the 13 steps and setup: registration, psql results, API responses, UI wording, browser state, redirect/link checks, final DB rows, console and network summary |
| [api-locked.txt](evidence/issue-14/api-locked.txt) | Direct API probes with raw `curl.exe -i` output (request cookies omitted): locked `/auth/me` 200, `/groups` 403, the 28-route matrix, sync and sync status, no-cookie 401, after-step-9 cookie replay, and step 12's login and `/auth/me` |
| [dashboard-activity-probe.txt](evidence/issue-14/dashboard-activity-probe.txt) | Follow-up probe of the cancelled duplicate `GET /api/v1/analytics/me/activity?limit=8` on two dashboard reloads |
| [chrome-01-control-dashboard.jpeg](evidence/issue-14/chrome-01-control-dashboard.jpeg) | Step 1: normal dashboard before the flag is set |
| [chrome-03-forced-change-password.jpeg](evidence/issue-14/chrome-03-forced-change-password.jpeg) | Step 3: forced change-password screen with the temporary-password wording |
| [chrome-04-redirect-dashboard.jpeg](evidence/issue-14/chrome-04-redirect-dashboard.jpeg) | Step 4: after loading `/dashboard` in the address bar while locked, back on `/change-password` |
| [chrome-05-403-groups-response.jpeg](evidence/issue-14/chrome-05-403-groups-response.jpeg) | Step 5: browser response from `/api/v1/groups` with the locked cookie — 403 `PASSWORD_CHANGE_REQUIRED` |
| [chrome-06-401-no-cookie-response.jpeg](evidence/issue-14/chrome-06-401-no-cookie-response.jpeg) | Step 6: the same URL with no cookie — 401 `UNAUTHORIZED` |
| [chrome-07-logged-out-login.jpeg](evidence/issue-14/chrome-07-logged-out-login.jpeg) | Step 7: signed out from the locked account, on `/login` |
| [chrome-08-wrong-current-password.jpeg](evidence/issue-14/chrome-08-wrong-current-password.jpeg) | Step 8: `Current password is incorrect.` under the Current password field, still on `/change-password` |
| [chrome-09-password-updated.jpeg](evidence/issue-14/chrome-09-password-updated.jpeg) | Step 9: dashboard with `Password updated.` after the change |
| [chrome-10-dashboard-reloaded.jpeg](evidence/issue-14/chrome-10-dashboard-reloaded.jpeg) | Step 10: dashboard after reload |
| [chrome-10-groups.jpeg](evidence/issue-14/chrome-10-groups.jpeg) | Step 10: `/groups` opened normally after the change |
| [chrome-11-old-password-rejected.jpeg](evidence/issue-14/chrome-11-old-password-rejected.jpeg) | Step 11: temporary password rejected with `Invalid email or password.` |
| [chrome-11-new-password-dashboard.jpeg](evidence/issue-14/chrome-11-new-password-dashboard.jpeg) | Step 11: dashboard reached with the new password |
| [chrome-12-expired-temp-forced.jpeg](evidence/issue-14/chrome-12-expired-temp-forced.jpeg) | Step 12: forced change screen after logging in with the expiry one hour in the past |
| [chrome-13-cleared-dashboard.jpeg](evidence/issue-14/chrome-13-cleared-dashboard.jpeg) | Step 13: normal dashboard after clearing the flag and expiry |
| [edge-b-unaffected-dashboard.jpeg](evidence/issue-14/edge-b-unaffected-dashboard.jpeg) | Optional check: account B in Edge on its dashboard while A is locked |
| [edge-a2-signed-out.jpeg](evidence/issue-14/edge-a2-signed-out.jpeg) | Optional check: A's second Edge session signed out to `/login` after step 9's password change |

No application code was changed for this verification.
