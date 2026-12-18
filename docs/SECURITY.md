# Trio Security Specification

**Status:** Normative specification, now in its end-of-sprint revision (Dec 19, 2026). The application is implemented and deployed, and the notes marked with a date record what is actually implemented and evidenced. Requirements without such a note, and the items listed in §13, are still open and are not claimed as done. The Day 5 final revision must list only the Sprint Core results that passed.

**Language:** **MUST** = release-blocking requirement. **SHOULD** = required unless a documented, dated exception with compensating controls is recorded in section 13. **MAY** = optional.

**Tiers:** every requirement and every test row carries a tier. **CORE** = required before submission (it is covered by a Sprint Core test in §11). **POST-MVP** = stays in this document, is implemented where cheap, and is not a release gate. Tiers never change a MUST/SHOULD level.

**Precedence:** This file is the normative source for security requirements. `TECH_STRUCTURE.md` section 7 summarizes it. If this file and another document conflict, the stricter security rule applies until the documents are reconciled — implementers must stop and reconcile rather than silently weaken a control to fit the architecture.

**Assurance target:** OWASP ASVS **Level 2** (the recommended level for applications containing sensitive data; Level 1 is the floor everywhere, Level 3 is disproportionate for this MVP, which has no payments, health, or safety impact).

## Security and User Experience Principles

Security controls that legitimate users cannot recover from are availability failures, not protections. Every control below keeps its MUST-level protection while giving the legitimate user a clear, usable next step. Friction must be **proportional to a risk signal from that user/session**, invisible when there is no signal, and never a confirmation dialog or puzzle the user must solve for the system's convenience. Where a trade-off remains genuinely unresolved it is recorded in §13 instead of being papered over.

| Control | Threat mitigated | Friction for legitimate users | Less-friction design adopted | If a legitimate user is blocked: recovery |
|---|---|---|---|---|
| Password policy + Argon2id (§2.1–2.2) | Credential guessing, hash theft | Long passwords to type; ~hundreds of ms login latency | Length-only rule (≥15), no composition/rotation rules, paste never blocked, show/hide toggle and password-manager autofill (`autocomplete`) supported; Argon2id cost tuned to the OWASP floor, not beyond what the VPS handles smoothly | Registration/login forms show the specific unmet rule (length/common) inline — this reveals nothing about other accounts |
| Generic login errors (§2.4) | User enumeration (API2:2023) | "Which field is wrong?" is unanswerable by design | One form-level message ("Invalid email or password.") with inline styling on both fields; dummy-hash verification keeps timing uniform; counters/delays also apply to unknown emails so throttling reveals nothing | Try again; throttling delays state the wait time in seconds; forgotten password → developer-assisted reset (§2.3) |
| Login throttling (§2.5) | Brute force / credential stuffing (API2, A07:2025) | Delays after *your own* repeated failures; false positives on shared university NAT | **Two layers, both from established libraries rather than hand-rolled counters.** *Guessing layer:* a per-(submitted email, IP) progressive delay applied to **failed** responses only, so a correct password is never delayed by anyone else's failure history (SHOULD-level design intent, not a MUST test). *Overload layer:* per-IP request limits sized to tolerate a classroom burst plus a global cap on concurrent Argon2id verifications, returning 429 + `Retry-After` only at flood volume. The concrete numbers used in earlier drafts (60-token burst, 1 token/sec refill, 1s→60s pair delays) are implementation guidance, not requirements. | Own failures: "Try again in Ns", reset by success from that pair. Per-IP limit under flood: wait `Retry-After`; existing sessions and non-login endpoints unaffected. No boundless-availability guarantee is promised under extreme distributed overload — degradation is bounded and explicit, never a silent bypass |
| Session lifetimes (§2.8) | Session hijack/replay, shared-device exposure | Re-login after idle/absolute expiry; lost in-progress form state | **3h idle (sliding) / 24h absolute (confirmed decision).** 3h exceeds the NIST AAL2 *inactivity* SHOULD bound (≤1h) cited by the OWASP Session Management Cheat Sheet; the exceedance is justified and bounded because password-only auth is AAL1 (NIST imposes no inactivity requirement at AAL1), the absolute 24h cap still matches the AAL2 overall bound, sessions are HttpOnly + server-side revocable, and active practice constantly resets the idle timer. No "remember me" extension in MVP | Expiry never discards work silently: the SPA keeps the current view and *non-sensitive* unsaved form state in memory (passwords/tokens/secrets are never preserved, §2.8), shows a login prompt, and after login returns to the same intended destination (fixed-route restore, never an open redirect, §4.5.2) |
| CSRF (§4.3) | Cross-site forged mutations (A01:2025) | None visible — no tokens to manage, no confirmation steps | Layered invisible design: `SameSite=Strict` cookie + custom header on mutations + `Origin`/`Referer` validation when present + exact-origin CORS + JSON-only mutations + safe GETs. No synchronizer-token endpoint to expire or misconfigure | A blocked request shows "Request blocked. Reload the page and try again." (no security detail leaked); reload re-establishes the SPA session state |
| Authorization errors (§3.3–3.4) | BOLA/IDOR, privilege escalation (API1/API5) | 404 existence-hiding can look like a broken link; hidden coach-only actions confuse students | Coach-only actions are hidden/disabled for STUDENTs in the UI (backend still enforces); 404 pages say plainly "This page isn't available — it may have been moved, or you don't have access" with a link to My groups; 403s name the required role ("Only coaches can…") because role requirements are not secret | Follow the link/help text; ask a coach of that group for access — membership is granted only by a COACH via the members flow |
| Handle verification (§5.1, addendum §6) | Handle-linking fraud (T5) | Submit a compile error on Codeforces, return within 5 minutes, possibly wait for it to appear | Countdown always visible; "Check now" stays usable until expiry; failure text gives actionable guidance ("make sure you submitted a non-compiling solution to the challenge problem, then check again") without revealing which internal condition failed; **Start again** is one click after expiry; challenges can be re-issued freely within rate limits | Expired/failed → Start again (supersedes old challenge); success banner confirms the linked handle so mistakes are spotted immediately |
| Registration-time sync assertion (§5.3) | Re-registered-handle account takeover | A legitimate rename (or lost-and-recreated CF account) stops sync until the developer acts | Only a registration-time *mismatch* blocks sync, and a missing field never blocks; the stored handle is never rewritten by the application. There is no relink flow in the MVP — replacing a Codeforces account is a manual, audited developer operation (§14) | Plain-language message: "We could not confirm this Codeforces account. Contact the developer." The developer re-links manually using the audit-logged procedure in §14 |
| Sync cooldown + CF-unavailable banner (§5.6, addendum §§7–8) | CF rate-limit exhaustion, fabricated stale data (API4/API10) | "Available in Ns" waits; banner when Codeforces is unreachable | Cooldown is 120s from last attempt and counted down on screen; cached data stays visible and labeled by last-synced time | Wait for countdown or retry after the banner clears; nothing is lost — sync resumes incrementally |

**CAPTCHA and MFA are not implemented or required in the MVP (confirmed decision).** There is no demonstrated need: Trio has no observed targeted abuse, Argon2id cost plus per-pair progressive throttling (§2.5) rate-limits online guessing, and authenticator enrolment/recovery flows would themselves become account-recovery attack surface during a 5-day event. No CAPTCHA or MFA enrolment flows are added during the MVP documentation phase. **Future production requirements (not MVP):** MFA **mandatory for ADMIN**, **mandatory for COACH before any public production use**, and **optional for STUDENT** — introduced only with designed enrolment/recovery, never as a bolted-on prompt. CAPTCHA remains unplanned unless sustained automated abuse defeats throttling (§13).

---
## 1. Threat Model

### 1.1 Assets

| Asset | Why it matters |
|---|---|
| Password hashes and session tokens | Compromise = account takeover. |
| Account ↔ Codeforces handle linkage (`cf_verified_at`, canonical handle) | The trust anchor of the whole product; falsely linking a handle lets an attacker borrow a victim's competitive-programming record. |
| Student performance data (submissions, topics, weakness scores, ratings) | Sensitive inferences about identifiable students; coaches must only see their own groups' data. |
| Group membership, plans, tasks, progress | Integrity of coaching records; cross-group disclosure is the core BOLA risk. |
| Team Builder scores/recommendations | Integrity matters (a manipulated dashboard misleads coaches), confidentiality is group-scoped. |
| VPS, environment secrets, database backups | Single point of total compromise if reachable. |
| Availability during demo/judging (Dec 20–22) | A crashed or rate-limited service during judging directly loses marks. |
| Repository and commit history | Verified by judges; a committed secret or fabricated history is disqualifying-grade damage. |

### 1.2 Trust boundaries

1. **Browser ↔ Nginx/Express** — all client input untrusted; TLS terminates at Nginx.
2. **Express ↔ PostgreSQL** — only the application DB role crosses; the database is never network-exposed.
3. **Express ↔ Codeforces API** — outbound only; every response is untrusted third-party data (`TECH_STRUCTURE.md` §4, `CODEFORCES_API_GUIDE.md`).
4. **Developer/CI ↔ VPS** — SSH key access and (CI) repository contents only; no deployment secrets in CI for the MVP.
5. **GitHub repository ↔ reviewers/judges** — everything committed is public to judges; secrets must never enter it.

### 1.3 Attacker capabilities (assumed)

- Unauthenticated internet-wide scanning and credential stuffing with breached password lists.
- A free registered account (STUDENT in some group) probing other groups, users, and endpoints.
- A malicious COACH of group A attacking group B, or abusing coach-only functions.
- Control of a Codeforces account (including abandoned/re-registered handles) used to attack handle linking and sync.
- Malicious data influence through Codeforces objects (problem names, tags, handles) and through display names.
- A compromised dependency or a careless teammate commit (supply chain / secret leakage).
- No assumption that the VPS IP is unobserved; automated SSH/source-range scanning is continuous.

### 1.4 Top Trio-specific threats

