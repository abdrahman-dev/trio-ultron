# UI/UX Addendum

Read `UI_UX_GUIDE.md` first. This addendum overrides it where they conflict and covers product-specific patterns the guide does not define. Do not duplicate or rewrite the guide.

## 1. Overrides

- **Radius:** use `8px` for buttons, fields, cards, toasts, and dialogs.
- **Info token:** add `--info` (`#6240B2` light, `#C6B3FF` dark) and use it for informational states.
- **Product name:** the name is a placeholder. Use a single `PRODUCT_NAME` constant in the frontend set to "Trio" for now, so it can be renamed in one place.
- **Source code:** never copy code from the Figma-generated style guide into the repository. Build components from this guide and addendum only.
- **Language:** the UI is English only for the MVP. Keep layout direction LTR.

## 2. Submission Verdict Badges

Always show icon + text label. Color is never the only signal. Use the existing status badge pattern (pill, `12px`, weight `700`).

| Verdict | Label | Color token |
|---|---|---|
| AC | Accepted | success |
| WA | Wrong Answer | danger |
| TLE | Time Limit | warning |
| RTE | Runtime Error | info |
| MLE | Memory Limit | secondary |
| CE | Compile Error | neutral 500 |

Warning (orange) and secondary (amber) are close in hue, so the label and icon must always be present.

Task status badges follow the same rules: `SOLVED` uses success, `PENDING` uses neutral 500, `OVERDUE` uses danger.

Badge backgrounds use light-theme semantic tint tokens defined alongside the foreground tokens (`UI_UX_GUIDE.md` section 2.4, `TECH_STRUCTURE.md` section 9 decision D6); do not invent untested tints inside components.

### Icons

Use `lucide-react` only, with the version pinned exactly in `package.json` (no caret range): AC `CircleCheck`, WA `CircleX`, TLE `Clock`, RTE `TriangleAlert`, MLE `MemoryStick`, CE `FileWarning`. Use `strokeWidth` 1.65 on all icons. If an icon name is missing in the pinned version, use the closest existing icon and record the substitution in a short comment next to the mapping. Icons are `16px` inside badges.

## 3. Topic Strength and Weakness

Used on the analytics page and in coach views.

- One row per tag: tag name, solved/attempted text (for example `7 / 12`), a progress bar for solve rate, and a segmented verdict bar (WA, TLE, RTE, MLE shares using the verdict colors).
- Rows are sorted by weakness score, weakest first.
- Top weak tags get a `Weak` warning badge. Top strong tags get a `Strong` success badge.
- Tags with fewer than 3 attempted problems show muted text `Not enough data` and no badge.
- Include one line of helper text: "Based on your submissions. This is an indicator, not a measure of ability."
- Use the chart palette only for charts. Topic bars use `brand` for the fill.
- **Implemented polish:** weak tags and weak topic rows are actionable and open Problem Hub with that tag applied as an active filter (deep-linkable filter state; `Clear filters` still resets it).

## 4. Problem Card and Recommendations

- Problem row or card shows: problem ID in JetBrains Mono (for example `1700A`), name, rating, tag chips (max 3 visible, then `+N`), and an `Open on Codeforces` link that opens in a new tab with `rel="noopener noreferrer"`.
- Recommended problems show a short reason chip such as `Weak: graphs`.
- Filters: search input, tag multi-select, rating min/max. Filters sit above the list, stack on narrow screens, and show a `Clear filters` ghost button when any filter is active. Applied tag filters are deep-linkable through `?tag=` query parameters; `Clear filters` removes them.
- Pagination controls at the bottom, with page size fixed.

## 5. Team Builder

- Candidate list contains only STUDENT members of the group who opted in, have a verified handle, and have completed a sync.
- **Implemented polish (Dec 17, 2026):** the existing standalone module shows owner-only member readiness with plain next steps, candidate strong/weak tags, result-card score bar and contributing tags, insufficient-candidate guidance, and Team Builder 429 countdowns. Readiness derives from the existing owner-authorized group-details and candidate endpoints; when a member is not yet verified or synced, opt-in is shown as `Unknown` rather than adding a new backend field.
- Candidate list: member name, rating, top 3 strong tags, top 3 weak tags, and a selection checkbox. Selecting more than 3 members is blocked with an inline message.
- Show the muted text "Showing top 60 by rating" only when `truncated` is true.
- Result card: a score from 0 to 100 shown as large Manrope number plus a progress bar, three member rows each with their strongest contributing tag, and a short reason sentence.
- Actions: `Suggest team` (primary) and `Score selected team` (secondary).
- If no eligible candidates exist, show the empty state with the explanation "Members need to opt in, verify their handle, and complete a sync." When 1–2 exist, show them with guidance stating how many more are needed. An owner-only readiness summary names how many students are eligible and what each ineligible member is missing (for example needs opt-in, verification, or a completed sync).
- **Eligibility/readiness feedback (implemented):** for a selected owned group, the coach sees each STUDENT member's verified, synced, and opted-in state with one plain next step. Keep it owner-only; students see only their own status. Do not add user search, messaging, notifications, or a new subsystem.
- **Throttled responses (429, implemented):** on a Team Builder 429, show "Try again in N seconds" from `retryAfterSeconds` and disable the action until then, with no raw status code or error payload (`SECURITY.md` SEC-7.2).

