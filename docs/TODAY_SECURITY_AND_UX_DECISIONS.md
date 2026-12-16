# Trio — Today's Security & UX Decisions (for external review)

> **Superseded.** This was a review handoff snapshot. Where it conflicts with `SECURITY.md`, `TECH_STRUCTURE.md`, `ROADMAP.md`, or `PROJECT.md`, those files win. Known differences: password minimum is now 15 characters, account relinking is post-MVP, Sprint Core is the release gate, schedule changes are in `ROADMAP.md`.

**Purpose:** This file is a self-contained handoff for an external AI reviewer (Claude). It contains **only the security/UX documentation work done today** — the creation of `SECURITY.md` and the subsequent UX review, confirmed-decision application, and final-review adjustments. It intentionally excludes yesterday's work (product rename, team/contributing templates, Codeforces guide alignment) except where today's decisions build on it. Please challenge these decisions, flag missing threats specific to this architecture, and rank any suggested changes as MUST-fix vs SHOULD vs optional.

**Status of the project:** Documentation/specification phase. No application code exists yet; implementation starts in the hackathon sprint (Dec 16–20, 2026). Everything below is a specification to implement and test, not a claim of existing controls.

**Project in one paragraph:** Trio is a web platform for university competitive-programming students. It imports a student's real Codeforces data (after proof of handle ownership), computes per-topic weakness analytics, recommends practice problems, lets coaches run groups/plans/tasks, and suggests balanced 3-person teams. Stack: React/TypeScript/Vite frontend; Express/TypeScript modular-monolith backend; PostgreSQL via Prisma; Zod validation; Argon2id auth with server-side sessions; single VPS (Docker Compose + Nginx) behind HTTPS.

---

## 1. Standards researched (exact versions)

- **OWASP ASVS 5.0.0** (stable, 30 May 2025) — target **Level 2** (Level 1 floor; Level 3 judged disproportionate: no payments/health/safety impact).
- **OWASP Top 10 2025** — notably A01 Broken Access Control (now including SSRF), A03 Software Supply Chain Failures, A10 Mishandling of Exceptional Conditions.
- **OWASP API Security Top 10 2023** — API1 BOLA, API2 Broken Authentication, API3 Object Property-Level Authorization, API4 Resource Consumption, API5 Function-Level Authorization, API8 Misconfiguration, API9 Inventory, API10 Unsafe Consumption of APIs.
- **OWASP Cheat Sheet Series** (rolling, accessed Dec 2026) — Password Storage, Authentication, Credential Stuffing Prevention, Session Management (incl. NIST SP 800-63B-4 AAL timeout bounds), CSRF Prevention, Authorization, SQL Injection Prevention, XSS Prevention, SSRF Prevention, Secrets Management, Logging, HTTP Headers/HSTS.
- **Official platform docs:** Express production security best practices; Prisma raw-query documentation; PostgreSQL client-authentication documentation; OpenSSH `sshd_config` manual; Codeforces API Introduction/Methods/Return Objects.

## 2. What was created/changed today

- **Created `SECURITY.md`** (normative specification, requirement IDs `SEC-*`, acceptance tests `ST-*`): threat model, authentication & sessions, authorization/group isolation, web & API security, Codeforces integration security, database protection, infrastructure/VPS/SSH/HTTPS hardening, frontend security, supply-chain security, a ~40-case security test table, incident response, and §13 residual risks with a Top-10/API-Top-10 traceability matrix.
- **`TECH_STRUCTURE.md`:** schema gained `cf_registration_time_seconds`, `must_change_password`, `temp_password_expires_at`, a `cf_links` table, `sync_jobs`, and `submissions.cf_link_id`; rules for archive-and-relink, partial unique indexes, manual reset, and job scoping; §7 declares `SECURITY.md` normative and names the CSRF header and 404/403 convention; §8 makes HTTPS a release prerequisite; §9 D2 (persisted sync jobs) marked required-by-SECURITY.
- **`AGENTS.md`:** must-read `SECURITY.md` before auth/API/Codeforces/infra work; banned patterns (`$queryRawUnsafe`, `dangerouslySetInnerHTML`); full §11 test table as a release gate (Codeforces mocked, never live).
- **`ROADMAP.md`:** Day 1 auth references security §§2–4; new Day 2 VPS-hardening task before first deploy; Day 4 expanded to the full §11 security suite; Day 5 requires implemented-controls evidence, clean secret scan incl. history, and a verified backup restore; security tests added to "never cut".
- **`UI_UX_ADDENDUM.md`:** session-expired behaviour (preserve non-sensitive state only), plain-language 404/403 messages, reconnect-after-account-change warning copy.

