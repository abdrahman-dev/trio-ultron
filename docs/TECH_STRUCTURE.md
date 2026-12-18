# Trio: Technical Structure

## 1. Stack

| Layer | Choice |
|---|---|
| Frontend | React, TypeScript (TSX only), Vite, Tailwind CSS 4 (CSS-first), TanStack Query, lucide-react |
| Backend | Node.js **24** (pinned major), Express, TypeScript |
| DB | PostgreSQL **18**, Prisma ORM **7.x** (latest stable 7 release, exact pin) |
| Validation | Zod (shared schemas where possible) |
| Auth | Argon2id, HTTP-only session cookie |
| External | Codeforces API |
| Infra | Docker Compose, Nginx, GitHub Actions, team VPS (1 vCPU, 2 GB RAM, 20 GB disk) |
| Tests | Vitest and Supertest |

Architecture: **modular monolith**. One backend app, separated modules, no microservices.

**Version pins.** Node **24**, Prisma and `@prisma/client` at the latest stable **7.x** release pinned exactly, PostgreSQL **18**. *Why:* Prisma 7 supports Node 20.19, 22.12, and 24 and PostgreSQL up to 18; Prisma 8 is a release candidate; Node 26 and PostgreSQL 19 are outside Prisma 7 support. Every other package (Vite, React, Tailwind, Express, TanStack Query, React Router) resolves to its current stable version from official sources and is pinned exactly.

## 2. Repository Layout

```text
trio/
├── AGENTS.md
├── .gitignore
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   ├── feature_request.md
│   │   ├── task.md
│   │   └── config.yml
│   └── PULL_REQUEST_TEMPLATE.md
├── assets/
│   └── brand/
│       ├── trio-mark-color.svg
│       ├── trio-mark-black.svg
│       ├── trio-mark-white.svg
│       ├── trio-lockup-color.svg
│       ├── trio-lockup-white.svg
│       └── source/            (designer's original PNGs)
├── docs/
│   ├── PROJECT.md
│   ├── ROADMAP.md
│   ├── TECH_STRUCTURE.md
│   ├── SECURITY.md
│   ├── UI_UX_GUIDE.md
│   ├── UI_UX_ADDENDUM.md
│   ├── CONTRIBUTING.md
│   ├── CODEFORCES_API_GUIDE.md
│   ├── WORK_LOG.md
│   ├── PROMPT_01_FOUNDATION.md
│   └── TODAY_SECURITY_AND_UX_DECISIONS.md
├── README.md
├── docker-compose.yml
├── docker-compose.dev.yml
├── .env.example
├── .nvmrc
├── .npmrc
├── .editorconfig
├── server/
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── common/{middleware,errors,utils}/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── analytics/
│   │   │   ├── problems/
│   │   │   ├── coaching/
│   │   │   └── teams/
│   │   ├── integrations/codeforces/
│   │   ├── database/
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/
└── client/
    └── src/
        ├── app/
        ├── components/{ui,layout,charts}/
        ├── features/{auth,analytics,problems,coaching,teams}/
        ├── hooks/
        ├── lib/
        ├── services/
        ├── styles/
        └── types/
```

Each backend module contains `routes.ts`, `controller.ts`, `service.ts`, `schemas.ts`. Controllers are thin. Business logic lives in services. Application Codeforces HTTP details stay inside `integrations/codeforces`. The public Landing demo is the intentional browser-only exception: it makes credential-free, read-only `user.info` and `user.status` requests, paced about two seconds apart, for a recent submission window, validates the returned shapes before rendering, and falls back to a labeled sample when Codeforces is unavailable. It does not replace authenticated verification or incremental server sync; Nginx CSP explicitly allows `https://codeforces.com` as a connection source.

## 3. Database Schema

