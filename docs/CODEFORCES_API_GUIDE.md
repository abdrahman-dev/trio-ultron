# Codeforces API Guide for Trio

Reference for the coding agent. Source: the official Codeforces API documentation (https://codeforces.com/apiHelp, https://codeforces.com/apiHelp/methods, https://codeforces.com/apiHelp/objects), read on Dec 10, 2026 and re-checked on Dec 11, 2026. Items marked **VERIFY** are not stated in the documentation and must be checked against a real response on Day 1 before the code depends on them.

## 1. Basics

- Base URL: `https://codeforces.com/api/{methodName}` with query parameters. Make the base URL configurable through an environment variable, because a mirror host may be needed if the main host blocks server requests (**VERIFY** from the VPS on Day 1).
- Every response is JSON with `status` (`"OK"` or `"FAILED"`). On `FAILED` there is a `comment` with the reason and no `result`. On `OK` there is a `result` whose shape depends on the method.
- **Rate limit: at most 1 request per 2 seconds.** Exceeding it returns `FAILED` with the comment "Call limit exceeded".
- All methods Trio needs work anonymously. Do not use API keys or secrets in the MVP.
- Timestamps (`creationTimeSeconds` and similar) are Unix **seconds**, not milliseconds.
- Pass `lang=en` on requests so localized fields (problem names, ranks) are deterministic English. The official documentation states no default or maximum for `user.status` `from`/`count` (https://codeforces.com/apiHelp/methods) — verify the accepted `count` on Day 1 (section 10).

## 2. Methods Trio Uses

| Method | Parameters | Returns | Used for |
|---|---|---|---|
| `user.info` | `handles` (required, semicolon-separated), `checkHistoricHandles` (default true) | List of User, in the same order as requested | Profile sync, handle existence check |
| `user.status` | `handle` (required), `from` (1-based index), `count` | List of Submission, **sorted by decreasing submission id** | Submission sync, handle verification |
| `user.rating` | `handle` (required) | List of RatingChange | Rating history (P1) |
| `problemset.problems` | `tags` (semicolon-separated, optional) | Object with `problems` and `problemStatistics` | Problem catalogue import |

Examples:
- `https://codeforces.com/api/user.info?handles=Fefer_Ivan`
- `https://codeforces.com/api/user.status?handle=Fefer_Ivan&from=1&count=100`
- `https://codeforces.com/api/problemset.problems`

Methods Trio does not need: contest.*, blogEntry.*, user.friends, recentActions, group.isManager, and anything requiring authorization.

## 3. Objects (fields Trio uses)

**User**: `handle` (string), `rank`, `maxRank` (strings, localized), `rating`, `maxRating` (integers), `lastOnlineTimeSeconds`, `registrationTimeSeconds`, `contribution` (integer), `friendOfCount` (integer), plus profile extras (`avatar`, `titlePhoto`, `country`, `city`, `organization`, `firstName`, `lastName`; `vkId`/`openId` only if shared). `email` appears only if the user shares it. **VERIFY:** the documentation marks `rank`/`rating`/`maxRank`/`maxRating` as ordinary fields (not "can be absent") and does not say whether unrated users omit them. Treat all four as optional until a real response confirms it.

**Problem**: `contestId` (integer, can be absent), `problemsetName` (string, can be absent; short name of a custom problemset such as `acmsguru`), `index` (string such as `A` or `B1`), `name`, `type` (`PROGRAMMING` or `QUESTION`), `points` (floating point, optional), `rating` (optional integer), `tags` (string list). Problems without `rating` exist and must be handled.

**ProblemStatistics** (second list in `problemset.problems`): `contestId`, `index`, `solvedCount`.

**Submission**: `id`, `contestId` (optional), `creationTimeSeconds`, `relativeTimeSeconds`, `problem` (Problem object), `author` (Party object), `programmingLanguage`, `verdict` (optional), `testset`, `passedTestCount`, `timeConsumedMillis`, `memoryConsumedBytes`, `points` (optional, IOI-style contests).

**Party** (inside `author`): `contestId` (can be absent), `members` (list of Member objects, each with `handle` and an optional `name`), `participantType` (enum: `CONTESTANT`, `PRACTICE`, `VIRTUAL`, `MANAGER`, `OUT_OF_COMPETITION`), plus optional `teamId`, `teamName`, `room`, `startTimeSeconds`, and `ghost` (boolean; a ghost party did not participate on Codeforces). Trio stores only the submission against the requested handle.

**RatingChange**: `contestId`, `contestName`, `handle`, `rank`, `ratingUpdateTimeSeconds`, `oldRating`, `newRating`.

Suggested TypeScript shapes (documentation only, adjust after verifying real responses):

```ts
interface CFResponse<T> { status: "OK" | "FAILED"; comment?: string; result?: T }

interface CFUser {
  handle: string;
  rating?: number; maxRating?: number;
  rank?: string; maxRank?: string;
}

interface CFProblem {
  contestId?: number; index: string; name: string;
  type: "PROGRAMMING" | "QUESTION";
  rating?: number; tags: string[];
}

interface CFSubmission {
  id: number; contestId?: number;
  creationTimeSeconds: number;
  problem: CFProblem;
  programmingLanguage: string;
  verdict?: string;
}

interface CFProblemsetResult {
  problems: CFProblem[];
  problemStatistics: { contestId?: number; index: string; solvedCount: number }[];
}
```

## 4. Verdicts

`Submission.verdict` is optional. When absent, `TESTING`, or `SUBMITTED`, the submission is not final: skip it and pick it up on the next sync.

Documented values include: `OK`, `FAILED`, `PARTIAL`, `COMPILATION_ERROR`, `RUNTIME_ERROR`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, `MEMORY_LIMIT_EXCEEDED`, `IDLENESS_LIMIT_EXCEEDED`, `SECURITY_VIOLATED`, `CRASHED`, `INPUT_PREPARATION_CRASHED`, `CHALLENGED`, `SKIPPED`, `TESTING`, `REJECTED`, `SUBMITTED`. (`WRONG_ANSWER` is listed twice in the official enum; it is one value.) `PRESENTATION_ERROR` appears in client libraries but is **VERIFY** against a real response before relying on it — it is not in the documented enum above.

`Submission.testset` is one of `SAMPLES`, `PRETESTS`, `TESTS`, `CHALLENGES`, or `TESTS1`…`TESTS10`.

Mapping to Trio verdicts:

| Codeforces | Trio |
|---|---|
| `OK` | AC |
| `WRONG_ANSWER` | WA |
| `TIME_LIMIT_EXCEEDED` | TLE |
| `RUNTIME_ERROR` | RTE |
| `MEMORY_LIMIT_EXCEEDED` | MLE |
| `COMPILATION_ERROR` | CE |
| anything else final | OTHER (counts as a failed attempt, not shown in the verdict chart) |

Store the raw Codeforces verdict string in the database and map on read, so the mapping can change without a migration.

## 5. Identity Rules

- A problem is identified by `(contestId, index)`. This matches the unique key in the schema.
- If `contestId` is absent, skip the problem and count it in a sync warning log. Do not crash.
- The same problem can appear in more than one contest (for example Div1 and Div2 copies). Treat them as separate problems in the MVP. Do not try to merge them.
- **Handle casing:** the official API pages do not state that handles are case-insensitive. Trio treats them as case-insensitive **as a precaution**: store the handle exactly as returned in `user.info` (canonical casing) and compare the lowercased form everywhere, including uniqueness checks and lookups. **VERIFY** on Day 1 that a differently-cased handle returns the same user rather than `FAILED`; the case-insensitive comparison must not depend on that answer.
- `user.info` has `checkHistoricHandles=true` by default, so an old handle may resolve to the user's current handle. After a successful `user.info`, **always store the handle from the response, not the one the user typed.** Pass `checkHistoricHandles=false` during verification so the user must type their current handle.

## 6. Pagination and Incremental Sync

`user.status` returns submissions sorted in **decreasing order of submission id** (newest first), with `from` as a 1-based offset and `count` as the page size.

Sync algorithm:
1. Read the highest known `cf_submission_id` **for this user** from the database (call it `lastKnownId`).
2. Fetch the first page (`from=1`, page size 100 for the first request, to keep payloads small).
3. Insert submissions with `id > lastKnownId`. Stop as soon as a page contains an id `<= lastKnownId`.
4. Otherwise fetch the next page (`from += pageSize`) and repeat.
5. Upsert on the unique pair `(user_id, cf_submission_id)` so that submissions shifting between pages during a sync cause no duplicates.
6. Store only final submissions, and compute `lastKnownId` as the maximum stored `cf_submission_id`. Skip submissions without a final verdict (absent, `TESTING`, or `SUBMITTED`): they are not stored, so the next sync re-fetches them on its first page(s) and stores them once final. An empty first page result is a successful sync that stores nothing new.

For a first sync of a user with a long history the loop makes many requests at 1 request per 2 seconds. Run syncs as background jobs, return immediately with `syncing` status, and let the UI poll the sync status endpoint (see `TECH_STRUCTURE.md` sections 4.2, 5, and 9 decision D2). **VERIFY** the maximum accepted `count` for `user.status` on Day 1 (the official documentation states no default or maximum).

## 7. Problem Catalogue Import

- `problemset.problems` returns the whole catalogue in one response (thousands of problems). Fetch it once on setup and then at most once a day.
- Join `problemStatistics` to `problems` on `(contestId, index)` if `solvedCount` is wanted.
- Upsert by `(cf_contest_id, cf_index)`. Do not delete problems that vanish from the response.
- Tags are a list of strings. Store as a Postgres text array with a GIN index.
- Problems may have no `rating`: store null, and exclude them from rating-range filters and recommendations.

## 8. Handle Ownership Verification (Compile-Error Challenge)

Flow, matching `TECH_STRUCTURE.md` section 4.1:

1. Pick a challenge problem (a fixed easy problem, configured in an environment variable).
2. Create a verification row with `issued_at` and `expires_at = issued_at + 5 minutes`. Save `issued_at` in Unix seconds.
3. The user submits a deliberately non-compiling solution to that problem from their Codeforces account.
4. On "Check now", call `user.status?handle=<handle>&from=1&count=100` (recent window; confirm the accepted `count` in the Day 1 probe).
5. Accept only if a submission exists with:
   - `problem.contestId` and `problem.index` equal to the challenge problem,
   - `verdict === "COMPILATION_ERROR"`,
   - `issued_at <= creationTimeSeconds <= expires_at` (submitted within the window; checking after expiry for an in-window submission is accepted — `TECH_STRUCTURE.md` section 9, decision D1).
6. On success, call `user.info?handles=<handle>&checkHistoricHandles=false`, store the canonical handle and its `registrationTimeSeconds` in the user row, set `cf_verified_at`, and consume the challenge row so it cannot be reused. Reject with a generic failure when that canonical handle or its registration time is already held by a different verified account (log a security event; never overwrite the other account).
7. Fail cleanly for: handle not found, no matching submission yet, verification expired, handle already verified by another account.

After verification the linked handle is **immutable in the MVP**: the application has no relink endpoint and never rewrites `users.cf_handle`. A change is a manual, audit-logged developer operation. At every profile sync, a **positive** `registrationTimeSeconds` mismatch fails the sync closed (stored data kept, security event logged, user told to contact the developer); a missing field never fails a sync; a rename with the same registration time is logged but does not rewrite the stored handle (`SECURITY.md` SEC-5.3, `TECH_STRUCTURE.md` section 3).

Compilation errors count as submissions and appear in `user.status` (**VERIFY** on Day 1 with a real account, including how long a compile error takes to appear).

## 9. Client Requirements

Build a single Codeforces client in `server/src/integrations/codeforces`:

- One shared request queue enforcing at least 2 seconds between requests to Codeforces across the whole server, not per user.
- Timeout on every request (about 15 seconds).
- On `FAILED` with "Call limit exceeded": wait and retry with backoff, up to a small maximum. Never retry in a tight loop.
- On other `FAILED` responses: throw a typed error carrying the `comment`.
- On network errors or a non-JSON response (HTML, Cloudflare page): throw a typed "Codeforces unavailable" error. The API layer then serves cached data and the UI shows the "Codeforces is unreachable" banner.
- Send a descriptive `User-Agent` header.
- Never log full response bodies in production.
- Per-user sync cooldown (for example 2 minutes) enforced by the server, not only the UI.

Typed errors the client should expose: `CFRateLimited`, `CFUnavailable`, `CFHandleNotFound`, `CFBadResponse`.

## 10. Day 1 Verification Checklist

No sync, verification, or catalogue code may depend on an item below until its probe passes. Record the verified answers in this file under a "Verified" heading once known. The official API pages do not state any of these values, so none can be resolved from documentation alone.

- [ ] **VPS reachability:** confirm requests to `https://codeforces.com/api` from the team VPS are accepted and not blocked by bot protection. If blocked, only then test a mirror host and keep the base URL configurable (`CF_API_BASE_URL`, `TECH_STRUCTURE.md` section 9 decision D8); the official documentation specifies only the official host.
- [ ] **Unknown-handle error text:** record the exact error `comment` returned for an invalid or unknown handle in `user.info` and `user.status`. Do not hardcode the text in advance; detect "not found" by `status: "FAILED"` plus a comment match verified against a real response.
- [ ] **Unrated users:** confirm whether unrated users omit `rating`/`maxRating`/`rank`/`maxRank` (assumed yes; treat all four as optional until confirmed).
- [ ] **`user.status` count:** probe the maximum accepted `count` (the documentation states no default or maximum). Lock the sync page size and the verification recent window to a verified value.
- [ ] **Catalogue size/latency:** measure the `problemset.problems` response size and latency to set the client timeout and refresh schedule.
- [ ] **Compile-error visibility:** with a real test account, submit a deliberate compile error and measure how long it takes to appear in `user.status`; this validates the D1 acceptance window in `TECH_STRUCTURE.md` section 9.

## Verified

Probed Dec 16-19, 2026 against the live API from the VPS and the developer machine. Only observed facts are recorded; anything not listed remains open.

- **VPS reachability - verified:** `https://codeforces.com/api` answers from the VPS; the production sync for a real verified handle completed, so the official host is not blocked and `CF_API_BASE_URL` stayed unchanged.
- **Unknown-handle error - partially verified:** Codeforces answers **HTTP 400** for an unknown handle. The exact `comment` text was not recorded, and the shared client currently maps any non-2xx response to `CFUnavailable`, so the UI reports "Codeforces is unreachable" instead of a handle-not-found message (open follow-up).
- **Unrated users:** not probed. The four rating fields stay optional in the schemas.
- **`user.status` count:** not probed. The sync page size stays at its conservative configured value.
- **Catalogue size/latency - partially verified:** `problemset.problems` imported **11,598 problems in 44.2 s** during the issue #21 catalogue run; the raw response size was not measured.
- **Compile-error visibility:** challenge creation, supersession, generic failure messages, and rate limits were verified on the live API; the success path (a real compile-error submission appearing in `user.status`) is still pending (issue #11).