## 3. Decision log (today's decisions only)

### D1. Assurance target and precedence
ASVS Level 2 for application controls; `SECURITY.md` MUST requirements are release gates (SHOULD = documented dated exception). If documents conflict, the stricter security rule applies until reconciled. *Question for reviewer:* is Level 2 + this MUST set proportionate for a 5-day MVP with one active developer, or should specific controls be demoted to SHOULD post-MVP?

### D2. Passwords and login errors
- Argon2id at/above OWASP minimum **19 MiB, t=2, p=1**, unique salt per password.
- Policy: ≥12 chars, allow ≥64, no composition/rotation rules, paste never blocked, common-password denylist, password-manager friendly (`autocomplete`).
- Login failures: one generic message ("Invalid email or password."), dummy Argon2id verify for unknown users, counters/delays keyed by submitted email even for nonexistent accounts.
- **Duplicate registration is deliberately indistinguishable** from success (same status/message, no account/session created on duplicates) with a usable next step ("log in to continue") and rate limiting.

### D3. Login throttling — two layers, no hard lockout
Layer 1 (guessing protection, per email+IP pair): **no hard account lockout** (OWASP warns lockout enables attacker-induced DoS). Progressive exponential delays (1s doubling to 60s cap) apply to **failed** responses only; **a correct password is never delayed or rejected by anyone's failure history** — including another student's failures with the victim's email from the same campus NAT IP. Success resets the pair counter.
Layer 2 (overload protection): per-IP **token bucket (burst 60, refill 1/sec)** plus a bounded global Argon2id-verification concurrency pool. A classroom behind one NAT logging in together passes within burst; only flood-level volume receives 429 + `Retry-After` before verification (the single documented case where even a correct login briefly waits — driven by aggregate volume, never by failure history, and overload 429s never increment pair counters).
Extreme-overload honesty: no availability guarantee under distributed flood; degradation is latency → bounded queue → explicit 429s. Verification is never skipped and Argon2id cost is never lowered under load; existing sessions and non-login endpoints stay up.
*Questions for reviewer:* Is the correct-password bypass of pair delays cryptographically/operationally sound, or does it create a usable oracle or CPU-exhaustion path? Are burst 60 / refill 1/sec realistic for a university NAT at class start? Is guaranteeing "correct never delayed by failures" too strong a promise to make in docs?

### D4. Sessions: 3h idle / 24h absolute (confirmed)
Opaque server-side sessions only (256-bit random token, SHA-256 hash stored, `HttpOnly; Secure; SameSite=Strict; Path=/`, no `Domain`). Idle 3h sliding, absolute 24h, no remember-me. The 3h idle **deliberately exceeds** the NIST AAL2 inactivity SHOULD bound (≤1h) cited by the OWASP Session Management Cheat Sheet; justification recorded: password-only auth is AAL1 (NIST requires no inactivity timeout at AAL1), the 24h absolute cap matches the AAL2 overall bound, sessions are server-revocable, and long thinking breaks are normal in CP practice.
Expiry UX: current view, intended destination, and unsaved **non-sensitive** form state are preserved in memory; re-login returns to the same internal destination (fixed allowlist, never an open redirect). **Passwords, tokens, and any credential material are never preserved** in recovered state (password fields always cleared; in-memory only, never web storage).