```text
users              id, email*, password_hash, display_name, system_role,
                   cf_handle*, cf_verified_at, cf_registration_time_seconds,
                   cf_rating, cf_max_rating, cf_rank,
                   looking_for_team, last_synced_at, must_change_password,
                   temp_password_expires_at, created_at
handle_verifications id, user_id, cf_handle, contest_id, problem_index,
                   issued_at, expires_at, verified_at
problems           id, cf_contest_id, cf_index, name, rating, tags[], url
                   unique(cf_contest_id, cf_index)
submissions        id, user_id, problem_id, cf_submission_id, verdict,
                   language, submitted_at
                   unique(user_id, cf_submission_id)
training_groups    id, name, description, owner_id, created_at
group_members      id, group_id, user_id, role (COACH|STUDENT), joined_at
                   unique(group_id, user_id)
training_plans     id, group_id, created_by, title, description, deadline, created_at
training_tasks     id, plan_id, problem_id, assigned_to (nullable), created_at
sessions           id, user_id, token_hash, expires_at
sync_jobs          id, user_id, status, next_from, started_at, finished_at, error,
                   submissions_seen, submissions_stored
rating_changes     id, user_id, cf_contest_id, contest_name, rank, old_rating,
                   new_rating, rating_update_time
                   unique(user_id, cf_contest_id)
```

`*` = unique. Indexes: `submissions(user_id, submitted_at)`, `submissions(user_id, problem_id)`, `group_members(user_id)`, `training_tasks(plan_id)`, `problems(rating)`, GIN on `problems.tags`. Uniqueness enforced by the database: `users(email)` (normalized, case-insensitive), `users(lower(cf_handle))` when set, `users(cf_registration_time_seconds)` among verified users only (partial unique index `WHERE cf_verified_at IS NOT NULL`), `submissions(user_id, cf_submission_id)`, and `group_members(group_id, user_id)`. There is no `cf_links` table in the MVP (account relinking is post-MVP, SECURITY.md §14).

Rules:
- `users.system_role` allowed values are USER and ADMIN.
- When a group is created, the owner automatically gets a `group_members` row with role COACH.
- A COACH membership exists only for the group owner in the MVP: creating a group gives the owner the COACH membership, and every other member is a STUDENT. A user may own several groups (COACH in each) and still be STUDENT in groups they joined without owning. There is no non-owner COACH.
- Personal analytics, Problem Hub, and recommendations are available to every user regardless of group roles.
- `cf_handle` is only trusted when `cf_verified_at` is set. Unverified handles are never shown to coaches or used in analytics.
- In every coach-facing view and in analytics-by-id, a member without `cf_verified_at` is shown as "Not verified" with no handle, rating, or analytics data returned by the API.
- `cf_registration_time_seconds` is captured from `user.info` at verification and stored on `users`. Every profile sync asserts it is unchanged; on a positive mismatch the sync fails closed, previously stored data is kept, a security event is logged, and the user is told to contact the developer (SECURITY.md SEC-5.3 — defence against abandoned/re-registered handles). A missing `registrationTimeSeconds` never fails a sync by itself.
- **The linked handle is immutable in the MVP:** once `cf_verified_at` is set, `users.cf_handle` cannot be changed through the application — there is no relink endpoint, no re-verification-in-place, and no archive flow. A change is a manual developer operation on the database, recorded in the security-event log (actor, target user, old/new handle, reason). A rename detected at sync time (same registration time, different returned handle) is logged as a security event and does **not** rewrite the stored handle. Replacing a Codeforces account is post-MVP (SECURITY.md §14).
- Developer-assisted password reset (SECURITY.md SEC-2.3): a cryptographically random (≥128-bit entropy), single-use temporary credential valid ≤1 hour (`temp_password_expires_at`; only its Argon2id hash is stored in `password_hash`, never plaintext in DB or logs) is delivered only through an independently established channel; issuance sets `must_change_password`, invalidates all existing sessions, and writes an audit security event (issuance/consumption/expiry, no credential material). The next login must change the password before any other action.
- Foreign keys everywhere. Deleting a user cascades to submissions and memberships. Deleting a group cascades to plans and tasks.
- No stored task status. It is computed.
- `cf_rating`, `cf_max_rating`, and `cf_rank` are nullable: unrated users may omit rating/rank fields in `user.info` (verify on Day 1, see `CODEFORCES_API_GUIDE.md`).
- The group owner's COACH membership cannot be removed: `DELETE /groups/:id/members/:userId` for the owner is rejected with an error response. **Only the owner may call this endpoint** (SECURITY.md SEC-3.6). Because no non-owner COACH exists in the MVP, member removal and every other coach-level function (plans, tasks, progress, Team Builder) are owner-only.
- `submissions.verdict` stores the raw Codeforces verdict string for final submissions only, and is never null for a stored row. Submissions with an absent verdict or `TESTING`/`SUBMITTED` are not stored and are re-fetched on the next sync. Trio labels (AC/WA/...) are derived on read.
- Problems are keyed by `(cf_contest_id, cf_index)`. Catalogue or submission problems without `contestId` are skipped and logged, never inserted. `problems.url` is constructed as `https://codeforces.com/problemset/problem/{cf_contest_id}/{cf_index}`. When a submission is stored, its embedded problem is upserted first so submissions never fail on a missing catalogue row.

