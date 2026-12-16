# AGENTS.md

Instructions for the coding agent working on **Trio**.

## Read First
Before any task, read `docs/PROJECT.md` (scope), `docs/TECH_STRUCTURE.md` (architecture, schema, algorithms, API), and `docs/ROADMAP.md` (current day and priorities). Do not contradict them. If a task conflicts with them, stop and say so.

## Project Documents
All project documents live under `docs/` (paths below are from the repository root).
- `docs/PROJECT.md`
- `docs/ROADMAP.md`
- `docs/TECH_STRUCTURE.md`
- `AGENTS.md` (this file, repo root)
- `docs/UI_UX_GUIDE.md`
- `docs/UI_UX_ADDENDUM.md`
- `docs/CONTRIBUTING.md`
- `docs/CODEFORCES_API_GUIDE.md`
- `docs/SECURITY.md`
- `docs/WORK_LOG.md` (running handoff record: current state plus one entry per major task)
- `docs/PROMPT_01_FOUNDATION.md` (first-task prompt, working file)
- `HANDOFF_FOR_EXTERNAL_AI.md` (handoff file for external assistants; local only, never committed)

Before any authentication, authorization, API, Codeforces, frontend-session, or infrastructure work, read `docs/SECURITY.md` and treat its MUST requirements (SEC-*) as acceptance criteria. Before any Codeforces integration work, read `docs/CODEFORCES_API_GUIDE.md` and complete its Day 1 verification checklist before depending on unverified API behavior. Before any frontend or UI work, read `docs/UI_UX_GUIDE.md` and `docs/UI_UX_ADDENDUM.md`. `docs/UI_UX_ADDENDUM.md` overrides `docs/UI_UX_GUIDE.md` where they conflict.

## Working Style
- Do one focused task at a time. Do not expand scope or refactor unrelated files.
- Deliver complete files, never diffs or partial snippets.
- Do **not** run smoke tests, verification scripts, or extra checks unless explicitly asked. Typecheck and run the specific tests the task mentions only when asked.
- Do not create files, packages, or features that were not requested. The only standing exception is `docs/WORK_LOG.md`, which the agent updates as described in the Work Log section.
- If something is ambiguous, ask one short question instead of guessing on important decisions.

## Hackathon Rules
- All application code is written during the sprint (Dec 16 to 20, 2026). Before the kickoff, only documentation may be written.
- All application code must be committed during the sprint (Dec 16 to 20). Teammates must not commit application code before the sprint.
- Pull requests from teammates are reviewed by the user, never merged by the agent unless the user explicitly says so.
- Commits must be small, incremental, and genuine. One concern per commit with a clear message.
- Never commit secrets, `.env` files, tokens, or API keys.
- The agent may create small commits, but only when the user explicitly tells it to commit. One concern per commit with a clear message. Use the git identity already configured on this machine and never change git config. Never run `git push`, never add or change remotes unless the user explicitly says so. No commits or pushes before the sprint starts on Dec 16, 2026 at 6 PM Cairo time.

## Work Log
`docs/WORK_LOG.md` is the running handoff record. It exists so the project can continue with a different assistant or account at any point.

- After every **major task**, append an entry to the bottom of `docs/WORK_LOG.md` before reporting the task as done. Major means: a completed feature or module, a schema or migration change, any auth, session, or security change, a deployment or infrastructure step, a dependency or tooling decision, a completed documentation round, or any decision the user made that changes scope or behavior.
- Entry format (max 15 lines): date and time in Cairo time; task title; status (`done`, `partial`, or `blocked`); what changed (files, one line each); decisions and the reason; how to verify (list the steps, do not run them); known issues and follow-ups; next step.
- The **Current State** section at the top of `docs/WORK_LOG.md` is rewritten, never appended, at every entry. It always states: sprint phase and day; what works now; what is in progress; what is next; environment facts (domain, hostnames, ports, how to run locally, how to deploy — never credentials); and the read-first file list for a new assistant.
- Never write secrets, tokens, passwords, private keys, or session values in the log.
- Decisions the user made in chat with another assistant must be recorded in the log as soon as the user tells the agent about them.
- Before Dec 16, 2026 at 6 PM Cairo time, the log records documentation work only. No application code exists before the sprint.

