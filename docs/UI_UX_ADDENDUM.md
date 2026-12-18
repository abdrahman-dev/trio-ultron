# UI/UX Addendum

Read `UI_UX_GUIDE.md` first. This addendum overrides it where they conflict and covers product-specific patterns the guide does not define. Do not duplicate or rewrite the guide.

## 1. Overrides

- **Radius:** workspace controls use `8px` and panels `12px`; Landing/product cards may use `16–20px`; dialogs `16px`; badges, tags, and progress tracks are pills (`999px`). The Landing and workspace share the same restrained scale, with section 15 defining the compact workspace values.
- **Info token:** add `--info` (`#6240B2` light, `#C6B3FF` dark) and use it for informational states.
- **Product name:** the name is a placeholder. Use a single `PRODUCT_NAME` constant in the frontend set to "Trio" for now, so it can be renamed in one place.
- **Source code:** never copy code from the Figma-generated style guide into the repository. Build components from this guide and addendum only.
- **Language:** the UI is English only for the MVP. Keep layout direction LTR.

## 2. Submission Verdict Badges

Always show icon + text label. Color is never the only signal. Use the existing status badge pattern (pill, `12px`, weight `700`).

| Verdict | Label         | Color token |
| ------- | ------------- | ----------- |
| AC      | Accepted      | success     |
| WA      | Wrong Answer  | danger      |
| TLE     | Time Limit    | warning     |
| RTE     | Runtime Error | info        |
| MLE     | Memory Limit  | secondary   |
| CE      | Compile Error | neutral 500 |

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
- Filters: search input, searchable checkbox-based tag multi-select, and rating min/max. The tag list has its own vertical scroll, a selected count, and removable selected-tag chips; it requires no Ctrl/Cmd shortcut and remains touch-friendly. Filters sit above the list, stack on narrow screens, and show a `Clear filters` ghost button when any filter is active. Applied tag filters remain deep-linkable through `?tag=` query parameters; `Clear filters` removes them.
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

1. Enter the public Codeforces handle; explain that Trio never asks for the account email or password. On the Codeforces page, the unverified sync card's action scrolls to and focuses this step instead of linking to the page already open.
2. Show the challenge in plain numbered steps: open the problem, submit code with an intentional mistake from the same handle, wait for a **Compilation Error** verdict, then return to Trio. State explicitly that the student does not need to solve the problem and show the visible 5-minute countdown.
3. `Check now` primary button. States: waiting, checking, verified (success badge showing the linked handle), expired, failed (danger with plain guidance — "Make sure you submitted a non-compiling solution to the challenge problem, then check again" — and retry; never reveal internal failure reasons). After verification, step 2 explains that `Sync now` imports the submissions.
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