## 4. Core Algorithms

### 4.1 Handle Ownership Verification
1. User submits handle. Server picks a problem (fixed, easy, rarely solved by accident) and creates a `handle_verifications` row with `issued_at` and `expires_at = issued_at + 5 min`. Issuing a new challenge supersedes (invalidates) the user's previous pending challenges. The typed handle is stored only on the verification row (compared case-insensitively); `users.cf_handle` is not set yet, so unverified handles cannot be squatted.
2. User submits a deliberately non-compiling solution to that problem on Codeforces.
3. Server calls `user.status?handle=X&from=1&count=100` (recent window; confirm the accepted `count` in the Day 1 probe, see `CODEFORCES_API_GUIDE.md` section 10) and looks for a `COMPILATION_ERROR` where `problem.contestId` **and** `problem.index` match the challenge problem and `issued_at <= creationTimeSeconds <= expires_at` (submitted within the window; see decision D1 in section 9).
4. If found: call `user.info?handles=X&checkHistoricHandles=false`. Reject with a generic failure when the canonical handle or its `registrationTimeSeconds` is already held by a **different** verified Trio account (log a security event; never overwrite the other account). Otherwise store the canonical handle in `users.cf_handle` and its `registrationTimeSeconds` in `users.cf_registration_time_seconds`, set `users.cf_verified_at`, and consume the challenge row so it cannot be reused. `users.cf_handle` is immutable from then on (section 3 rule); there is no relink or archive step in the MVP.

### 4.2 Sync
- Profile: `user.info`. Submissions: `user.status` with `from` (1-based) and `count` pagination. The official documentation states no default or maximum for `user.status` `from`/`count` (see `https://codeforces.com/apiHelp/methods`); page size follows the Day 1 probe in `CODEFORCES_API_GUIDE.md` section 10, starting at `count=100`. Pass `lang=en` on all Codeforces calls. Profile sync asserts `registrationTimeSeconds` is unchanged (section 3 rule; a rename is logged, the stored handle is never rewritten by the application).
- **Incremental:** stop when a known `cf_submission_id` for that user is reached (`lastKnownId` = the highest stored `cf_submission_id` for the user). Only final-verdict submissions are stored (see section 3 rules); non-final submissions are re-fetched on the next sync. An empty submission list is a successful sync that stores nothing new. Submissions are upserted on `(user_id, cf_submission_id)`, so a submission shifting between pages during a sync cannot duplicate.
- **Resume cursor for an interrupted first sync:** `sync_jobs.next_from` stores the next `from` offset to request. The job persists the cursor after each committed page, so a job interrupted by a restart or an upstream failure resumes at that page instead of re-walking the whole history; a completed sync clears the cursor and sets `last_synced_at`.
- Problem catalogue: `problemset.problems` (unfiltered) returns an object with `problems` and `problemStatistics` lists; import once and refresh rarely. Skip and log problems without `contestId`; never delete problems that vanish from a later response. Upsert each stored submission's embedded problem first (see section 3). **The import has no HTTP endpoint:** it is the developer-run command `npm run catalogue:import` executed on the server, and the command refuses a second run on the same calendar day unless `--force` is passed (SECURITY.md SEC-7.2/7.7, ST-API-05).
- Respect the Codeforces rate limit of at most 1 request per 2 seconds with one server-wide queue (not per user), timeouts, and typed errors with backoff on "Call limit exceeded" (see `CODEFORCES_API_GUIDE.md` section 9). Cache results.
- Sync runs as a background job (decision D2, section 9): `POST /users/me/sync` starts it and the UI polls sync status. Per-user sync cooldown is measured from the last sync **attempt** start, default 120 seconds (`SYNC_COOLDOWN_SECONDS`), enforced by the server with `retryAfterSeconds` returned while cooling down (SECURITY.md SEC-7.2).
- **Job admission (SECURITY.md SEC-7.8):** at most one queued or running sync job per user, and a global cap of 50 queued jobs. A second request while the user's job is still queued or running, or a request that would exceed the global cap, returns 429 with `retryAfterSeconds` before any Codeforces call.
- Handle empty accounts, invalid handles, and API downtime with clear errors; on Codeforces failure serve cached data and show the unreachable banner from `UI_UX_ADDENDUM.md` section 8.