## Code Standards
- **TypeScript only.** React components are `.tsx`. No plain JavaScript files.
- `strict` mode on. No `any` unless unavoidable and justified in one short comment.
- Clean code, concise English comments only where the intent is not obvious. No commented-out code.
- Backend module layout: `routes.ts`, `controller.ts`, `service.ts`, `schemas.ts`. Controllers stay thin, logic goes in services.
- Codeforces HTTP calls only inside `server/src/integrations/codeforces`.
- Validate every input with Zod. Use Prisma only, no raw SQL string building.
- Response shape: `{ data }` on success, `{ error: { code, message } }` on failure. Paginated lists add `page`, `pageSize`, `total`.
- Use typed errors from `common/errors`. Never return stack traces or internal details.
- Frontend: feature folders, TanStack Query for server state, Tailwind for styling, reusable components in `components/ui`. Handle loading, empty, and error states.
- Icons come from `lucide-react` only.

## Security Rules (non-negotiable)
- Passwords: Argon2id.
- Session cookie: HTTP-only, Secure, SameSite=Strict. Mutating requests require the CSRF header.
- Every route that touches groups, plans, tasks, members, or another user's data must check **role and resource ownership or membership** in the backend.
- Handles are trusted only when `cf_verified_at` is set.
- Rate-limit login, register, sync, and verification endpoints.
- Respect the Codeforces rate limit (about 1 request per 2 seconds). Use the sync queue and cooldown. Never fetch full history repeatedly: sync incrementally.
- Never log passwords, tokens, or cookies.
- Never write server addresses, domain codes, voucher codes, API keys, or credentials into any committed file (the server address lives only in `HANDOFF_FOR_EXTERNAL_AI.md`, which is local only and never committed).
- No `$queryRawUnsafe`/`$executeRawUnsafe`, no `dangerouslySetInnerHTML`, no secrets in client bundles or logs (SECURITY.md §§4, 9, 10).
- Cross-group/out-of-scope resources return 404; strict Zod schemas reject mass-assignment attempts (SECURITY.md §3).
- Every security control must keep a usable recovery path for legitimate users (SECURITY.md "Security and User Experience Principles"): use an established rate-limiting library for per-IP limits, a delay for failed attempts per email, and a cap on concurrent Argon2id verifications, as described in SECURITY.md SEC-2.5. A "correct password is never delayed" property is a design intent, not a release gate. No CAPTCHA/MFA/confirmation-step defences without a documented need and revisit trigger.
- Sessions: 3h idle (sliding) / 24h absolute; expiry preserves page and form state and returns the user to the intended destination after re-login. No MFA in the MVP; future production requirement — ADMIN and COACH mandatory MFA before public production, STUDENT optional (SECURITY.md §13). Password recovery stays developer-assisted manual (independently established channel, never ask for the existing password, force change + invalidate sessions).

## Domain Rules
- Task status is computed, never stored: `SOLVED` only if the student has an AC on the problem with `submitted_at >= task.created_at`.
- Topic stats use unique problems per tag.
- Weakness, recommendation, and team scoring follow the formulas in `docs/TECH_STRUCTURE.md` section 4. Do not invent different ones without being asked.
- No AI or LLM features in the MVP.
- HTTPS on the domain is a Sprint Core gate (SECURITY.md SEC-8.4.1, ST-INF-02): valid TLS, HTTP redirecting to HTTPS, HSTS present.
- Dark mode is P1. Light theme is the default and the only theme that must be fully verified. Keep dark tokens defined in the CSS.
- Out of scope: bookmarks, admin dashboard, live contests, online judge, notifications, gamification.

## Testing
- Authorization tests are mandatory for every protected route (Vitest and Supertest).
- The **Sprint Core** rows of the SECURITY.md §11 test table are the release gate; the remaining rows are post-MVP. CORE tests must pass, with the Codeforces client mocked — never test against the live Codeforces API. A skipped security test counts as a failing test.
- Add tests only for what the current task covers, and only when the task asks for tests.

## Definition of a Finished Task
- Matches the spec files.
- Typed, validated, authorized.
- No unused code, no stray files, no secrets.
- `docs/WORK_LOG.md` has a new entry for this task (for major tasks) and its Current State section is up to date.
- Short summary of what changed and which files were touched. Nothing more.