## 6. Handle Verification Flow

A step-by-step panel inside the profile or onboarding page:

1. Enter handle.
2. Show the challenge: problem link, instruction to submit a non-compiling solution, and a visible 5-minute countdown.
3. `Check now` primary button. States: waiting, checking, verified (success badge showing the linked handle), expired, failed (danger with plain guidance — "Make sure you submitted a non-compiling solution to the challenge problem, then check again" — and retry; never reveal internal failure reasons).
4. Keep `Check now` usable until the countdown reaches zero; a compile error may take a moment to appear, so the failed state must say to wait/retry rather than implying the submission was wrong.
5. **Expired state (after the countdown ends):** an expired window is not a failure and must never say the submission was wrong, because the user may have submitted in time. Show the muted/warning text "Time is up. If you submitted before it ended, you can check once more." with one `Check once more` button that performs the check, plus a ghost `Start again` button that starts a new challenge. `Check once more` uses the same checking, verified, and failed states as above; only a real check result can move the panel out of the expired state.

Unverified users see a persistent banner on the dashboard: "Verify your Codeforces handle to unlock analytics." The banner has one action button.

If sync reports a registration-time mismatch for the Codeforces account (`SECURITY.md` SEC-5.3), show the danger text "We could not confirm this Codeforces account. Contact the developer." with no technical detail: no registration times, no expected/actual values, no error codes, no retry button. Data already stored stays visible and the handle is never rewritten by the application. There is no reconnect or relink flow in the MVP.

## 7. Sync Status

A compact indicator in the dashboard header:

- Shows last synced time as relative text.
- `Sync now` button. While syncing: disabled, with spinner and the label `Syncing`. During cooldown: disabled, with text `Available in Ns`.
- On failure: danger toast with a specific message and a retry action.
- **Throttled responses (429):** when the API returns `retryAfterSeconds`, show "Try again in N seconds" using that exact value (no invented numbers), disable the action until it expires, and never show a raw status code or error payload. This applies to `Sync now` (cooldown and sync-job caps, `SECURITY.md` SEC-7.2/7.8) and to Team Builder requests.
- The basic version (last synced text plus `Sync now` button with disabled, syncing, and cooldown states) is required in the MVP; any additional polish is P1.

## 8. Loading, Error, and Empty States

- **Loading:** skeleton blocks using `raised` and `edge` that match the final layout. No full-page spinners, except during the first app load.
- **Error:** a card with an icon, a plain-language message, and a `Try again` button. Never show raw API errors or stack traces.
- **Codeforces unavailable:** show a banner "Codeforces is unreachable right now. Showing your last synced data." and keep cached data visible.
- **Empty states:** follow the guide's pattern. Examples to include: no submissions yet, no groups yet, no plans in a group, no recommendations (all weak-topic problems solved).
- **Forms:** inline field errors under the field in the danger color, plus the field border. Focus moves to the first invalid field on submit.
- **Forced password change (temporary credential):** after a login with a developer-issued temporary credential, the user lands on a standalone change-password screen and cannot reach any other page until the password is changed. Show the current-password (temporary credential) field, a new-password field, and a confirmation field. Password rules follow `SECURITY.md` SEC-2.2: **8-character minimum**, maximum at least 64, no composition rules, paste is never blocked, and each password field has a show-password toggle and `autocomplete="new-password"`. Copy the policy as one helper line ("At least 8 characters. A passphrase works well."). Never prefill, log, or restore the temporary credential.
- **Session expired:** never discard the current view or unsaved ordinary form state. Show a login prompt in place ("Your session expired — log in again to continue"); after login, return to the same intended page with form state intact. Sessions idle-expire after 3 hours and absolutely after 24 hours (SECURITY.md SEC-2.8); expiry is a re-login, never lost work. Password fields are the exception: they are always cleared on expiry/submit and never preserved or restored — only non-sensitive fields (text, selections, filters) are kept, in memory only.
- **Access errors:** 404 pages say "This page isn't available — it may have been moved, or you don't have access" with a link to My groups/dashboard (existence-hiding is intentional, SECURITY.md SEC-3.3). 403 messages name the required role in plain words ("Only coaches can create plans — ask a coach in this group"). Hide or disable actions the user's role cannot perform instead of letting users discover denials by clicking.