### 4.3 Topic Statistics
Computed per tag over **unique problems** (not raw submissions):
- `attempted` = unique problems tried
- `solved` = unique problems with at least one AC
- `solveRate = solved / attempted`
- Verdict breakdown: share of non-AC submissions by WA, TLE, RTE, MLE
- `attempted` counts every stored final submission, including CE and other final verdicts mapped to OTHER. Verdict-breakdown shares are normalized over WA+TLE+RTE+MLE submissions only, so the four displayed shares sum to 100% (decision D5, section 9).

### 4.4 Weakness Score
For tags with `attempted >= 3` (minimum sample):

```
weakness = 0.6 * (1 - solveRate) + 0.4 * failShare
```

where `failShare` is the fraction of all submissions on that tag that are non-AC. Higher means weaker. Return the top 3 weak and top 3 strong tags. This is an indicator, not a measure of ability.

### 4.5 Recommendations
1. Effective rating `r` = `cf_rating` rounded to nearest 100 (default 800 if unrated).
2. Candidate pool: unsolved problems (no stored AC submission) with a non-null rating in `[r - 100, r + 300]` and at least one of the top 3 weak tags from section 4.4.
3. Score = `sum(weakness of matching tags) - |problem.rating - (r + 100)| / 200`.
4. Return top N, deterministic ordering with ties broken by problem id.

### 4.6 Task Status
For task T assigned to student S (or each member when `assigned_to` is null):
- `SOLVED` if S has an AC submission on `T.problem` with `submitted_at >= T.created_at`
- otherwise `PENDING`
- if plan has a deadline and it passed while PENDING, show `OVERDUE` (derived in the response, not stored)

Solving before assignment does not count.

- A task with `assigned_to` set counts only in that student's personal progress.
- A task with `assigned_to` null is a group task. Group progress bar = solved (member, task) pairs divided by total (member, task) pairs, over group tasks only, counting only STUDENT members (COACH excluded). Group progress is `null` when a group has no group tasks or no STUDENT members, and the UI shows a dash with the text "No tasks yet".
- Task status `OVERDUE` is derived. A plan is `OVERDUE` if its deadline passed and any of its tasks (group or individual) is still `PENDING` for any assigned student.

### 4.7 Team Builder
Candidates: members of the selected group with role STUDENT, `looking_for_team` true, a verified handle, and at least one completed sync.

For each member build a strength vector over tags: `strength(tag) = solveRate * min(1, attempted / 10)`.

For each combination of 3 candidates (brute force, `C(n,3)` is small):

```
coverage  = average over tags of max(strength of the 3 members)
overlap   = average over tags of min(strength of the 3 members)   # penalize redundancy
spread    = (maxRating - minRating) / 1000                        # penalize big gaps
score     = 100 * (0.6 * coverage + 0.2 * (1 - overlap) - 0.2 * min(spread, 1))
```

Clamp score to 0..100. Return the top team with a reason built from templates: for each member, their best tag the others lack. Cap candidates at 60 members per request. Candidates are sorted by rating descending with null ratings last. The API returns the first 60 and includes `truncated`, which is true only when more than 60 candidates were excluded or cut. Null ratings sort last and count as 0 in `spread` (decision D5, section 9). Team suggestion scoring uses the same capped, sorted pool as the candidates endpoint.

The Team Builder page derives its owner-visible member readiness from existing owner-authorized group details (`GET /groups/:id`) and the candidate pool, with no readiness endpoint or authorization change. Opt-in is inferred as absent only for verified, synced students absent from an untruncated candidate list; before verification or sync it is shown as `Unknown`, and when the candidate pool is truncated the remaining verified and synced members are marked as not shown because the list is capped at 60.

