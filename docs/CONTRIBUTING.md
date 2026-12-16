# Contributing to Trio

## About

Trio helps competitive-programming students and coaches at BATU turn real Codeforces data into structured practice, coaching, and balanced ICPC teams. See `PROJECT.md` for the full scope, roles, and demo scenario.

## Team roles

- One active developer.
- The other two members help with documentation, testing, design feedback, and issue triage.

## Hackathon rules

- All application code is written during the sprint, Dec 16 to 20, 2026; commit history is verified.
- No application code before the sprint and no secrets in the repository.
- Judges are neutral: keep the repository clean, documented, and demoable.

## How to contribute

1. Open an issue first using a template (bug report, feature request, or task).
2. Work on a short-lived branch named `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`, `refactor/<short-name>`, `test/<short-name>`, or `chore/<short-name>`.
3. Open a pull request using the pull request template.
4. Wait for review by the developer. The user merges pull requests; the agent never merges unless the user explicitly says so, and no application code is merged before the sprint.

## Commit messages

Use conventional commits with a short imperative subject:

`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`

Example: `fix: reject unverified handle in analytics-by-id`

## Rules

- One concern per pull request.
- No secrets or `.env` files in the repository.
- Follow the code standards in `AGENTS.md`.
- Authorization changes need a test.

## Reporting a security problem

Do not open a public issue for a security problem. Message the developer directly instead.

## Testing help

Teammates can test manually by following the demo scenario in `PROJECT.md` section 7 and reporting issues using the bug report template.