- The Landing is Trio's own student-focused page on the calm white/brand-blue palette and a single left-aligned `1160px` shell. It keeps the dedicated landing header/footer, hero, value strip, "Today / With Trio" comparison, feature lead + stacked rows, steps timeline, live Codeforces demo, dark graph lab, Team Builder stage, final blue CTA, and footer. Header `Log in` / `Create account` and the hero/final primary CTA use the real application routes; signed-in visitors go to Dashboard.
- Header: always visible. At the top it sits in place at the page width; after scrolling past 24px it becomes a floating translucent capsule with blur, border, and shadow, and returns smoothly at the top. Navigation links collapse below 900px while auth actions stay visible.
- Hero: headline "Built for the grind. Made for your team.", one short supporting paragraph, primary CTA ("Start training" signed out / "Open dashboard" signed in), "See how it works" anchor, and "Built for BATU ICPC students and coaches" note. The large inline SVG 3D mark sits beside the copy on desktop and centered below it on narrower screens, with no animation canvas behind it. A one-time piece assembly and gentle CSS float play on load. On fine pointers only, the mark tilts with the pointer and each of the three pieces moves and separates independently, settling back on leave. Coarse pointers keep the assembled mark with the gentle float; under `prefers-reduced-motion: reduce` all of it is static with no pointer tracking.
- Features: one large Analytics lead card with sample topic bars, then compact stacked rows for Problem Hub, Coach Workspace, and Team Builder. No eyebrows or uppercase micro-labels.
- How it works: a drawn vertical timeline whose brand rail fills and numbers light up as it scrolls into view: `01 See your profile`, `02 Solve with purpose`, `03 Follow the plan`, `04 Complete each other`.
- Graph lab: dark section whose canvas extends to the right viewport edge on wide screens and stacks in its own rounded panel on narrow screens. Drag or arrow keys rotate the graph, `Run BFS` animates a solve path, and `New graph` regenerates it.
- Team Builder: on desktop the demo card is split into a blue-wash formation stage on the left (three pieces separated at `0 / 3` with the status pill) and the controls on the right (`Build your Trio`, candidate buttons, `Suggest a team`, reset, result score/reason, and `Use real Codeforces handles`). At 960px and below the stage stacks above the controls. Each selected or suggested candidate connects its piece, and suggestions assemble the three in sequence. Real-handle scoring follows `TECH_STRUCTURE.md` §4.7; insufficient candidates keep the pieces separated.
- Final CTA: full-width brand-blue band with large type, white primary button, outline ghost button, and an oversized decorative Trio mark. Subtle scroll reveals are used across sections and disabled under reduced motion. The page ships in light theme only; a theme toggle is P1.
- Flat colors remain the default for controls and cards. Approved exceptions are the Trio 3D mark (`TRIO_3D_BRAND.md`), subtle blue washes, the dark graph-lab canvas, and the final blue CTA band; the authenticated workspace keeps its information-first flat presentation.
- The public Codeforces demo is read-only and needs no Trio account. Loading, invalid-handle, unavailable API, and empty-topic states are visible; an unavailable API falls back to a clearly labeled sample rather than presenting sample data as the requested handle.
- Accessibility and motion: `prefers-reduced-motion` disables CSS animation/transitions, scroll reveals, graph rotation, and hero pointer motion while keeping correct static states; interactive controls keep 44px-class touch targets; layouts were checked from 320px to 1440px with no horizontal page overflow.
- **Implementation status:** implemented in React in `client/src/app/pages/LandingPage.tsx` and `client/src/features/landing/` on Dec 18, replacing the placeholder. Local browser checks covered responsive layouts, floating header, pointer-reactive hero, BFS lab, Team Builder, reduced motion, and auth routes. Production deployment remains a separate release step.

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

- The signed-in desktop shell uses a fixed/sticky left sidebar grouped into **Training** and **Your teams**, with Codeforces, Profile, and change-password actions below. A compact top bar shows the current section, the student's profile link, and `Log out`.
- At `960px` and below, the sidebar becomes a sticky mobile header and collapsible navigation menu. Mark the current section as active and keep every module reachable.
- Navigation is keyboard accessible with 44px touch targets and causes no horizontal page overflow. The signed-out header keeps `Log in` and `Create account`; Landing header and footer follow section 10.

### Dashboard next steps and assigned tasks

- Dashboard is the signed-in starting point and shows one clear next action for the account state: verify handle -> sync submissions -> review analytics/practice -> assigned tasks.
- Add an **Assigned to you** area aggregating open tasks from the student's groups, with group/plan context, deadline when present, status badge, and `ProblemLink`; show an empty state when nothing is assigned.
- Keep the unverified-handle and Codeforces-unavailable banners from this addendum; do not hide cached data.
- Keep links to all modules available; loading, empty, and error states follow section 8.

## 15. Workspace Design Language (Landing echo)

The authenticated workspace and auth pages carry the Landing's typography and brand color into quieter, information-first screens. The Landing remains the expressive marketing page; workspace pages do not reuse its oversized hero scale or floating marketing navigation.