## 5. REST API (`/api/v1`)

**System**

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Liveness check: unauthenticated, no database call, returns `{ data: { status: "ok" } }` |

**Auth and users**

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Register |
| POST | /auth/login | Login |
| POST | /auth/logout | Logout |
| POST | /auth/change-password | Change password (current session required; forced change and normal changes) |
| GET | /auth/me | Current user |
| PATCH | /users/me | Update profile, team-search flag |
| POST | /users/me/codeforces/challenge | Start handle verification |
| POST | /users/me/codeforces/verify | Check verification |
| POST | /users/me/sync | Trigger sync (background job) |
| GET | /users/me/sync/status | Sync job status, last synced at, cooldown `retryAfterSeconds` |

**Analytics**

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /analytics/me | Own analytics: profile, topic/verdict stats, weak/strong tags |
| GET | /analytics/me/activity | Own recent submissions feed (`limit` 1–20, default 8) |
| GET | /analytics/me/rating-history | Own Codeforces contest rating changes, oldest first |
| GET | /analytics/users/:id | Coach view (authorized only) |

**Problems**

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /problems | Search and filter, paginated |
| GET | /problems/:id | Details |
| GET | /problems/recommended | Recommendations |
| GET | /problems/tags | Tag list |

**Coaching**

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /groups | Create group |
| GET | /groups | Accessible groups |
| GET | /groups/:id | Group details |
| POST | /groups/:id/members | Add member |
| DELETE | /groups/:id/members/:userId | Remove member (group owner only; any other member gets 403) |
| POST | /groups/:id/plans | Create plan |
| GET | /groups/:id/plans | List plans |
| GET | /plans/:id | Member-authorized plan task view (students see only their applicable tasks) |
| POST | /plans/:id/tasks | Assign problems |
| GET | /plans/:id/progress | Progress |

**Teams**

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /groups/:id/team-candidates | Opted-in members with strength profile |
| POST | /groups/:id/team-score | Score a chosen team of 3 |
| GET | /groups/:id/team-suggestion | Best suggested team |

Conventions: JSON responses as `{ data }` on success and `{ error: { code, message } }` on failure. Paginated lists return `{ data, page, pageSize, total }`. Never leak stack traces in production. For any member without `cf_verified_at` in coach-facing member representations (members list, analytics-by-id, team candidates, plan progress), responses contain only `id`, `displayName`, and `verified: false`; all other fields are omitted. This restriction does not apply to the user's own responses (`/auth/me`, challenge, sync status), which the owner needs to complete verification and sync.

Route ordering: register `/problems/recommended` and `/problems/tags` before `/problems/:id` so the static segments are not captured as an id.

Payload notes (MVP contracts):
- `POST /groups/:id/members` body: `{ "email": string }` for a registered user (decision D4, section 9). Returns the member summary (full fields only if verified, per the rule above).
- `POST /plans/:id/tasks` body: `{ "problemIds": string[], "assignedToUserId": string | null }`; `null` creates a group task.
- `GET /auth/me` returns the current user's explicit DTO, including `createdAt` for the Profile join date. `PATCH /users/me` accepts a strict object with at least one of `{ displayName, lookingForTeam }`; `displayName` is trimmed and validated to 1–80 characters, and neither field is required when the other is present. Unknown account fields are rejected (SECURITY.md SEC-3.5).
- `POST /users/me/codeforces/challenge` returns `{ contestId, index, url, expiresAt }`. `POST /users/me/codeforces/verify` returns `{ verified: true, handle }` on success.
- `POST /auth/change-password` body: `{ "currentPassword": string, "newPassword": string }`; requires the current session, validates the new password against the SECURITY.md SEC-2.2 policy, rotates the session token, invalidates the user's other sessions, and clears `must_change_password` / `temp_password_expires_at` (SECURITY.md SEC-2.11). It is the only route that sets a password after registration.
- `POST /users/me/sync` returns the started job summary; `GET /users/me/sync/status` returns `{ status, lastSyncedAt, retryAfterSeconds }` (decision D2, section 9). A refused start (cooldown, SEC-7.8 job caps) returns 429 with `retryAfterSeconds`.
- `GET /problems` query: `search`, `tags` (repeatable or comma-separated), `ratingMin`, `ratingMax`, `page`, `pageSize`. When a rating bound is present, null-rated problems are excluded.
- `GET /groups/:id/team-candidates` returns `{ candidates: [...], truncated: boolean }` inside `data` (not the paginated-list shape).
- `GET /plans/:id/progress` returns `{ planStatus, groupProgress, tasks: [{ taskId, problemId, assignedToUserId, students: [{ userId, status }] }] }` with `groupProgress` null per section 4.6.
- `GET /analytics/me` and `GET /analytics/users/:id` return per-tag rows: `{ tag, attempted, solved, solveRate, verdictShares: { WA, TLE, RTE, MLE }, weakness, isWeak, isStrong, enoughData }`, where `enoughData` is false below the section 4.4 minimum sample.

