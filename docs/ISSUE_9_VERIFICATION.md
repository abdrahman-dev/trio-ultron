# Issue #9 — coaching workspace: groups, members, plans

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/9
Checked on 19 December 2026.

I used the local stack that was already running: API on `http://127.0.0.1:3000`, client on `http://localhost:5173/`, PostgreSQL 18.7 on `localhost:5433`. `GET /api/v1/health` returned 200 with `{"data":{"status":"ok"}}` before I started.

I created three test accounts, signed in as each of them in the browser, and kept their sessions in local cookie jars so I could repeat the API checks with curl. In every command below the cookie value is removed and replaced with the jar name (`cookies-coach.txt`, `cookies-student.txt`, `cookies-outsider.txt`). No cookie value, token, or password is pasted here.

## Machine and setup

- Windows 11 Home Single Language (`Microsoft Windows NT 10.0.26300.0`)
- Node `v24.11.0` from `.nvmrc` (system Node `v26.15.0` gives `EBADENGINE`), npm `11.21.3`, Git `2.56.1.windows.2`
- PostgreSQL `18.7`, local cluster on `localhost:5433`, database `trio`
- curl from Windows, Chromium for the browser steps
- Test accounts:
  - A (coach) — `Issue9 Coach`, `issue9.coach.20261218@trio.test`
  - B (student) — `Issue9 Student`, `issue9.student.20261218@trio.test`
  - C (outsider) — `Issue9 Outsider`, `issue9.outsider.20261218@trio.test`
- Allowed origin: `http://localhost:5173`
- Required mutation headers: `X-Requested-With: XMLHttpRequest`, `Origin: http://localhost:5173`, `Content-Type: application/json`

What was created during the check:

| Object | Value |
|---|---|
| Group | **Issue 9 Coaching Group** — description `Weekend contest training` — `/groups/630bdf69-d850-42dc-9717-c2321b261445` — owner Issue9 Coach |
| Plan with deadline | **Issue 9 Deadline Plan** — description `Deadline check plan` — deadline Dec 30, 2026 — `/groups/630bdf69-d850-42dc-9717-c2321b261445/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76` |
| Extra plan | **Issue 9 Training Plan** — description `Practice tasks for the week` — no deadline — created when the first fill of the date input did not update the form state; left in place |
| Extra group | A 100-character name made of `N` — created in step 2 when the name input's `maxLength=100` cut the over-limit name down to a valid 100-character name; left in place |

After step 11 the group has 1 member (Issue9 Coach) and 2 plans. Both extra items were left in place; nothing was deleted.

## Results

