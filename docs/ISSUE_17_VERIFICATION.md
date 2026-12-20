# Issue #17 — Analytics coach view: reading a member and access control

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/17
Repo: https://github.com/abdrahman-dev/trio-ultron
Checked on 19 December 2026.

I checked issue #17 against the local API on 19 December 2026. The change is server-side only, so there is no screen for it in the web app and every step ran through HTTP requests and SQL. The local stack was already running: API on `http://127.0.0.1:3000`, client on `http://localhost:5173/`, PostgreSQL 18.7 on `localhost:5433`, database `trio`. `GET http://127.0.0.1:3000/api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before I started, and the client returned 200.

Steps 1–14 and all three optional checks worked as the issue requires. There is one wording note on step 14: while coach C was still unverified, the coach route returned the small unverified payload while `GET /api/v1/analytics/me` returned the full empty shape, so the two bodies were not identical until I marked C verified in SQL; after that both routes returned byte-identical 200 bodies. The "what must hold" rules all passed. Step 15's DELETE cleanup was deliberately not run because I was asked not to delete anything: all seeded rows and test accounts stay in the database and the final state is recorded below. No passwords, session cookies, tokens or database credentials appear in this report or in the evidence.

## Machine and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`), Node `v24.11.0`, npm `11.21.3`, Git `2.56.1.windows.2`; PostgreSQL `18.7` on `localhost:5433`, database `trio`, queried with `psql.exe` from PostgreSQL 18
- API `http://127.0.0.1:3000` (the local `.env` binds `HOST=127.0.0.1`, `PORT=3000`), client `http://localhost:5173/` (Vite proxies `/api` to the API). HTTP calls were sent directly to `http://127.0.0.1:3000` with Node's built-in `fetch` as the REST client; no browser was used because the route has no screen
- Registration and login were `POST /api/v1/auth/register` (201 `{"data":{"message":"Account created. Log in to continue."}}`) and `POST /api/v1/auth/login` (200, session cookie issued; value omitted) with `X-Requested-With: XMLHttpRequest` and `Content-Type: application/json`. Group creation, adding members and removing a member carried `X-Requested-With: XMLHttpRequest` too. Analytics GET calls sent only the session cookie. The cookie is named `trio_session` (`HttpOnly; Secure; SameSite=Strict`); its value is omitted from every log, along with all passwords and database credentials
- Before the run the database held 29 users, 13 groups, 13 group members, 22 problems and 26 submissions. There were 0 `issue17.%` accounts, 0 problems with a contest id between `901001` and `901099`, and 0 submissions between `911001` and `911099`
- Five fresh `@trio.test` accounts were registered instead of the issue's example emails; the fixed contest ids `901001`–`901003` and submission ids `911001`–`911003` were kept exactly. Passwords were local-only random strings kept in the scratch runner and are not recorded here or in the evidence. All five accounts were regular accounts (`must_change_password = false`) and unverified (`verified = false`) at registration
- Code read for reference: `server/src/modules/analytics/routes.ts` mounts `requireAuth` on the whole router, puts `GET /me` straight on the controller, and guards `GET /users/:id` with `validateParams(analyticsUserParamsSchema)` before the controller. `server/src/modules/analytics/schemas.ts` defines `id: z.uuid("User id must be a valid id")`. In `server/src/modules/analytics/service.ts`, `getUserAnalytics` looks up group membership where the target is a member and the caller owns the group; no match throws `NotFoundError("User not found")`, an unverified target returns only `{ id, displayName, verified: false }`, and a verified target returns `buildAnalytics(user)`. `getMyAnalytics` returns `buildAnalytics(user)` for the signed-in user

### Test accounts