## 6. Frontend Pages

Current routes (`client/src/app/router.tsx`):

- Landing (`/`; public student-focused React page with always-visible floating header, live pointer-reactive 3D hero mark, product sections, and interactive Codeforces, Graph Lab, and Team Builder demos; uses the dedicated public layout without app chrome)
- Register (`/register`), Login (`/login`)
- Dashboard (`/dashboard`; guarded entry point and module links)
- My Practice (`/practice`; student-facing aggregate of open assigned tasks, weak topics, recommended problems, sync status, and quick actions)
- Profile (`/profile`; editable display name, read-only email and join date, Codeforces identity/rating, team-search preference and readiness, and change-password access)
- Codeforces account and handle verification (`/codeforces`)
- Change password (`/change-password`)
- Analytics (`/analytics`; topic stats, verdict shares, weak/strong tags, weak-topic links to filtered Problem Hub)
- Problem Hub (`/problems`; recommendations, search/filters, pagination; tag filters are deep-linkable through `?tag=`)
- My groups (`/groups`), Group details (`/groups/:groupId`; `Members` and `Plans` tabs), Plan details (`/groups/:groupId/plans/:planId`; coach progress or student task view)
- Team Builder (`/team-builder`; standalone module with owned-group selector, owner-only member readiness, candidate strong/weak tags, result score bar and contributing tags, insufficient-candidate guidance, and 429 countdown)
- Not found

There is no separate Problem detail route (cards link to Codeforces) and no separate Coach dashboard route; coach plan progress lives on the plan page. Persistent navigation, Dashboard next-step/assigned-task visibility, Analytics weak-topic deep links to Problem Hub, and Team Builder readiness/result polish are implemented; no approved P0 product polish remains pending. **My Practice** is implemented as a client-only aggregation page (`/practice`) over existing endpoints, authorized by the owner on Dec 17 ahead of the remaining P1 items; it added no API, schema, or scoring change.

## 7. Security Baseline

Normative security requirements (with requirement IDs and acceptance tests) live in `SECURITY.md`; this section is a summary. If the two conflict, the stricter rule applies until they are reconciled. The **Sprint Core** rows of `SECURITY.md` §11 are the release gate; the remaining (POST-MVP) rows are not.

- Argon2id password hashing (parameters per SECURITY.md SEC-2.1)
- Session in HTTP-only, Secure, SameSite=Strict cookie. CSRF protection via SameSite plus the required custom header `X-Requested-With: XMLHttpRequest` on every mutating request, including login/register/logout (SECURITY.md SEC-4.3.1)
- Zod validation on every input
- Backend authorization by role **and** resource ownership (group membership checks on every group, plan, task, analytics-by-id route)
- Unverified handles in coach-facing views and analytics-by-id: for any member without `cf_verified_at`, responses contain only `id`, `displayName`, and `verified: false`; all other fields are omitted.
- Prisma parameterized queries only
- Rate limits: login, register, sync, verification
- CORS restricted to known origins, Helmet headers
- Secrets only in env vars. `.env` ignored. Run a secret scan before every push and before submission.
- Generic error messages in production
- `npm audit` before submission
- Authorization test suite covering: member accessing another group, student creating plans, student reading another user's analytics, coach touching another coach's group, unverified handle use, expired verification
- Codeforces client: one server-wide queue pacing requests to at most 1 per 2 seconds, per-request timeouts, typed errors with backoff on "Call limit exceeded", `lang=en`, descriptive `User-Agent`, and no logging of full response bodies (see `CODEFORCES_API_GUIDE.md` section 9). No Codeforces API keys or secrets are used in the MVP.
- `SECURITY.md` is the normative specification (threat model, SEC-* requirements, ST-* acceptance tests). Its Day 5 final revision must record only controls actually implemented with test evidence, plus backup-restore verification and secret-scan results.
- Out-of-scope resources return 404 (not 403) to authenticated non-members, preventing cross-group id enumeration; 403 is reserved for function-level denials on visible resources (SECURITY.md SEC-3.3).