### D5. Manual password recovery (MVP limitation, hardened procedure)
No self-service reset-by-email in MVP — explicitly **not production-ready recovery**. Developer-assisted only:
- Identity verified via an **independently established channel** (established before the request; never a channel supplied in the request, never email control alone).
- Existing password is **never asked for**. Developer issues a temporary credential that is cryptographically random (≥128-bit entropy), **single-use**, valid **≤1 hour**, stored **only as an Argon2id hash** (`temp_password_expires_at`), never logged/copied into tickets/chat.
- Issuance invalidates all sessions, sets `must_change_password`, supersedes prior unused credentials; next login must change password before anything else.
- **Auditable events** at issuance, consumption, and expiry (actor, target, timestamp, channel type — no credential material).
*Question for reviewer:* is any part of this procedure still operable-by-abuse (e.g. social-engineering the developer during a hackathon)? What is the minimum viable verifier independence for a student-team context?

### D6. CSRF — complete layered design, no synchronizer token
Four invisible layers: (1) `SameSite=Strict` cookie; (2) mandatory custom header `X-Requested-With: XMLHttpRequest` on all mutations incl. login/register/logout; (3) `Origin` (fallback `Referer`) validation when present; (4) JSON-only mutations, safe GETs, exact-origin CORS. A synchronizer-token endpoint was **deliberately rejected** for this single-origin JSON API (expiry/stale-tab friction, no added protection here), with documented revisit triggers (subdomains, server-rendered forms). SameSite site≠origin residual (compromised sibling subdomain) is documented; Trio has no subdomains in MVP. Zero user-facing friction: no confirmations, no re-auth prompts.
*Question for reviewer:* is custom-header + Origin-check sufficient without a token for same-site attacker scenarios, or is a layer being over-trusted?

### D7. Authorization model
Deny by default; object-level ownership/membership checks in the service layer on every client-supplied id; **404 for out-of-scope objects** (existence hiding) vs **403 only for function-level denials on visible resources**; strict Zod whitelists against mass assignment (`PATCH /users/me` = `displayName`, `lookingForTeam` only); COACH-only functions (members, plans, tasks, progress, Team Builder); owner COACH membership irremovable; unverified members exposed only as `{id, displayName, verified:false}` in coach-facing APIs.

### D8. Codeforces handle verification and linkage integrity
- Proof of ownership: single-use compile-error challenge, 5-minute window, acceptance iff `COMPILATION_ERROR` on the exact (`contestId`, `index`) with `issued_at <= creationTimeSeconds <= expires_at` (submitted-in-window; checking shortly after expiry accepted — visibility-delay rationale). Superseded/consumed/expired challenges never verify. Failure text to clients is generic but may include non-sensitive guidance (problem, instruction, countdown); precise reasons logged server-side only.
- Pending typed handles live only on the verification row; `users.cf_handle` is set only on success from canonical `user.info` (`checkHistoricHandles=false`) — no unverified squatting.
- **Registration-time assertion:** `registrationTimeSeconds` captured at verification; every profile sync asserts equality. Same-registration renames auto-update the stored handle; a missing field never fails a sync; a positive mismatch fails closed.
- **Archive-and-relink on account replacement (confirmed):** old linkage archived intact, fresh active link created, new account synced independently. Submissions/analytics are **never merged** across Codeforces accounts; all current computations read only the active link; nothing auto-deleted. Future deletion = user-requested, developer-executed, logged.
- **DB constraints:** partial unique indexes where `archived_at IS NULL` — one active link per user, one active owner per canonical handle, one active owner per registration time; relink is one transaction. Submission uniqueness is `unique(cf_link_id, cf_submission_id)` (same CF submission can exist under two linkages, e.g. team parties). Background jobs capture their `cf_link_id`, re-check active status before every page write, and abort without writes if archived mid-run — they can never update an archived link as active.

### D9. Codeforces consumption hardening
Single server-wide queue at the official ≤1 request/2s, timeouts, bounded backoff only for rate-limit/transient errors, typed errors, `lang=en`, every upstream response runtime-validated (Zod) with unknown fields stripped and verdicts enum-checked (unknown → OTHER, known final verdicts stored raw), per-page transactional writes, embedded-problem upsert before submission insert, problems without `contestId` skipped+logged, upstream error comments never returned verbatim to clients. No Codeforces API keys anywhere (anonymous public methods only).

