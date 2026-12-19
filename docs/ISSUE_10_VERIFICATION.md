# Issue #10 — browser and mobile pass

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/10
Repo: https://github.com/abdrahman-dev/trio-ultron
Checked on 19 December 2026.

I ran this pass against the local stack that was already running: API on `http://127.0.0.1:3000`, client on `http://localhost:5173/`, PostgreSQL 18.7 on `localhost:5433`, database `trio`. `GET http://127.0.0.1:3000/api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before I started. I picked the two desktop browsers installed on this machine, Chrome and Edge, and drove the whole flow in each with fresh test accounts. Phone and tablet widths were emulated through the browser viewport, as the issue allows; I did not try a real phone or a LAN address. The dev servers were left running and nothing was deleted.

## Machine, browsers and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`)
- Google Chrome `157.0.8103.79` and Microsoft Edge `159.0.4402.55`, desktop, driven headless through Playwright 1.66.1 (`channel: 'chrome'` and `channel: 'msedge'`)
- Node `v24.11.0` for the browser scripts, npm `11.21.3`, Git `2.56.1.windows.2`
- PostgreSQL `18.7` local cluster on `localhost:5433`, database `trio` (no Docker)
- Client `http://localhost:5173/`. In the browser the API calls go to `http://localhost:5173/api/v1/...` and Vite proxies them to the API; I checked the API directly at `http://127.0.0.1:3000/api/v1/health`
- Allowed origin: `http://localhost:5173`
- Widths: `360×800` (phone), `768×1024` (tablet), `1280×800` (desktop)
- 200% zoom: a `1280×800` window at 200% zoom has a `640×400` CSS-pixel viewport, so I emulated it with viewport `640×400` and `deviceScaleFactor: 2` (details below)
- Nothing was deleted. The test accounts, groups and plans listed below were left in place.

## Results per browser

### Chrome 157.0.8103.79 on Windows 11

- **Works:** the 4-step core flow at all three widths; register, login and change-password show/hide on every password field; the keyboard-only flow (121 tab stops plus a 27-stop mobile menu run) with Enter submitting forms; the full flow again at 200% zoom emulation; layout at 360, 768 and 1280 with no sideways page scroll and no overlapping text. Signed-in reloads of dashboard and groups had a clean console.
- **Broken:** no flow step. One acceptance item fails: the console check. The signed-out landing page, and any fresh signed-out load of `/login` or `/register`, logs a 401 console error for `GET /api/v1/auth/me` in both browsers.
- **Looks odd:** at 360 the group Members table is wider than its card, so the right-hand columns are cut off until you swipe the table inside the card (and the wrapper cannot be focused from the keyboard); a handful of controls are under the 44px touch height (auth footer links are 16px tall, group tabs 40px, sidebar Connect Codeforces 36px, skip link 43px); the date field's native calendar-picker stop shows the browser's icon without the blue focus ring (its three text segments do show the ring).

### Edge 159.0.4402.55 on Windows 11

- **Works:** the same 4-step core flow at all three widths; register, login and change-password show/hide; the keyboard-only flow (117 tab stops plus a 27-stop mobile menu run) with Enter submitting forms; the full flow again at 200% zoom emulation; layout at 360, 768 and 1280 with no sideways page scroll and no overlapping text. Signed-in reloads of dashboard and groups had a clean console.
- **Broken:** no flow step. The same console check fails: the 401 error for `GET /api/v1/auth/me` on fresh signed-out page loads.
- **Looks odd:** the same 360 Members table cut-off and the same short controls as Chrome. The date field takes 2 tab stops in Edge (the field and its native picker) against 4 in Chrome (three segments and the picker); the picker stop again has no blue ring.

## Test accounts and data created

All emails are test mailboxes; no passwords are written here.

| Browser | Run | Display name | Email | Group and plan created |
|---|---|---|---|---|
| Chrome | Core flow | `Issue10 Chrome` | `issue10.chrome.20261219@trio.test` | `Issue 10 Chrome Group` (description `Chrome browser pass group`, `/groups/f6937ab4-e3e3-4ca4-8ee9-6babdbbe0bf7`), plan `Issue 10 Chrome Plan` (description `Chrome browser pass plan`, no deadline, `/plans/fafb9da6-ab01-4451-b5b5-43f1cb4298a3`) |
| Chrome | Keyboard | `Issue10 Keyboard Chrome` | `issue10.kbd.chrome.20261219@trio.test` | `Issue 10 Kbd Chrome Group` (`/groups/d80e1ffc-f0de-4e93-8e11-ca46700d7ee5`), plan `Issue 10 Kbd Chrome Plan` |
| Chrome | 200% zoom | `Issue10 Zoom Chrome` | `issue10.zoom.chrome.20261219@trio.test` | `Issue 10 Zoom Chrome Group` (`/groups/d2a20cd4-5e20-4508-8b08-9a36eea99a11`), plan `Issue 10 Zoom Chrome Plan` |
| Edge | Core flow | `Issue10 Edge` | `issue10.edge.20261219@trio.test` | `Issue 10 Edge Group` (description `Edge browser pass group`, `/groups/1f9d18da-b1ab-4ff5-b327-c983879ebc7b`), plan `Issue 10 Edge Plan` (description `Edge browser pass plan`, no deadline, `/plans/9ffc9350-e9fa-4fe9-9f46-9a76af0702f5`) |
| Edge | Keyboard | `Issue10 Keyboard Edge` | `issue10.kbd.edge.20261219@trio.test` | `Issue 10 Kbd Edge Group` (`/groups/b26c5a1a-3931-450b-9eb1-275400d7bac4`), plan `Issue 10 Kbd Edge Plan` |
| Edge | 200% zoom | `Issue10 Zoom Edge` | `issue10.zoom.edge.20261219@trio.test` | `Issue 10 Zoom Edge Group` (`/groups/fc9be75e-3a65-4e6b-946f-e6614006f35e`), plan `Issue 10 Zoom Edge Plan` |