## 8. Deployment

The server is **1 vCPU, 2 GB RAM, 20 GB disk**. That is the budget every deployment decision below is written for.

**Team server (given by the organizers, Dec 16, 2026).** One Ubuntu machine at Fondation Simafri, **1 vCPU, 2 GB RAM, 20 GB disk**, reachable by SSH with the team key only (no password). Initial login is `root` on a non-standard port; **the address and port are held by the developer and are never written into the repository** — in every document and chat it is "the team server (address held by the developer)". The provider **wipes the server on Dec 23, 2026**: all code must live on GitHub, and anything needed after Dec 23 is exported before then (see `ROADMAP.md` Phase 2). Abuse — mass scanning, crypto mining, anything abusive — means immediate suspension. The team domain is registered by the developer through gen.xyz and pointed at this server with an A record; the first-boot hardening order (non-root sudo user first, then disable root login and passwords) and the root-login exception are in `SECURITY.md` §8.

- Docker Compose: `server`, `client` (static build served by Nginx), `postgres`.
- Public origin (Dec 19, 2026): the Vercel deployment `https://trio-ultron.vercel.app` serves the client and proxies `/api/*` to the VPS. The team domain reaches the VPS directly over IPv6 (AAAA only) because the provider NAT forwards only SSH on IPv4. `FRONTEND_ORIGIN` names the Vercel origin.
- **Application images are never built on the VPS.** Build them in GitHub Actions or on the developer machine, push them to a registry, and pull them on the VPS; the box only runs `docker compose pull` plus `up -d`. A build on 2 GB risks the OOM killer taking Postgres down with it.
- **2 GB swap file** created during the Day 2 hardening, so a spike pages instead of OOM-killing a container.
- **Docker log rotation** configured (e.g. `json-file` with `max-size: 10m`, `max-file: 3`) so a chatty container cannot fill 20 GB.
- **Conservative PostgreSQL memory settings** (a small `shared_buffers`, low `work_mem`/`max_connections`) sized for 2 GB shared with Node and Nginx.
- Nginx reverse proxy with HTTPS on the team domain — release prerequisite, not optional: the Secure session cookie and HSTS require it (SECURITY.md SEC-8.4.1 supersedes any "if available" wording). The domain is registered by the developer (gen.xyz free one-year `.xyz`; the organizer code stays in WhatsApp, never in the repository); registration happens early Day 1 so DNS propagates before Day 2 TLS.
- GitHub Actions: lint, typecheck, test on push, and the image build/push.
- SSH key auth only on the VPS, firewall allows 22, 80, 443.
- Daily DB backup script.
- Deploy a first version on Day 1 or 2, not on Day 5.

**Organizer and sponsor offers (informational, none used).** Tin ($300 compute credit via registration link), Memgraph Enterprise license, n8n Cloud Pro license (emailed to the team leader), Abliterator (limited access by email), ClouDNS Premium (6-month team voucher, optional DNS), and the gen.xyz domain (used only for DNS, above). **None of these is part of the MVP stack.** Adopting any of them requires a documented reason and an explicit scope decision; until then they stay out of the architecture, the dependencies, and the repository. Voucher codes, registration codes, and license keys are never written into the repository.

## 9. Implementation Decisions to Confirm and Day 1 Prerequisites

The items below are **recommended defaults, not silent decisions**: implement them as written unless the user confirms a change before or during Day 1. Each entry states the recommendation and why.

