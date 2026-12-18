# Issue #8 — request security checks

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/8
Checked on 18 December 2026.

I used the local stack that was already running: API on `http://127.0.0.1:3000`, client on `http://localhost:5173/`, PostgreSQL 18.7 on `localhost:5433`. `GET /api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before I started.

For the curl checks I registered one test account, logged in, and created one group with one plan. I kept the session in a cookie jar. In every command below, the cookie value is replaced with `cookies.txt`; no cookie value or token is pasted here.

## Machine and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`)
- Node `v24.11.0` from `.nvmrc`, npm `11.21.3`, Git `2.56.1.windows.2`
- PostgreSQL `18.7`, local cluster on `localhost:5433`, database `trio`
- curl from Windows, Chromium for the browser steps
- Test account: `mariam.issue8.20261218@example.com`
- Allowed origin: `http://localhost:5173`
- Required mutation header: `X-Requested-With: XMLHttpRequest`

## Results

| Step | Check | Status | Result |
|---|---|---|---|
| 1 | `GET /auth/me` with no cookies | 401 | Pass |
| 2a | `GET /groups` with no cookies | 401 | Pass |
| 2b | `GET /groups/<groupId>` with no cookies | 401 | Pass |
| 3 | Private context: dashboard, groups, change-password | browser redirect | Pass |
| 4 | Login, logout, replay old cookie on `/auth/me` | 401 | Pass |
| 5 | `POST /auth/logout` without `X-Requested-With` | 403 | Pass |
| 6 | `POST /auth/logout` with `Origin: http://evil.example` | 403 | Pass |
| 7 | `POST /auth/logout` with `Content-Type: text/plain` | 415 | Pass |
| 8 | `POST /groups` with correct headers but no cookie | 401 | Pass |
| 9a | `POST /groups` missing `X-Requested-With` | 403 | Pass |
| 9b | `POST /groups/<groupId>/plans` missing `X-Requested-With` | 403 | Pass |
| 9c | `DELETE /groups/<groupId>/members/<userId>` missing `X-Requested-With` | 403 | Pass |
| 10 | Login body larger than 16 KB | 413 | Pass |
| 11 | Malformed JSON to login | 400 | Pass |
| 12 | Response headers of an API call | 200 | Pass — no `X-Powered-By` |
| 13 | Health with `Origin: http://evil.example` | 200 | Pass — no `Access-Control-Allow-Origin` for that origin |

Every rejection came back as JSON in the app’s own shape. The common bodies were:

- 401: `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`
- 403: `{"error":{"code":"FORBIDDEN","message":"Request blocked. Reload the page and try again."}}`
- 415: `{"error":{"code":"UNSUPPORTED_MEDIA_TYPE","message":"Content-Type must be application/json"}}`
- 413: `{"error":{"code":"PAYLOAD_TOO_LARGE","message":"Request body is too large"}}`
- 400: `{"error":{"code":"VALIDATION_ERROR","message":"Invalid JSON body"}}`

No rejected body held user data. The 401 response to the old-cookie replay also sent an expired cookie header: `Set-Cookie: trio_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict`.

I also made a wider no-session sweep over the protected routes. Every protected GET and mutation I tried returned 401. The only successful unauthenticated call was `/health`, which is the public status endpoint named in the issue.

## Curl commands used

Cookie values are removed. `cookies.txt` stands for the saved cookie jar. `@login.json`, `@group.json`, `@plan.json`, `@large-login.json`, and `@malformed.json` were local request-body files.

Setup:

```bash
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/register -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @register.json
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @login.json -c cookies.txt
curl -sS -b cookies.txt http://127.0.0.1:3000/api/v1/auth/me
curl -sS -X POST http://127.0.0.1:3000/api/v1/groups -b cookies.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @group.json
curl -sS -X POST http://127.0.0.1:3000/api/v1/groups/<groupId>/plans -b cookies.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @plan.json
```

Step 1:

```bash
curl -sS -i http://127.0.0.1:3000/api/v1/auth/me
```

Step 2a:

```bash
curl -sS -i http://127.0.0.1:3000/api/v1/groups
```

Step 2b:

```bash
curl -sS -i http://127.0.0.1:3000/api/v1/groups/<groupId>
```

Step 3 was done in the browser, not curl.

Step 4:

```bash
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @login.json -c cookies.txt
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/logout -b cookies.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' -d '{}'
curl -sS -i -b cookies.txt http://127.0.0.1:3000/api/v1/auth/me
```

Step 5:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/auth/logout -b cookies.txt -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' -d '{}'
```

Step 6:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/auth/logout -b cookies.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://evil.example' -H 'Content-Type: application/json' -d '{}'
```

Step 7:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/auth/logout -b cookies.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: text/plain' -d '{}'
```

Step 8:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/groups -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @group.json
```

Step 9a:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/groups -b cookies.txt -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @group.json
```

Step 9b:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/groups/<groupId>/plans -b cookies.txt -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @plan.json
```

Step 9c:

```bash
curl -sS -i -X DELETE http://127.0.0.1:3000/api/v1/groups/<groupId>/members/<userId> -b cookies.txt -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json'
```