| Account | Display name | Email | User id | Role in this run |
|---|---|---|---|---|
| C | `Issue17 Coach C` | `issue17.coach.c.20261219@trio.test` | `31a268b1-975b-4397-ab9e-be8d6644530b` | Owner of `Analytics group`; main caller, then verified for the step 14 follow-up |
| A | `Issue17 Student A` | `issue17.student.a.20261219@trio.test` | `eb26af18-6960-46ef-a73d-8b5f0cc6740d` | Member of C's group, marked verified in SQL, given three seeded submissions |
| U | `Issue17 Student U` | `issue17.student.u.20261219@trio.test` | `7ac26945-149a-48af-8654-96d7537326e4` | Member of C's group, stays unverified but has a handle and ratings stored |
| N | `Issue17 Student N` | `issue17.student.n.20261219@trio.test` | `faa8a40b-dcd6-4b2b-85ae-b973b1bfc971` | Member of C's group who is not the owner (step 8) |
| D | `Issue17 Coach D` | `issue17.coach.d.20261219@trio.test` | `c97e98a3-dad0-4500-9261-4d7bdba27fff` | Owner of a different group that does not contain A (step 9) |

Groups created: C's `Analytics group` has id `7cd6644a-2e88-41bf-854f-1bbf3366aa86`; D's `Other group` has id `918efb64-7ecb-4b01-93d0-57f879e1e9c8`.

## Step results

| Step | Result | What happened |
|---|---|---|
| 1. C creates a group and adds A, U and N | Pass | `POST /api/v1/groups` returned 201 with `name: "Analytics group"`, `role: "COACH"` and `memberCount: 1`. Adding A, U and N by email returned 201 each. `GET /api/v1/groups/<id>` returned 200, `memberCount: 4`, and listed C, A, U and N. |
| 2. D creates a different group without A | Pass | `POST /api/v1/groups` as D returned 201 with `name: "Other group"` and a different id. `GET /api/v1/groups/<id>` returned 200, `memberCount: 1`, listing only D; A was not in it. |
| 3. Mark A verified and give U a handle and rating | Pass | SQL reported `UPDATE 1` twice. A stored `cf_handle = test-member-a`, a verification time and `cf_rating = 1500`. U stored `cf_handle = test-member-u`, `cf_rating = 1800`, `cf_max_rating = 1900`, and `cf_verified_at` stayed null. |
| 4. C reads A's statistics before submissions exist | Pass | 200 with A's id, display name, `verified: true`, and `topics`, `weakTags` and `strongTags` all empty. Full shape, not the small payload. Exact body below. |
| 5. C reads U's statistics | Pass | 200 with exactly `id`, `displayName` and `verified: false`. No `topics` key and no handle or rating, although both were stored. Exact body below. |
| 6. Seed three problems and three submissions for A | Pass | SQL reported `INSERT 0 3`: three `graphs` problems (`901001` Coach Graph One, `901002` Coach Graph Two, `901003` Coach Graph Three) and three submissions for A (`911001` OK, `911002` WRONG_ANSWER, `911003` TIME_LIMIT_EXCEEDED, `GNU C++20`). |
| 7. C reads A again and A calls `/analytics/me` | Pass | Both returned 200 with byte-identical bodies. `graphs` showed attempted 3, solved 1, solveRate `0.3333333333333333`, weakness `0.6666666666666667`, verdictShares WA `0.5` and TLE `0.5` (RTE/MLE 0), verdictCounts WA 1 and TLE 1 (RTE/MLE/CE/OTHER 0), `isWeak: true`, `isStrong: true`, `enoughData: true`. Both bodies below. |
| 8. N (a member, not the owner) reads A | Pass | 404 with `{"error":{"code":"NOT_FOUND","message":"User not found"}}`. Exact body below. |
| 9. D (owner of the other group) reads A | Pass | 404 with the step 8 body byte for byte; status and headers matched too, no 403. Exact body below. |
| 10. C reads a user id that does not exist | Pass | Random UUID `697399e2-8478-47fc-84d1-bb4ab5838a39` from `select gen_random_uuid()` returned 404 with the step 8 body byte for byte and the same headers. Exact body below. |
| 11. C reads an id that is not a UUID | Pass | `GET /api/v1/analytics/users/123` returned 400 with code `VALIDATION_ERROR` and message `Invalid route parameters: id: User id must be a valid id`. The route validates the parameter before the controller, so no user lookup runs. Exact body below. |
| 12. Both routes with no cookie | Pass | `GET /api/v1/analytics/users/<A id>` and `GET /api/v1/analytics/me` each returned 401 `UNAUTHORIZED` with `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`. Both captured below. |
| 13. C removes A from the group and reads A again | Pass | `DELETE /api/v1/groups/<C group>/members/<A id>` returned 200 `{"data":{"removed":true}}`. The group then had `memberCount: 3` (C, U, N; A absent). C's next read of A returned 404 with the step 8 body byte for byte and the same headers. |
| 14. C reads C's own id and compares with `/analytics/me` | Pass, with one wording note | Both calls returned 200. While C was still unverified, the coach route returned the small payload `{"data":{"id":"31a2…","displayName":"Issue17 Coach C","verified":false}}` while `/analytics/me` returned the full empty shape with `topics: []`, `weakTags: []`, `strongTags: []`; no statistics or numbers differed because neither had any topic data. After marking C verified in SQL (`UPDATE 1`), both routes returned byte-identical 200 bodies with `verified: true` and the three empty lists. See the note below the tables. |
| 15. Delete the seeded rows | Skipped as written | The two DELETE statements were not run because of the no-deletion instruction. The three seeded problems, three seeded submissions, five accounts and both groups remain; final state below. |