- **D1 — Verification acceptance window.** Accept a compile-error submission created within `[issued_at, expires_at]` even if "Check now" happens shortly after expiry; supersede previous pending challenges when a new one is issued. *Why:* compile errors may take time to appear in `user.status`; the submission timestamp, not the check timestamp, is the security-relevant proof.
- **D2 — Sync execution and cooldown (required by SECURITY.md).** Persist sync jobs in a `sync_jobs` table (`user_id`, `status`, `next_from`, `started_at`, `finished_at`, `error`, counts seen/stored) and expose them via `GET /users/me/sync/status`; cooldown is 120 seconds from the last attempt start (`SYNC_COOLDOWN_SECONDS`, server-enforced, `retryAfterSeconds` in the status response), plus the per-user and global job caps of SECURITY.md SEC-7.8. *Why:* first syncs can need hundreds of rate-limited requests, so they must be background jobs that survive restarts, resume from `next_from` after an interruption, and can drive the UI syncing/cooldown states; `last_synced_at` alone cannot express those states or a failed-attempt cooldown.
- **D3 — Pending handle storage.** Keep the typed handle only on `handle_verifications` (compared case-insensitively) and set `users.cf_handle` only after successful verification, from the canonical `user.info` response with `checkHistoricHandles=false`. *Why:* prevents unverified handle squatting on the unique column and historic-handle alias collisions.
- **D4 — Adding group members.** `POST /groups/:id/members` takes the registered user's `email` (MVP; no user-search endpoint). *Why:* coaches manage a known roster; a search endpoint would expose user enumeration/PII surface that the unverified-member rule is designed to avoid. Alternative if the user prefers: search by platform `display_name` returning only `id`/`displayName` summaries.
- **D5 — Analytics denominators and null ratings.** `attempted` counts all stored final submissions (including CE/OTHER); verdict shares are normalized over WA+TLE+RTE+MLE; null ratings sort last and count as 0 in Team Builder `spread`. *Why:* the segmented verdict bar must sum to 100%, and one consistent null rule avoids undefined arithmetic.
- **D6 — Badge neutral and background tokens.** `neutral 500` (already named in `UI_UX_ADDENDUM.md`) is defined as a real token, `--neutral-500`, in `UI_UX_GUIDE.md` section 2.4. Semantic badge *background* tints (only `success-bg` exists today) are defined as light-theme tokens during Day 3 UI implementation and must pass light-theme contrast checks; dark tints are deferred with dark mode (P1). *Why:* CE/PENDING badges currently reference a color that is not a token, and badge backgrounds are otherwise unspecified.
- **D7 — Runtime and environment prerequisites.** Pin Node **24** via `.nvmrc` and `engines`, pin Prisma/`@prisma/client` to the latest stable **7.x** release and PostgreSQL to major **18**, and commit lockfiles on Day 1 (`lucide-react` follows the exact-pin rule in the UI documents). `.env.example` must list at least: `NODE_ENV`, `HOST`, `PORT`, `FRONTEND_ORIGIN`, `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `CF_API_BASE_URL` (default `https://codeforces.com/api`), `SYNC_COOLDOWN_SECONDS=120`, `CHALLENGE_CONTEST_ID`, `CHALLENGE_INDEX`, `TRUST_PROXY_HOPS` (`0` local dev, `1` behind Nginx). There is **no session secret** in the list: sessions are opaque random tokens stored only as SHA-256 hashes (SECURITY.md SEC-2.6), so nothing needs to be signed. Application entity ids are UUIDs; Codeforces ids are stored as integers. *Why:* the VPS, local dev, and CI must run identical versions, and the challenge problem, cooldown, and proxy hop count must be configurable without code changes.
- **D8 — Codeforces base URL.** Default to the official `https://codeforces.com/api` only. Use a mirror host (`CF_API_BASE_URL`) only if the Day 1 VPS probe shows the official host blocking requests **and** the mirror is verified equivalent; do not assume a mirror exists. *Why:* the official documentation specifies only the official host.

Day 1 prerequisites (no sync, verification, or catalogue code may depend on an unverified item until its probe passes): complete every probe in `CODEFORCES_API_GUIDE.md` section 10 and record the verified answers there — VPS reachability of the official host, exact unknown-handle FAILED comment, unrated-user field presence, accepted `user.status` `count`, catalogue response size/latency, and compile-error visibility delay with a real test account. `README.md` is a Day 5 deliverable. `SECURITY.md` is the normative pre-implementation specification (created in preparation); its Day 5 final revision must record only controls actually implemented, with §11 test evidence, and must not claim controls that do not exist.