| # | Threat | Maps to |
|---|---|---|
| T1 | BOLA/IDOR: reading another group's plans/progress or another user's analytics by changing an id (API1:2023, A01:2025) | §3, §11 |
| T2 | Function-level escalation: STUDENT creating plans/groups, managing members, or running Team Builder | §3 |
| T3 | Mass assignment: setting `system_role`, group `role`, or `cfVerifiedAt` via PATCH/register payloads (API3:2023) | §3.4 |
| T4 | Credential attacks: stuffing, brute force, user enumeration, session fixation/replay | §2 |
| T5 | Handle-linking fraud: verifying someone else's handle, challenge replay, or exploiting a re-registered (abandoned) handle at sync time | §5 |
| T6 | Stored XSS via display name or Codeforces strings (problem names/tags) executed in a coach's browser | §4.1, §9 |
| T7 | CSRF against cookie-authenticated mutations | §4.3 |
| T8 | SSRF/parameter injection into outbound Codeforces calls via crafted handle strings | §4.4, §5 |
| T9 | Resource exhaustion: unbounded sync loops, oversized bodies/pages, auth-endpoint flooding, exhausting the 1-request/2-seconds Codeforces budget so verification fails during the demo | §5, §7 |
| T10 | SQL injection via search/filter/raw Prisma escape hatches | §4.2, §6 |
| T11 | Secret leakage via commits, logs, backups, error messages, or client bundles | §6–§10 |
| T12 | Supply-chain compromise via a malicious or vulnerable dependency | §10 |

Out of scope for the MVP (no requirement is created by omission): file uploads, payments, messaging, password-reset-by-email, third-party OAuth, and protecting Codeforces accounts themselves.

---
## 2. Authentication and Sessions

References: OWASP Authentication Cheat Sheet; Password Storage Cheat Sheet; Session Management Cheat Sheet; ASVS 5.0.0 **V6 Authentication** and **V7 Session Management**.

