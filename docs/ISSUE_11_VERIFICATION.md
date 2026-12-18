# Issue #11 — Codeforces handle verification

Issue: https://github.com/abdrahman-dev/trio-ultron/issues/11
Checked on 18 December 2026.

## Environment

- Local stack: API on `http://127.0.0.1:3001`, client on `http://localhost:5173`, PostgreSQL 18.4 on `127.0.0.1:5432`, database `trio`.
- Accounts: `issue12.unverified@example.test` (used for challenge/verify tests) and `issue12.verified@example.test` (already verified).

## Results

| Check | Status | What happened |
|---|---|---|
| Challenge creation | Pass | `POST /users/me/codeforces/challenge` returned **201** with contest `4`, index `A`, a problem URL and an `expiresAt` five minutes later. |
| Single pending challenge | Pass | Repeated `Start again` left exactly one pending row in `handle_verifications`; the previous challenge was deleted. |
| Verify without a matching compile error | Pass | `POST /users/me/codeforces/verify` returned **400** `{"error":{"code":"VERIFICATION_FAILED","message":"We couldn't verify your handle yet. Make sure you submitted a non-compiling solution to the challenge problem, then try again."}}`. |
| Verify with no challenge at all | Pass | After the pending challenge expired/was superseded, verify returned the same generic **400** `VERIFICATION_FAILED`. |
| Already verified account | Pass | Verify on the already verified account returns **409** `Your Codeforces handle is already verified.` |
| Challenge rate limit | Pass | Repeated challenges hit **429** with `Retry-After: 3590` and the documented rate-limit body. |
| Nonexistent Codeforces handle | Pass (finding) | The app returns **503** `Codeforces is unreachable right now. Try again in a moment.` Codeforces returns HTTP 400 with `handle: User with handle … not found`, but the shared client classifies any non-2xx response as unreachable before reading the body. |
| Full success path (compile-error submission) | Pending | Needs a real Codeforces account that can submit a deliberately non-compiling solution to **4A** inside the five-minute challenge window. |

## Raw responses

### Challenge

```
HTTP/1.1 201 Created
{"data":{"contestId":4,"index":"A","url":"https://codeforces.com/problemset/problem/4/A","expiresAt":"2026-12-18T21:09:47.948Z"}}
```

### Verify without compile error

```
HTTP/1.1 400 Bad Request
{"error":{"code":"VERIFICATION_FAILED","message":"We couldn't verify your handle yet. Make sure you submitted a non-compiling solution to the challenge problem, then try again."}}
```

### Challenge rate limit

```
HTTP/1.1 429 Too Many Requests
Retry-After: 3590
```

## Finding (left unfixed by request)

`server/src/integrations/codeforces/client.ts` treats every non-2xx HTTP response from Codeforces as `CFUnavailable` before parsing the JSON body. Codeforces returns **HTTP 400** for an unknown handle, so the UI shows "Codeforces is unreachable" instead of the generic verification-failure message. The owner asked to leave this as-is while frontend work is in progress.

## Next step to complete the success path

1. Create a challenge for a real handle (for example `AbdrahmanMussa`).
2. From that Codeforces account, submit a deliberately non-compiling solution to **4A**.
3. Click `Check now` within five minutes.
4. Expect the account to become verified, the handle locked, and further challenges/verifies to return **409**.