| Step | Result | What happened |
|---|---|---|
| 1. Create a group as A | Pass | `Issue 9 Coaching Group` (description `Weekend contest training`) was created; it appeared under Your groups with a COACH badge and `1 member · Weekend contest training`, and opened at `/groups/630bdf69-d850-42dc-9717-c2321b261445`. |
| 2. Bad group input | Pass, with findings | Empty name: inline `Group name is required`, no request sent. Name over 100: the input's `maxLength=100` quietly cut typed input to 100 characters and created a valid 100-character group; a 101-character value forced past the attribute returned 400 `Group name must be at most 100 characters`, but the page banner only said `Check the form and try again.` Description over 500: a forced 501-character value returned 400 `Description must be at most 500 characters`, page banner `Check the form and try again.` No crash, no blank page. |
| 3. Open the group as A | Pass | COACH badge, `1 member`, Members and Plans tabs. Members tab had the Add member by email form and the members table; Plans tab had the New plan form and the `No plans yet` empty state. |
| 4. Add B by email | Pass | Added `issue9.student.20261218@trio.test`; member count went from 1 to 2 and an Issue9 Student row with a Remove action appeared. |
| 5. Bad member email input | Pass, with findings | Duplicate (B's email again): banner `That user is already a member of this group` (API 409, same text). Unregistered email: banner `That item was not found, or you don't have access to it.` while the API returned 404 `No registered user with that email`. Not an email: banner `Check the form and try again.` while the API returned 400 `Invalid request body: email: Enter a valid email address`. No duplicate row was added; the list stayed at 2 members. Exact wording below. |
| 6. Create a plan with a deadline | Pass | `Issue 9 Deadline Plan` (`Deadline check plan`, deadline Dec 30, 2026) appeared under Plans as `Dec 30, 2026 · 0 tasks` with an Open progress button, and opened at the plan URL. |
| 7. Bad plan title | Pass, with findings | Empty title: inline `Plan title is required`, no request sent. A forced 151-character title returned 400 `Plan title must be at most 150 characters`, page banner `Check the form and try again.` (the input's `maxLength=150` cuts normal typing). |
| 8. Open the plan page | Pass, with note | Page showed the title, the `In progress` badge and `Deadline check plan · Deadline: Dec 30, 2026`. With 0 tasks the progress area showed `No group tasks yet.` instead of a progress bar. The Assign problems section was present. |
| 9. Student B's view | Pass, with note | B saw the group with a STUDENT badge. B could open the group, switch tabs, open the plan and go back. Members tab was read-only with no rows, no add form and no Remove; Plans tab had no New plan form; the plan page showed `Your tasks` / `No tasks are assigned to you yet.` with no progress bar and no Assign problems form. Every owner-only API call as B returned 403. Controls listed below. |
| 10. Outsider C opens both URLs | Pass, with note | After about 7 seconds of skeleton placeholders the group URL showed `This group couldn't be loaded. It may not exist, or you may not have access.` with `Try again`; the plan URL showed `Back to group`, `This plan couldn't be loaded. It may not exist, or you may not have access.` and `Try again`. No group name, description, member list, plan or progress appeared. Console had only the matching 404 lines. Not high priority; the slow reveal is noted below. |
| 11. Remove B as A | Pass | The Remove member dialog named Issue9 Student; confirming sent `DELETE .../members/a427d20f-5acf-4c7f-82c9-d437a20e0043` → 200 `{"data":{"removed":true}}`. The coach's list dropped to 1 member (Issue9 Coach only). B's `GET /groups` returned `{"data":[]}`, B's `/groups` showed `No groups yet`, and B's group and plan URLs showed the not-found error. |
| 12. Reload every page | Pass | Reloading as A, B and C gave the same text before and after on every page visited, with no crash and no blank screen. A saw no console errors on reload; B and C saw only the matching 404 lines on the error pages. |
| 13. Assign problems on the plan page | Pass, with note | As A after the removal: `Search problems` box, hint `Search the Problem Hub catalogue by name, then select one or more problems.`, `No problems match this search.`, an Assign to dropdown holding only `Whole group (group task)` (Issue9 Student was gone after step 11), and a disabled `Assign problems` button. `GET /api/v1/problems?page=1&pageSize=12` → 200 `{"data":[],"page":1,"pageSize":12,"total":0}`; typing `graph` → `GET /api/v1/problems?page=1&pageSize=12&search=graph` → 200, same empty body. The local problems table has 0 rows (no catalogue import), so no problem rows or Select buttons appeared. No console errors or failed requests. |

All 13 steps met their expectations. No high-priority finding: no outsider or removed member got any group, member, plan or progress data through the page or the API.

## Validation messages seen

| Case | UI message | Request | Status | API body |
|---|---|---|---|---|
| Step 2 — empty group name | `Group name is required` (inline under Group name) | none sent | — | — |
| Step 2 — group name over 100 characters | `Check the form and try again.` (banner) | `POST /api/v1/groups` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: name: Group name must be at most 100 characters"}}` |
| Step 2 — description over 500 characters | `Check the form and try again.` (banner) | `POST /api/v1/groups` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: description: Description must be at most 500 characters"}}` |
| Step 5 — duplicate email (B's email again) | `That user is already a member of this group` (banner) | `POST /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 409 | `{"error":{"code":"CONFLICT","message":"That user is already a member of this group"}}` |
| Step 5 — email nobody registered (`nobody.registered.20261218@trio.test`) | `That item was not found, or you don't have access to it.` (banner) | `POST /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 404 | `{"error":{"code":"NOT_FOUND","message":"No registered user with that email"}}` |
| Step 5 — not an email (`not-an-email`) | `Check the form and try again.` (banner) | `POST /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: email: Enter a valid email address"}}` |
| Step 7 — empty plan title | `Plan title is required` (inline under Plan title) | none sent | — | — |
| Step 7 — plan title over 150 characters | `Check the form and try again.` (banner) | `POST /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: title: Plan title must be at most 150 characters"}}` |

Notes on the messages:

- The API messages are clear and name the field and the limit. The page maps every 400 to `Check the form and try again.`, so the over-limit and not-an-email cases never show the server's detail in the banner.
- The unregistered email is a 404, and the page maps every 404 to `That item was not found, or you don't have access to it.`, which reads like a permission error rather than "no account with that email".
- The duplicate case shows the server's 409 text as-is.
- The group name input has `maxLength=100`, the group description textarea `maxLength=500`, and the plan title input `maxLength=150`. Typing or pasting more than that is quietly cut at the limit and submitted as a valid value. The 400s above came from setting 101, 501 and 151 characters through the page's input setter, past the attribute.
- The duplicate check with B's email was done in the browser before step 11. After step 11, repeating the duplicate check with curl using the coach's own email (then the only member) returned the same 409 body as above.
- The members list stayed at 2 rows through all three step 5 attempts.

## Step 9 — what student B can and cannot do

Signed in as `Issue9 Student` while still a member (before step 11). Group had 2 members: Issue9 Coach and Issue9 Student.

Pages opened:

- `http://localhost:5173/groups`
- `http://localhost:5173/groups/630bdf69-d850-42dc-9717-c2321b261445` (Members tab, then Plans tab)
- `http://localhost:5173/groups/630bdf69-d850-42dc-9717-c2321b261445/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76`

Controls B can see, and whether each works:

| Control B can see | Where | Works or errors |
|---|---|---|
| `Open group` button on the group card (`Issue 9 Coaching Group`, `2 members · Weekend contest training`, STUDENT) | `/groups` | Works — opens `/groups/630bdf69-d850-42dc-9717-c2321b261445` |
| `Create a group` form (`Group name`, `Description (optional)`, `Create group`) | `/groups` | Visible to every signed-in user; `You become the coach of the groups you create.` It is the same form from step 1 and creates a group owned by whoever submits it; it is not a control over A's group. Not submitted as B, so B's list stayed empty. |
| `Members` tab and `Plans` tab | Group page | Both work — they switch the panel |
| Members tab content | Group page | Read-only notice: `Members are managed by the group owner. You can still see your plans below.` No member rows, no Add member form, no Remove button. B cannot add or remove members. API as B: `POST .../members` → 403, `DELETE .../members/<B's id>` → 403, both `Only the group owner can do that`. |
| Plans tab list (`Issue 9 Deadline Plan` — `Dec 30, 2026 · 0 tasks`; `Issue 9 Training Plan` — `No deadline · 0 tasks`) | Group page | Visible. There is no New plan form and no Create plan button. B cannot create a plan. API as B: `POST .../plans` → 403 `Only the group owner can do that`. |
| `View tasks` buttons | Plans tab | Work — open the plan page |
| `Back to group` link | Plan page | Works — returns to the group page |
| Plan page content | Plan page | Shows `Issue 9 Deadline Plan`, `In progress`, `Deadline check plan · Deadline: Dec 30, 2026`, then `Your tasks` / `No tasks are assigned to you yet.` No progress bar or group progress number, no Assign problems form, no member list. API as B: `GET /api/v1/plans/<planId>` → 200 `{"data":{"planStatus":"PENDING","tasks":[]}}`; `GET /api/v1/plans/<planId>/progress` → 403 `Only the group owner can view plan progress`. |

Direct answers to the step 9 questions:

| Can B… | Answer | How |
|---|---|---|
| add a member? | No | No form shown; `POST /api/v1/groups/<groupId>/members` as B → 403 `{"error":{"code":"FORBIDDEN","message":"Only the group owner can do that"}}` |
| create a plan? | No | No form shown; `POST /api/v1/groups/<groupId>/plans` as B → 403 `Only the group owner can do that` |
| open the plan? | Yes | `View tasks` opens the plan page; `GET /api/v1/plans/<planId>` → 200 `{"data":{"planStatus":"PENDING","tasks":[]}}` |
| see progress? | No | No progress bar or number on the plan page; `GET /api/v1/plans/<planId>/progress` → 403 `Only the group owner can view plan progress` |
| assign problems? | No | No Assign problems form on the plan page; `POST /api/v1/plans/<planId>/tasks` as B → 403 `Only the group owner can do that` |
| remove a member or leave? | No | No Remove button; `DELETE /api/v1/groups/<groupId>/members/<B's id>` as B → 403 `Only the group owner can do that` |

`GET /api/v1/groups/<groupId>` as B returned 200 with the group summary and `"role":"STUDENT"` but no `members` array, so member names are not exposed to a student. `GET /api/v1/groups` as B returned only the one group.

## Step 10 — exact URLs and what outsider C saw

Signed in as `Issue9 Outsider` (not a member of the group).

Group URL opened directly:

`http://localhost:5173/groups/630bdf69-d850-42dc-9717-c2321b261445`

The page first showed skeleton placeholders for about 7.3 seconds while the failing request was retried, then showed only:

```
This group couldn't be loaded. It may not exist, or you may not have access.
Try again
```

No group name, description, member count, member names, plans or progress appeared at any point. The requests the page made:

| Request | Status | Response body | Attempts |
|---|---|---|---|
| `GET /api/v1/auth/me` | 200 | signed-in outsider | 1 |
| `GET /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` | 4 |

Console errors (4): `Failed to load resource: the server responded with a status of 404 (Not Found)`.

Plan URL opened directly:

`http://localhost:5173/groups/630bdf69-d850-42dc-9717-c2321b261445/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76`

After about 7 seconds of skeleton placeholders, the page showed only:

```
Back to group
This plan couldn't be loaded. It may not exist, or you may not have access.
Try again
```

No plan title, description, deadline, status, progress, problem or member appeared. The requests the page made:

| Request | Status | Response body | Attempts |
|---|---|---|---|
| `GET /api/v1/auth/me` | 200 | signed-in outsider | 1 |
| `GET /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` | 4 |
| `GET /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` | 4 |

Console errors (8): `Failed to load resource: the server responded with a status of 404 (Not Found)`.

Direct API checks with C's session gave the same answers without any data: `GET /api/v1/groups/<groupId>` and `GET /api/v1/groups/<groupId>/plans` → 404 `Group not found`; `GET /api/v1/plans/<planId>` and `GET /api/v1/plans/<planId>/progress` → 404 `Plan not found`; `POST .../members`, `POST .../plans` and `DELETE .../members/<studentId>` → 404 `Group not found`.

This is not high priority because none of the group's data appeared. The slow reveal is a UX note: the page retries a 404 four times before it stops showing the skeleton.

## Step 13 — assigning problems on the plan page

Plan page as Issue9 Coach after the step 11 removal:
`http://localhost:5173/groups/630bdf69-d850-42dc-9717-c2321b261445/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76`

What the page showed in the Assign problems section:

- `Search problems` input (empty on load)
- Hint: `Search the Problem Hub catalogue by name, then select one or more problems.`
- `No problems match this search.`
- `Assign to` dropdown with one option: `Whole group (group task)` — before the removal in step 11 this dropdown also listed `Issue9 Student`
- `Assign problems` button, disabled because there are no problems to select

Requests made by the page:

| Request | Status | Response body |
|---|---|---|
| `GET /api/v1/problems?page=1&pageSize=12` | 200 | `{"data":[],"page":1,"pageSize":12,"total":0}` |
| `GET /api/v1/problems?page=1&pageSize=12&search=graph` (after typing `graph`) | 200 | `{"data":[],"page":1,"pageSize":12,"total":0}` |

The local `problems` table has 0 rows because the catalogue was not imported here, so the search returned nothing for both the empty search and `graph`. No problem rows, Select buttons or error banner appeared. No console errors and no failed requests on this page. Per the issue, the empty catalogue is not a bug at this stage.

## Curl commands used

Cookie values are removed. `cookies-coach.txt`, `cookies-student.txt`, and `cookies-outsider.txt` are local cookie jars. `@...json` files were local request-body files. Mutations carry `-H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json'`.

Setup — register A, B and C (local body files; credentials not included) and log in to create the three jars:

```bash
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/register -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @register-coach.json
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/register -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @register-student.json
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/register -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @register-outsider.json
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @login-coach.json -c cookies-coach.txt
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @login-student.json -c cookies-student.txt
curl -sS -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @login-outsider.json -c cookies-outsider.txt
```

Step 1 — done in the browser; the group list was checked with:

```bash
curl -sS -b cookies-coach.txt http://127.0.0.1:3000/api/v1/groups
```

Step 2 — browser plus these two curl checks (101-character name, 501-character description):

```bash
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups -b cookies-coach.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @bad-group-name.json
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups -b cookies-coach.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @bad-group-description.json
```

Step 3 — done in the browser, not curl.

Step 4 — done in the browser, not curl.

Step 5 — done in the browser; the three cases were also confirmed with curl:

```bash
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members -b cookies-coach.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @dup-coach.json
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members -b cookies-coach.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @unknown-member.json
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members -b cookies-coach.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @bad-email.json
```

`@dup-coach.json` is `{"email":"issue9.coach.20261218@trio.test"}` (a current member; the same 409 came back for B's email in the browser), `@unknown-member.json` is `{"email":"nobody.registered.20261218@trio.test"}`, and `@bad-email.json` is `{"email":"not-an-email"}`.

Step 6 — done in the browser, not curl.

Step 7 — done in the browser; the 151-character title was also confirmed with curl:

```bash
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans -b cookies-coach.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @bad-plan-title.json
```

Step 8 — done in the browser, not curl.

Step 9 — API checks with B's session (cookie jar `cookies-student.txt`):

```bash
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members -b cookies-student.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @b-add-member.json
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans -b cookies-student.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @b-create-plan.json
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/tasks -b cookies-student.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @b-assign-task.json
curl -sS -w '\nHTTP %{http_code}\n' -X DELETE http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members/a427d20f-5acf-4c7f-82c9-d437a20e0043 -b cookies-student.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json'
```

`@b-add-member.json` is `{"email":"issue9.outsider.20261218@trio.test"}`, `@b-create-plan.json` is `{"title":"B plan attempt"}`, and `@b-assign-task.json` is `{"assignedToUserId":null,"problemIds":["70c2482f-0beb-46a7-810e-5e5207c3ba76"]}` (a schema-valid body that the API refused with 403 before doing anything).

Step 10 — API checks with C's session (cookie jar `cookies-outsider.txt`):

```bash
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-outsider.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-outsider.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-outsider.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-outsider.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members -b cookies-outsider.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @c-add-member.json
curl -sS -w '\nHTTP %{http_code}\n' -X POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans -b cookies-outsider.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' --data-binary @c-create-plan.json
curl -sS -w '\nHTTP %{http_code}\n' -X DELETE http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members/a427d20f-5acf-4c7f-82c9-d437a20e0043 -b cookies-outsider.txt -H 'X-Requested-With: XMLHttpRequest' -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json'
```

`@c-add-member.json` is `{"email":"issue9.outsider.20261218@trio.test"}` and `@c-create-plan.json` is `{"title":"C plan attempt"}`.

Steps 11 and 12 — the removal and the reloads were done in the browser. After the removal, B's session was checked with:

```bash
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/groups
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-student.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress
```

The coach's view after the removal was checked with:

```bash
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-coach.txt http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-coach.txt http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress
```

Step 13 — done in the browser; the two catalogue requests were also checked with curl:

```bash
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-coach.txt 'http://127.0.0.1:3000/api/v1/problems?page=1&pageSize=12'
curl -sS -w '\nHTTP %{http_code}\n' -b cookies-coach.txt 'http://127.0.0.1:3000/api/v1/problems?page=1&pageSize=12&search=graph'
```

## Failing API calls

Every rejected call, with the URL, status and response body:

| Step and case | URL | Status | Response body |
|---|---|---|---|
| Step 2 — 101-character group name | `POST http://127.0.0.1:3000/api/v1/groups` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: name: Group name must be at most 100 characters"}}` |
| Step 2 — 501-character description | `POST http://127.0.0.1:3000/api/v1/groups` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: description: Description must be at most 500 characters"}}` |
| Step 5 — duplicate member | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 409 | `{"error":{"code":"CONFLICT","message":"That user is already a member of this group"}}` |
| Step 5 — unregistered email | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 404 | `{"error":{"code":"NOT_FOUND","message":"No registered user with that email"}}` |
| Step 5 — not an email | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: email: Enter a valid email address"}}` |
| Step 7 — 151-character plan title | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 400 | `{"error":{"code":"VALIDATION_ERROR","message":"Invalid request body: title: Plan title must be at most 150 characters"}}` |
| Step 9 — B reads plan progress | `GET http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress` | 403 | `{"error":{"code":"FORBIDDEN","message":"Only the group owner can view plan progress"}}` |
| Step 9 — B adds a member | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 403 | `{"error":{"code":"FORBIDDEN","message":"Only the group owner can do that"}}` |
| Step 9 — B creates a plan | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 403 | `{"error":{"code":"FORBIDDEN","message":"Only the group owner can do that"}}` |
| Step 9 — B assigns tasks | `POST http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/tasks` | 403 | `{"error":{"code":"FORBIDDEN","message":"Only the group owner can do that"}}` |
| Step 9 — B tries to remove themself | `DELETE http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members/a427d20f-5acf-4c7f-82c9-d437a20e0043` | 403 | `{"error":{"code":"FORBIDDEN","message":"Only the group owner can do that"}}` |
| Step 10 — C opens the group page | `http://localhost:5173/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` (4 attempts) | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C opens the plan page: group | `http://localhost:5173/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` (4 attempts) | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C opens the plan page: plans | `http://localhost:5173/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` (4 attempts) | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C reads the group | `GET http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C reads the group plans | `GET http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C reads the plan | `GET http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76` | 404 | `{"error":{"code":"NOT_FOUND","message":"Plan not found"}}` |
| Step 10 — C reads plan progress | `GET http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress` | 404 | `{"error":{"code":"NOT_FOUND","message":"Plan not found"}}` |
| Step 10 — C adds a member | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C creates a plan | `POST http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 10 — C deletes a member | `DELETE http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members/a427d20f-5acf-4c7f-82c9-d437a20e0043` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 11 — B's group page after removal | `http://localhost:5173/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` (4 attempts) | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 11 — B reads the group | `GET http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 11 — B reads the group plans | `GET http://127.0.0.1:3000/api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/plans` | 404 | `{"error":{"code":"NOT_FOUND","message":"Group not found"}}` |
| Step 11 — B reads the plan | `GET http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76` | 404 | `{"error":{"code":"NOT_FOUND","message":"Plan not found"}}` |
| Step 11 — B reads plan progress | `GET http://127.0.0.1:3000/api/v1/plans/70c2482f-0beb-46a7-810e-5e5207c3ba76/progress` | 404 | `{"error":{"code":"NOT_FOUND","message":"Plan not found"}}` |

The rejected POST bodies (steps 2, 5, 7) all came back as short JSON in the app's own `{ error: { code, message } }` shape. There were no 500s, no HTML error pages, no stack traces and no leaked user data. Step 11's own removal `DELETE /api/v1/groups/630bdf69-d850-42dc-9717-c2321b261445/members/a427d20f-5acf-4c7f-82c9-d437a20e0043` succeeded with 200 `{"data":{"removed":true}}`; every check in step 13 returned 200.

## Console errors

The only console lines recorded during the browser steps were the browser's own resource errors for requests that were expected to fail:

- Steps 2, 5, 7: one `Failed to load resource: the server responded with a status of 400 (Bad Request)` / `404 (Not Found)` / `409 (Conflict)` line per rejected request, matching the calls in the validation table; no other console errors for those attempts.
- Step 10 (C): on the group URL, four `Failed to load resource: the server responded with a status of 404 (Not Found)` errors; on the plan URL, eight (four for the group call and four for the plans call).
- Step 11: no console errors when the coach confirmed the removal. On B's group URL after removal, four 404 lines.
- Step 12: A saw no console errors on any reload; B's and C's error pages logged only the matching 404 lines.
- Step 13: no console errors.

No other console errors were noted on the pages I opened.

## High priority findings

None. C (not a member) and B (after removal) got only the not-found error pages, and none of the group name, description, member list, plan or progress appeared in the page or in the API responses. The API returned 404 for every group, plan and progress read as C, and 404 for every read as B after removal. Every owner-only mutation as B returned 403. No 500 or stack trace appeared anywhere.

## Other findings and observations

- **Over-limit and malformed input shows a generic banner in the UI.** For the 100/500/150-character limits and the not-an-email case, the API returns a clear message naming the field and limit, but the page shows only `Check the form and try again.` for every 400. On the duplicate-email case the page shows the API's 409 text.
- **Unregistered email reads as a permission error in the UI.** The API says `No registered user with that email` (404), but the page maps every 404 to `That item was not found, or you don't have access to it.`
- **`maxLength` hides the limit check during normal typing.** The group name (100), group description (500) and plan title (150) inputs stop at the limit, so typing or pasting more than the limit produces a valid, truncated group or plan instead of a validation message. In step 2 that created an extra 100-character group. Reaching the server's limit check needs a value set past the attribute.
- **Error pages take about 7 seconds to appear.** Both the outsider's and the removed student's group and plan URLs showed skeleton placeholders while the failing request was tried four times, then showed the not-found message. No data was shown during the wait.
- **Step 8 progress area with 0 tasks.** The plan page shows `No group tasks yet.` instead of a progress bar or percentage. With the local catalogue empty no problems could be assigned, so the populated progress display was not exercised in this check.
- **Step 13 empty catalogue.** The local `problems` table has 0 rows, so `No problems match this search.` is shown even with an empty search box. The requests returned 200 with empty data and no errors.
- **Test items left in place.** The extra 100-character group (`7585b1de-3f99-4574-986a-f33ed4c33c33`) and the extra plan `Issue 9 Training Plan` (no deadline) were left as they were. Nothing was deleted.

## Missing, wrong, or unclear in the steps

- Step 9 says "For each control B can see, say whether it works or errors." B also sees the shared `Create a group` form on `/groups`, which belongs to every signed-in user and is not a control over A's group; I listed it separately and did not submit it as B.
- Step 8 expects a progress indicator, but with no tasks assigned the page shows `No group tasks yet.` instead of a bar; I marked the step pass on the title, description, deadline and status and noted the empty progress state.
- The setup section says the API is at `http://localhost:3000`, but the server binds to `127.0.0.1`, so `http://127.0.0.1:3000` was the URL that worked.
- The form labels say `Description (optional)` and `Deadline (optional)`; the limits are not written in the helper text, only enforced by `maxLength` and by the API messages listed above.
- The setup steps mention `docker compose` for PostgreSQL; this check used the local PostgreSQL 18.7 cluster on `localhost:5433` instead.

## Screenshots by step

All files are in [docs/evidence/issue-9/](evidence/issue-9/).

| Step | File | What it shows |
|---|---|---|
| 1 | [step01-groups-list-after-create.jpeg](evidence/issue-9/step01-groups-list-after-create.jpeg) | Groups page after creating the group: `Issue 9 Coaching Group` card with COACH badge and `1 member · Weekend contest training` |
| 2 | [step02-empty-name.jpeg](evidence/issue-9/step02-empty-name.jpeg) | Inline `Group name is required` under an empty Group name |
| 2 | [step02-long-name.jpeg](evidence/issue-9/step02-long-name.jpeg) | Forced 101-character name: banner `Check the form and try again.` and the extra 100-character group in the list |
| 2 | [step02-long-description.jpeg](evidence/issue-9/step02-long-description.jpeg) | Forced 501-character description: banner `Check the form and try again.` |
| 3 | [step03-group-members.jpeg](evidence/issue-9/step03-group-members.jpeg) | Group page as coach, Members tab: COACH badge, `1 member`, Add member by email, member row with Owner badge |
| 3 | [step03-group-plans.jpeg](evidence/issue-9/step03-group-plans.jpeg) | Group page as coach, Plans tab: New plan form, `No plans yet` |
| 4 | [step04-member-added.jpeg](evidence/issue-9/step04-member-added.jpeg) | Members tab after adding B: `2 members`, Issue9 Student row with Remove |
| 5 | [step05-duplicate-email.jpeg](evidence/issue-9/step05-duplicate-email.jpeg) | Duplicate email banner `That user is already a member of this group`, list still at 2 |
| 5 | [step05-unregistered-email.jpeg](evidence/issue-9/step05-unregistered-email.jpeg) | Unregistered email banner `That item was not found, or you don't have access to it.`, list still at 2 |
| 5 | [step05-invalid-email.jpeg](evidence/issue-9/step05-invalid-email.jpeg) | `not-an-email` banner `Check the form and try again.`, list still at 2 |
| 6 | [step06-plans-list.jpeg](evidence/issue-9/step06-plans-list.jpeg) | Plans tab after creating the deadline plan: `Dec 30, 2026 · 0 tasks` with Open progress, plus the extra no-deadline plan |
| 7 | [step07-empty-title.jpeg](evidence/issue-9/step07-empty-title.jpeg) | Inline `Plan title is required` under an empty Plan title |
| 7 | [step07-long-title.jpeg](evidence/issue-9/step07-long-title.jpeg) | Forced 151-character title: banner `Check the form and try again.` |
| 8 | [step08-plan-page-coach.jpeg](evidence/issue-9/step08-plan-page-coach.jpeg) | Plan page as coach: title, `In progress`, deadline, `No group tasks yet.`, Assign problems section |
| 9 | [step09-student-groups.jpeg](evidence/issue-9/step09-student-groups.jpeg) | B's `/groups`: group card with STUDENT badge, Open group, and the shared Create a group form |
| 9 | [step09-student-members.jpeg](evidence/issue-9/step09-student-members.jpeg) | B's group page, Members tab: read-only notice, no rows, no forms |
| 9 | [step09-student-plans.jpeg](evidence/issue-9/step09-student-plans.jpeg) | B's group page, Plans tab: plan list with View tasks, no New plan form |
| 9 | [step09-student-plan.jpeg](evidence/issue-9/step09-student-plan.jpeg) | B's plan page: title, `In progress`, deadline, `Your tasks` / `No tasks are assigned to you yet.`, no progress bar |
| 10 | [step10-outsider-group.jpeg](evidence/issue-9/step10-outsider-group.jpeg) | C's group URL: `This group couldn't be loaded. It may not exist, or you may not have access.` + `Try again` |
| 10 | [step10-outsider-plan.jpeg](evidence/issue-9/step10-outsider-plan.jpeg) | C's plan URL: `Back to group`, `This plan couldn't be loaded. It may not exist, or you may not have access.` + `Try again` |
| 11 | [step11-remove-dialog.jpeg](evidence/issue-9/step11-remove-dialog.jpeg) | Remove member dialog: `Remove Issue9 Student from this group? Their submissions stay on their account.`, Cancel / Remove member |
| 11 | [step11-after-removal.jpeg](evidence/issue-9/step11-after-removal.jpeg) | Coach's Members tab after removal: `1 member`, only Issue9 Coach with Owner badge |
| 11 | [step11-student-groups-empty.jpeg](evidence/issue-9/step11-student-groups-empty.jpeg) | B's `/groups` after removal: `No groups yet` |
| 11 | [step11-student-group-error.jpeg](evidence/issue-9/step11-student-group-error.jpeg) | B's group URL after removal: `This group couldn't be loaded. It may not exist, or you may not have access.` + `Try again` |
| 12 | [step12-plan-reload.jpeg](evidence/issue-9/step12-plan-reload.jpeg) | Plan page after reload as coach: same text as before the reload |
| 13 | [step13-assign-search.jpeg](evidence/issue-9/step13-assign-search.jpeg) | Assign problems with `graph` typed: `No problems match this search.`, Assign to `Whole group (group task)`, disabled `Assign problems` |

## Evidence files

| File | Content |
|---|---|
| [api-curl-checks.txt](evidence/issue-9/api-curl-checks.txt) | B's, C's and A's API calls in steps 9–10 with statuses and bodies |
| [api-curl-validation.txt](evidence/issue-9/api-curl-validation.txt) | Step 2, 5, 7 validation calls and step 13 catalogue calls with statuses and bodies |
| [api-curl-after-removal.txt](evidence/issue-9/api-curl-after-removal.txt) | B's API calls after the step 11 removal |
| [step02-step05-step07-validation.txt](evidence/issue-9/step02-step05-step07-validation.txt) | UI messages and API bodies for the validation attempts |
| [step09-student-page-text.txt](evidence/issue-9/step09-student-page-text.txt) | Full text and control list of B's pages before removal |
| [step10-outsider-page.txt](evidence/issue-9/step10-outsider-page.txt) | Exact URLs, page text, requests and console errors for C |
| [step11-remove-and-after.txt](evidence/issue-9/step11-remove-and-after.txt) | Removal dialog, request, coach list and B's state afterwards |
| [step12-reload-results.txt](evidence/issue-9/step12-reload-results.txt) | Before/after reload text comparison for A, B and C |
| [step13-assign-problems-network.txt](evidence/issue-9/step13-assign-problems-network.txt) | Assign problems page text and the two catalogue requests |

## Services left running

| Service | Address |
|---|---|
| API (`tsx watch`) | `http://127.0.0.1:3000` |
| Vite client | `http://localhost:5173/` |
| PostgreSQL 18 cluster | `localhost:5433`, database `trio` |

No application code was changed for this check, and nothing was deleted. The dev servers on ports 3000, 5173 and 5433 were left running.