In the core flow and the zoom run the account password was changed in step 4 and the account was then logged in again with the new password and logged out. In the keyboard run the password was also changed in step 4, then logged out. Every account ended logged out.

## The core flow

Each browser ran the same four steps on its own fresh account, with layout measured at 360, 768 and 1280 on the way through.

| Step | Chrome | Edge | What I saw |
|---|---|---|---|
| 1. Open the landing page | Loads; layout clean; one console error | Loads; layout clean; one console error | Title `Trio — Three strengths. One team.`, h1 `Built for the grind.` / `Made for your team.`, all sections rendered. No horizontal scroll and no text overlap at 360 or 768; at 1280 the landing sections laid out cleanly in the window. Console had one 401 error for `/api/v1/auth/me` (see the console section). |
| 2. Register an account, then log in | Pass | Pass | Register showed Display name, Email, Password with a Show password toggle (`password → text → password`). Submitting the filled form showed `Account created. Log in to continue.` with a `Continue to log in` button; that opened `/login`. Login had the same toggle (worked), and submitting landed on `/dashboard` with the display name in the page text. No console errors on register or login. |
| 3. Create a group, open it, switch tabs, create a plan | Pass | Pass | Creating `Issue 10 Chrome Group` / `Issue 10 Edge Group` opened the new group page straight away with the COACH badge and `1 member`. The group page showed `Members` and `Plans` tabs with `Members` selected; the Members tab had the `Add member by email` form and the one-row members table. Clicking `Plans` switched the panel (`aria-selected="true"` on Plans, false on Members) and showed the New plan form. Filling Plan title and description and clicking `Create plan` added the plan to the list; opening it showed the plan page with its title, `In progress`, `Chrome browser pass plan` / `Edge browser pass plan`, `Deadline: No deadline` and `No group tasks yet.` Switching back to Members and again to Plans kept working. |
| 4. Change the password, then log out | Pass | Pass | `/change-password` showed Current password, New password, Confirm new password, each with its own Show password toggle (all three toggled `password → text → password`). Submitting returned to `/dashboard` with `Password updated.` visible. Log out returned to `/login` with the login form. Logging in again with the new password reached `/dashboard` with the display name visible, and logging out again returned to `/login`. |

All four steps completed in both browsers, with the one console error noted on step 1.

## Layout checks at 360, 768 and 1280

I took layout measurements at all three widths on ten page states per browser: landing, register (empty), login (empty), dashboard, groups before creating a group (`groups-empty`, `No groups yet`), groups after creating it (the group card), group Members tab (one member), group Plans tab (one plan), the plan page, and change password. That is 30 captures per browser. Every capture was also saved as a screenshot.

| Check | Chrome | Edge |
|---|---|---|
| Page scrolls sideways (`scrollWidth` > viewport) | 0 of 30 | 0 of 30 |
| Elements sticking out of the viewport | 0 of 30 | 0 of 30 |
| Overlapping text pairs | 0 of 30 | 0 of 30 |
| Captures with at least one under-44px-high or under-24px-wide control | 27 of 30 | 27 of 30 |

All ten pages at all three widths had no page-level horizontal scroll and no overlapping text. Text wraps normally in the narrow cards and tables at 360.

The small-target flag hits 27 of 30 captures, but only six distinct controls cause it:

| Control | Where it appears | Measured size | Note |
|---|---|---|---|
| `Log in` footer link | Register page, all widths | 42×16 | Short inline text link |
| `Create an account` footer link | Login page, all widths | 124×16 | Short inline text link |
| `Members` group tab | Group page tabs, all widths | 92×40 | 4px under 44px |
| `Plans` group tab | Group page tabs, all widths | 67×40 | 4px under 44px |
| `Connect Codeforces` sidebar link | Desktop sidebar at 1280 | 133×36 | 8px under 44px |
| `Skip to content` skip link | Every page | 137×43 | 1px under 44px |

None of these blocked a step, and all are reachable and visible from the keyboard. They are below the usual 44px touch guideline, not broken; I am listing them so the size decision is visible.

One layout issue is visible at 360 on the group Members tab in both browsers. The members table content is 319px wide inside a 294px `overflow-x: auto` wrapper, so the card is 25px too narrow for the table. On load the right edge cuts through the last column: in the 360 screenshots the Owner badge is cut to `Owne` and the Actions column is off to the right. Swiping the table sideways inside the card reveals it (`chrome-360-group-members-scrolled.jpeg`, scrollLeft 25 of max 25). The page itself does not scroll sideways. The wrapper has `tabIndex=-1`, so a keyboard-only user cannot scroll the table itself; there is nothing focusable inside that row to pull it into view. It does not block the core flow, which has no member-table actions; I noted it as a real mobile rough edge. Away from 360 the table fits.