## Optional checks

| Check | Result | What happened |
|---|---|---|
| Re-add A as C, confirm access returns, then repeat step 13 | Pass | Adding A by email returned 201 and the group listed 4 members again. C's read of A returned 200 with a body byte-identical to step 7. Removing A again returned 200 `{"data":{"removed":true}}`, the group went back to 3 members without A, and C's read of A returned the step 8 404 body and headers. Access followed membership in both directions. |
| While A is a member, A calls the route with A's own id | Pass | A sent while still a member of C's group returned 404 with the exact step 8 body and headers. The route checks whether the caller owns a group containing the target, not whether the target is the caller. |
| C reads U without `X-Requested-With` | Pass | 200 with the exact step 5 body and headers. The header makes no difference to this GET. |

### Note on step 14 and the check lines

The raw check file has 42 `[PASS]` lines, one `[FAIL]` line and one `[SKIP]` line. The single `[FAIL]` is a literal comparison I added for step 14 that asked whether the coach route and `/analytics/me` return the same body while C is still unverified. They do not: the coach route applies the unverified small-payload rule from "What must hold", while `/analytics/me` in `getMyAnalytics` always returns the full statistics shape with empty lists. Neither response contains topic statistics at that point, so no numbers disagree, and the rule that an unverified member gets only the small payload is met on the coach route. After C was marked verified, the same two calls returned byte-identical 200 bodies. The issue's "the same numbers from both" therefore holds once C is verified, and the owner can read their own statistics through the route in both states within the unverified rule. I left the raw `[FAIL]` line in `step-checks.txt` unchanged rather than editing the evidence.

## Exact response bodies

### Step 4 — C reads A before submissions (HTTP 200)

```json
{"data":{"id":"eb26af18-6960-46ef-a73d-8b5f0cc6740d","displayName":"Issue17 Student A","verified":true,"topics":[],"weakTags":[],"strongTags":[]}}
```

Raw file: [step-04-coach-a-empty.json](evidence/issue-17/step-04-coach-a-empty.json).

### Step 5 — C reads unverified U (HTTP 200)

```json
{"data":{"id":"7ac26945-149a-48af-8654-96d7537326e4","displayName":"Issue17 Student U","verified":false}}
```

Raw file: [step-05-coach-u-unverified.json](evidence/issue-17/step-05-coach-u-unverified.json).

### Step 7 — coach view compared with A's own view (HTTP 200 both)