- **SEC-2.1 Password storage (MUST — CORE):** Argon2id with a unique salt per password (embedded in the PHC hash string by the hashing library), at or above the OWASP Cheat Sheet Series minimum of **19 MiB memory, iteration count 2, parallelism 1**; tuning upward is allowed if login latency stays acceptable on the VPS. Fast hashes (SHA-256 etc.) are prohibited for passwords.
- **SEC-2.2 Password policy (MUST — CORE):** minimum length **8 characters**, maximum allowed at least 64, no composition rules, no periodic rotation, and paste must never be blocked (password managers are encouraged). Reject a small bundled list of the most common passwords. (NIST SP 800-63B-4 §5.1.1.1 requires a minimum of **15** characters for single-factor passwords and permits **8** only when the password is part of MFA. The project owner decided on **8** for MVP usability on Dec 16, 2026; this is a recorded deviation from the NIST single-factor guidance, not a claim of compliance.) Registration/login forms MAY offer a show/hide password toggle and MUST use correct `autocomplete` attributes (SEC-9.3) so managers and autofill work.
- **SEC-2.3 No self-service password reset; documented manual recovery (MUST — POST-MVP):** there is no reset-by-email in the MVP; do not add one without a separate reviewed design. *This is an intentional MVP limitation, not a production-ready recovery system* (recorded in §13). The supported recovery path is developer-assisted:
  - **Codeforces proof of control comes first (where a verified handle exists).** Before the developer issues anything, the requester must pass a **fresh compile-error challenge** for the Codeforces handle already verified on that account, exactly as in TECH §4.1: a new challenge is issued (superseding any previous pending one), and the requester submits a deliberately non-compiling solution to the challenge problem from that handle within the 5-minute window. A failed, expired, or superseded challenge means no recovery. If the account has **no** verified handle, no Codeforces proof is possible and the independently established channel below is the only available proof; the recovery event records that fact.
  - The developer verifies the requester's identity through an **independently established channel** — a channel established before the request (in-person recognition as a known team member, or a contact channel previously established with that user), never a channel supplied inside the reset request itself and never control of the account's email alone.
  - The developer **never asks for, and the user never sends, their existing password** at any point. The developer issues a fresh temporary credential via a server-side admin operation with these properties (all MUST):
    - **Cryptographically random** (`crypto.randomBytes`, ≥128 bits of entropy, rendered in an unambiguous alphabet) — never chosen or derived by a human.
    - **Single-use and short-lived:** valid for at most **1 hour** from issuance (`users.temp_password_expires_at`); first successful login-with-temporary-credential consumes it (the forced password change below replaces it and clears the expiry).
    - **Never stored or logged in plaintext:** only its Argon2id hash (SEC-2.1 parameters) replaces `password_hash`; the plaintext temporary credential exists only transiently in the admin operation's output and the delivery channel. It must never appear in logs, audit records, commits, tickets, or chat transcripts.
    - **Delivered only through the independently established channel** above (in person or the pre-established private channel), never through a public channel or the account's email alone.
    - Issuance **invalidates all of the user's existing sessions** and sets `users.must_change_password`; issuing a new temporary credential immediately invalidates any previous unused one (hash replacement).
    - **Auditable recovery event (MUST):** a security-event log record (timestamp, acting developer/admin operation id, target user id, delivery channel type, and the Codeforces challenge id when one was used — never the credential or its hash) is written at issuance, at consumption/forced change, and at expiry-without-use. Expired temporary credentials reject with the same generic login error (SEC-2.4); recovery is then repeated from the start.
  - The next login with the temporary password must change it (SEC-2.11) before any other action is allowed.
  - A forgotten password must never require account deletion/recreation (which would cascade-delete groups' history).
- **SEC-2.4 Enumeration resistance (MUST — CORE):** login failures return one generic message ("Invalid email or password.") for unknown user, wrong password, and throttled accounts alike, shown as a single form-level error (never a per-field "email not found" / "password wrong" split). Unknown-user logins still run an Argon2id verification against a dummy hash, and throttling counters/delays (SEC-2.5) are keyed by the **submitted** email string whether or not the account exists, so neither timing nor throttling behaviour reveals account existence. Registration responses are **generic for duplicates (confirmed decision):** registering an already-registered email returns the same status and message as a successful registration (wording that gives a reasonable next step without revealing existence, e.g. "Account created. Log in to continue." — duplicate attempts create no account, no session, and overwrite nothing). Legitimate users who already have an account simply log in; rate limiting (SEC-7.2) bounds abuse of the ambiguity.
- **SEC-2.5 Brute-force throttling without account lockout (MUST — POST-MVP):** hard account lockouts triggered by failed attempts are **prohibited** — they let anyone lock a victim out of their own account by failing logins with the victim's email (the OWASP Authentication Cheat Sheet explicitly warns account lockout must be designed so it cannot be used to deny service to other users). Throttling uses **established libraries**, not hand-rolled counter code:
  - **Guessing layer — per (normalized submitted email, source IP), failed responses only (POST-MVP):** progressive delay after repeated failures from that pair, including for nonexistent accounts (SEC-2.4), shown as "Too many tries. Try again in Ns". **A correct password is never delayed or rejected because of another attempt's failure history** — this is a **SHOULD-level design intent, not a MUST test**; it is the property that keeps shared-NAT classrooms usable. (Delaying failures rather than pre-verification rejections also avoids giving attackers a free timing oracle: a correct guess succeeding instantly is indistinguishable in kind from any legitimate login.)
  - **Overload layer — per source IP and server-global (POST-MVP):** an established rate-limiting library applies per-IP login limits sized to tolerate a classroom burst, plus a bounded global cap on concurrent Argon2id verifications. When a limit is hit, attempts receive **429 with `Retry-After`** *before* verification; this is the only case where a correct password waits, and it is caused by aggregate volume from that source, never by any user's failure history.
  - *Implementation guidance (not a requirement):* the figures used in earlier drafts — a per-IP token bucket of 60 tokens burst, 1 token/sec refill, and exponential 1s→60s pair delays — are one concrete starting configuration for the chosen library. Tune them on the deployed VPS and record the final values in §13.
  - *Extreme overload honesty:* no availability guarantee is promised under extreme distributed overload (many IPs each within limits can still saturate total CPU). Behaviour then degrades in this order: login latency rises → bounded queue → 429/`Retry-After` for new logins. Password verification is never skipped, Argon2id parameters are never lowered under load, existing sessions and non-login endpoints remain available.
  - An account-wide velocity alarm (e.g. >100 failures/hour across all pairs) is logged as a security event for developer review; it does not by itself lock the account. CAPTCHA/step-up challenges are **not** introduced now (§13 revisit triggers).
  Counters may be in-memory for the single-instance MVP (documented limitation: restart resets them). Argon2id cost (SEC-2.1) makes every unthrottled guess expensive server-side, which bounds distributed guessing even without a hard lockout.

  **Implemented (Dec 17, 2026):** `rate-limiter-flexible` provides in-memory fixed-window limits of **60 login requests/15 minutes/IP**, **20 registrations/hour/IP**, and **30 change-password requests/15 minutes/IP**. Failed logins add a progressive delay before the next attempt for the same normalized-email/IP pair: **1s, 2s, 4s, 8s, 16s, then 30s capped**, with a 15-minute failure window and reset after a successful login. Only credential failures increment this counter; successful logins never inherit another email's delay, and there is **no hard account lockout**. Limit responses use the existing `429 TOO_MANY_REQUESTS` shape with top-level `retryAfterSeconds` and `Retry-After`. The server-global Argon2id concurrency cap and account-wide velocity alarm remain pending.

  **Eight-character password compensation:** the owner deliberately chose the **8-character minimum** for MVP usability; it is a documented deviation from NIST's 15-character single-factor default, not a claim of NIST-compliant MFA. These request limits and progressive failure delays, together with the existing common-password denylist, are the compensating controls for that decision.
- **SEC-2.6 Session token (MUST — CORE):** cryptographically random token of at least 256 bits (`crypto.randomBytes(32)`), transmitted only in the cookie; the server stores only its SHA-256 hash (`sessions.token_hash`). Plaintext tokens are never stored or logged.
- **SEC-2.7 Cookie attributes (MUST — CORE):** `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, **no `Domain` attribute** (host-only cookie). `Secure` in production requires HTTPS (§8.4) — a production deployment without TLS cannot satisfy this and is therefore not shippable.
- **SEC-2.8 Session lifetime (MUST — CORE; confirmed values):** absolute lifetime **24 hours**; idle timeout **3 hours**, sliding on authenticated activity. Expired sessions are rejected and deleted. *Rationale and recorded exceedance:* the OWASP Session Management Cheat Sheet cites NIST SP 800-63B-4 bounds — AAL2 overall reauthentication ≤24h and inactivity SHOULD ≤1h; AAL1 (password-only, Trio's MVP assurance) allows up to 30 days overall with no required inactivity timeout. Trio confirms **24h absolute** (matches the AAL2 overall bound) and **3h idle**, which deliberately exceeds the AAL2 inactivity SHOULD bound because (a) Trio authentication is AAL1, (b) competitive-programming practice involves long thinking breaks between actions on personal devices, during which a 1h idle expiry is pure friction, and (c) the residual hijack/shared-device risk is bounded by HttpOnly server-side-revocable sessions, the 24h absolute cap, and expiry UX below. This exceedance is the documented justification the cheat sheet requires; it must be revisited before any production use or if MFA tiers (§13) are introduced. There is no "remember me" extension in the MVP. *UX recovery (MUST):* on expiry mid-session the SPA preserves the current view, the intended destination, and unsaved **ordinary** form state in memory, presents the login form in place, and after successful login returns the user to that same destination via a fixed internal route allowlist (never a user-supplied redirect, SEC-4.5.2) — expiry must cost a re-login, never lost work or lost place. **Preserved state must never contain secrets (MUST):** passwords (login, registration, change-password, and temporary-recovery fields are always cleared on expiry, on submit, and on navigation — never restored, never kept in state), session tokens/cookies or any credential material, and `must_change_password` temporary credentials. Preserved state lives in in-memory SPA state only (not `localStorage`/`sessionStorage`, SEC-9.1) and covers ordinary work only: typed non-sensitive fields, selections, filters, and current route. Password-manager autofill remains the user's browser feature and is not app-side state preservation.
- **SEC-2.9 Fixation and rotation (MUST — CORE):** a new session token is issued on login (any pre-login cookie value is invalidated — fixation defence), on privilege-relevant changes, and never accepted from a client-supplied value that the server did not issue. Logout invalidates the server-side session immediately; replaying a logged-out token returns 401.
- **SEC-2.10 Registration integrity (MUST — POST-MVP):** email normalized (trim + lowercase) before uniqueness checks and storage; email uniqueness is case-insensitive. Display name is length-capped (1–80 chars after trim) and treated as untrusted output everywhere (§4.1).
- **SEC-2.11 Password change (MUST — POST-MVP):** `POST /auth/change-password` (TECH §5) requires a current session and the current password, validates the new password against SEC-2.2, rotates the session token (SEC-2.9), invalidates the user's other sessions, and clears `users.must_change_password` and `temp_password_expires_at`. It serves both the forced change after temporary-credential recovery and ordinary user-initiated changes; there is no other route that can set a password.

**Acceptance:** ST-AUTH-01…09, ST-SESS-01…04 (§11).

## 3. Authorization

References: OWASP Authorization Cheat Sheet (deny by default); OWASP API Security Top 10 2023 API1/API3/API5; ASVS 5.0.0 **V8 Authorization**.

- **SEC-3.1 Deny by default (MUST — POST-MVP):** every route requires authentication except the explicitly public ones (landing page assets, `POST /auth/register`, `POST /auth/login`). Every protected handler performs an authorization decision before touching data.
- **SEC-3.2 Object-level authorization on every id (MUST — CORE):** any handler that loads an object by a client-supplied id (group, plan, task, member, analytics user) checks ownership or group membership **in the backend service layer**, not only in the controller and never only in the frontend. Membership checks use `group_members` for the specific group in the path/body — being a COACH in one group confers nothing in another.
- **SEC-3.3 Existence hiding for out-of-scope objects (MUST — CORE):** when an authenticated user requests a group-scoped object belonging to a group they are not a member of (or a plan/task/member under it), the response is **404** with the standard error shape, identical to a nonexistent id. **403** is reserved for function-level denials on resources the caller can legitimately see (e.g. a STUDENT creating a plan in their own group). This prevents id enumeration across groups.
- **SEC-3.4 Function-level authorization (MUST — CORE):** per `PROJECT.md` §4 — only COACH members of the group may create/manage groups (owner), add members, remove members (**owner only**, SEC-3.6), create plans/tasks, view group progress, and use Team Builder endpoints (`team-candidates`, `team-score`, `team-suggestion`). STUDENTs may view their own assignments/progress and their own analytics. `system_role = ADMIN` is a DB-only role in the MVP: no admin endpoints, UI, or capabilities are exposed.
- **SEC-3.5 Property-level authorization / mass assignment (MUST — CORE):**
  - `PATCH /users/me` accepts only `displayName` and `lookingForTeam`. Attempting to set `systemRole`, `role`, `cfHandle`, `cfVerifiedAt`, ratings, or ids is rejected (strict schemas, SEC-7.3) and never partially applied.
  - Register accepts only `email`, `password`, `displayName`. Group create accepts only `name`, `description`. Member add accepts only `email` (TECH §5). No client input can set owner, membership role, `created_by`, or verification state.
- **SEC-3.6 Owner invariants and member removal (MUST — POST-MVP):** the group owner automatically holds the COACH membership; the owner's membership cannot be removed or demoted (TECH §3). **Only the group owner can remove members.** There is **no non-owner COACH in the MVP** — a COACH membership exists only for the group owner — so member removal and every coach-level function (create plans, assign tasks, view progress, run Team Builder) are owner-only. This rule is implemented in one place (the coaching service) and tested both ways.
- **SEC-3.7 Unverified-member data minimization (MUST — CORE):** in coach-facing member representations (members list, analytics-by-id, team candidates, plan progress), a member without `cf_verified_at` is represented **only** by `{ id, displayName, verified: false }`; handle, rating, sync times, and analytics are omitted by the API (not merely hidden in the UI). The logged-in user's own responses are exempt (TECH §5).
- **SEC-3.8 Personal-data boundaries (MUST — CORE):** personal analytics, Problem Hub, and recommendations are available to every authenticated user for **their own** data regardless of group roles; coach analytics-by-id requires shared-group membership with the target **and** the target's verified handle (otherwise SEC-3.7 applies).
- **SEC-3.9 No client-trusted authorization inputs (MUST — POST-MVP):** role, ownership, group id scope, and `assignedToUserId` validity are derived/checked server-side on every request. `assigned_to` must reference a STUDENT member of the plan's group; assigning to a non-member or to a COACH in that group is rejected.

**Acceptance:** ST-AUTHZ-01…10 (§11) — every row of the PROJECT §4 matrix exercised for allow and deny cases.
## 4. Web Application Security

### 4.1 XSS and output encoding

- **SEC-4.1.1 (MUST — POST-MVP):** rely on React's default escaping; `dangerouslySetInnerHTML` is prohibited anywhere in `client/` (enforced by review + a grep check in CI/test). All Codeforces strings (problem names, tags, handles) and display names are rendered as text only.
- **SEC-4.1.2 (MUST — POST-MVP):** links built from Codeforces data use server-constructed URLs from validated integer parts (`contestId`, `index` pattern) — never a stored/user-supplied raw URL as `href`. External links open with `rel="noopener noreferrer"`.
- **SEC-4.1.3 (MUST — POST-MVP):** API responses are served as `application/json`; user-controlled strings are never reflected into HTML error pages (the SPA renders API errors as text).

### 4.2 SQL injection

- **SEC-4.2.1 (MUST — CORE):** Prisma Client parameterized queries only. `$queryRawUnsafe` and `$executeRawUnsafe` are **banned** in the codebase (Prisma's own documentation warns they are at significant SQL-injection risk; the tagged-template `$queryRaw`/`$executeRaw` forms are the only permitted raw access and require review). No string-built SQL anywhere.
- **SEC-4.2.2 (MUST — CORE):** filter/sort inputs (search text, tags, rating bounds, pagination) are Zod-validated and passed as values, never interpolated into query structure; dynamic `orderBy`/select fields come from allowlists.

### 4.3 CSRF

- **SEC-4.3.1 Complete CSRF design (MUST — CORE):** defence in depth per the OWASP CSRF Prevention Cheat Sheet — no single mechanism is trusted alone:
  1. Session cookie `SameSite=Strict` (blocks cross-site sending entirely, including top-level-safe-method cases where `Lax` would still send the cookie).
  2. Every mutating request (including login, register, logout — pre-auth endpoints included) must carry the custom header `X-Requested-With: XMLHttpRequest`, set centrally by the SPA's API client on all mutations. Cross-origin pages cannot set custom headers without a CORS preflight, which SEC-4.6.2 fails for non-allowlisted origins.
  3. **Origin/Referer validation:** for mutating requests, if an `Origin` header is present it must exactly match the configured origin; if absent, the `Referer` host (when present) must match. Requests failing either check are rejected before handler logic. (OWASP notes HTTPS alone does not guarantee these headers are present, hence layer 2 remains mandatory when they are absent — e.g. non-browser or same-origin GET-style contexts.)
  4. Mutations require `application/json` (SEC-7.6), so simple cross-origin form/text requests cannot reach handlers; GET endpoints are safe/idempotent and never mutate state (a state-changing GET would defeat layers 1–3).
  Residual scope note: `SameSite` distinguishes *sites*, not origins — a compromised sibling subdomain would be same-site. Trio serves a single origin with no user-controlled subdomains in the MVP; adding any subdomain requires revisiting this design (see SEC-4.3.2).
- **SEC-4.3.2 No synchronizer token in the MVP (MUST — CORE; recorded decision):** a server-issued CSRF token adds expiry/rotation UX failure modes (stale tabs, cached pages) without strengthening this API-only, JSON-only, single-origin design beyond layers 1–4. Revisit if server-rendered forms, third-party-embeddable endpoints, or additional trusted subdomains are ever introduced. User-facing experience must remain zero-friction: no confirmation dialogs or re-authentication prompts are used as CSRF defence anywhere in the UI. A blocked request returns the standard error shape; the SPA shows "Request blocked. Reload the page and try again."

### 4.4 SSRF and outbound requests

- **SEC-4.4.1 (MUST — POST-MVP):** the only outbound HTTP targets are the fixed Codeforces base URL (`CF_API_BASE_URL`, server configuration only) with method names from a server-side allowlist. User input is never used as a URL, host, or path segment except as encoded query **values** built with `URL`/`URLSearchParams` (handles containing `&`, `#`, `/`, whitespace, or non-ASCII are rejected by validation before any request).
- **SEC-4.4.2 (MUST — POST-MVP):** outbound requests have timeouts, do not follow redirects to unexpected hosts (treat redirects as errors for API calls), and never reach loopback/private addresses because the host is configuration-fixed (OWASP SSRF Prevention Cheat Sheet, allowlist case).

### 4.5 Request smuggling, redirects, traversal

- **SEC-4.5.1 (MUST — POST-MVP):** exactly one proxy hop (Nginx → Express on loopback, §8); ambiguous `Content-Length`/`Transfer-Encoding` requests are rejected by Nginx defaults — do not add custom proxy buffering that changes this. *Deployment note (Dec 19, 2026): the public path is now Vercel → Quick Tunnel → Nginx → Express, so more than one hop exists in front of Nginx; see §8.3.2 for the trust-proxy implication.*
- **SEC-4.5.2 (MUST — POST-MVP):** no open redirects: the MVP has no `next`/`returnTo` parameters; if one is ever added it must be an allowlist of internal paths. Post-login navigation is fixed by the SPA router.
- **SEC-4.5.3 (MUST — POST-MVP):** no user-controlled file paths, uploads, or downloads exist in the MVP; static assets are served only from the client build directory, and dotfiles/`.env` paths are denied at the proxy.

### 4.6 HTTP security headers and CORS

- **SEC-4.6.1 (MUST — CORE):** production responses carry: `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HTTPS deployments only; no `preload` without a separate decision), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` or stricter, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), and a Content-Security-Policy for HTML responses starting from `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'` with only documented additions (e.g. Google Fonts origins for `style-src`/`font-src`). API JSON responses need not carry CSP. Helmet may implement the API-side subset; the policy must be verified on the deployed site, not assumed.
- **SEC-4.6.2 (MUST — CORE):** CORS allows exactly one configured origin (`FRONTEND_ORIGIN`, the production origin; localhost only in development), with credentials only for that origin, explicit methods/headers, and `Vary: Origin`. Wildcard origins are prohibited.
- **SEC-4.6.3 (MUST — POST-MVP):** authenticated API responses carry `Cache-Control: no-store`.