### D10. Web/API/database/infrastructure baselines
Prisma parameterized only (`$queryRawUnsafe`/`$executeRawUnsafe` banned); least-privilege DB role, SCRAM auth, DB port unpublished; atomic multi-row transactions; explicit DTOs (never raw rows; no password/token hashes in any response). API: strict Zod everywhere, body ≤16KB, `pageSize ≤100`, concrete rate limits per endpoint, one global error handler with generic messages. Frontend: no tokens in web storage, no `dangerouslySetInnerHTML`, constructed external URLs only, CSP/HSTS/nosniff/referrer/frame headers verified on the deployed site, exact-origin CORS, `Cache-Control: no-store` on authenticated APIs. Infra: Nginx sole entry (80/443), app/DB loopback/container-only, default-deny firewall, SSH key-only non-root (`PermitRootLogin no`, `PasswordAuthentication no`, `MaxAuthTries 3`), non-root containers, single-hop `trust proxy`, env-file secrets `0600` (recorded residual), security-event logging without secrets, daily backups `0600`/`0700` with a tested restore before submission. **Domain + HTTPS is a release prerequisite** (Secure cookie/HSTS cannot function without it).

### D11. MFA/CAPTCHA posture (confirmed)
**No MFA and no CAPTCHA in the MVP**; no enrolment flows added now. Future production requirements: MFA **mandatory for ADMIN**, **mandatory for COACH before public production use**, **optional for STUDENT** — each only with designed enrolment/recovery. CAPTCHA revisit trigger: sustained automated abuse that defeats throttling.
*Question for reviewer:* given this project competes for a Best Security award, does deferring MFA/CAPTCHA weaken the submission more than the friction/complexity would, in your judgement?

### D12. Testing as a release gate
`SECURITY.md` §11 defines ~40 mocked-client tests (never against live Codeforces): auth/throttling/session, BOLA cross-group (404), function-level escalation (403), mass assignment, CSRF header+Origin, injection/XSS payloads, SSRF-shaped handles, verification replay/expiry/supersession, registration-mismatch and archive-and-relink separation, mid-sync archiving abort, token-bucket burst/excess behaviour, temporary-credential lifecycle (hash-only storage, 1h expiry, single-use, audit events), secret-free session-state preservation, DB races/transactions, header/CORS/port/SSH checks on the deployed VPS, audit triage, and secret-scan-including-history. Skipped security tests count as failures.
*Question for reviewer:* which of these tests are impractical within a 5-day single-developer sprint, and what is the smallest subset that still proves the MUST controls?

## 4. Known limitations and not-yet-verifiable items (unchanged blockers)

- **No code exists yet** — nothing above is implemented or tested; Day 5's `SECURITY.md` revision must record only controls with evidence.
- **HTTPS domain** must be obtained before the Day 2 deploy (blocking prerequisite).
- **Day 1 Codeforces probes still open:** accepted `user.status` `count` (official docs state no default/maximum), compile-error visibility delay, exact unknown-handle FAILED comment text, unrated-user field presence, catalogue response size/latency, VPS reachability/bot protection. Dependent code is gated on recording these.
- **Accepted residuals:** in-memory throttling/token-bucket state resets on restart (single instance); env-file secrets on one VPS; generic duplicate-registration responses; manual recovery depends on developer availability; archived CF submissions retained indefinitely within MVP (future manual deletion path documented); badge tint token values and the concrete challenge problem are Day 1/Day 3 implementation specifics under the constraints above.

## 5. What we want from your review

1. Per decision D1–D12: agree / disagree, with the concrete risk or UX cost you see.
2. Any missing Trio-specific threats (Prisma/Express/Nginx/VPS/Codeforces-verification surface) not covered above.
3. Any place where a MUST is simultaneously over-strict for a 5-day MVP and under-protective against a realistic attacker.
4. A ranked list: fix-before-implementation vs fix-during-sprint vs post-MVP.