I reviewed the screenshots at each width and in both browsers. Apart from the 360 Members table cut-off, the landing, register, login, dashboard, groups, group tabs, plan and change-password pages looked clean at 360, 768 and 1280: no clipped headings, no broken cards, no overlapping badges or buttons. The mobile header appears at 360 and the desktop sidebar at 1280 as expected.

## Keyboard-only pass

I ran two keyboard-only checks per browser. One started on the landing page at 1280×800 and drove the whole flow with Tab and Enter only (no mouse clicks). The other ran at 360×800 and used only the keyboard to open the mobile menu, go to My groups, open the menu again and log out.

| Check | Chrome | Edge |
|---|---|---|
| Tab stops recorded in the desktop run | 121 | 117 |
| Stops with a visible focus indicator | 119 | 115 |
| Stops without a detected outline or shadow | 2 | 2 |
| Tab stops in the 360 mobile menu run | 27 | 27 |
| Mobile stops with a visible focus indicator | 27 | 27 |
| Page errors or keyboard traps | None | None |

The focus indicator is the app's 2px solid blue outline (`rgb(0, 78, 235)` on most controls, slightly different shades on buttons with a shadow). The only stops without it, in both browsers, are the native calendar-picker stops on the Deadline date field (`#plan-deadline`): Chrome exposes that input as four tab stops (month, day, year and the calendar icon) and Edge as two (the field and the icon). The three text segments show the blue ring; the calendar icon stop shows Chrome/Edge's own square icon highlight and no blue ring. Four Chrome focus screenshots of that field are in the evidence (`chrome-focus-date-1.jpeg` to `chrome-focus-date-4.jpeg`). I treat this as a native-control quirk rather than a page failure, because the field and its segments do show focus and can be typed into.

Tab order and Enter behaviour, page by page:

| Page | Stops (Chrome / Edge) | What Tab reached and what Enter did |
|---|---|---|
| Landing | 9 / 9 | Skip to content, Trio home, Features, How it works, Live demo, Graph lab, Team Builder, Log in, Create account. Enter on Create account opened `/register`. |
| Register | 11 / 11 | Skip link, home, theme toggle, Log in, Create account, Display name, Email, Password, Show password, Password again (the toggle sits next to the field), Continue to log in. Enter on Show password changed the field to text and kept focus on the button, now labelled Hide password and ringed; Enter again changed it back. Enter in the password field submitted the form and showed `Account created. Log in to continue.`. Enter on Continue to log in opened `/login`. |
| Login | 4 / 4 | Email, Password, Show password, Password again. Enter on the toggle switched the field to text and back. Enter in the password field submitted and landed on `/dashboard` with the display name visible. |
| Dashboard | 7 / 7 | Skip link, Trio home, Dashboard, My Practice, Analytics, Problem Hub, My groups. Enter on My groups opened `/groups`. |
| Groups | 8 / 8 | Team Builder, Connect Codeforces, Profile, Change password, Switch to dark theme, Open your profile, Log out, Group name input (the last stop before wrapping back to the top). Enter in the Group name field created the group and opened its page. |
| Group page | 29 / 27 | My groups link, Members tab, Plans tab, Plan title, Description, Deadline (4 stops in Chrome, 2 in Edge), Create plan, Open progress link, then the wrap-around into the header and sidebar links. Enter on Plans/Members switched the panel both ways; Enter in Plan title created the plan and it appeared in the list; Enter on the tabs again switched cleanly. |
| Change password | 8 / 8 | Theme toggle, profile button, Log out, Current password, Show password, New password, Show password, Confirm new password (reached through 20 / 18 stops on the group page and sidebar first). Enter on the toggle switched the field to text with focus kept on the button. Enter in Confirm new password submitted and returned to `/dashboard` with `Password updated.`. |
| Log out | 25 / 25 | Sidebar and header links then Log out last in the account bar. Enter on Log out returned to `/login` with the login email field present. |

No page trapped focus: every run moved forward through the page and wrapped back to Skip to content. Enter activated links, buttons, tabs and toggles, and Enter inside a text field submitted the form; I did not need a mouse anywhere. The 360 mobile-menu run reached `Open navigation` after three Tabs, opened it with Enter (`aria-expanded="true"`, focus moved to `Close navigation`), tabbed to `My groups`, opened `/groups`, reopened the menu, tabbed to `Log out` and pressed Enter to return to `/login` with the form visible. The same steps passed in both browsers. Focus screenshots for the desktop run and the mobile menu run are listed at the end.

## Password show/hide

Every password control toggled between masked and visible and back in both browsers, while focus stayed on the toggle button and its label changed from `Show password` to `Hide password`:

- Register password: `password → text → password` by click in the core flow and by Enter in the keyboard run.
- Login password: `password → text → password` by click and by Enter.
- Change password: Current, New and Confirm each toggled `password → text → password` (the flow log shows all three; the keyboard run verified the New password toggle and the Confirm field submission).
- The same toggles worked inside the 200% zoom run.

## 200% zoom

A headless browser cannot be driven through its own zoom menu, so I emulated 200% zoom faithfully instead: a `1280×800` window at 200% zoom leaves a `640×400` CSS-pixel viewport, which is the same layout a browser uses at 200% zoom, rendered at `deviceScaleFactor: 2` for the screenshots. I am stating that method rather than claiming I pressed Ctrl+plus.

