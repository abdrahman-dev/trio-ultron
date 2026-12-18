# Trio: Roadmap

Times are Cairo time. Hackathon rule: **all application code must be written during the sprint** and commit history is verified. Before Dec 16 only documents and design are allowed.

## Phase 0: Preparation (Dec 7 to Dec 15), no application code

| Date | Task |
|---|---|
| Dec 7 | Lock idea and scope (done). Project docs ready. |
| Dec 8 to 9 | Design UI in Figma or on paper: landing, dashboard, analytics, problem hub, group page, team builder. Choose color palette and fonts. |
| Dec 8 to 9 | Read Codeforces API docs. Note the rate limit and response shapes. |
| Dec 10 | **Registration opens.** Register early. Team of 2 is valid (we register 3). |
| Dec 10 to 12 | Prepare the VPS plan, Nginx and Docker approach, and the security test checklist on paper. |
| Dec 13 to 14 | Final review of PROJECT.md, TECH_STRUCTURE.md, CODEFORCES_API_GUIDE.md, and SECURITY.md. Write the demo script draft. |
| **Dec 15, 11:59 PM** | **Registration deadline (mandatory, miss it and the team is out).** Do it by Dec 12 at the latest. |
| Dec 7 to 15 | Docs stay local until the sprint starts. No GitHub push before Dec 16. |
| Dec 7 to 15 | Teammates read PROJECT.md, ROADMAP.md, and CONTRIBUTING.md. No application code from anyone before Dec 16. |

You may use the preparation days to test the Codeforces API from a scratch script outside the repository, but do not commit it.

## Phase 1: The Sprint

Day 1 starts at 6 PM, so it is a half day. Plan it that way. The organizers do not provide a ready domain: the developer registers the free one-year `.xyz` domain on Day 1 so DNS has time to propagate. Public HTTPS is not required on Day 1 — TLS on the team domain lands on Day 2.

**Progress (Dec 19, 2026):** every Day 1–4 implementation item is complete, and the public site is `https://trio-ultron.vercel.app`. Of the P1 list, dark mode and the recent activity feed are shipped; rating history remains. Still open: the Codeforces probe results recorded in `CODEFORCES_API_GUIDE.md`, the Day 5 close-out (final deploy smoke check, Sprint Core evidence, README, demo recording, final submission), the database dump before the Dec 23 wipe, and the remaining GitHub testing issues. The checkboxes below are the original plan; `WORK_LOG.md` is the live state.

### Day 1, Wed Dec 16: Foundation (6 PM onward)
- [ ] **Register the team domain** and create its **A record** at the team server (address held by the developer): free one-year `.xyz` from gen.xyz, the registration code came in the team WhatsApp group — never write the code in the repository. Add an AAAA record too if an IPv6 address was given. Do this first so DNS has time to propagate
- [ ] Create repo, structure, Docker Compose, `.env.example`, `.gitignore`
- [ ] Prisma schema and first migration
- [ ] Auth with sessions: register, login, logout, me, session cookie, middleware (Argon2id parameters, session and CSRF rules per `SECURITY.md` sections 2–4; change-password and the rate limits are Day 3 work)
- [ ] One Codeforces reachability probe from the VPS (`https://codeforces.com/api` answers from the server, not blocked by bot protection), recorded in `CODEFORCES_API_GUIDE.md` section 10 — SSH access is enough, no containers needed today
- [ ] Frontend scaffold with routing and layout
- [ ] **Mandatory Day 1 check-in form** (opens Dec 16, 6 PM, closes Dec 17, 11:59 PM)
- [ ] Commits are made in small, real steps, only when the user asks the agent to commit

Exit criteria: the scaffold builds, the Prisma schema and first migration are applied, registration and login with sessions work locally, the team domain is registered with its A record pointing at the server, and the server is reachable by SSH with one Codeforces reachability probe recorded.

