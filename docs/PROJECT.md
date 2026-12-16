# Trio: Project Definition

**Event:** Judge Hackathon 2026, BATU ICPC DevSec
**Sprint:** Dec 16 (6 PM Cairo) to Dec 20, 2026
**Type:** Web platform
**Team:** 3 registered members, 1 active developer. The other two members help with documentation, testing, design feedback, and issue triage.
**AI in MVP:** None

## 1. Problem

Competitive-programming students at BATU practice without structure. Nobody knows their real weak topics, coaches track progress by hand, and ICPC teams are formed by friendship instead of complementary skills.

## 2. Solution

One platform with a single workflow:

**Analyze -> Practice -> Train -> Team up**

All features run on the student's real Codeforces data. No feature requires other people to write content, so the product has value from the first user.

## 3. Modules

### 3.1 Analytics (P0)
- Register, then connect a Codeforces handle and **verify ownership** (compilation-error challenge).
- Sync profile (rating, max rating, rank) and submissions.
- Topic statistics: attempted, solved, solve rate, and verdict breakdown (WA / TLE / RTE / MLE) per tag.
- Weak-topic detection from simple statistics.

### 3.2 Problem Hub (P0)
- Problem catalogue imported from Codeforces.
- Search by name, filter by tag and rating range, open original problem.
- Rule-based recommendations: unsolved problems from weak topics within a suitable rating range.

### 3.3 Coach Workspace (P0)
- Create groups, add and remove members.
- Training plans with optional deadline.
- Assign problems to a whole group or one student.
- Progress from synced submissions (see rules in TECH_STRUCTURE.md).

### 3.4 Team Builder (P0, light)
- Members opt in with "Looking for a team".
- Coach selects 3 members, or clicks "Suggest team".
- System returns a balanced team with a **complementarity score** and a readable reason.
- Algorithm: brute force over combinations, no AI.

## 4. Roles and Permissions

Roles are per-membership, not exclusive. A user is `COACH` in the groups they own and `STUDENT` in the other groups they join.

| Capability | Student | Coach | Admin |
|---|---|---|---|
| View own analytics | Yes | Yes | No* |
| Browse problems, get recommendations | Yes | Yes | No* |
| Join groups, view own assignments | Yes | Yes | No* |
| Opt in to team search | Yes | Yes | No* |
| Create and manage own groups | No | Yes | No* |
| Create plans and assignments | No | Yes | No* |
| View progress of own groups | No | Yes | No* |
| Run Team Builder on group members | No | Yes | No* |
| Manage all users | No | No | No* |

\* In the MVP `ADMIN` is a **database-only role**: there are no admin endpoints and no admin UI, so no capability is granted through the application. Admin actions are direct database operations by the developer. Group capabilities are per membership: a COACH role in one group grants nothing in another group, and membership is checked on every request.

System roles are `USER` and `ADMIN`; group roles (`COACH`, `STUDENT`) are per membership. `SECURITY.md` is the source of truth for authorization.

All permissions are enforced in the backend.

## 5. Scope

### P0 (must ship)
- Auth, handle verification, sync
- Analytics with topic and verdict stats
- Problem Hub: search, filter, recommendations
- Groups, plans, tasks, progress
- Team Builder (light)
- Landing page
- Deployment on team VPS, SECURITY.md, README, demo video

### P1 (only if P0 is done and stable)
1. Rating history chart
2. Recent activity feed
3. Dark mode, theme toggle, and dark theme verification
4. Sync status UI polish (a basic sync indicator is P0)

### Out of MVP by decision
- Account relinking (handle is immutable after verification; replacing a Codeforces account is post-MVP, `SECURITY.md` §14)
- The full security test suite (only the Sprint Core rows of `SECURITY.md` §11 are the release gate)
- Admin UI (admin stays a database-only role)

### Deferred
- Bookmarks
- Admin dashboard (admin is a DB role only)
- Any AI feature
- Live contests, online judge, notifications, gamification, visualizer

## 6. Judging Alignment

| Criterion | Weight | Where we win |
|---|---|---|
| Impact and ICPC value | 30% | Real BATU problem: no structure, no team balance |
| Architecture, code, performance | 25% | Modular monolith, incremental sync, cached external API, matching algorithm |
| UI/UX and craftsmanship | 20% | Clean dashboards, charts, consistent design system |
| Security and DevSec | 15% | Handle ownership proof, backend authorization tests, SECURITY.md |
| Demo and presentation | 10% | One connected 3 to 5 minute story |

Special award: Best Security and Hardening (individual).

## 7. Demo Scenario (3 to 5 minutes)

1. Student registers, connects handle, completes ownership verification.
2. Dashboard shows rating, solved count, topic stats, and TLE/WA ratio per topic.
3. Problem Hub recommends unsolved problems in the weakest topic.
4. Coach creates a group and assigns problems.
5. Student solves one on Codeforces, then syncs. Task flips to SOLVED.
6. Coach sees updated progress.
7. Coach opens Team Builder, gets a balanced team with score and reason.
8. Closing: show the security tests and SECURITY.md.

Seed data is a fallback only and must be labeled.

## 8. Definition of Done

- Register, login, connect and verify Codeforces handle
- Analytics show profile, solved count, topic and verdict stats
- Problem search, filters, recommendations work
- Coach flow works end to end with correct task status
- Team Builder returns a valid scored team
- Deployed and reachable
- Authorization tests pass (unauthorized group, plan, member, and analytics access are rejected)
- No secrets in the repository or git history
- README, SECURITY.md complete
- 3 to 5 minute demo recorded and final form submitted before Dec 20, 11:59 PM