## 9. Coach Workspace

- Group page: tabs `Members`, `Plans`. Team Builder is a standalone module reachable from the main navigation and Dashboard, with its own owned-group selector; no Team Builder tab is required on the group page.
- Members table: name, handle, rating, last synced, and a remove action with a confirmation dialog (danger variant). Members without a verified handle show "Not verified" in the handle column and a dash (`—`) for rating and last synced.
- Plan progress: the current implementation shows a group progress bar for group tasks only (tasks with no individual assignee), counting only STUDENT members, and task cards with per-student status badges; individually assigned tasks appear only for that student. On narrow screens any wide table or matrix scrolls horizontally inside its own container, not the page. An overdue plan shows the danger badge. Group progress with no group tasks shows a dash and "No tasks yet". A compact per-student matrix is a future enhancement, not committed for the sprint.
- Deadline: show the date and a relative label. Overdue plans show the danger badge.

## 10. Landing Page

- Sections: hero (name, one-sentence value proposition, primary `Get started` and ghost `Log in`), three feature cards (Analytics, Problem Hub, Coach Workspace) plus one for Team Builder, a short "how it works" row (Analyze, Practice, Train, Team up), and a footer.
- Flat colors only, no gradients and no stock illustrations, **except** the approved Trio 3D mark treatment in `TRIO_3D_BRAND.md` for the hero and Team Builder formation; the rest of the page and workspace stay flat. Use product-like previews (a static topic strength card, a verdict badge row) as visual interest.
- Landing page ships in light theme. A theme toggle is P1.
- **Implementation status:** the current client Landing page is a placeholder; the 3D direction and prototype are design inputs pending team feedback and production integration.

## 11. Motion

- Transitions of `120ms` to `160ms` ease-out for hover and focus changes only.
- Respect `prefers-reduced-motion` by disabling non-essential animations, including skeleton shimmer.

## 12. Implementation Notes for the Agent

- Build the shared components first (button, field, badge, tabs, card, table, progress, empty state, toast, dialog, skeleton), then screens.
- Keep tokens in one CSS file and expose them to Tailwind through the `@theme` block (Tailwind 4 is CSS-first; there is no `tailwind.config.js`).
- Do not add colors, fonts, or radii that are not in the guide or this addendum.
- Do not add UI for out-of-scope features: bookmarks, admin dashboard, notifications, AI.

## 13. App Shell, Navigation, and Dashboard (approved polish)

These are committed P0 product polish items tracked in `ROADMAP.md`. Persistent navigation, Dashboard next steps/assigned tasks, Analytics weak-topic links, and Team Builder readiness/result polish were implemented on Dec 17; no approved P0 product polish remains pending.

## 14. My Practice

A signed-in student hub at `/practice` that aggregates existing information; it adds no API, schema, scoring, or authorization change.

- Sections: sync/onboarding status (`SyncIndicator`: verify handle, last synced, `Sync now`), open assigned tasks with group/plan context, deadline, status badge, and `ProblemLink`, focus topics from the user's own analytics, recommended problems from Problem Hub, and quick links to other modules.
- Weak topic rows link to `/problems?tag=<tag>`, reusing the deep-linkable Problem Hub filter.
- It shows only the signed-in user's own data (member-authorized endpoints); no group-owner or other-member data appears.
- Loading, error (`Try again`), and empty states follow section 8; unverified users get a verify prompt instead of empty topic/recommendation sections.
- Reachable from the main navigation and the Dashboard module links.

### Persistent navigation

- The signed-in header exposes persistent links to Dashboard, Analytics, Problem Hub, My groups, and Team Builder. Account and change-password actions can remain in the Dashboard/account area.
- Mark the current section as active; keep the display name and `Log out` in the header.
- Navigation is keyboard accessible with 44px touch targets, wraps or overflows cleanly on narrow screens without horizontal page overflow, and uses existing tokens and components.
- The signed-out header keeps `Log in` and `Create account`; Landing header and footer follow section 10.

### Dashboard next steps and assigned tasks

- Dashboard is the signed-in starting point and shows one clear next action for the account state: verify handle -> sync submissions -> review analytics/practice -> assigned tasks.
- Add an **Assigned to you** area aggregating open tasks from the student's groups, with group/plan context, deadline when present, status badge, and `ProblemLink`; show an empty state when nothing is assigned.
- Keep the unverified-handle and Codeforces-unavailable banners from this addendum; do not hide cached data.
- Keep links to all modules available; loading, empty, and error states follow section 8.