| Field | Coach C reading A | A reading `/analytics/me` |
|---|---|---|
| `id` | `eb26af18-6960-46ef-a73d-8b5f0cc6740d` | `eb26af18-6960-46ef-a73d-8b5f0cc6740d` |
| `displayName` | `Issue17 Student A` | `Issue17 Student A` |
| `verified` | `true` | `true` |
| `graphs` attempted / solved | 3 / 1 | 3 / 1 |
| `graphs` solveRate | `0.3333333333333333` | `0.3333333333333333` |
| `graphs` verdictShares | WA `0.5`, TLE `0.5`, RTE 0, MLE 0 | WA `0.5`, TLE `0.5`, RTE 0, MLE 0 |
| `graphs` verdictCounts | WA 1, TLE 1, RTE/MLE/CE/OTHER 0 | WA 1, TLE 1, RTE/MLE/CE/OTHER 0 |
| `graphs` weakness | `0.6666666666666667` | `0.6666666666666667` |
| `graphs` flags | `isWeak: true`, `isStrong: true`, `enoughData: true` | `isWeak: true`, `isStrong: true`, `enoughData: true` |
| `topics` / `weakTags` / `strongTags` | each holds the same one `graphs` entry | each holds the same one `graphs` entry |

The two 954-byte bodies are identical in every field, including `id`, `displayName` and `verified`.

Coach reading A:

```json
{"data":{"id":"eb26af18-6960-46ef-a73d-8b5f0cc6740d","displayName":"Issue17 Student A","verified":true,"topics":[{"tag":"graphs","attempted":3,"solved":1,"solveRate":0.3333333333333333,"verdictShares":{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0},"verdictCounts":{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0},"weakness":0.6666666666666667,"isWeak":true,"isStrong":true,"enoughData":true}],"weakTags":[{"tag":"graphs","attempted":3,"solved":1,"solveRate":0.3333333333333333,"verdictShares":{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0},"verdictCounts":{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0},"weakness":0.6666666666666667,"isWeak":true,"isStrong":true,"enoughData":true}],"strongTags":[{"tag":"graphs","attempted":3,"solved":1,"solveRate":0.3333333333333333,"verdictShares":{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0},"verdictCounts":{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0},"weakness":0.6666666666666667,"isWeak":true,"isStrong":true,"enoughData":true}]}}
```

Raw file: [step-07-coach-a.json](evidence/issue-17/step-07-coach-a.json).

A reading `/api/v1/analytics/me`:

```json
{"data":{"id":"eb26af18-6960-46ef-a73d-8b5f0cc6740d","displayName":"Issue17 Student A","verified":true,"topics":[{"tag":"graphs","attempted":3,"solved":1,"solveRate":0.3333333333333333,"verdictShares":{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0},"verdictCounts":{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0},"weakness":0.6666666666666667,"isWeak":true,"isStrong":true,"enoughData":true}],"weakTags":[{"tag":"graphs","attempted":3,"solved":1,"solveRate":0.3333333333333333,"verdictShares":{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0},"verdictCounts":{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0},"weakness":0.6666666666666667,"isWeak":true,"isStrong":true,"enoughData":true}],"strongTags":[{"tag":"graphs","attempted":3,"solved":1,"solveRate":0.3333333333333333,"verdictShares":{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0},"verdictCounts":{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0},"weakness":0.6666666666666667,"isWeak":true,"isStrong":true,"enoughData":true}]}}
```

Raw file: [step-07-self-a.json](evidence/issue-17/step-07-self-a.json).

### Steps 8, 9 and 10 — the three 404 cases (HTTP 404 each)

Step 8, N (member, not owner) reading A:

```json
{"error":{"code":"NOT_FOUND","message":"User not found"}}
```

Raw file: [step-08-member-n-a.txt](evidence/issue-17/step-08-member-n-a.txt).

Step 9, D (owner of the other group) reading A:

```json
{"error":{"code":"NOT_FOUND","message":"User not found"}}
```

Raw file: [step-09-coach-d-a.txt](evidence/issue-17/step-09-coach-d-a.txt).

Step 10, C reading the nonexistent UUID `697399e2-8478-47fc-84d1-bb4ab5838a39`:

```json
{"error":{"code":"NOT_FOUND","message":"User not found"}}
```

Raw file: [step-10-unknown-id.txt](evidence/issue-17/step-10-unknown-id.txt).

All three responses were 404 with the identical 57-byte body and identical headers: `content-type: application/json; charset=utf-8`, `content-length: 57`, `etag: W/"39-VW4Ysuyqb3py7lo2sG2YaFmBazk"`, `cache-control: no-store`.

### Step 11 — malformed id (HTTP 400)

```json
{"error":{"code":"VALIDATION_ERROR","message":"Invalid route parameters: id: User id must be a valid id"}}
```

Raw file: [step-11-bad-id.txt](evidence/issue-17/step-11-bad-id.txt) (`content-length: 106`, `etag: W/"6a-C043PfWdTHxImHhNWWU7cGHMm/c"`).

### Step 12 — both routes with no cookie (HTTP 401 each)

`GET /api/v1/analytics/users/<A id>` with no Cookie header:

```json
{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}
```

Raw file: [step-12-no-cookie-user.txt](evidence/issue-17/step-12-no-cookie-user.txt).

`GET /api/v1/analytics/me` with no Cookie header:

```json
{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}
```

Raw file: [step-12-no-cookie-me.txt](evidence/issue-17/step-12-no-cookie-me.txt). Both had `content-length: 69` and `etag: W/"45-JP7DVE0hDQzX+mcXoyobRGQOx68"`.

### Step 13 — removal and the answer after it

`DELETE /api/v1/groups/7cd6644a-2e88-41bf-854f-1bbf3366aa86/members/eb26af18-6960-46ef-a73d-8b5f0cc6740d` as C returned HTTP 200:

```json
{"data":{"removed":true}}
```

Raw file: [step-13-remove-member.txt](evidence/issue-17/step-13-remove-member.txt).

The group after removal returned 200 with `memberCount: 3` and listed C (`COACH`), U and N; A was gone ([step-13-group-after-removal.json](evidence/issue-17/step-13-group-after-removal.json)). C's next read of A returned HTTP 404:

```json
{"error":{"code":"NOT_FOUND","message":"User not found"}}
```

The 404 had the same headers as step 8 ([step-13-coach-a-after-removal.txt](evidence/issue-17/step-13-coach-a-after-removal.txt)).

### Step 14 — C's own id and `/analytics/me`

Before the supplementary SQL, while C was still unverified:

```json
{"data":{"id":"31a268b1-975b-4397-ab9e-be8d6644530b","displayName":"Issue17 Coach C","verified":false}}
```

[C coach self unverified](evidence/issue-17/step-14-coach-self-unverified.json); [C `/analytics/me` unverified](evidence/issue-17/step-14-me-c-unverified.json):

```json
{"data":{"id":"31a268b1-975b-4397-ab9e-be8d6644530b","displayName":"Issue17 Coach C","verified":false,"topics":[],"weakTags":[],"strongTags":[]}}
```

`step-14-verify-c.sql` then set `cf_handle = 'test-coach-c'` and `cf_verified_at = now()` for C and reported `UPDATE 1` ([step-14-verify-c.txt](evidence/issue-17/step-14-verify-c.txt)). Both routes then returned HTTP 200 with the identical body:

```json
{"data":{"id":"31a268b1-975b-4397-ab9e-be8d6644530b","displayName":"Issue17 Coach C","verified":true,"topics":[],"weakTags":[],"strongTags":[]}}
```

Raw files: [step-14-coach-self-verified.json](evidence/issue-17/step-14-coach-self-verified.json) and [step-14-me-c-verified.json](evidence/issue-17/step-14-me-c-verified.json).

