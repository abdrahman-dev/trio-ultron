# Issue #16 — Analytics topic stats: weakness scores, verdict shares and weak tags

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/16
Repo: https://github.com/abdrahman-dev/trio-ultron
Checked on 19 December 2026.

I checked issue #16 on the local API on 19 December 2026. The route is server-side only, so there was no screen to use; every check went through HTTP requests and SQL. Steps 1–14 behaved exactly as the issue describes, and all three optional checks passed. Step 15's cleanup was deliberately not run because I was asked not to delete anything: I left all the seeded rows in the database and checked the empty response with a fresh signed-in account instead. No wrong number, missing field or defect turned up. Passwords, session cookies and database credentials are not written in this report or in the evidence.

## Machine and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`), Node `v24.11.0`, npm `11.21.3`, Git `2.56.1.windows.2`
- API `http://127.0.0.1:3000` (the local `.env` binds `HOST=127.0.0.1`, `PORT=3000`), client `http://localhost:5173/`, allowed origin `http://localhost:5173`
- PostgreSQL `18.7` on `localhost:5433`, database `trio`, accessed with `psql.exe`; `GET http://127.0.0.1:3000/api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before starting
- Before seeding, `problems` and `submissions` were both empty, no `issue16.%` users existed, and the reserved contest ids `900001`–`900099` and submission ids `910001`–`920099` had no rows
- Direct HTTP requests were sent to the API. Registration and login included `X-Requested-With: XMLHttpRequest`; the analytics GET calls used only the session cookie. The session cookie is named `trio_session` (`HttpOnly; Secure; SameSite=Strict`); cookie values are omitted from every log
- I registered four fresh accounts through `POST /api/v1/auth/register` (201 `{"data":{"message":"Account created. Log in to continue."}}`) and signed each in through `POST /api/v1/auth/login` (200, session cookie issued; value omitted). All four were regular accounts (`must_change_password = false`) and unverified (`verified = false`). Fresh `@trio.test` addresses were used instead of the issue's example emails; the fixed contest and submission ids were kept exactly. Passwords were strong local-only strings kept in the scratch scripts and are not recorded here or in the evidence

| Account | Display name | Email | Used for |
|---|---|---|---|
| A | `Issue16 Student A` | `issue16.student.a.20261219@trio.test` | Main flow, steps 1–14 |
| B | `Issue16 Student B` | `issue16.student.b.20261219@trio.test` | Per-account isolation, step 13 |
| C | `Issue16 Empty C` | `issue16.empty.c.20261219@trio.test` | Empty response without deleting rows (step 15 alternative) and optional 1 |
| D | `Issue16 Optional D` | `issue16.student.d.20261219@trio.test` | Optional 2 (two-then-three-problem tag) and optional 3 (raw `AC` verdict) |

## Step results

| Step | Result | What happened |
|---|---|---|
| 1. Empty analytics call | Pass | `GET /api/v1/analytics/me` with A's cookie returned 200 and empty `topics`, `weakTags` and `strongTags`; exact body below. |
| 2. Seed the main rows | Pass | SQL returned `INSERT 0 18` for 17 problems and 18 submissions; the untagged `No Tags` problem was included. |
| 3. Topics after seeding | Pass | 200 with six topics in order `geometry`, `strings`, `math`, `graphs`, `implementation`, `dp`; `No Tags` produced no topic. Full body below. |
| 4. `graphs` values | Pass | attempted 4, solved 3, solveRate 0.75, weakness 0.31000000000000005, counts WA 1 / TLE 1, shares WA 0.5 / TLE 0.5, `isWeak: false`, `isStrong: true`. |
| 5. `dp` values | Pass | attempted 1, solved 1, solveRate 1, weakness `null`, `enoughData: false`, both flags false, absent from `weakTags` and `strongTags`. |
| 6. `strings` values | Pass | attempted 3, solved 0, solveRate 0, weakness 1, shares WA 1 and rest 0, counts WA 3, `isWeak: true`. |
| 7. `implementation` values | Pass | attempted 3, solved 3, solveRate 1, weakness 0, all shares and counts 0, `isStrong: true`, `isWeak: false`. |
| 8. `geometry` CE-only values | Pass | attempted 3, solved 0, solveRate 0, weakness 1, all four shares 0, counts CE 3, `isWeak: true`. |
| 9. `math` values | Pass | attempted 3, solved 1, solveRate 0.3333333333333333, weakness 0.6666666666666667, counts MLE 1 and OTHER 1, shares MLE 1 and rest 0, `isWeak: true`, `isStrong: true`. |
| 10. Weak and strong lists | Pass | `weakTags` order `geometry`, `strings`, `math`; `strongTags` order `implementation`, `graphs`, `math`; `math` is in both and `dp` in neither. |
| 11. Add two more WA submissions | Pass | SQL returned `INSERT 0 2`; `graphs` attempted stayed 4 and solved stayed 3, counts became WA 3 / TLE 1, shares WA 0.75 / TLE 0.25, weakness 0.37857142857142856. |
| 12. Add a second accepted submission | Pass | SQL returned `INSERT 0 1`; `graphs` solved stayed 3 and solveRate stayed 0.75; counts and shares unchanged, weakness 0.35. |
| 13. Account B's own data | Pass | SQL returned `INSERT 0 1`; A still had six topics and no `brute force`, while B returned only `brute force` (attempted 1, solved 1, weakness `null`). |
| 14. No session cookie | Pass | 401 with `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`. |
| 15. Delete seeded rows | Skipped as written — alternative check passed | The DELETE cleanup was not run because of the no-deletion instruction. Fresh account C returned the empty 200 shape instead, and all seeded rows remain. |
| Optional: GET without `X-Requested-With` | Pass | C with only its session cookie returned 200 and the same empty body, so the header is not needed for this GET. |
| Optional: two then three attempted problems on a tag | Pass | D's `opt-tag` had attempted 2, solved 1, weakness `null`, `enoughData: false`; after adding a third problem it had attempted 3, solved 1, weakness 0.6666666666666667, `enoughData: true`. |
| Optional: raw `AC` verdict in the database | Pass | D's `ac-tag` showed attempted 1, solved 0, weakness `null`, counts OTHER 1, shares all 0. Raw `AC` is not treated as accepted. |

The request/response and SQL transcripts are in [api-transcript.txt](evidence/issue-16/api-transcript.txt), [sql-transcript.txt](evidence/issue-16/sql-transcript.txt) and [step-checks.txt](evidence/issue-16/step-checks.txt).

## Full JSON body from step 1

```json
{"data":{"id":"f8ea1cd5-ef44-4012-b052-74441485a07c","displayName":"Issue16 Student A","verified":false,"topics":[],"weakTags":[],"strongTags":[]}}
```

Raw file: [step-01-empty-a.json](evidence/issue-16/step-01-empty-a.json).

## Full JSON body from step 3

Raw single-line file: [step-03-topics.json](evidence/issue-16/step-03-topics.json). Expanded here for reading:

```json
{
  "data": {
    "id": "f8ea1cd5-ef44-4012-b052-74441485a07c",
    "displayName": "Issue16 Student A",
    "verified": false,
    "topics": [
      {
        "tag": "geometry",
        "attempted": 3,
        "solved": 0,
        "solveRate": 0,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 3,
          "OTHER": 0
        },
        "weakness": 1,
        "isWeak": true,
        "isStrong": false,
        "enoughData": true
      },
      {
        "tag": "strings",
        "attempted": 3,
        "solved": 0,
        "solveRate": 0,
        "verdictShares": {
          "WA": 1,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 3,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": 1,
        "isWeak": true,
        "isStrong": false,
        "enoughData": true
      },
      {
        "tag": "math",
        "attempted": 3,
        "solved": 1,
        "solveRate": 0.3333333333333333,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 1
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 1,
          "CE": 0,
          "OTHER": 1
        },
        "weakness": 0.6666666666666667,
        "isWeak": true,
        "isStrong": true,
        "enoughData": true
      },
      {
        "tag": "graphs",
        "attempted": 4,
        "solved": 3,
        "solveRate": 0.75,
        "verdictShares": {
          "WA": 0.5,
          "TLE": 0.5,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 1,
          "TLE": 1,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": 0.31000000000000005,
        "isWeak": false,
        "isStrong": true,
        "enoughData": true
      },
      {
        "tag": "implementation",
        "attempted": 3,
        "solved": 3,
        "solveRate": 1,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": 0,
        "isWeak": false,
        "isStrong": true,
        "enoughData": true
      },
      {
        "tag": "dp",
        "attempted": 1,
        "solved": 1,
        "solveRate": 1,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": null,
        "isWeak": false,
        "isStrong": false,
        "enoughData": false
      }
    ],
    "weakTags": [
      {
        "tag": "geometry",
        "attempted": 3,
        "solved": 0,
        "solveRate": 0,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 3,
          "OTHER": 0
        },
        "weakness": 1,
        "isWeak": true,
        "isStrong": false,
        "enoughData": true
      },
      {
        "tag": "strings",
        "attempted": 3,
        "solved": 0,
        "solveRate": 0,
        "verdictShares": {
          "WA": 1,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 3,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": 1,
        "isWeak": true,
        "isStrong": false,
        "enoughData": true
      },
      {
        "tag": "math",
        "attempted": 3,
        "solved": 1,
        "solveRate": 0.3333333333333333,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 1
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 1,
          "CE": 0,
          "OTHER": 1
        },
        "weakness": 0.6666666666666667,
        "isWeak": true,
        "isStrong": true,
        "enoughData": true
      }
    ],
    "strongTags": [
      {
        "tag": "implementation",
        "attempted": 3,
        "solved": 3,
        "solveRate": 1,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": 0,
        "isWeak": false,
        "isStrong": true,
        "enoughData": true
      },
      {
        "tag": "graphs",
        "attempted": 4,
        "solved": 3,
        "solveRate": 0.75,
        "verdictShares": {
          "WA": 0.5,
          "TLE": 0.5,
          "RTE": 0,
          "MLE": 0
        },
        "verdictCounts": {
          "WA": 1,
          "TLE": 1,
          "RTE": 0,
          "MLE": 0,
          "CE": 0,
          "OTHER": 0
        },
        "weakness": 0.31000000000000005,
        "isWeak": false,
        "isStrong": true,
        "enoughData": true
      },
      {
        "tag": "math",
        "attempted": 3,
        "solved": 1,
        "solveRate": 0.3333333333333333,
        "verdictShares": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 1
        },
        "verdictCounts": {
          "WA": 0,
          "TLE": 0,
          "RTE": 0,
          "MLE": 1,
          "CE": 0,
          "OTHER": 1
        },
        "weakness": 0.6666666666666667,
        "isWeak": true,
        "isStrong": true,
        "enoughData": true
      }
    ]
  }
}
```

## The six topics from step 3

| Tag | attempted | solved | solveRate | weakness | enoughData | verdictShares | verdictCounts | isWeak | isStrong |
|---|---|---|---|---|---|---|---|---|---|
| `geometry` | 3 | 0 | 0 | 1 | true | `{"WA":0,"TLE":0,"RTE":0,"MLE":0}` | `{"WA":0,"TLE":0,"RTE":0,"MLE":0,"CE":3,"OTHER":0}` | true | false |
| `strings` | 3 | 0 | 0 | 1 | true | `{"WA":1,"TLE":0,"RTE":0,"MLE":0}` | `{"WA":3,"TLE":0,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | true | false |
| `math` | 3 | 1 | 0.3333333333333333 | 0.6666666666666667 | true | `{"WA":0,"TLE":0,"RTE":0,"MLE":1}` | `{"WA":0,"TLE":0,"RTE":0,"MLE":1,"CE":0,"OTHER":1}` | true | true |
| `graphs` | 4 | 3 | 0.75 | 0.31000000000000005 | true | `{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0}` | `{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | false | true |
| `implementation` | 3 | 3 | 1 | 0 | true | `{"WA":0,"TLE":0,"RTE":0,"MLE":0}` | `{"WA":0,"TLE":0,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | false | true |
| `dp` | 1 | 1 | 1 | `null` | false | `{"WA":0,"TLE":0,"RTE":0,"MLE":0}` | `{"WA":0,"TLE":0,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | false | false |

The weakness values shown are the exact JSON numbers. `graphs` is `0.31000000000000005` rather than the rounded `0.31` in the issue prose, and `math` is `0.6666666666666667` rather than rounded `0.6667`; both follow the stated formula with normal JavaScript floating-point precision.

## `weakTags` and `strongTags` in step 10

- `weakTags`, in exact order: `geometry` (weakness 1), `strings` (weakness 1), `math` (weakness 0.6666666666666667)
- `strongTags`, in exact order: `implementation` (weakness 0), `graphs` (weakness 0.31000000000000005), `math` (weakness 0.6666666666666667)

`geometry` and `strings` tie at 1 and come back alphabetically. `math` appears in both lists, and `dp` appears in neither while its weakness is `null`. One shape detail: the response's `weakTags` and `strongTags` are arrays of the full topic objects, not bare tag strings; the tags and their order are exactly as above, and each entry repeats the fields shown in the `topics` table.

## `graphs` at steps 4, 11 and 12

| Point | attempted | solved | solveRate | weakness | verdictCounts | verdictShares | enoughData | isWeak | isStrong |
|---|---|---|---|---|---|---|---|---|---|
| Step 4 (baseline) | 4 | 3 | 0.75 | 0.31000000000000005 | `{"WA":1,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | `{"WA":0.5,"TLE":0.5,"RTE":0,"MLE":0}` | true | false | true |
| Step 11 (two extra WA on problem 900001) | 4 | 3 | 0.75 | 0.37857142857142856 | `{"WA":3,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | `{"WA":0.75,"TLE":0.25,"RTE":0,"MLE":0}` | true | false | true |
| Step 12 (second OK on problem 900002) | 4 | 3 | 0.75 | 0.35 | `{"WA":3,"TLE":1,"RTE":0,"MLE":0,"CE":0,"OTHER":0}` | `{"WA":0.75,"TLE":0.25,"RTE":0,"MLE":0}` | true | false | true |

At step 4 the four graph problems held five submissions with two failures (WA and TLE), so `failShare = 2 / 5 = 0.4` and weakness was `0.6 * (1 - 0.75) + 0.4 * 0.4 = 0.31000000000000005`. Step 11 added two WRONG_ANSWER submissions to problem 900001, which was already counted: attempted stayed 4 and solved stayed 3, while failures became 4 of 7 submissions, giving `0.6 * 0.25 + 0.4 * (4 / 7) = 0.37857142857142856` and shares WA 3/4, TLE 1/4. Step 12 added an accepted submission to problem 900002, which was already solved: solved stayed 3 and solveRate stayed 0.75, counts and shares did not change, and only the total submission count grew to 8 (failShare 4/8, weakness `0.35`). The extracted objects are also in [step-11-graphs.json](evidence/issue-16/step-11-graphs.json) and [step-12-graphs.json](evidence/issue-16/step-12-graphs.json).

## Account isolation, 401 and step 15

Step 13 seeded one problem (`brute force`) and one OK submission for account B. Account A's response still had the same six topics and no `brute force`; B's full answer had only `brute force`, with `attempted: 1`, `solved: 1`, `solveRate: 1`, `weakness: null`, `enoughData: false`, zero shares and zero counts. B's answer is saved in [step-13-account-b.json](evidence/issue-16/step-13-account-b.json).

Step 14 called the route with no cookie and returned HTTP 401:

```json
{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}
```

The response headers were `content-type: application/json; charset=utf-8`, `content-length: 69`, `etag: W/"45-JP7DVE0hDQzX+mcXoyobRGQOx68"`; the raw file is [401-no-cookie.txt](evidence/issue-16/401-no-cookie.txt).

Step 15's two DELETE statements were not run, in line with the instruction to delete nothing. Instead, fresh account C, which has no submissions, called the route and received the same empty shape as step 1: `{"data":{"id":"b13fd0f9-2e6f-4d7f-8bfe-e267e466297f","displayName":"Issue16 Empty C","verified":false,"topics":[],"weakTags":[],"strongTags":[]}}`. At the end of the run the database still held 4 `issue16` accounts, 22 seeded problems and 26 seeded submissions; see [final-state.txt](evidence/issue-16/final-state.txt).

## Optional checks

- **No `X-Requested-With` header on the GET:** account C's GET with only the session cookie returned 200 with the same empty body as above. All the other analytics GET calls also omitted that header and worked; only the POST requests that created the accounts sent it.
- **Two then three attempted problems on one tag:** after adding two optional-tag problems for account D (`Opt One` with WA and `Opt Two` with OK), `opt-tag` returned attempted 2, solved 1, solveRate 0.5, weakness `null`, `enoughData: false`, `verdictShares: {"WA":1,"TLE":0,"RTE":0,"MLE":0}`, `verdictCounts: {"WA":1,"TLE":0,"RTE":0,"MLE":0,"CE":0,"OTHER":0}`. After adding a third problem (`Opt Three` with RTE), it returned attempted 3, solved 1, solveRate 0.3333333333333333, weakness 0.6666666666666667, `enoughData: true`, `verdictShares: {"WA":0.5,"TLE":0,"RTE":0.5,"MLE":0}`, `verdictCounts: {"WA":1,"TLE":0,"RTE":1,"MLE":0,"CE":0,"OTHER":0}`. Saved in [optional-2a-opt-tag.json](evidence/issue-16/optional-2a-opt-tag.json) and [optional-2b-opt-tag.json](evidence/issue-16/optional-2b-opt-tag.json).
- **Raw `AC` verdict stored in the database:** a problem for account D with raw stored verdict `AC` produced `ac-tag` with attempted 1, solved 0, solveRate 0, weakness `null`, `enoughData: false`, `verdictShares: {"WA":0,"TLE":0,"RTE":0,"MLE":0}`, `verdictCounts: {"WA":0,"TLE":0,"RTE":0,"MLE":0,"CE":0,"OTHER":1}`. `AC` is not the Codeforces accepted string (`OK`), so it maps to OTHER and does not count as solved. Saved in [optional-3-ac-tag.json](evidence/issue-16/optional-3-ac-tag.json).

## Findings and notes

- No number, flag, envelope or status disagreed with the issue. The only differences from the issue text were presentation details: floating-point values were returned unrounded (`0.31000000000000005`, `0.6666666666666667`) and `weakTags`/`strongTags` contain full topic objects rather than tag name strings.
- Step 15 was not run as written only because the task instructions say not to delete anything; the empty-response requirement was checked on a fresh account instead. This is not an application defect, and the seeded rows were left in place.
- Fresh `@trio.test` accounts were used instead of the example emails, and they were created with the API endpoints because this task has no UI screen. All of them have `verified: false`, and the route still computed their stats as expected.
- Each SQL insert was reflected by the very next GET without a restart, so no stale cached response was seen. There were no 5xx responses or unexpected 4xx responses.
- No application code was changed for this verification.

## Evidence

All files are in [docs/evidence/issue-16/](evidence/issue-16/).

| File | What it is |
|---|---|
| [api-transcript.txt](evidence/issue-16/api-transcript.txt) | All 20 HTTP requests and responses: account registration/login (cookie values omitted) and the analytics calls for steps 1, 3, 11–15 and the optional checks |
| [sql-transcript.txt](evidence/issue-16/sql-transcript.txt) | All psql runs: the seed (`INSERT 0 18`), step 11 (`INSERT 0 2`), steps 12–13, the optional inserts and the final-state query |
| [step-checks.txt](evidence/issue-16/step-checks.txt) | The 34 PASS check lines, one set per step assertion and optional check |
| [step-01-empty-a.json](evidence/issue-16/step-01-empty-a.json) | Raw step 1 response body for account A before seeding |
| [step-03-topics.json](evidence/issue-16/step-03-topics.json) | Raw step 3 response body with all six topics and both top lists |
| [step-11-graphs.json](evidence/issue-16/step-11-graphs.json) | `graphs` topic object after the two extra failed submissions |
| [step-12-graphs.json](evidence/issue-16/step-12-graphs.json) | `graphs` topic object after the second accepted submission |
| [step-13-account-b.json](evidence/issue-16/step-13-account-b.json) | Account B's full analytics response after its one problem and submission |
| [401-no-cookie.txt](evidence/issue-16/401-no-cookie.txt) | Step 14 status, headers and exact body with no cookie |
| [optional-2a-opt-tag.json](evidence/issue-16/optional-2a-opt-tag.json) | `opt-tag` after two attempted problems: weakness `null` |
| [optional-2b-opt-tag.json](evidence/issue-16/optional-2b-opt-tag.json) | `opt-tag` after the third attempted problem: scored |
| [optional-3-ac-tag.json](evidence/issue-16/optional-3-ac-tag.json) | `ac-tag` for raw stored verdict `AC`: counted as OTHER, not solved |
| [final-state.txt](evidence/issue-16/final-state.txt) | Final psql output: the four accounts, all 22 problems, all 26 submissions and the retained-row counts |