The whole flow completed at `640×400` in both Chrome and Edge: landing, register (show/hide checked), login (show/hide checked), dashboard, mobile menu → My groups, groups, Create group → group page, Members and Plans tabs, Create plan, plan page, change password, Update password → dashboard with `Password updated.`, log out → login, log in again with the new password → dashboard, log out again. The workspace switches to its mobile header/menu at this CSS width, and the flow used that menu for navigation.

| Check at 640×400 | Chrome | Edge |
|---|---|---|
| Page states measured | 10 | 10 |
| Horizontal overflow / elements outside viewport | 0 | 0 |
| Overlapping text pairs | 0 | 0 |
| Flow completed, including menu, password change, re-login | Yes | Yes |
| Console errors beyond the landing 401 | None | None |

The same short controls (skip link 137×43, auth footer links 16px tall, group tabs 40px) appear at 640×400. The open mobile menu is 640×336px (from under the 64px header to the bottom of the viewport) with `overflow-y: auto`; its content is 367px tall against 335px visible, so the last row (`Switch to dark theme` and `Log out`) starts 13px below the fold. Scrolling the menu the 32px maximum puts Log out at 337–381px and it is usable. All 11 menu links/buttons are reachable. I noted this as a small quirk, not a blocker.

Screenshots: 18 per browser named `<browser>-zoom-640-*.jpeg`, including the open mobile menu on the dashboard and plan pages and the dashboard menu scrolled to the bottom before and after the password change and re-login. The full logs are `zoom-chrome.txt` and `zoom-edge.txt`.

## Console errors and warnings

I recorded every console message (all types, plus page errors and HTTP responses of 400 or above) in the flow, keyboard, mobile-menu and zoom runs, and then ran a dedicated probe for direct signed-out and signed-in reloads.

What the console showed in each browser:

- **Errors:** exactly one, and the same one in Chrome and Edge:
  `Failed to load resource: the server responded with a status of 401 (Unauthorized) @ http://localhost:5173/api/v1/auth/me`
- **Warnings:** none in any run in either browser.
- **Page errors (uncaught exceptions):** none.
- **Failed requests:** none other than that 401.
- **Other console entries:** Vite's dev messages `[vite] connecting...` and `[vite] connected.` (debug, 2), the React DevTools suggestion (info, 1), and in both Chrome and Edge one `verbose` note on the change-password page: `[DOM] Password forms should have (optionally hidden) username fields for accessibility`. The verbose DOM note is a browser hint, not a warning or error; it appears once after the change-password page loads and adds no errors or warnings.

When the error appears:

| Page load | Both browsers | Request |
|---|---|---|
| Landing (`/`) on first visit | Error logged | `GET /api/v1/auth/me` → 401 `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Direct signed-out load of `/login` | Error logged | same request, same 401 |
| Direct signed-out load of `/register` | Error logged | same request, same 401 |
| Reload of `/dashboard` while signed in | No console errors | — |
| Reload of `/groups` while signed in | No console errors | — |
| In-app navigation after sign-up, login, logout during the flow | No further console errors | — |

The probe results are in `console-direct.txt`. The takeaway is that the only console error is the app's session check `/api/v1/auth/me` being called while signed out; the browser logs every 401 response as a console error even though the app treats it as a normal "not signed in" answer. It happens on the first page I opened, so the issue's "No errors or warnings appear in the browser console" criterion is not met on the landing page (and on any fresh visit to login or register). Everything else is clean. I did not change app code in this pass.

## Findings

### What does not meet the issue's bar

1. **Signed-out pages log a 401 console error for `/api/v1/auth/me`.** Reproduces in Chrome and Edge on the landing page, and on direct loads of `/login` and `/register`. No warnings, no page errors, no other failed requests. This is the single acceptance item that failed; it does not block any step.

### Other findings and notes (non-blocking)

1. **360 group Members table is cut off inside its card.** Content 319px in a 294px `overflow-x: auto` wrapper; the right-hand columns (Owner badge and Actions) are clipped until swiped; the wrapper has `tabIndex=-1` so the keyboard cannot scroll it. Page itself has no horizontal scroll. Visible in the 360 screenshots of both browsers (`chrome-360-group-members.jpeg`, `edge-360-group-members.jpeg`, `chrome-360-group-members-scrolled.jpeg`).
2. **Small targets below the 44px touch guideline.** `Log in` and `Create an account` footer links are 16px tall; group tabs are 40px; the 1280px sidebar `Connect Codeforces` link is 36px; the skip link is 43px. All worked in the flow and with the keyboard.
3. **Date field calendar-picker stop has no blue focus ring.** The month/day/year segments show the 2px ring, but the native picker button keeps the browser's own icon highlight. Chrome exposes 4 tab stops on the date field and Edge 2. Native control behaviour; nothing traps focus.
4. **200% zoom mobile menu needs a small scroll.** At 640×400 the menu is 336px tall with 367px of content, so the bottom row (Theme/Log out) sits just below the fold and is reached with a 32px scroll. Everything else at 640×400 fits without sideways scroll.
5. **Setup wording vs this machine.** The issue's setup says the API is on `localhost:3000` and mentions Docker Compose for PostgreSQL. Here the API listens on `127.0.0.1:3000`, the browser reached it through the Vite proxy on `localhost:5173`, and PostgreSQL 18.7 was the local cluster on `localhost:5433` with no Docker involved.
6. **Method limits.** Phone and tablet widths were browser viewport emulation, not physical devices and not a LAN address. 200% zoom was emulated as 640×400 CSS px at deviceScaleFactor 2, not through the browser's zoom menu. Safari and Firefox were not tested (not installed here); the issue asked for at least two of the listed browsers, and Chrome and Edge were available.

## Notes on the test runs

- Cookies, tokens and passwords were kept out of this report and out of the evidence directory. The browser runs created their own sessions and ended logged out.
- I used headless Chromium-based Chrome and Edge at their installed versions. Both share the Blink engine, so engine-specific differences (for example Firefox or Safari rendering) were not exercised.
- Playwright was loaded from the local npm cache for the run scripts; no project dependency, lockfile, configuration or application file was changed.
- Nothing was deleted: test groups `Issue 10 ... Group` and their member rows and plans remain under the test accounts listed above.

## Screenshots and evidence files

All files are in `docs/evidence/issue-10/` in the repository. Width screenshots exist for both browsers at all three widths for the ten page states:

| Page state | Chrome 360 | Chrome 768 | Chrome 1280 | Edge 360 | Edge 768 | Edge 1280 |
|---|---|---|---|---|---|---|
| Landing | [chrome-360-landing.jpeg](evidence/issue-10/chrome-360-landing.jpeg) | [chrome-768-landing.jpeg](evidence/issue-10/chrome-768-landing.jpeg) | [chrome-1280-landing.jpeg](evidence/issue-10/chrome-1280-landing.jpeg) | [edge-360-landing.jpeg](evidence/issue-10/edge-360-landing.jpeg) | [edge-768-landing.jpeg](evidence/issue-10/edge-768-landing.jpeg) | [edge-1280-landing.jpeg](evidence/issue-10/edge-1280-landing.jpeg) |
| Register (empty) | [chrome-360-register.jpeg](evidence/issue-10/chrome-360-register.jpeg) | [chrome-768-register.jpeg](evidence/issue-10/chrome-768-register.jpeg) | [chrome-1280-register.jpeg](evidence/issue-10/chrome-1280-register.jpeg) | [edge-360-register.jpeg](evidence/issue-10/edge-360-register.jpeg) | [edge-768-register.jpeg](evidence/issue-10/edge-768-register.jpeg) | [edge-1280-register.jpeg](evidence/issue-10/edge-1280-register.jpeg) |
| Login (empty) | [chrome-360-login.jpeg](evidence/issue-10/chrome-360-login.jpeg) | [chrome-768-login.jpeg](evidence/issue-10/chrome-768-login.jpeg) | [chrome-1280-login.jpeg](evidence/issue-10/chrome-1280-login.jpeg) | [edge-360-login.jpeg](evidence/issue-10/edge-360-login.jpeg) | [edge-768-login.jpeg](evidence/issue-10/edge-768-login.jpeg) | [edge-1280-login.jpeg](evidence/issue-10/edge-1280-login.jpeg) |
| Dashboard | [chrome-360-dashboard.jpeg](evidence/issue-10/chrome-360-dashboard.jpeg) | [chrome-768-dashboard.jpeg](evidence/issue-10/chrome-768-dashboard.jpeg) | [chrome-1280-dashboard.jpeg](evidence/issue-10/chrome-1280-dashboard.jpeg) | [edge-360-dashboard.jpeg](evidence/issue-10/edge-360-dashboard.jpeg) | [edge-768-dashboard.jpeg](evidence/issue-10/edge-768-dashboard.jpeg) | [edge-1280-dashboard.jpeg](evidence/issue-10/edge-1280-dashboard.jpeg) |
| Groups before creating one | [chrome-360-groups-empty.jpeg](evidence/issue-10/chrome-360-groups-empty.jpeg) | [chrome-768-groups-empty.jpeg](evidence/issue-10/chrome-768-groups-empty.jpeg) | [chrome-1280-groups-empty.jpeg](evidence/issue-10/chrome-1280-groups-empty.jpeg) | [edge-360-groups-empty.jpeg](evidence/issue-10/edge-360-groups-empty.jpeg) | [edge-768-groups-empty.jpeg](evidence/issue-10/edge-768-groups-empty.jpeg) | [edge-1280-groups-empty.jpeg](evidence/issue-10/edge-1280-groups-empty.jpeg) |
| Groups with the created group | [chrome-360-groups.jpeg](evidence/issue-10/chrome-360-groups.jpeg) | [chrome-768-groups.jpeg](evidence/issue-10/chrome-768-groups.jpeg) | [chrome-1280-groups.jpeg](evidence/issue-10/chrome-1280-groups.jpeg) | [edge-360-groups.jpeg](evidence/issue-10/edge-360-groups.jpeg) | [edge-768-groups.jpeg](evidence/issue-10/edge-768-groups.jpeg) | [edge-1280-groups.jpeg](evidence/issue-10/edge-1280-groups.jpeg) |
| Group page — Members tab | [chrome-360-group-members.jpeg](evidence/issue-10/chrome-360-group-members.jpeg) | [chrome-768-group-members.jpeg](evidence/issue-10/chrome-768-group-members.jpeg) | [chrome-1280-group-members.jpeg](evidence/issue-10/chrome-1280-group-members.jpeg) | [edge-360-group-members.jpeg](evidence/issue-10/edge-360-group-members.jpeg) | [edge-768-group-members.jpeg](evidence/issue-10/edge-768-group-members.jpeg) | [edge-1280-group-members.jpeg](evidence/issue-10/edge-1280-group-members.jpeg) |
| Group page — Plans tab | [chrome-360-group-plans.jpeg](evidence/issue-10/chrome-360-group-plans.jpeg) | [chrome-768-group-plans.jpeg](evidence/issue-10/chrome-768-group-plans.jpeg) | [chrome-1280-group-plans.jpeg](evidence/issue-10/chrome-1280-group-plans.jpeg) | [edge-360-group-plans.jpeg](evidence/issue-10/edge-360-group-plans.jpeg) | [edge-768-group-plans.jpeg](evidence/issue-10/edge-768-group-plans.jpeg) | [edge-1280-group-plans.jpeg](evidence/issue-10/edge-1280-group-plans.jpeg) |
| Plan page | [chrome-360-plan.jpeg](evidence/issue-10/chrome-360-plan.jpeg) | [chrome-768-plan.jpeg](evidence/issue-10/chrome-768-plan.jpeg) | [chrome-1280-plan.jpeg](evidence/issue-10/chrome-1280-plan.jpeg) | [edge-360-plan.jpeg](evidence/issue-10/edge-360-plan.jpeg) | [edge-768-plan.jpeg](evidence/issue-10/edge-768-plan.jpeg) | [edge-1280-plan.jpeg](evidence/issue-10/edge-1280-plan.jpeg) |
| Change password | [chrome-360-change-password.jpeg](evidence/issue-10/chrome-360-change-password.jpeg) | [chrome-768-change-password.jpeg](evidence/issue-10/chrome-768-change-password.jpeg) | [chrome-1280-change-password.jpeg](evidence/issue-10/chrome-1280-change-password.jpeg) | [edge-360-change-password.jpeg](evidence/issue-10/edge-360-change-password.jpeg) | [edge-768-change-password.jpeg](evidence/issue-10/edge-768-change-password.jpeg) | [edge-1280-change-password.jpeg](evidence/issue-10/edge-1280-change-password.jpeg) |

Flow states and the two dedicated layout captures:

| Capture | Chrome | Edge |
|---|---|---|
| After register submit (`Account created. Log in to continue.`) | [chrome-after-register.jpeg](evidence/issue-10/chrome-after-register.jpeg) | [edge-after-register.jpeg](evidence/issue-10/edge-after-register.jpeg) |
| After change password (`Password updated.`) | [chrome-after-change-password.jpeg](evidence/issue-10/chrome-after-change-password.jpeg) | [edge-after-change-password.jpeg](evidence/issue-10/edge-after-change-password.jpeg) |
| After logout (login page) | [chrome-after-logout.jpeg](evidence/issue-10/chrome-after-logout.jpeg) | [edge-after-logout.jpeg](evidence/issue-10/edge-after-logout.jpeg) |
| Dashboard at 1280 after flow | [chrome-dashboard-1280.jpeg](evidence/issue-10/chrome-dashboard-1280.jpeg) | [edge-dashboard-1280.jpeg](evidence/issue-10/edge-dashboard-1280.jpeg) |
| 360 Members table swiped to the right (Chrome only) | [chrome-360-group-members-scrolled.jpeg](evidence/issue-10/chrome-360-group-members-scrolled.jpeg) | — |
| Date field calendar-picker focus, Chrome (4 shots) | [chrome-focus-date-1.jpeg](evidence/issue-10/chrome-focus-date-1.jpeg), [chrome-focus-date-2.jpeg](evidence/issue-10/chrome-focus-date-2.jpeg), [chrome-focus-date-3.jpeg](evidence/issue-10/chrome-focus-date-3.jpeg), [chrome-focus-date-4.jpeg](evidence/issue-10/chrome-focus-date-4.jpeg) | — |

Keyboard focus screenshots (desktop run):

| Focus point | Chrome | Edge |
|---|---|---|
| Landing link | [chrome-kbd-landing-focus.jpeg](evidence/issue-10/chrome-kbd-landing-focus.jpeg) | [edge-kbd-landing-focus.jpeg](evidence/issue-10/edge-kbd-landing-focus.jpeg) |
| Register Display name field | [chrome-kbd-register-focus-name.jpeg](evidence/issue-10/chrome-kbd-register-focus-name.jpeg) | [edge-kbd-register-focus-name.jpeg](evidence/issue-10/edge-kbd-register-focus-name.jpeg) |
| Register password Show toggle | [chrome-kbd-register-focus-toggle.jpeg](evidence/issue-10/chrome-kbd-register-focus-toggle.jpeg) | [edge-kbd-register-focus-toggle.jpeg](evidence/issue-10/edge-kbd-register-focus-toggle.jpeg) |
| Login password Show toggle | [chrome-kbd-login-focus-toggle.jpeg](evidence/issue-10/chrome-kbd-login-focus-toggle.jpeg) | [edge-kbd-login-focus-toggle.jpeg](evidence/issue-10/edge-kbd-login-focus-toggle.jpeg) |
| Dashboard link | [chrome-kbd-dashboard-focus.jpeg](evidence/issue-10/chrome-kbd-dashboard-focus.jpeg) | [edge-kbd-dashboard-focus.jpeg](evidence/issue-10/edge-kbd-dashboard-focus.jpeg) |
| Groups Group name field | [chrome-kbd-groups-focus-name.jpeg](evidence/issue-10/chrome-kbd-groups-focus-name.jpeg) | [edge-kbd-groups-focus-name.jpeg](evidence/issue-10/edge-kbd-groups-focus-name.jpeg) |
| Group page Plans tab | [chrome-kbd-group-focus-plans-tab.jpeg](evidence/issue-10/chrome-kbd-group-focus-plans-tab.jpeg) | [edge-kbd-group-focus-plans-tab.jpeg](evidence/issue-10/edge-kbd-group-focus-plans-tab.jpeg) |
| Group page Plan title field | [chrome-kbd-group-focus-plan-title.jpeg](evidence/issue-10/chrome-kbd-group-focus-plan-title.jpeg) | [edge-kbd-group-focus-plan-title.jpeg](evidence/issue-10/edge-kbd-group-focus-plan-title.jpeg) |
| Change password New password toggle | [chrome-kbd-change-password-focus-toggle.jpeg](evidence/issue-10/chrome-kbd-change-password-focus-toggle.jpeg) | [edge-kbd-change-password-focus-toggle.jpeg](evidence/issue-10/edge-kbd-change-password-focus-toggle.jpeg) |
| Log out button | [chrome-kbd-logout-focus.jpeg](evidence/issue-10/chrome-kbd-logout-focus.jpeg) | [edge-kbd-logout-focus.jpeg](evidence/issue-10/edge-kbd-logout-focus.jpeg) |

Mobile keyboard run at 360×800:

| Focus point | Chrome | Edge |
|---|---|---|
| Open navigation button | [chrome-360-kbd-mobile-menu-button.jpeg](evidence/issue-10/chrome-360-kbd-mobile-menu-button.jpeg) | [edge-360-kbd-mobile-menu-button.jpeg](evidence/issue-10/edge-360-kbd-mobile-menu-button.jpeg) |
| Menu open, focus on Close navigation | [chrome-360-kbd-mobile-menu-open.jpeg](evidence/issue-10/chrome-360-kbd-mobile-menu-open.jpeg) | [edge-360-kbd-mobile-menu-open.jpeg](evidence/issue-10/edge-360-kbd-mobile-menu-open.jpeg) |
| My groups link focused | [chrome-360-kbd-mobile-menu-focus-groups.jpeg](evidence/issue-10/chrome-360-kbd-mobile-menu-focus-groups.jpeg) | [edge-360-kbd-mobile-menu-focus-groups.jpeg](evidence/issue-10/edge-360-kbd-mobile-menu-focus-groups.jpeg) |
| Log out button focused | [chrome-360-kbd-mobile-menu-focus-logout.jpeg](evidence/issue-10/chrome-360-kbd-mobile-menu-focus-logout.jpeg) | [edge-360-kbd-mobile-menu-focus-logout.jpeg](evidence/issue-10/edge-360-kbd-mobile-menu-focus-logout.jpeg) |

200% zoom emulation at 640×400:

| Capture | Chrome | Edge |
|---|---|---|
| Landing | [chrome-zoom-640-landing.jpeg](evidence/issue-10/chrome-zoom-640-landing.jpeg) | [edge-zoom-640-landing.jpeg](evidence/issue-10/edge-zoom-640-landing.jpeg) |
| Register | [chrome-zoom-640-register.jpeg](evidence/issue-10/chrome-zoom-640-register.jpeg) | [edge-zoom-640-register.jpeg](evidence/issue-10/edge-zoom-640-register.jpeg) |
| After register submit | [chrome-zoom-640-after-register.jpeg](evidence/issue-10/chrome-zoom-640-after-register.jpeg) | [edge-zoom-640-after-register.jpeg](evidence/issue-10/edge-zoom-640-after-register.jpeg) |
| Login | [chrome-zoom-640-login.jpeg](evidence/issue-10/chrome-zoom-640-login.jpeg) | [edge-zoom-640-login.jpeg](evidence/issue-10/edge-zoom-640-login.jpeg) |
| Dashboard | [chrome-zoom-640-dashboard.jpeg](evidence/issue-10/chrome-zoom-640-dashboard.jpeg) | [edge-zoom-640-dashboard.jpeg](evidence/issue-10/edge-zoom-640-dashboard.jpeg) |
| Dashboard mobile menu open (top) | [chrome-zoom-640-mobile-menu-dashboard.jpeg](evidence/issue-10/chrome-zoom-640-mobile-menu-dashboard.jpeg) | [edge-zoom-640-mobile-menu-dashboard.jpeg](evidence/issue-10/edge-zoom-640-mobile-menu-dashboard.jpeg) |
| Groups before creating one | [chrome-zoom-640-groups-empty.jpeg](evidence/issue-10/chrome-zoom-640-groups-empty.jpeg) | [edge-zoom-640-groups-empty.jpeg](evidence/issue-10/edge-zoom-640-groups-empty.jpeg) |
| Group Members tab | [chrome-zoom-640-group-members.jpeg](evidence/issue-10/chrome-zoom-640-group-members.jpeg) | [edge-zoom-640-group-members.jpeg](evidence/issue-10/edge-zoom-640-group-members.jpeg) |
| Group Plans tab | [chrome-zoom-640-group-plans.jpeg](evidence/issue-10/chrome-zoom-640-group-plans.jpeg) | [edge-zoom-640-group-plans.jpeg](evidence/issue-10/edge-zoom-640-group-plans.jpeg) |
| Plan page | [chrome-zoom-640-plan.jpeg](evidence/issue-10/chrome-zoom-640-plan.jpeg) | [edge-zoom-640-plan.jpeg](evidence/issue-10/edge-zoom-640-plan.jpeg) |
| Plan mobile menu open | [chrome-zoom-640-mobile-menu-plan.jpeg](evidence/issue-10/chrome-zoom-640-mobile-menu-plan.jpeg) | [edge-zoom-640-mobile-menu-plan.jpeg](evidence/issue-10/edge-zoom-640-mobile-menu-plan.jpeg) |
| Change password | [chrome-zoom-640-change-password.jpeg](evidence/issue-10/chrome-zoom-640-change-password.jpeg) | [edge-zoom-640-change-password.jpeg](evidence/issue-10/edge-zoom-640-change-password.jpeg) |
| After change password | [chrome-zoom-640-after-change-password.jpeg](evidence/issue-10/chrome-zoom-640-after-change-password.jpeg) | [edge-zoom-640-after-change-password.jpeg](evidence/issue-10/edge-zoom-640-after-change-password.jpeg) |
| After change: dashboard menu open | [chrome-zoom-640-mobile-menu-dashboard-after-change.jpeg](evidence/issue-10/chrome-zoom-640-mobile-menu-dashboard-after-change.jpeg) | [edge-zoom-640-mobile-menu-dashboard-after-change.jpeg](evidence/issue-10/edge-zoom-640-mobile-menu-dashboard-after-change.jpeg) |
| After change: menu scrolled to bottom | [chrome-zoom-640-mobile-menu-dashboard-after-change-bottom.jpeg](evidence/issue-10/chrome-zoom-640-mobile-menu-dashboard-after-change-bottom.jpeg) | [edge-zoom-640-mobile-menu-dashboard-after-change-bottom.jpeg](evidence/issue-10/edge-zoom-640-mobile-menu-dashboard-after-change-bottom.jpeg) |
| Login after logout | [chrome-zoom-640-login-after-logout.jpeg](evidence/issue-10/chrome-zoom-640-login-after-logout.jpeg) | [edge-zoom-640-login-after-logout.jpeg](evidence/issue-10/edge-zoom-640-login-after-logout.jpeg) |
| After re-login: dashboard menu open | [chrome-zoom-640-mobile-menu-dashboard-relogin.jpeg](evidence/issue-10/chrome-zoom-640-mobile-menu-dashboard-relogin.jpeg) | [edge-zoom-640-mobile-menu-dashboard-relogin.jpeg](evidence/issue-10/edge-zoom-640-mobile-menu-dashboard-relogin.jpeg) |
| After re-login: menu scrolled to bottom | [chrome-zoom-640-mobile-menu-dashboard-relogin-bottom.jpeg](evidence/issue-10/chrome-zoom-640-mobile-menu-dashboard-relogin-bottom.jpeg) | [edge-zoom-640-mobile-menu-dashboard-relogin-bottom.jpeg](evidence/issue-10/edge-zoom-640-mobile-menu-dashboard-relogin-bottom.jpeg) |

Text logs and captures:

| File | Content |
|---|---|
| [flow-chrome.txt](evidence/issue-10/flow-chrome.txt) | Chrome core flow: browser/version/OS, each step's URL, page text, show/hide results, per-width layout lines, screenshots, console errors and HTTP errors |
| [flow-edge.txt](evidence/issue-10/flow-edge.txt) | The same for Edge |
| [keyboard-chrome.txt](evidence/issue-10/keyboard-chrome.txt) | Chrome 1280 keyboard run: all 121 tab stops with outline values, Enter results, tab order per page, summary and console |
| [keyboard-edge.txt](evidence/issue-10/keyboard-edge.txt) | Edge 1280 keyboard run: all 117 tab stops, same detail |
| [keyboard-mobile-chrome.txt](evidence/issue-10/keyboard-mobile-chrome.txt) | Chrome 360 keyboard mobile-menu run: 27 stops, menu open/close, My groups and Log out results |
| [keyboard-mobile-edge.txt](evidence/issue-10/keyboard-mobile-edge.txt) | Edge 360 keyboard mobile-menu run |
| [zoom-chrome.txt](evidence/issue-10/zoom-chrome.txt) | Chrome 640×400 / 200% zoom emulation: each step, layout lines, menu scroll measurements, console totals |
| [zoom-edge.txt](evidence/issue-10/zoom-edge.txt) | Edge 640×400 / 200% zoom emulation |
| [console-direct.txt](evidence/issue-10/console-direct.txt) | Console and HTTP probe for direct signed-out `/login`, `/register`, `/` and signed-in reloads of `/dashboard`, `/groups` in both browsers |
| [layout-summary.txt](evidence/issue-10/layout-summary.txt) | All 30 layout lines per browser at 360/768/1280, distinct small targets, distinct HTTP errors |

## Services left running

| Service | Address |
|---|---|
| API (`tsx watch`) | `http://127.0.0.1:3000` |
| Vite client | `http://localhost:5173/` |
| PostgreSQL 18.7 cluster | `localhost:5433`, database `trio` |

No application code, API, schema or styling was changed for this pass. Test data and screenshots were left in place and nothing was deleted. The dev servers on ports 3000, 5173 and 5433 were left running.