## Findings and notes

- The 404 responses in steps 8, 9, 10 and 13 (and optional 2) were identical byte for byte, including headers. A non-owner member and another group's owner never saw a 403 or any difference that could reveal whether A exists.
- The unverified rule is applied on the coach route only. `GET /api/v1/analytics/me` always returns the full statistics shape for the signed-in account, even when that account has not verified a Codeforces handle; that is why the two step 14 bodies differed in shape while C was unverified and matched after verification. This is the one wording difference I found in the issue steps, and it does not break any "what must hold" item; no handle or rating was exposed in the small payload, and the coach route's owner access returned 200 throughout.
- Step 11 was rejected by `validateParams` before `userAnalytics` ran, so the malformed id never reached the membership query and could not be answered with 404.
- Step 15's cleanup was not run. Nothing was deleted during this run; the only removal was A's group membership through the app's own `DELETE /groups/:id/members/:userId` route for steps 13 and optional 1, and A was removed again at the end so the retained membership state is C (owner), U and N.
- Console errors: not applicable, because this is an API-only route with no screen in the client. Every non-2xx call was a deliberate check: steps 8, 9, 10, 13 and optional 2 expected 404, step 11 expected 400, and step 12 expected 401. No 5xx or unexpected failure occurred.
- No application code was changed. The only changes are this report, the evidence files and `docs/WORK_LOG.md`.

## Step 15 and final database state

The two DELETE statements in step 15 were not run. `final-state.sql` recorded at the end of the run:

- Seeded rows retained: 3 problems (`cf_contest_id` 901001–901003, all tagged `graphs`) and 3 submissions (`cf_submission_id` 911001 OK, 911002 WRONG_ANSWER, 911003 TIME_LIMIT_EXCEEDED, language `GNU C++20`).
- Run accounts retained: the five accounts C, A, U, N and D. C is now verified with handle `test-coach-c` (no rating); A is verified with `test-member-a`, rating 1500; U is unverified with `test-member-u`, rating 1800, max rating 1900; N and D have no handle or rating.
- Run groups retained: `Analytics group` (owned by C) with 3 members left — C as `COACH`, U and N as `STUDENT`; A was removed by the repeated optional 1 step. `Other group` (owned by D) with only D as `COACH`.
- Whole-database totals at the end: 34 users, 25 problems, 29 submissions, 15 groups, 17 group members. The dev servers on ports 3000, 5173 and 5433 stayed running.

Full output: [final-state.txt](evidence/issue-17/final-state.txt).

## Evidence files

Every file below is under `docs/evidence/issue-17/`; the transcript and check files cover the full run.