### Day 2, Thu Dec 17: Hosting, Data, Analytics
- [x] **TLS on the team domain** (Nginx, certificate, HSTS, HTTP→HTTPS redirect) and server hardening in this order: (1) create a non-root sudo user and add the same team SSH key to it; (2) log in as that user in a second session and verify `sudo`; (3) only then set `PermitRootLogin no` and `PasswordAuthentication no` and reload sshd; (4) keep the first session open until the new one is proven — never lock yourself out (`SECURITY.md` §8 first-boot exception). Then firewall default-deny (the approved organizer-assigned external SSH port and its internal 22/tcp forwarding target, plus 80 and 443), app/DB ports bound to loopback/container network only, and a **2 GB swap file** — this covers the Sprint Core items: domain + TLS, HSTS, redirect, firewall, SSH key-only non-root user (`SECURITY.md` §8, `TECH_STRUCTURE.md` §8)
- [x] First app containers on the server: images are built off the box (GitHub Actions or the developer machine), pushed to a registry, and pulled on the server — never built on the 1 vCPU / 2 GB host
- [ ] Handle challenge and verification flow
- [ ] Incremental submission sync with pagination, the background job queue, and the Codeforces pacing queue (1 request per 2 seconds)
- [x] Start `npm run catalogue:import` first thing in the morning as a background job and verify the imported row counts later in the day
- [ ] Topic stats and verdict breakdown, weakness score
- [ ] Record the Day 1 and Day 2 Codeforces probe results in `CODEFORCES_API_GUIDE.md` under a "Verified" heading, as the guide's section 10 instructs

Exit criteria: the deployed HTTPS site serves a real verified account's topic and verdict stats through the API, and the app runs in containers on the VPS.

**Deployment record, completed Dec 18:** the `trio` sudo user and fresh key-only SSH were verified before root/password login were disabled; UFW allows the approved external SSH port and its internal 22/tcp target plus 80/443 over IPv4/IPv6; persistent 2 GB swap and Ubuntu Docker/Compose are installed. GHCR images were pulled into `/opt/trio`, PostgreSQL migrations and the catalogue import completed, and PostgreSQL/Express/Nginx run in containers. The ClouDNS certificate was issued through manual DNS-01 and expires Mar 18, 2027. Direct provider ports 80/443 did not reach the VPS, so **https://family-duke-posted-overcome.trycloudflare.com** is the active public HTTPS origin through `cloudflared`. Public register/login/reload/logout and Problem Hub passed; the complete commands, decisions, limitations, and renewal note are in `docs/DOMAIN_FALLBACK_PLAN.md` and `docs/WORK_LOG.md`.

### Day 3, Fri Dec 18: Analytics UI, Problem Hub, Coaching
- [ ] Dashboard and analytics UI with charts (morning, carried from Day 2)
- [ ] Change password (`POST /auth/change-password`) and the rate limits for login, register, sync start, and verification (`SECURITY.md` SEC-2.11, SEC-7.2)
- [ ] GitHub Actions workflow: lint, typecheck, and tests on push
- [ ] Problem search, filters, pagination
- [ ] Recommendations
- [ ] Groups, members, plans, tasks, task status logic
- [ ] Group and plan UI
- [ ] Approved product polish: persistent navigation between major modules; Dashboard next-step guidance and visible assigned tasks
- [ ] Approved product polish: actionable weak-topic links from Analytics to Problem Hub filtered by the selected tag
- [ ] **Mandatory mid-sprint form** (opens Dec 18, 12 PM, closes Dec 19, 11:59 PM)

Exit criteria: student-to-coach flow works end to end, even if rough, and the CI workflow is green.

### Day 4, Sat Dec 19: Sprint Core and Team Builder
- [ ] **Start of day:** run the Sprint Core security tests (`SECURITY.md` section 11, the Sprint Core rows — the count lives in that section) and fix every failing case
- [ ] Opt-in flag, candidates endpoint, scoring, suggestion, UI
- [ ] Approved Team Builder polish (existing module, not a new subsystem): owner-only readiness/eligibility feedback with plain next steps, candidate strengths and weak tags, result-card score bar and contributing tag, insufficient-candidate guidance, and 429 retry countdown
- [ ] Coach progress dashboard
- [ ] Empty, loading, and error states for the demo path

Exit criteria: the full demo scenario runs on the deployed site without manual database edits. **P1 work starts only after this exit criterion is met.**

