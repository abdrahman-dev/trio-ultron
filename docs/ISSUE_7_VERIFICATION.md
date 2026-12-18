# Issue #7 — auth flows

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/7
Checked on 18 December 2026 on a local clone at `e3ffd45`.

I checked the health endpoint first. `GET http://127.0.0.1:3000/api/v1/health` returned 200 with `{"data":{"status":"ok"}}`, so I went on to the sixteen browser steps at `http://localhost:5173/`.

Environment: Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`), Node `v24.11.0` from `.nvmrc` (system Node `v26.15.0` gives `EBADENGINE`), npm `11.21.3`, Git `2.56.1.windows.2`, PostgreSQL `18.7` on `localhost:5433` with database `trio`. For step 16 I used a separate browser context with its own cookies.

## Results

| Step | Result | What happened |
|---|---|---|
| 1. Empty register form | Pass | Inline errors on all three fields; focus went to Display name. |
| 2. Valid registration | Pass | 201 with `Account created. Log in to continue.` and a Continue to log in button; did not sign me in. |
| 3. Password one character short | Pass | `Password must be at least 8 characters` on the field, no request sent. |
| 4. Common password | Pass | `Choose a less common password` on the field, no request sent. |
| 5. Duplicate email | Pass | Same 201 and same message as step 2; the second password failed to log in, so nothing was overwritten. |
| 6. Capitalised email | Pass | Registered with capitals; lowercase and capitalised logins both reached the same account. |
| 7. Spaces and 81-character name | Pass | Spaces gave `Display name is required`; 81 characters gave `Display name must be at most 80 characters`. |
| 8. Wrong password | Pass | One form-level error: `Invalid email or password.` |
| 9. Unknown email | Pass | Same wording, same place on screen as step 8. |
| 10. Correct login | Pass | Landed on `/dashboard` with the display name in the header. |
| 11. Reload and new tab | Pass | Still signed in in both; `/auth/me` returned 200. |
| 12. Log out then Back | **Fail** | Session was gone and no protected content showed, but Back landed on the public landing page, not the login page. |
| 13. Wrong current password | Pass | Inline `Current password is incorrect.`; the old password still worked afterwards. |
| 14. Correct password change | Pass | 200, dashboard showed `Password updated.`, stayed signed in. |
| 15. Old and new password after change | Pass | Old password rejected; new one logged in. |
| 16. Second session after password change | Pass | Other session sent to login on its next API call; `/auth/me` returned 401. |

## The one failure

Step 12: I signed in, opened the dashboard, clicked `Log out`, then pressed the browser Back button. I expected no protected content and to be sent back to the login page.

The logout itself put me on `http://localhost:5173/login`. Pressing Back went to `http://localhost:5173/`, the public landing page, which showed `Welcome to Trio` with `Log in` and `Create account` in the header. No dashboard content came back. The session was really dead: `GET /api/v1/auth/me` returned 401 with `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}`.

So the important part held, even though the final page was the landing page rather than the login page the issue asks for. Login and the post-logout redirect both replace the history entry, so there was no login page left in the Back history.

Priority: low. Nothing was exposed and no raw error reached the screen.

Screenshot: [after logout and Back](evidence/issue-7/step12-back.jpeg).

## High priority findings

None. I did not find an email-existence leak, a raw error, a stack trace, or internal text on screen. Registering an existing email gave the same 201 and the same `Account created. Log in to continue.` message as a new registration, with no hint that the address was taken. A wrong password and an unknown email both produced exactly `Invalid email or password.` in the same form-level alert. Every visible error was plain language; the error codes in the Network tab stayed in the API response and never appeared on the page.

Useful screenshots: [duplicate registration](evidence/issue-7/step05-duplicate-register.jpeg), [generic login error](evidence/issue-7/step09-unknown-email.jpeg), [wrong current password](evidence/issue-7/step13-wrong-current-password.jpeg), [second session invalidated](evidence/issue-7/step16-second-session-after.png).

## Console and Network

Three console errors, all `Failed to load resource: the server responded with a status of 401 (Unauthorized)`, from signed-out `GET http://localhost:5173/api/v1/auth/me` checks. Expected while signed out. No other console errors.

| Case | URL | Status | Response body |
|---|---|---|---|
| Wrong password (8) | `http://localhost:5173/api/v1/auth/login` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` |
| Unknown email (9) | `http://localhost:5173/api/v1/auth/login` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` |
| Second password after duplicate register (5) | `http://localhost:5173/api/v1/auth/login` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Invalid email or password."}}` |
| Wrong current password (13) | `http://localhost:5173/api/v1/auth/change-password` | 400 | `{"error":{"code":"CURRENT_PASSWORD_INCORRECT","message":"Current password is incorrect."}}` |
| Signed-out session check, including Back (12) | `http://localhost:5173/api/v1/auth/me` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Old session after password change (16) | `http://localhost:5173/api/v1/auth/me` | 401 | `{"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |

Successful requests for comparison: register `201` with `{"data":{"message":"Account created. Log in to continue."}}`; login `200` with the user object; change password `200` with the updated user object.

## Steps that could be clearer

- Step 7 refers to "the limit the form states (currently 80 characters)". The register form does not show the 80 limit anywhere; it only has a password helper line. I read the limit from the client validation code.
- The password helper says only "At least 8 characters. A passphrase works well." It does not mention the 128-character maximum or the common-password block.
- Step 12 expects Back to reach the login page. Here it reaches the landing page. No protected content is shown, so the security part holds; only the wording differs.
- The short setup says the API is on `http://localhost:3000`; the server binds to `127.0.0.1`, so the health URL that worked was `http://127.0.0.1:3000/api/v1/health`.
- The setup mentions using a mailbox you control, but none of these flows sends email.

All screenshots are in [docs/evidence/issue-7](evidence/issue-7/), including the landing page and health response.