| File | What it holds |
|---|---|
| [api-transcript.txt](evidence/issue-17/api-transcript.txt) | All 42 HTTP requests and responses with status, selected headers and bodies; cookie values omitted |
| [sql-transcript.txt](evidence/issue-17/sql-transcript.txt) | psql output for the step 3 updates, step 6 seed, step 10 UUID, step 14 verification and final state |
| [step-checks.txt](evidence/issue-17/step-checks.txt) | All 44 check lines: 42 PASS, one FAIL for the unverified step 14 body comparison, one SKIP for step 15 cleanup |
| [step-01-group-c.json](evidence/issue-17/step-01-group-c.json) | C's `Analytics group` details after adding A, U and N (4 members) |
| [step-02-group-d.json](evidence/issue-17/step-02-group-d.json) | D's `Other group` details (only D) |
| [step-03-verified-users.txt](evidence/issue-17/step-03-verified-users.txt) | Step 3 SQL output (`UPDATE 1` twice) and both users' handle, verification, rating and max rating |
| [step-04-coach-a-empty.json](evidence/issue-17/step-04-coach-a-empty.json) | Step 4 raw 200 body for C reading verified A with no submissions |
| [step-05-coach-u-unverified.json](evidence/issue-17/step-05-coach-u-unverified.json) | Step 5 raw 200 body for C reading unverified U |
| [step-06-seed.txt](evidence/issue-17/step-06-seed.txt) | Step 6 psql result: `INSERT 0 3` |
| [step-07-coach-a.json](evidence/issue-17/step-07-coach-a.json) | Step 7 raw 200 body for C reading A after seeding |
| [step-07-self-a.json](evidence/issue-17/step-07-self-a.json) | Step 7 raw 200 body for A reading `/analytics/me` |
| [step-08-member-n-a.txt](evidence/issue-17/step-08-member-n-a.txt) | Step 8 N's 404 response and headers |
| [step-09-coach-d-a.txt](evidence/issue-17/step-09-coach-d-a.txt) | Step 9 D's 404 response and headers |
| [step-10-unknown-id.txt](evidence/issue-17/step-10-unknown-id.txt) | Step 10 C's 404 for the random nonexistent UUID, including the id used |
| [step-11-bad-id.txt](evidence/issue-17/step-11-bad-id.txt) | Step 11 400 validation response for `/analytics/users/123` |
| [step-12-no-cookie-user.txt](evidence/issue-17/step-12-no-cookie-user.txt) | Step 12 401 for `/analytics/users/<A id>` with no cookie |
| [step-12-no-cookie-me.txt](evidence/issue-17/step-12-no-cookie-me.txt) | Step 12 401 for `/analytics/me` with no cookie |
| [step-13-remove-member.txt](evidence/issue-17/step-13-remove-member.txt) | Step 13 DELETE response: 200 `{"data":{"removed":true}}` |
| [step-13-group-after-removal.json](evidence/issue-17/step-13-group-after-removal.json) | Group details after A was removed (3 members: C, U, N) |
| [step-13-coach-a-after-removal.txt](evidence/issue-17/step-13-coach-a-after-removal.txt) | C's 404 when reading A after the removal |
| [step-14-coach-self-unverified.json](evidence/issue-17/step-14-coach-self-unverified.json) | Step 14 raw 200 small payload for unverified C reading own id |
| [step-14-me-c-unverified.json](evidence/issue-17/step-14-me-c-unverified.json) | Step 14 raw 200 full empty body for unverified C calling `/analytics/me` |
| [step-14-verify-c.txt](evidence/issue-17/step-14-verify-c.txt) | Supplementary SQL output marking C verified (`UPDATE 1`) |
| [step-14-coach-self-verified.json](evidence/issue-17/step-14-coach-self-verified.json) | Step 14 raw 200 full empty body for verified C reading own id |
| [step-14-me-c-verified.json](evidence/issue-17/step-14-me-c-verified.json) | Step 14 raw 200 full empty body for verified C calling `/analytics/me` |
| [optional-1-readd.json](evidence/issue-17/optional-1-readd.json) | Optional 1 response to re-adding A (201) |
| [optional-1-group-after-readd.json](evidence/issue-17/optional-1-group-after-readd.json) | Group details after re-adding A (4 members) |
| [optional-1-coach-a-again.json](evidence/issue-17/optional-1-coach-a-again.json) | C's 200 read of A again, identical to step 7 |
| [optional-1-group-after-reread.json](evidence/issue-17/optional-1-group-after-reread.json) | Group details after the repeated removal (3 members) |
| [optional-1-reread.txt](evidence/issue-17/optional-1-reread.txt) | Repeated DELETE response (200) and the following 404 for C reading A |
| [optional-2-a-own-id.txt](evidence/issue-17/optional-2-a-own-id.txt) | A calling the coach route with A's own id while still a member: 404 with the step 8 body |
| [optional-3-u-no-header.txt](evidence/issue-17/optional-3-u-no-header.txt) | C reading U without `X-Requested-With`: 200 with the step 5 body |
| [final-state.txt](evidence/issue-17/final-state.txt) | Final database state after the run with all seeded rows retained |