**Approved P0 product polish** (Dashboard next steps and assigned tasks, persistent navigation, Analytics weak-topic links, Team Builder readiness/result polish) is committed work inside Days 3–4. If it is still open after the Day 4 exit criterion is met, finish it before starting the P1 items; it must never delay the Day 4 exit criterion, P0 core, or submission.

### P1 order (start only after the Day 4 exit criterion is met)
1. Rating history chart
2. Recent activity feed
3. Dark mode, theme toggle, and dark theme verification

### Conditional stretch proposal (not committed): My Practice
- **My Practice** — one student-facing experience aggregating assigned tasks, weakness-based recommendations, onboarding/sync status, and direct actions.
- **Condition:** only after P0 (including the Day 4 exit criterion), the approved product polish, and the P1 items above are complete, and only if sufficient time remains before the Day 5 freeze. It is not part of P0 or P1, is not required for the demo, and is cut before any planned item; no schema, scoring, or API expansion is implied or approved. **Status:** implemented as a client-only `/practice` page on Dec 17 by explicit owner authorization, ahead of the remaining P1 items; it reuses existing endpoints and adds no schema, scoring, or API change.

### Day 5, Sun Dec 20: Freeze and Submit
**Code freeze at 12 PM.**
- [ ] Before 12 PM: landing page (moved from Day 4), critical bugs, any still-open approved P0 product polish, then P1 items (in the order above) only if the Day 4 exit criterion was met
- [ ] After 12 PM: final deploy and smoke check of the demo flow on the deployed site
- [ ] After 12 PM: SECURITY.md Sprint Core evidence updated (no aspirational claims) and secret scan clean including git history
- [ ] After 12 PM: README final
- [ ] After 12 PM: record the 3 to 5 minute demo (script in PROJECT.md section 7) — the demo and the video must not depend on anything stored only on the server (the server is wiped Dec 23; keep or download anything you need)
- [ ] After 12 PM: **final submission form** by 9 PM (opens Dec 20, 12 AM, closes 11:59 PM)

**Buffer:** the afternoon is intentional slack for the demo and submission. No new features after the freeze.

Submission requires: GitHub repo URL, demo video, live URL.

## Phase 2: Judging (Dec 21 to 22)
- Keep the production site and the team server up and stable through Dec 22.
- Do not push changes unless a critical fix is unavoidable.
- **Before judging (Dec 21 or 22):** confirm all code is on GitHub and **export a database dump** (plus any other state you need later) to the developer machine; verify the dump restores. **The server is wiped on Dec 23**, so anything that exists only on it is lost.
- Be ready to answer: architecture choices, the handle verification, the algorithms, the authorization model.

## Phase 3: Closing (Dec 23)
Closing ceremony and winners announcement. The team server is wiped today; nothing that matters may still exist only on it.

## Cut Rules (when time runs short)

Cut P1 items first, then landing page **polish** — the polish goes before the page itself, which stays until the last resort. Beyond that, cut in this order and never touch P0 core:
1. P1 items (rating history, activity feed, dark mode)
2. Landing page polish (keep the simple version; the landing page itself is cut only after this and item 3)
3. Recommendation tuning (keep the basic filter)

The Team Builder score and reason text are P0 and are never cut.

**Approved product polish vs conditional proposal:** the Dashboard, navigation, Analytics-link, and Team Builder polish items are committed P0 usability work, not P1 or the conditional My Practice proposal. If time runs short, cut P1 items first per the order above; defer remaining product polish only if needed to protect P0 core, the Day 4 exit criterion, landing page, or submission. The conditional **My Practice** proposal is cut before any planned P0 or P1 item and is never allowed to delay the demo or submission.

Never cut: handle verification, the Sprint Core security tests (`SECURITY.md` section 11), deployment, demo recording.

## Daily Habit
- Start of day: pick today's 3 most important tasks.
- End of day: commit (when the user asks), push (done by the user), deploy, note what is blocked.
- Commits are created by the coding agent only when the user explicitly asks, in small steps, using the user's own git identity.
- If a day's exit criteria are missed, move the P1 items out, not the P0 items.