**Acceptance:** ST-WEB-01…10 (§11).

## 5. Codeforces Integration Security

References: Codeforces API Introduction/Methods/Return objects (official, read Dec 2026); OWASP API Security Top 10 2023 **API10 Unsafe Consumption of APIs** (treat third-party data as untrusted); `CODEFORCES_API_GUIDE.md`.

- **SEC-5.1 Handle verification integrity (MUST — CORE):** implement TECH §4.1 exactly: single-use challenges, supersession of prior pending challenges, 5-minute window, acceptance only for a `COMPILATION_ERROR` on the exact challenge problem (`contestId` **and** `index`) with `issued_at <= creationTimeSeconds <= expires_at` (D1), canonical handle stored from `user.info` with `checkHistoricHandles=false`, and `users.cf_handle` set **only** on success (D3). Verification outcomes returned to the client never reveal which internal condition failed (no "wrong problem"/"expired row"/"already taken by user X" oracles), but failure text MAY include actionable, non-sensitive guidance the user already knows: the challenge problem, the compile-error instruction, and the remaining countdown (addendum §6 states). The precise internal reason is logged server-side only.
- **SEC-5.2 Verification abuse limits (MUST — CORE):** challenge creation and verify attempts are rate-limited per user and per IP (SEC-7.2) in addition to the global Codeforces pacing queue; expired/consumed/superseded rows can never verify.
- **SEC-5.3 Handle immutability and registration-time assertion (MUST — CORE):** at verification, capture `registrationTimeSeconds` from `user.info` into `users.cf_registration_time_seconds`. After a handle is verified, `users.cf_handle` **cannot be changed through the application**: the MVP has no relink endpoint, no re-verification-in-place, and no archive flow. Changing a linked handle is a manual developer operation on the database, recorded in the security-event log (actor, target user, old and new handle, reason). Every profile sync asserts the returned `registrationTimeSeconds` equals the stored value. *Rationale:* handles can be abandoned and re-registered by a different person; a stored handle string alone cannot distinguish the original owner from a re-registrant, but the immutable registration timestamp can. Behaviour by case:
  - **Positive mismatch (different registration time):** sync **fails closed**; previously stored data is kept untouched; a security event is logged; the user sees a plain-language message to contact the developer. A mismatch never overwrites data, never relinks, and never deletes anything.
  - **Same registration time, different returned handle (legitimate rename):** sync continues, the stored handle is **not** rewritten by the application, and a security event is logged so the developer can confirm and update it manually. Analytics keep using the stored handle.
  - **Field absent in a response:** never treat a missing `registrationTimeSeconds` as a mismatch (log a warning and continue). (The field is documented on the official User object; presence is also covered by the Day 1 probe.)
  - Replacing a Codeforces account (lost/deleted and recreated) is out of MVP scope; the removed archive-and-relink design is preserved in §14 with its revisit trigger.
- **SEC-5.4 Untrusted upstream validation (MUST — POST-MVP):** every Codeforces response is runtime-validated (Zod) inside `integrations/codeforces` before use: status shape, field types, enum membership for verdicts, sane numeric ranges/timestamps, and array-size caps. Unknown verdict strings map to `OTHER` and are never stored raw; known final verdicts are stored raw and mapped on read. Fields Trio does not need (CF email, avatar, country, etc.) are stripped by the schema and never stored, logged, or returned.
- **SEC-5.5 Honest-data rules for imports (MUST — POST-MVP):** submissions/problems are upserted by their Codeforces keys (`cf_submission_id`, `(cf_contest_id, cf_index)`), making re-syncs idempotent; a submission is unique per Trio user on **`(user_id, cf_submission_id)`**; problems without `contestId` are skipped and logged; catalogue refreshes never delete existing rows. Sync writes are per-page transactional: a page that fails validation writes nothing from that page. Incremental sync (`lastKnownId`, pagination stop) is computed per user as the highest stored `cf_submission_id` for that user. Because the MVP has no relinking, one Trio account maps to exactly one Codeforces account, so there is no cross-link merging question; a handle change is a developer operation (SEC-5.3) and does not create a second data set.
- **SEC-5.6 Outbound abuse controls (MUST — POST-MVP):** one server-wide queue pacing all Codeforces calls to at most 1 per 2 seconds (official limit), per-request timeouts, bounded retries with backoff **only** for "Call limit exceeded"/transient network errors, typed errors, and a descriptive `User-Agent`. Upstream error comments are used for internal classification only and are never returned verbatim to clients. On Codeforces failure, serve cached data with the §8 banner from the addendum — never fabricate data.

**Acceptance:** ST-CF-01…09 (§11), using mocked Codeforces responses (tests must not depend on the live API or on grading-day availability).

---

## 6. Database and Data Protection

- **SEC-6.1 Query safety (MUST — POST-MVP):** Prisma parameterization per SEC-4.2.1; no raw SQL string building anywhere in `server/`.
- **SEC-6.2 Least-privilege DB access (MUST — POST-MVP):** the application connects as a non-superuser role with no `CREATEDB`/role-creation rights and grants only on Trio's tables. Migrations in production are applied deliberately (`prisma migrate deploy` by the developer), not implicitly at app boot with elevated rights. PostgreSQL authentication uses SCRAM password auth (never `trust`), and the database port is **not published** outside the Docker network (TECH §8).
- **SEC-6.3 Transaction integrity (MUST — POST-MVP):** multi-row invariants are atomic: group creation + owner COACH membership; member add (unique-constraint race handled as a clean conflict error); batch task assignment (all-or-nothing); sync page upserts. Uniqueness enforced by the database, not only by application checks:
  - `users.email` (normalized, case-insensitive);
  - `users.cf_handle` on its **lowercased canonical form** when set (canonical casing is stored, the comparison is case-insensitive);
  - `users.cf_registration_time_seconds` **among verified users only** (partial unique index `WHERE cf_verified_at IS NOT NULL`), so a second Trio account cannot verify the same Codeforces account under a historic alias;
  - `(group_id, user_id)` on `group_members`;
  - `(user_id, cf_submission_id)` on `submissions`.
  There are no `cf_links` partial indexes in the MVP: relinking is out of scope (§14).
- **SEC-6.4 Sensitive-data handling (MUST — POST-MVP):** `password_hash` and `token_hash` are never serialized in any API response or log. Responses are explicit DTOs/whitelisted fields (SEC-3.5/3.7), never raw Prisma rows. Backups are treated as sensitive data: restricted directory permissions (0700, files 0600), kept on the VPS only for the MVP, with a tested restore (§8.6) — a backup containing hashes is a credential-equivalent asset.
- **SEC-6.5 Data minimization (MUST — POST-MVP):** store only fields the product uses (TECH §3). Do not store Codeforces profile extras, sources, or test-level detail. Seed/demo data, if used, is labeled as such (PROJECT §7).

**Acceptance:** ST-DB-01…05 (§11).

## 7. API Security

References: OWASP API Security Top 10 2023 (API4 Unrestricted Resource Consumption, API8 Misconfiguration, API9 Inventory); ASVS 5.0.0 **V2 Validation and Business Logic**, **V4 API and Web Service**, **V13 Configuration**.

- **SEC-7.1 Inventory (MUST — POST-MVP):** the only exposed API is `/api/v1` as listed in TECH §5 (plus the sync-status endpoint). No debug/test routes, no undocumented versions, no permissive catch-alls in production. The route table in TECH §5 is the inventory; adding a route requires updating it in the same commit.
- **SEC-7.2 Rate limits (MUST — CORE for login and registration; the remaining limits are POST-MVP)** — server-enforced, configurable via env, defaults: **login 60/15 minutes/IP** through an established rate-limiting library sized for a classroom NAT, plus the pair-scoped progressive failure delays of SEC-2.5 (overload and guessing layers respectively); **register 20/hour/IP (CORE)**; **change-password 30/15 minutes/IP**; challenge create 5/hour/user; verify 10/hour/user; sync start subject to the 120s attempt cooldown (D2) and to the job caps in SEC-7.8 (CORE); general authenticated API 300 requests/min/IP; unauthenticated non-auth endpoints 60/min/IP; **Team Builder `team-suggestion` and `team-score` are limited per user (POST-MVP)**; the catalogue import has **no HTTP endpoint** — it is the developer-run command `npm run catalogue:import` on the server, and the command itself refuses a second run on the same calendar day unless `--force` is passed. Limit breaches return 429 with the standard error shape and, where a client is expected to wait, `retryAfterSeconds` in the body alongside the `Retry-After` header. (Numbers are project defaults chosen for a classroom NAT behind one IP — they must not be raised to silence abuse without a recorded reason.) **Implemented (Dec 17, 2026): login, register, and change-password limits are active and tested; the remaining route limits are unchanged.**
- **SEC-7.3 Validation (MUST — POST-MVP):** Zod on **every** input (body, query, params, headers that matter). Mutations use strict object schemas (unknown fields rejected). Enums and ranges are allowlists: roles, verdicts, sort keys, `page >= 1`, `1 <= pageSize <= 100` (default 20), `page <= 1000`.
- **SEC-7.4 Size limits (MUST — POST-MVP):** JSON body limit 16 KB at Express (and no larger at Nginx); `problemIds` arrays capped at 100 ids; search strings capped (≤200 chars). Oversized requests return 413.
- **SEC-7.5 Error handling (MUST — POST-MVP):** one global error handler; clients receive `{ error: { code, message } }` with generic messages — never stack traces, SQL/Codeforces upstream text, file paths, or internal ids beyond the public resource id, and distinguish 401 (unauthenticated), 403 (function-level, SEC-3.3), 404 (out-of-scope/nonexistent), 409 (uniqueness/state conflicts such as owner removal or already-verified handle), 413, 422/400 validation, 429.
- **SEC-7.6 Method/content discipline (MUST — POST-MVP):** mutations require `application/json`; unsupported methods on known paths return 405; GET handlers never mutate.
- **SEC-7.7 Abuse economics (MUST — POST-MVP):** endpoints that trigger expensive work are the bounded ones: sync (cooldown + one CF-paced queue + SEC-7.8 caps), catalogue import (developer-run command with the one-run-per-day guard unless `--force`, no HTTP endpoint), Team Builder scoring (candidate cap 60, computed from stored data — no outbound calls in request path, per-user rate limit).
- **SEC-7.8 Sync job admission (MUST — CORE):** at most **one queued or running sync job per user**, and a **global cap of 50 queued jobs**. A second sync request from a user whose job is still queued or running, or any request that would exceed the global cap, receives **429** with `retryAfterSeconds` (same field name as the status endpoint). Admission is decided in one place (the job service), so the API and the UI cannot disagree.