## 6. Side Decisions — Provisional and Reversible (added after external review)

> These are recorded **aside** as revisitable decisions. They are **not yet written into `TECH_STRUCTURE.md` or `ROADMAP.md`** and can be reversed or adjusted before implementation without unpicking confirmed (D1–D12) decisions. Reviewer: please challenge both the choices and the revisit triggers.

### S1. Hosting and region (provisional)
- **Decision:** single team VPS (already the planned deployment target), in the lowest-latency region reasonably available to Egyptian users/judges from the same provider (e.g. Frankfurt/Amsterdam-class EU locations, or an Egypt-hosted option if the provider offers one). Target spec for the MVP: ~2 vCPU / 4 GB RAM, static IP, domain DNS A-record pointed at it before Day 2 deploy. No specific provider is assumed beyond "team VPS" already in the project docs.
- **Why:** demo/judging latency for Egyptian judges; one small server is ample for PostgreSQL + Express + static client at demo scale.
- **Revisit trigger:** provider/region unavailable, measured latency unacceptable, or VPS reachability to `codeforces.com/api` fails (Day 1 probe, D8) — then re-evaluate region/provider before blaming the application.

### S2. Database (provisional pin)
- **Decision:** PostgreSQL as a Docker Compose service on the same VPS, **not published** outside the container network, backups per `SECURITY.md` §8.6. Exact major version pinned in Compose on Day 1 (16 or 17). No external managed DB (Neon/RDS-class) for the MVP.
- **Why:** one moving part, zero external dependency/cost, data volume is small (catalogue ~10–15k rows; submissions per demo user in the low thousands).
- **Revisit trigger:** if the team VPS cannot run the pinned version reliably, or a managed DB is already paid for/available at no extra operational risk — switching the connection string only, schema unchanged.

### S3. Problem catalogue storage and refresh (provisional)
- **Decision:** **single `problems` table, no partitioning.** Partitioning by rating/contest adds operational complexity with no benefit at this scale; search/filter/recommendation queries over ~10–15k rows with `rating` index + GIN on `tags[]` are trivial for PostgreSQL.
- **Refresh policy:** one-shot import at setup, then **at most daily**, server-triggered only (admin command/cron on the VPS — never a public endpoint, never per-user-request). Always: upsert by `(cf_contest_id, cf_index)`, skip+log rows without `contestId`, null ratings stored as null, **never delete** rows that vanish from a later response, construct `url` server-side.
- **Revisit trigger:** if catalogue grows/queries prove slow on the real VPS during Day 1–2 sizing probe — then reconsider indexes first, partitioning only with measured evidence.

### S4. Schedule adjustments from external review (provisional)
- **Catalogue import moves to Day 1** (after schema + first deploy skeleton), run as a background one-shot, so Day 2 carries only verification + sync + analytics + deploy hardening. Rationale: Day 2 was overloaded; the import itself is one endpoint + upsert, cheap once the DB exists.
- **First deploy moves to Day 1 evening** (skeleton through Docker/Nginx proving VPS + networking early). If the domain/TLS certificate is not ready that evening, Day 1 exit is "containers verified on the VPS"; public HTTPS becomes a Day 2 exit requirement — TLS hunting must not consume the whole Day 1 evening.
- **Compile-error propagation probe before Dec 16 if rules allow:** manually (own test Codeforces account, no application code committed) or via the already-sanctioned out-of-repo scratch test in `ROADMAP.md` Phase 0, measure how long a deliberate `COMPILATION_ERROR` takes to appear in `user.status`. If not measurable beforehand, **do not invent a delay number** — the official docs state none; keep the wide submitted-in-window acceptance (D8/D1) and generic "may take a moment — retry until the countdown ends" UX copy, and record the measured delay on Day 1.

*Status of S1–S4: recorded here for review and easy reversal. Promote into `TECH_STRUCTURE.md`/`ROADMAP.md` only on explicit approval.*