Step 10:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @large-login.json
```

Step 11:

```bash
curl -sS -i -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @malformed.json
```

Step 12:

```bash
curl -sS -D - -o NUL http://127.0.0.1:3000/api/v1/health
```

Step 13:

```bash
curl -sS -D - -o NUL -H 'Origin: http://evil.example' http://127.0.0.1:3000/api/v1/health
```

## Browser step 3 — private context

I opened each protected page in an isolated browser context with its own cookies. Each one ended on `http://localhost:5173/login`. The final page showed the login form only; the snapshots are [dashboard](evidence/issue-8/step03-dashboard-snapshot.txt), [groups](evidence/issue-8/step03-groups-snapshot.txt), and [change password](evidence/issue-8/step03-change-password-snapshot.txt).

There was no flash of protected content. Each page fired a signed-out `GET http://localhost:5173/api/v1/auth/me`, which returned 401, then the app sent the browser to login.

| Evidence | Content |
|---|---|
| [step03-dashboard.jpeg](evidence/issue-8/step03-dashboard.jpeg) | Dashboard URL redirected to the login page |
| [step03-dashboard-console.txt](evidence/issue-8/step03-dashboard-console.txt) | One console error, the expected 401 from `/auth/me` |
| [step03-groups.jpeg](evidence/issue-8/step03-groups.jpeg) | Groups URL redirected to the login page |
| [step03-groups-console.txt](evidence/issue-8/step03-groups-console.txt) | Same single 401 console error |
| [step03-change-password.jpeg](evidence/issue-8/step03-change-password.jpeg) | Change-password URL redirected to the login page |
| [step03-change-password-console.txt](evidence/issue-8/step03-change-password-console.txt) | Same single 401 console error |

## Browser step 4 — login, logout, old cookie

I logged in through the app, saw the dashboard with `Signed in as Mariam Issue Eight (mariam.issue8.20261218@example.com)`, then clicked `Log out`. The logout request returned 200 and the page went back to the login form with `Log in` and `Create account` in the header. Replaying the old cookie with curl gave 401, so the session was dead on the server as well.

| Evidence | Content |
|---|---|
| [step04-after-login.jpeg](evidence/issue-8/step04-after-login.jpeg) | Dashboard after login |
| [step04-after-login-console.txt](evidence/issue-8/step04-after-login-console.txt) | One earlier 401 console error; none from login |
| [step04-after-login-network.txt](evidence/issue-8/step04-after-login-network.txt) | `auth/me` 401 before login, login 200, groups 200 |
| [step04-login-response-headers.txt](evidence/issue-8/step04-login-response-headers.txt) | Login response headers, including `Access-Control-Allow-Origin: http://localhost:5173` |
| [step04-login-set-cookie-redacted.txt](evidence/issue-8/step04-login-set-cookie-redacted.txt) | `Set-Cookie` line with the session value redacted |
| [step04-after-logout.jpeg](evidence/issue-8/step04-after-logout.jpeg) | Login page after logout |
| [step04-after-logout-console.txt](evidence/issue-8/step04-after-logout-console.txt) | One earlier 401 console error; none from logout |
| [step04-after-logout-network.txt](evidence/issue-8/step04-after-logout-network.txt) | Login 200, groups 200, logout 200 |

## Console errors

While signed out, the browser logged one error each time it checked the session:

`Failed to load resource: the server responded with a status of 401 (Unauthorized)`

It came from `http://localhost:5173/api/v1/auth/me`. That is the expected signed-out request. After login and after logout there were no new console errors.

## Failing Network requests

| Case | URL | Status | Response body |
|---|---|---|---|
| Signed-out dashboard check (step 3) | `http://localhost:5173/api/v1/auth/me` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Signed-out groups check (step 3) | `http://localhost:5173/api/v1/auth/me` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Signed-out change-password check (step 3) | `http://localhost:5173/api/v1/auth/me` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Initial session check before login (step 4) | `http://localhost:5173/api/v1/auth/me` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |

## High priority findings

None. No request that should have been rejected was accepted. No response contained a stack trace, SQL fragment, internal file path, or user data that should not have been returned.

The 401, 403, 415, 413, and 400 bodies were all short JSON errors in the app’s own format. No HTML error page came back. Response headers had no `X-Powered-By`, and the health check with a foreign origin had no `Access-Control-Allow-Origin` echoing `http://evil.example`.

## Missing, wrong, or unclear in the steps

- Step 3 says “private window”. I used an isolated browser context with its own cookies, which is the same thing for this check.
- Step 4 asks for the old cookie to be replayed with `-b cookies.txt`. The cookie value is removed from the commands above, but the jar itself was used for the request.
- Step 9 says to “repeat step 5’s shape” and then names three different routes, each missing the header. I read that as the same cookie-plus-JSON setup with `X-Requested-With` left off.
- Step 10 says “16 KB of padding”. I used about 17 KB of padding so the body was safely over the limit.
- Steps 12 and 13 are header checks, not status-code checks. I marked them pass when the unwanted header was absent; the response itself was still 200.
- The setup section says the API is at `http://localhost:3000`, but the server binds to `127.0.0.1`, so `http://127.0.0.1:3000/api/v1/health` was the URL that worked.
- The issue says no API endpoint returns data without a valid session. `/health` did return 200 without a session, but it only returns `{"data":{"status":"ok"}}` and is named as the public check in the same issue. All protected routes I swept returned 401.

## Services left running

| Service | Address |
|---|---|
| API (`tsx watch`) | `http://127.0.0.1:3000` |
| Vite client | `http://localhost:5173/` |
| PostgreSQL 18 cluster | `localhost:5433`, database `trio` |