**Acceptance:** ST-API-01…06 (§11).

---

## 8. Infrastructure and Deployment

References: Express production best practices (official Express docs); OpenSSH `sshd_config` manual (OpenBSD); PostgreSQL client-authentication documentation; OWASP HTTP Headers / HSTS cheat sheets; Docker's "Packet filtering and firewalls" documentation (published container ports bypass ufw); CISA ICS-ALERT-12-034-01 (archived; non-standard SSH ports only reduce default-port scanning, not a primary control).

**Host budget (TECH §8):** the VPS is **1 vCPU, 2 GB RAM, 20 GB disk**. Application images are built off the box (GitHub Actions or the developer machine) and pulled from a registry, a 2 GB swap file is created during Day 2 hardening, Docker logs are rotation-capped, and PostgreSQL runs conservative memory settings. None of these changes a MUST below; they are the conditions under which the MUSTs are implemented and verified.

**First-boot exception (Dec 16, 2026):** the organizers' server is reachable only as `root` on a non-standard SSH port with the team key (no password); the address and port are held by the developer and never committed. This is a documented, one-time exception to SEC-8.2.1 for the first boot only. Hardening order: (1) create the non-root sudo user and install the same team public key for it; (2) log in as that user in a second session and verify `sudo`; (3) only then set `PermitRootLogin no` and `PasswordAuthentication no` and reload sshd; (4) verify the new session still works before closing the old one. **Never close the current session while testing the new user** — lockout is the risk this order prevents. The organizer-assigned non-standard SSH port is the single approved SSH port for SEC-8.1.2 for the lifetime of this VPS; sshd does not need to be moved to 22/tcp. The port number is never committed — it is recorded only in the local-only handoff. The server is wiped on Dec 23, 2026. No MUST or SHOULD above is waived beyond this first step.

### 8.1 Network exposure

- **SEC-8.1.1 (MUST — CORE):** only Nginx publishes ports 80/443 to the internet. Express and PostgreSQL bind to loopback/container network only — no published host ports for `server` (127.0.0.1 if mapped at all) or `postgres` (none).
- **SEC-8.1.2 (MUST — CORE):** host firewall default-deny inbound; allow only the single approved SSH TCP port (the organizer-assigned port recorded only in the local-only handoff), 80/tcp, and 443/tcp. Do not open 22/tcp unless sshd is actually moved to 22/tcp; when the SSH port changes, allow the new port and remove the old rule in the same maintenance window. Docker-published ports bypass ufw, so never publish Express or PostgreSQL and verify effective exposure externally (SEC-8.1.1, ST-INF-01).

### 8.2 SSH and host access

- **SEC-8.2.1 (MUST — CORE):** dedicated non-root deploy/admin user(s) with `sudo` only where needed; `PermitRootLogin no`, `PasswordAuthentication no`, `KbdInteractiveAuthentication no`, `PubkeyAuthentication yes`, `AuthenticationMethods publickey` (OpenSSH defaults allow password and keyboard-interactive authentication; all must be explicitly hardened in config and verified with `sshd -T`).
- **SEC-8.2.2 (MUST — CORE):** `MaxAuthTries 3`, sensible `LoginGraceTime` (≤60s), `AllowUsers` restricted to the admin/deploy accounts. Private keys live only on the developer's machine; no key material in the repository or VPS home backups beyond `authorized_keys`.
- **SEC-8.2.3 (SHOULD — POST-MVP):** keep the OS patched during the event window; `fail2ban` or equivalent SSH throttling is optional for a 5-day deployment and must not be presented as a substitute for key-only auth.

### 8.3 Processes and containers

- **SEC-8.3.1 (MUST — POST-MVP):** app containers run as non-root users; the server process reads secrets only from its environment (file `0600`, owner = deploy user) and writes nothing to the repository tree at runtime.
- **SEC-8.3.2 (MUST — POST-MVP):** Express `trust proxy` is enabled **only** for the single Nginx hop (`TRUST_PROXY_HOPS=1` in production, `0` in local development where no Nginx exists), so rate limiting sees real client IPs without trusting spoofed `X-Forwarded-*` from direct callers (none can reach Express per SEC-8.1.1).
  - *Deployment note (Dec 19, 2026):* the public frontend is served by **Vercel**, which proxies `/api/*` through the existing Cloudflare Quick Tunnel to Nginx → Express. `TRUST_PROXY_HOPS` remains `1`, so Express trusts only the Nginx hop and per-IP limits key on a proxy address instead of each visitor's IP. This narrows per-IP throttling (visitors share proxy buckets) but does not bypass authentication, authorization, or the per-email failure delays. Revisit before any use beyond the sprint.

### 8.4 HTTPS and reverse proxy