- **Shell:** a `244px` desktop sidebar, `68px` compact top bar, and centered content column up to `1180px`. Sidebar navigation is grouped into **Training** and **Your teams**; Codeforces and account actions stay together below. The viewport-height sidebar scrolls independently when its content is taller than the screen, so Profile and change-password remain reachable by mouse, touch, and keyboard. At `960px` and below, use the sticky mobile header and collapsible menu.
- **Hierarchy:** page titles are `32px` (`28px` on small phones), panel titles `17px`, and body text `13–15px`. Standard page and panel-stack gaps are `20px`, tightening to `16px` below `560px`. Group related content into primary/sidebar columns rather than spreading every module across the page.
- **Typography:** Manrope for page and section titles with tight tracking, Inter for body and controls, JetBrains Mono for problem IDs, counters, handles, and technical metadata.
- **Surfaces:** a quiet `#F7F9FC` workspace background, white panels, restrained neutral borders, `12px` panel radius, `20px` panel padding, and minimal shadow. Nested rows use `8–10px` radius and `#F9FBFD`; blue washes are reserved for the next step, active navigation, selected states, and small icon surfaces.
- **Controls:** `8px` radius and `44px` minimum height, with compact `13.5px` labels. Primary, secondary, ghost, and danger variants keep their existing meanings; links that behave as buttons reuse the same shape. Avoid hover movement in the workspace.
- **Page organization:** Dashboard and My Practice use primary/sidebar columns; Groups places its list beside creation; Codeforces and Team Builder setup use two-column grids. Remove redundant quick-action rows when persistent navigation already provides the same destination.
- **States:** loading skeletons use the blue-wash gradient; empty states are a dashed card with a small icon tile, direct title, and one next action; error cards keep a plain-language message and `Try again`. Badges remain semantic pill labels with icon or text, never color alone.
- **Auth pages:** one centered form card up to `460px`, with the existing compact signed-out header and footer. Do not use a large marketing illustration or split-screen aside.
- **Accessibility and motion:** 44px targets, visible focus, no color-only meaning, and `prefers-reduced-motion` disables transitions and animations. Layouts must not introduce horizontal page overflow from 320px to 1440px.

## 16. Student Profile

`/profile` is the student's account home, not a second analytics dashboard. It uses the same workspace shell and compact panel hierarchy.

- **Account summary:** display name, email, join date, and Codeforces verification state.
- **Editable details:** display name uses the existing 1–80 character trimmed validation. Email is read-only; no email-change or email-verification subsystem is added in the MVP.
- **Codeforces:** verified handle, rating, max rating, rank, last sync state, and a link to the existing verification/sync page. Unverified accounts see a direct connection prompt instead of empty metrics.
- **Team preference:** the existing `lookingForTeam` control, plus the two other eligibility prerequisites (verified handle and completed sync), with a link to Team Builder.
- **Security:** a clear path to the existing change-password form. Passwords remain write-only and are never displayed on Profile.
- **Behavior:** updates use the authenticated `PATCH /users/me` endpoint and existing CSRF handling. Successful updates refresh the shared auth query so the sidebar/top bar and Team Builder stay in sync; failures retain the form and show a plain-language error.

## 17. Dark Theme (shipped Dec 19, 2026)

Dark mode is implemented for the workspace and auth pages through the semantic tokens in `tokens.css` (`[data-theme="dark"]`), not a second set of components.

- **Default and persistence:** light remains the default; the toggle stores the choice in `localStorage` (`trio-theme`) and it is restored before the first render.
- **Toggle placement:** workspace top bar, workspace mobile menu, and the auth header. It is a 44px icon button labelled "Switch to dark/light theme" with `aria-pressed`, showing a moon in light mode and a sun in dark mode.
- **Scoping:** the attribute is set on the app shells (`.workspace-shell`, `.app-shell`), so the approved Landing keeps its fixed light brand palette. The browser `theme-color` follows the chosen theme.
- **Surfaces:** panels stay flat and information-first; borders, muted text, badges, notices, scrollbars, skeletons, and the sticky top bars all use theme-aware values. Warning notices derive their tint from `--warning` with `color-mix` so they stay legible in both themes.
- **Verification:** every workspace page, the auth pages, and the mobile menu were checked at 1440px and 390px in both themes with no horizontal overflow, no runtime exceptions, and no console errors.