- **SEC-8.4.1 (MUST — CORE):** production is served over HTTPS on the team domain (registered by the developer) with a valid certificate (e.g. Let's Encrypt). This is a **release prerequisite**, not optional: the `Secure` session cookie (SEC-2.7) and HSTS cannot function over plain HTTP. TECH §8's "HTTPS if a domain is available" is superseded by this requirement.
- **SEC-8.4.2 (MUST — POST-MVP):** Nginx is the single entry point, terminates TLS, proxies `/api/` to Express, serves the built client, applies body-size limits, and never serves dotfiles, `.env`, or source directories.

### 8.5 Secrets

- **SEC-8.5.1 (MUST — POST-MVP):** secrets live only in the server's `.env`/environment (`DATABASE_URL`, the `POSTGRES_*` credentials used by Compose, plus the TECH D7 variables). There is **no session secret**: sessions are opaque random tokens stored only as SHA-256 hashes (SEC-2.6), so no signing key exists to leak. `.env` is git-ignored and never committed, pasted into issues/chat, or baked into client bundles. `.env.example` contains keys with placeholder values only.
- **SEC-8.5.2 (MUST — POST-MVP):** no Codeforces API keys are used (anonymous public methods only, SEC-5), so there is no upstream secret to leak or rotate.
- **SEC-8.5.3 (SHOULD — POST-MVP):** pass secrets to processes by file/environment rather than CLI arguments (visible in process listings), per the OWASP Secrets Management Cheat Sheet; the single-VPS env-file residual risk is recorded in §13.

### 8.6 Logging, backups, recovery

- **SEC-8.6.1 (MUST — POST-MVP):** structured logs record security events (login success/failure and throttling, logout, verification attempts/outcomes, sync failures incl. registration-time mismatches, authorization denials, member/role changes, rate-limit hits, manual handle changes) with timestamp, actor id, and request id. Logs **never** contain passwords, hashes, tokens, cookies, session ids, request bodies, or full Codeforces responses. Log access is restricted to the deploy user.
- **SEC-8.6.2 (MUST — POST-MVP):** daily DB backups (TECH §8) are `0600` files in a `0700` directory, retained ≥7 days, and a restore is **tested on the VPS before submission** (a backup that has never been restored is an assumption, not a control).
- **SEC-8.6.3 (SHOULD — POST-MVP):** during judging (Dec 21–22) the developer reviews logs at least daily for auth/verification anomalies; there is no SIEM/alerting stack in MVP scope.

**Acceptance:** ST-INF-01…06 (§11), verified against the deployed VPS (config dumps, header checks, port scan from outside), not only local dev.

---

## 9. Frontend Security

- **SEC-9.1 (MUST — POST-MVP):** no authentication tokens in `localStorage`/`sessionStorage` — the HttpOnly cookie is the only credential carrier. No secrets in any `VITE_*` variable (all client env values are public by definition).
- **SEC-9.2 (MUST — POST-MVP):** §4.1 rendering rules apply to the frontend: React escaping only, no `dangerouslySetInnerHTML`, constructed external links only, generic error text from the API (never raw upstream/stack text; cf. addendum §8).
- **SEC-9.3 (MUST — POST-MVP):** the deployed HTML carries the CSP/frame protections of SEC-4.6.1; password fields use correct `type`/`autocomplete` (`current-password`/`new-password`); external Codeforces links use `rel="noopener noreferrer"`.
- **SEC-9.4 (SHOULD — POST-MVP):** production builds do not publish source maps publicly (serve them not at all, or behind the same auth as the app).

**Acceptance:** ST-WEB-09 (§11) covers SEC-9.1–9.3 on the deployed build; ST-WEB-01/02 cover the rendering rules of SEC-9.2.

---

## 10. Supply Chain Security

References: OWASP Top 10 2025 A03 (Software Supply Chain Failures); OWASP API8/API9; npm audit documentation; OWASP Dependency/Third-Party JS guidance.

- **SEC-10.1 (MUST — POST-MVP):** lockfiles (`package-lock.json` per app) are committed; CI installs with `npm ci` (never floating installs). `lucide-react` is pinned exactly with no caret range (UI documents); other direct dependencies should be pinned or lockfile-managed equivalently.
- **SEC-10.2 (MUST — POST-MVP):** only official npm registry packages; new dependencies require a one-line justification in the PR (what for, why this package). No dependency is added for a single trivial helper during the sprint.
- **SEC-10.3 (MUST — POST-MVP):** `npm audit` runs in CI and before submission. Critical/high findings block release unless fixed, or — only if no fix exists — recorded in §13 with the affected package, reachability assessment, and compensating control. "Audit was run" without triage does not satisfy this.
- **SEC-10.4 (MUST — CORE):** secret scanning before every push and before submission (TECH §7): no `.env`, tokens, keys, or credentials in any commit, including history. A found secret is treated as compromised (§12), not merely deleted — history still contains it.
- **SEC-10.5 (MUST — POST-MVP):** GitHub Actions runs are least-privilege: workflow `permissions:` restricted to `contents: read` unless a job demonstrably needs more; no production secrets stored in GitHub (deployment is manual over SSH for the MVP); CI never runs code from untrusted PRs with secrets available.

**Acceptance:** ST-SUP-01…04 (§11).
## 11. Security Testing

All tests run with Vitest/Supertest against a test database with a **mocked** Codeforces client (fixtures shaped from the official objects documentation) — never against the live Codeforces API. Authenticated-access tests use seeded users in two groups (A: owner + student; B: owner + student) plus one group-less user. **Release gate:** the **Sprint Core** rows defined below; a skipped/xfail Sprint Core test is a failing test. **POST-MVP** rows stay in this table, are implemented where cheap, and are not release gates.

| ID | Tier | Requirement | Test | Expected |
|---|---|---|---|---|
| ST-AUTH-01 | CORE | SEC-2.1/2.2 | Register with a 14-character and a common password | Rejected; stored value is an Argon2id PHC hash, salt unique across two identical passwords |
| ST-AUTH-02 | CORE | SEC-2.4 | Login: unknown email vs wrong password | Identical generic error, same status code |
| ST-AUTH-03 | POST-MVP | SEC-2.5 | Repeated failed logins for victim account from attacker IPs, then correct login by the victim (a) from own IP and (b) from the *same* shared NAT IP the attacker used | Attacker pairs delayed progressively; victim's correct login succeeds immediately in both cases (SHOULD-level design intent, not a hard gate). **Partially implemented Dec 17, 2026:** another email's failures cause no delay; the victim's own pair delay still applies |
| ST-AUTH-04 | POST-MVP | SEC-2.9 | Capture pre-login cookie, login, replay old cookie | New token issued; old token 401 |
| ST-AUTH-05 | POST-MVP | SEC-2.5 | Repeated failures from one (email, IP) pair; also unknown-email attempts | Delays grow for that pair only, identical behaviour for unknown emails; success resets the pair counter. **Implemented Dec 17, 2026** (unknown emails use the same submitted-email path) |
| ST-AUTH-06 | POST-MVP | SEC-2.4 | Register with a fresh email, then register again with the same email (any casing) | Identical status/message both times; second attempt creates no account and no session; original credentials still work |
| ST-AUTH-07 | POST-MVP | SEC-2.5 (implementation guidance) | Rate-limiter configuration: a classroom-sized burst from one IP, then excess attempts | Burst passes; excess attempts get 429 + `Retry-After` before verification; counters reset on success. The exact burst/refill numbers are guidance, not a MUST. **Implemented Dec 17, 2026 with configured thresholds and a mocked clock** |
| ST-AUTH-08 | POST-MVP | SEC-2.3/2.11 | Developer-assisted recovery: pass the compile-error verifier, issue temporary credential, inspect DB/logs; login after 1h expiry; login within validity; reuse after forced change | Recovery refused when the challenge fails/expires; only Argon2id hash stored (no plaintext in DB/logs/responses); expired credential rejected generically; valid credential forces a password change through `POST /auth/change-password` before any other action, is single-use, invalidates prior sessions, and issuance/consumption/expiry each wrote an audit event without credential material |
| ST-AUTH-09 | POST-MVP | SEC-2.10 | Register with `"  Student@Example.com  "` then `student@example.com`; display name of 81 characters | Email normalized (trim + lowercase) before the uniqueness check; second attempt behaves per ST-AUTH-06; over-long display name rejected; stored email normalized |
| ST-SESS-01 | CORE | SEC-2.6/2.7 | Inspect login `Set-Cookie` in production config | `HttpOnly; Secure; SameSite=Strict; Path=/`, no `Domain`; DB contains only token hash |
| ST-SESS-02 | CORE | SEC-2.8 | Advance test clock past 3h idle (with activity resetting it) and 24h absolute | Idle expiry and absolute expiry both 401 and delete the row; activity before 3h extends the session |
| ST-SESS-03 | CORE | SEC-2.9 | Logout, then replay token | 401 |
| ST-SESS-04 | POST-MVP | SEC-2.8 | Expire session mid-form (ordinary field + password field filled), re-login | Ordinary field and page restored; password field empty; no password/token/credential material in preserved state or web storage |
| ST-AUTHZ-01 | CORE | SEC-3.2/3.3 | Student of group A: GET group B, its plans, progress, members | 404 for every object, identical to nonexistent id |
| ST-AUTHZ-02 | POST-MVP | SEC-3.2/3.3 | Coach of group B: PATCH plan / add task / remove member in group A | 404 |
| ST-AUTHZ-03 | CORE | SEC-3.4 | STUDENT in own group: create group-plan, add member, team-candidates/score/suggest | 403 |
| ST-AUTHZ-04 | POST-MVP | SEC-3.4 | COACH in own group performs the above | Succeeds |
| ST-AUTHZ-05 | CORE | SEC-3.5 | PATCH `/users/me` with `systemRole`, `cfVerifiedAt`, `cfHandle`, unknown field | Rejected; stored user unchanged |
| ST-AUTHZ-06 | POST-MVP | SEC-3.5 | Register with `systemRole: ADMIN` in body | Rejected/ignored per strict schema; stored role is USER |
| ST-AUTHZ-07 | POST-MVP | SEC-3.6 | DELETE the owner from their own group; DELETE by a STUDENT member (there is no non-owner COACH in the MVP) | Owner removal rejected and owner COACH row intact; any other member gets 403 (owner-only rule) |
| ST-AUTHZ-08 | CORE | SEC-3.7/3.8 | Coach views unverified member: members list, analytics-by-id, progress | Payloads contain only `id`, `displayName`, `verified:false` |
| ST-AUTHZ-09 | POST-MVP | SEC-3.9 | Assign task to non-member user id / to a COACH of that group | Rejected |
| ST-AUTHZ-10 | POST-MVP | SEC-3.1 | Call every non-public route without a session cookie | 401 for all; only `POST /auth/register` and `POST /auth/login` answer unauthenticated |
| ST-WEB-01 | POST-MVP | SEC-4.1 | Display name and problem name containing `<script>`, `"><svg onload=…>` rendered in dashboard/members | Shown as inert text; no `dangerouslySetInnerHTML` in `client/` (grep gate) |
| ST-WEB-02 | POST-MVP | SEC-4.1.2 | Problem with crafted `index`/name | Rendered link is the server-constructed `codeforces.com/problemset/problem/…` URL; `javascript:` rejected |
| ST-WEB-03 | CORE | SEC-4.2 | SQLi payloads in search, login email, tags, sort params (`' OR 1=1 --`, `; DROP TABLE…`) | 400 or empty results; no 500, no data exposure; banned raw methods absent (grep gate) |
| ST-WEB-04 | CORE | SEC-4.3 | POST/PATCH/DELETE (a) without `X-Requested-With` header, (b) with a foreign `Origin` header, both with a valid cookie | 403 before handler in both cases; GETs unaffected; correct header + matching origin succeeds |
| ST-WEB-05 | POST-MVP | SEC-4.4 | Handle values with `&`, `#`, `/`, `../`, URL text at challenge/sync | Validation rejection; mock CF client records zero calls with unencoded path injection |
| ST-WEB-06 | POST-MVP | SEC-4.5.2 | Login with `?next=https://evil.example` (if param exists in any form) | Navigation stays internal; param ignored/rejected |
| ST-WEB-07 | CORE | SEC-4.6 | Deployed prod responses: headers + evil-origin CORS preflight | CSP/HSTS/nosniff/referrer/frame headers present as specified; no `Access-Control-Allow-Origin` for evil origin (esp. with credentials) |
| ST-WEB-08 | POST-MVP | SEC-4.5.3 | GET `/.env`, `/../server/.env`, source paths on deployed site | 404; no file disclosure |
| ST-WEB-09 | POST-MVP | SEC-9.1/9.2/9.3 | Log in on the deployed build; inspect web storage, the client bundle, rendered Codeforces strings, password fields and external links | No token/credential in `localStorage`/`sessionStorage`; no secret in the bundle; Codeforces strings inert; password fields carry correct `type`/`autocomplete`; external links carry `rel="noopener noreferrer"` |
| ST-WEB-10 | POST-MVP | SEC-4.5.1 | Send a request with both `Content-Length` and `Transfer-Encoding` to Nginx | Rejected at the proxy; Express never sees an ambiguous message |
| ST-CF-01 | CORE | SEC-5.1 | Mock `user.status` without CE / with CE on wrong problem / CE before `issued_at` / CE after `expires_at` | All rejected |
| ST-CF-02 | CORE | SEC-5.1 | Valid in-window CE, check after expiry (D1); then replay same challenge | First succeeds (canonical handle stored), replay fails (consumed) |
| ST-CF-03 | CORE | SEC-5.1/5.2 | Second challenge issued; verify against first challenge's CE | Fails (superseded). Rapid challenge/verify loops hit 429 |
| ST-CF-04 | CORE | SEC-5.3 | Sync fixtures: (a) different `registrationTimeSeconds`, (b) same registration time with a renamed handle, (c) missing `registrationTimeSeconds` | (a) Sync fails closed, stored data and stored handle untouched, security event logged, user told to contact the developer (no auto-relink, nothing deleted); (b) sync continues, stored handle not rewritten, security event logged; (c) sync continues with a warning logged |
| ST-CF-05 | POST-MVP | SEC-5.4 | Mock CF responses: unknown verdict string, missing optional fields, oversized tags array, non-JSON | Unknown verdict → OTHER handling; invalid shapes rejected without partial writes; non-JSON → typed unavailable error |
| ST-CF-06 | POST-MVP | SEC-5.6 | Fake-clock queue test + "Call limit exceeded" fixture | Requests spaced ≥2s; bounded backoff retries; upstream comment never appears in API response |
| ST-CF-07 | POST-MVP | SEC-5.5 | Re-run sync fixture twice | Idempotent: no duplicate submissions/problems |
| ST-CF-08 | POST-MVP | SEC-5.5 | Submission whose problem is absent from catalogue fixture | Problem upserted from embedded object; submission stored |
| ST-CF-09 | POST-MVP | SEC-5.3/6.3 | Two users verify the same canonical handle or the same `registrationTimeSeconds`; two concurrent writes of the same `(user_id, cf_submission_id)` | Unique constraints reject the loser with a clean conflict/404-style failure and no partial write; the submission upsert stays idempotent |
| ST-DB-01 | POST-MVP | SEC-6.3 | Concurrent duplicate member-add / duplicate register (normalized email casing variants) | One succeeds; other gets clean conflict; one membership row |
| ST-DB-02 | POST-MVP | SEC-6.3 | Batch task assign where one problemId is invalid | Whole batch rolls back (no partial tasks) |
| ST-DB-03 | POST-MVP | SEC-6.4 | Inspect every API response shape in tests (auth, members, analytics) | No `passwordHash`/`tokenHash`/session fields anywhere |
| ST-DB-04 | POST-MVP | SEC-8.6.2 | Restore latest backup into a scratch database on the VPS | Restore succeeds; row counts sane (evidence recorded Day 5, see §11 acceptance) |
| ST-DB-05 | POST-MVP | SEC-6.5 | Inspect stored rows and API DTOs after a sync | Only TECH §3 fields stored; no CF profile extras/sources/test-level detail; no raw Prisma row serialized |
| ST-API-01 | CORE | SEC-7.2/7.8 | Burst login/register/challenge beyond configured limits; a second sync while one is queued or running; the 51st queued job globally | 429s at the configured thresholds with `retryAfterSeconds`; the second per-user sync and the over-cap job are refused before any Codeforces call. **Login/register/change-password (Dec 17, 2026) and the per-user/per-IP challenge and verify limits (Dec 17, 2026) are implemented and tested; the sync admission caps are implemented in the sync module** |
| ST-API-02 | POST-MVP | SEC-7.3/7.4 | `pageSize=10000`, `page=0`, 20 KB JSON body, 101 problemIds | 400/413 as specified; defaults behave (pageSize 20) |
| ST-API-03 | POST-MVP | SEC-7.5 | Trigger validation, not-found, conflict, and upstream-failure errors | Standard shape, generic messages, no stack/SQL/upstream text |
| ST-API-04 | POST-MVP | SEC-7.6 | PUT/DELETE on a GET-only path; POST with `text/plain` | 405 / 400-or-415 before handler logic |
| ST-API-05 | POST-MVP | SEC-7.7 | Team Builder suggestion/score beyond the per-user limit; a second `npm run catalogue:import` on the same day without `--force` | 429 with the standard error shape for Team Builder; the second import run is refused by the command guard (no HTTP endpoint is involved) |
| ST-API-06 | POST-MVP | SEC-7.1 | Enumerate the registered Express routes in a production build and compare with TECH §5 | No debug/test/undocumented routes; unknown paths 404 without stack traces |
| ST-INF-01 | CORE | SEC-8.1/8.2 | External port scan + `sshd -T` on VPS | Only the single approved SSH TCP port, 80/tcp, and 443/tcp open externally (22/tcp closed unless it is the approved SSH port); `passwordauthentication no`, `kbdinteractiveauthentication no`, `permitrootlogin no`, `pubkeyauthentication yes`, `authenticationmethods publickey`, `maxauthtries ≤3`; `postgres`/`server` ports not reachable externally |
| ST-INF-02 | CORE | SEC-8.4 | `curl -I https://<team-domain>/` and an HTTP→HTTPS check | TLS valid, HSTS present, HTTP redirects to HTTPS |
| ST-INF-03 | POST-MVP | SEC-8.3 | Container process inspection | App runs non-root; Express reachable only via Nginx |
| ST-INF-04 | POST-MVP | SEC-6.2 | On the VPS: inspect the application DB role's grants and `password_encryption` | Role is not a superuser and lacks `CREATEDB`/role creation; `scram-sha-256` required; DB port not reachable outside the Docker network |
| ST-INF-05 | POST-MVP | SEC-8.5.1/8.5.2 | Inspect the deployed env file permissions, the process environment, and the built client bundle | `0600` env owned by the deploy user; no secret in bundle or logs; no Codeforces API keys exist |
| ST-INF-06 | POST-MVP | SEC-8.6.1 | Search deployed logs for credential material and confirm security-event fields | No password/hash/token/cookie/request-body/CF-response content; required events carry timestamp, actor id, request id |
| ST-SUP-01 | POST-MVP | SEC-10.1/10.3 | Fresh `npm ci` from lockfiles; `npm audit` triage record | Clean install; no un-triaged critical/high |
| ST-SUP-02 | CORE | SEC-10.4 | Secret scan over repo + full git history | Zero findings (any past finding = incident per §12) |
| ST-SUP-03 | POST-MVP | SEC-10.5 | CI workflow file review | `permissions:` least-privilege; no prod secrets in GitHub config |
| ST-SUP-04 | POST-MVP | SEC-10.2 | Review the sprint's dependency diff | Only official npm registry packages; every new direct dependency has a one-line justification; no single-helper dependency added |

**Deployment notes for CORE rows (Dec 19, 2026):** ST-INF-02 passes over IPv6 - `https://trio-icpc.cloud-ip.cc` serves the VPS with a valid certificate, HSTS, and an HTTP→HTTPS redirect, and the domain resolves to AAAA only because the provider NAT forwards only SSH on IPv4. The Vercel frontend `https://trio-ultron.vercel.app` carries the same security headers and produced no CSP violations in the browser end-to-end run. ST-SUP-02 passed on Dec 19, 2026: neither the working tree nor the full git history contains a secret (only placeholder values in `.env.example`). ST-SUP-01 triage is recorded in §13.

### Sprint Core (hackathon release gate)

The **Sprint Core** tier is the release gate for the 5-day sprint: the 20 rows below — and only these — must pass before submission. They were chosen to cover the highest-impact, cheapest-to-verify controls: cross-group BOLA (404), function-level denial (403), mass assignment, unverified-member data minimization, unified login error, cookie flags, idle and absolute expiry, logout revocation, injection, CSRF header + Origin, verification expiry/replay/supersession, the registration-time fail-closed sync, login/register/sync rate limits, security headers + CORS, deployed VPS ports + SSH settings, HTTPS on the domain with HSTS, and a secret scan including git history.

`ST-AUTH-01, ST-AUTH-02, ST-SESS-01, ST-SESS-02, ST-SESS-03, ST-AUTHZ-01, ST-AUTHZ-03, ST-AUTHZ-05, ST-AUTHZ-08, ST-WEB-03, ST-WEB-04, ST-WEB-07, ST-CF-01, ST-CF-02, ST-CF-03, ST-CF-04, ST-API-01, ST-INF-01, ST-INF-02, ST-SUP-02`

Every other row is **POST-MVP**: it stays in this document, is implemented where cheap, and is **not** a release gate. The final SECURITY.md evidence (Day 5) lists only CORE results and states that POST-MVP rows were not run.

**Acceptance criteria (Sprint Core release gates):** (1) all 20 Sprint Core rows pass in CI and on the deployed VPS where marked; (2) secret scan clean including git history (ST-SUP-02); (3) the Day 5 revision lists only controls with evidence and states that POST-MVP rows were not run. Day 5 deliverables that are tracked but are not Sprint Core gates: `npm audit` triage (ST-SUP-01) and backup-restore evidence (ST-DB-04). Failing a Sprint Core gate blocks submission per the ROADMAP cut rules ("never cut: authorization tests" — extended here to the Sprint Core set).

---

## 12. Incident Response

Applies during the sprint and judging window; there is no separate security team — the active developer owns response, teammates assist per CONTRIBUTING roles.

1. **Report (MUST):** suspected vulnerabilities/secrets are reported **directly to the developer** (private message), never as a public GitHub issue (CONTRIBUTING security section; blank issues are disabled for this reason). Teammates who find a secret in any commit treat it as compromised immediately.
2. **Severity (MUST classify on receipt):**
   - **Critical:** credential/session compromise, cross-group data exposure, auth bypass, leaked production secret, VPS takeover.
   - **High:** handle-linking fraud (SEC-5.3 mismatch), privilege escalation within a group, stored XSS.
   - **Medium:** CSRF bypass, rate-limit bypass, information disclosure (field leakage), CF queue starvation.
   - **Low:** cosmetic/header deviations with no demonstrated exploit path.
3. **Contain (MUST, same day for Critical/High):** invalidate sessions (delete the affected `sessions` rows, which is immediate because the token hash is the only stored credential), rotate the exposed secret (DB password, SSH keys), block offending IPs at the firewall/Nginx, roll back the deploy to the last known-good commit, or take the service down — availability during judging never outranks credential/data compromise. There is no session signing key to rotate (SEC-8.5.1).
4. **Investigate (MUST):** preserve logs before rotation; scope = which accounts/groups/data, time window, and whether the secret entered git history (if yes, rotation is mandatory even after removal — history is judge-visible).
5. **Recover (MUST):** patch, re-run the §11 tests touching the control, redeploy, restore from a pre-incident backup only if DB integrity is in doubt (then re-verify counts), and confirm with a fresh external check (ST-INF-01/02).
6. **Record (SHOULD):** add a dated, factual note to this file's Day 5 revision (what happened, what changed) — no speculation, no blame. Disclosure beyond the team/judges follows the event's rules; do not publish exploit details for unpatched issues.

---

## 13. References, Decisions, and Residual Risks

### References used (accessed Dec 2026; exact editions recorded)

- OWASP ASVS **5.0.0** (stable, 30 May 2025), https://asvs.owasp.org/ — assurance target Level 2. Chapter names used in this file are the 5.0.0 names: **V1 Encoding and Sanitization, V2 Validation and Business Logic, V3 Web Frontend Security, V4 API and Web Service, V5 File Handling, V6 Authentication, V7 Session Management, V8 Authorization, V9 Self-contained Tokens, V10 OAuth and OIDC, V11 Cryptography, V12 Secure Communication, V13 Configuration, V14 Data Protection, V15 Secure Coding and Architecture, V16 Security Logging and Error Handling, V17 WebRTC** (the 4.x numbering cited in earlier drafts does not apply to 5.0.0).
- OWASP Top 10 **2025**, https://top10.owasp.org/2025/ — notable for Trio: A01 Broken Access Control (now including SSRF), A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A07 Authentication Failures, A09 Security Logging and Alerting Failures, A10 Mishandling of Exceptional Conditions (fail-closed error handling, SEC-4/§5.5).
- OWASP API Security Top 10 **2023**, https://api-security.owasp.org/editions/2023/en/0x11-t10/ — API1 Broken Object Level Authorization (BOLA), API2 Broken Authentication, API3 Broken Object Property Level Authorization (mass assignment/excessive data exposure), API4 Unrestricted Resource Consumption, API5 Broken Function Level Authorization, API8 Security Misconfiguration, API9 Improper Inventory Management, API10 Unsafe Consumption of APIs.
- OWASP Cheat Sheet Series (rolling editions, accessed Dec 2026), https://cheatsheetseries.owasp.org/ — Password Storage (Argon2id ≥19 MiB, t=2, p=1), Authentication (generic errors; account lockout must be designed so it cannot be abused for denial of service — hence SEC-2.5's pair-scoped progressive delays), Credential Stuffing Prevention (defence-in-depth metrics), Session Management (Secure/HttpOnly attributes; NIST SP 800-63B-4 AAL timeout bounds adopted in SEC-2.8), CSRF Prevention (SameSite as defence-in-depth with stated limitations, Origin/Referer checking, custom-header and token patterns — layered in SEC-4.3), Authorization (deny by default), SQL Injection Prevention & Prisma raw-query docs (tagged-template parameterization; `*Unsafe` methods banned), XSS Prevention (framework escaping, `dangerouslySetInnerHTML` risk), SSRF Prevention (allowlist case), Secrets Management (lifecycle/rotation; env-var exposure caveats), Logging, HTTP Headers/HSTS.
- NIST SP 800-63B-4, https://pages.nist.gov/800-63-4/sp800-63b.html — password verifiers (§5.1.1.1: **15** characters minimum for single-factor, **8** when part of MFA) and the AAL session bounds cited in SEC-2.8.
- Official platform docs: Express "Production Best Practices: Security" (expressjs.com/en/advanced/best-practice-security.html), Prisma raw-query documentation (docs.prisma.io), PostgreSQL client-authentication documentation (postgresql.org/docs/current/client-authentication.html — SCRAM; never `trust` for network access), OpenSSH `sshd_config` manual (man.openbsd.org/sshd_config — defaults `PasswordAuthentication yes`, `PermitRootLogin prohibit-password`, both hardened by SEC-8.2.1), Codeforces API documentation (codeforces.com/apiHelp*, cited in §5).

### Traceability (condensed)

| Standard risk | Trio sections | Key tests |
|---|---|---|
| A01/API1 Broken Access Control (incl. BOLA, SSRF vectors) | §3, §4.4 | ST-AUTHZ-01…10, ST-WEB-05 |
| A02/API8 Security Misconfiguration | §4.6, §8 | ST-WEB-07/08, ST-INF-01…06 |
| A03 Supply Chain Failures (2025) / Vulnerable Components (2021) | §10 | ST-SUP-01…04 |
| A04 Cryptographic Failures | §2, §6, §8.5 | ST-AUTH-01, ST-SESS-01 |
| A05 Injection | §4.1–4.2 | ST-WEB-01…03 |
| A07/API2 Authentication Failures | §2 | ST-AUTH-01…09, ST-SESS-01…04 |
| A08 Software or Data Integrity Failures | §5.5, §10 | ST-CF-05…08 |
| A09 Logging and Alerting Failures | §8.6, §12 | ST-INF-06 + log review |
| A10 Mishandling of Exceptional Conditions | §5.4–5.6, §7.5 | ST-API-03, ST-CF-05/06 |
| API3 Property-Level Authorization | §3.5, §3.7 | ST-AUTHZ-05…08 |
| API4 Resource Consumption | §7.2/7.4/7.8 | ST-API-01/02 |
| API5 Function-Level Authorization | §3.4 | ST-AUTHZ-03/04 |
| API10 Unsafe Consumption of APIs | §5.4 | ST-CF-05 |

### Residual risks and decisions still open

1. **HTTPS domain (Sprint Core gate):** SEC-8.4.1 is CORE and gated by ST-INF-02 — TLS valid on the real domain, HTTP redirecting to HTTPS, and HSTS present, verified from outside the VPS. This is why Day 2 owns the domain and hardening work: the `Secure` session cookie (SEC-2.7) cannot function over plain HTTP, so an unavailable domain blocks the Sprint Core set rather than being discovered on Day 5. *(Dec 19, 2026: verified over IPv6. The provider's NAT blocks IPv4 80/443, so an IPv4-only external check of the domain cannot pass - see item 10.)*
2. **No MFA, CAPTCHA, or email verification/reset in MVP (confirmed decisions, with production requirements):** accepted for the event scope; compensated by Argon2id cost, pair-scoped progressive throttling (SEC-2.5), generic errors for both login and duplicate registration (SEC-2.4), and CF handle proof for data trust. Password recovery is developer-assisted manual recovery (SEC-2.3), gated by a fresh compile-error challenge on the verified handle — an intentional MVP limitation, **not** production-ready recovery. **Future production requirements:** MFA **mandatory for ADMIN**, **mandatory for COACH before public production use**, **optional for STUDENT**, each introduced only with designed enrolment/recovery. CAPTCHA is not planned without evidence it outperforms throttling for Trio's traffic; revisit triggers for any of these are sustained stuffing defeating throttling, post-MVP production use, or an event requirement.
3. **Throttling implementation (Dec 17, 2026):** `rate-limiter-flexible` fixed windows allow 60 logins/15 minutes, 20 registrations/hour, and 30 password changes/15 minutes per IP; failed-login pair delays grow 1s→30s and reset on success. In-memory counters (single-instance MVP) reset on restart; the DB-backed sync cooldown (D2) is the durable control. Horizontal scaling would require shared counters — out of scope. Shared-NAT flood exhaustion briefly returns 429 + `Retry-After` for new attempts from that source — bounded, explicit degradation, never a bypass and never a failure-counter increment.
4. **Session lifetimes are confirmed at 24h absolute / 3h idle** (SEC-2.8, with the recorded AAL2-inactivity exceedance rationale) and **rate-limit numbers** (SEC-7.2) are stated defaults; retuning either requires recording the change here and in tests together. Friction risk accepted: a student returning after >3h idle re-logs in — mitigated by preserve-state/re-login UX, not by a remember-me extension.
5. **No account relinking in the MVP:** one Trio account maps to one immutable Codeforces handle; replacing the Codeforces account is a manual, audit-logged developer operation. The removed archive-and-relink design and its revisit trigger are preserved in §14, so no reasoning is lost and no data-migration behaviour is implied by the MVP schema.
6. **Env-file secrets on a single VPS** carry the exposure caveats in the OWASP Secrets Management Cheat Sheet (process listing, crash dumps). Accepted for MVP scale with `0600` file permissions, non-root process, and no secret logging; a managed secrets store is out of scope.
7. **Badge background tints** (D6) and the **challenge problem choice** (TECH D7 env vars, Day 1 CE-visibility probe) remain implementation-time specifics under the constraints above.
8. **Codeforces-side risks are not controllable:** handle renames/re-registration (mitigated by SEC-5.3), API downtime or VPS blocking (Day 1 probe, D8), and handle-squatting of *unverified* platform accounts (no CF data is trusted or exposed for unverified users, SEC-3.7).
9. **Dependency audit (Dec 19, 2026):** `npm audit --omit=dev` reports 3 high advisories in `effect` through `@prisma/config` → `prisma` (ReDoS in `Schema.TemplateLiteral`). Reachability: the Prisma CLI runs only in deliberate developer/CI operations on trusted input, never in the API runtime. The offered fix downgrades Prisma to 6.12, a breaking change, so the finding is accepted until Prisma ships a compatible release; it is revisited then.
10. **Public ingress (Dec 19, 2026):** the hosting provider's NAT forwards only the SSH port on IPv4, so the team domain serves IPv6 clients only. The IPv4-capable public entry is the Vercel frontend, whose `/api/*` proxy depends on the Cloudflare Quick Tunnel staying up; if that container is recreated its hostname changes and the proxy target must be updated in `vercel.json`.
11. **Session-expiry UX restoration (SEC-2.8) is still pending:** the SPA currently redirects to login without preserving the intended destination or ordinary form state.

---

## 14. Post-MVP: Account Relinking

Not implemented in the MVP. It is recorded here so the reasoning behind the MVP rule ("`cf_handle` is immutable; a change is a manual developer operation") is not lost, and so the revisit trigger and the schema/flow it would need are written down before anyone re-opens the design.

**Revisit trigger:** a user needs to change or replace their Codeforces account — a genuine handle rename that breaks sync, a deleted-and-recreated Codeforces account, or a student who wants Trio to follow a new handle. Until one of those occurs, the MVP rule stays.

**Design preserved from the removed MVP scope:**

- A `cf_links` table (`id, user_id, cf_handle, cf_registration_time_seconds, verified_at, archived_at`) would hold zero or more links per user and exactly one active link (`archived_at IS NULL`).
- Partial unique indexes where `archived_at IS NULL`: one active link per user, one active link per canonical (lowercased) handle, and one active link per `cf_registration_time_seconds` — so a second Trio account cannot actively link the same Codeforces account under a historic alias.
- **Archive-and-relink:** re-verification on the new account archives the previous active link and creates a fresh active link plus a fresh `users.cf_*` snapshot in one transaction, so the partial uniques hold before, during, and after the switch.
- Submissions would carry `cf_link_id` and be unique on `(cf_link_id, cf_submission_id)`, because the same Codeforces submission (for example a team-party submission) can legitimately appear under two linkages. Incremental sync (`lastKnownId`) would be scoped to the active link, and task-status/analytics/weakness/Team Builder computations would read **only** active-link submissions. **Never merge** submissions or analytics across the two Codeforces accounts; archived rows stay queryable as history only.
- **Mid-sync archive abort:** a sync job would capture its `cf_link_id` at start and re-check before every page write that the link is still the user's active link; a job whose link was archived mid-run would abort without further writes and log a security event, so an archived linkage's snapshot can never be updated as if it were active.
- A future deletion path (user-requested, developer-executed, cascading to that link's submissions and logged as a security event) — never automatic.

**Cost of not having it in the MVP:** a user whose Codeforces account genuinely changes must contact the developer, who performs the change manually on the database with an audit-logged security event.

---

*This document exists because security is judged. It is satisfied only by implemented controls with passing tests — see §11.*
