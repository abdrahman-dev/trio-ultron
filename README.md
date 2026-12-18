# Trio

**Three strengths. One team.**

Trio is an ICPC training platform for BATU students. It turns public Codeforces submissions into focused practice, coaching progress, and balanced three-person teams.

- Website: https://trio-ultron.vercel.app/
- Repository: https://github.com/abdrahman-dev/trio-ultron

## Features

- **Codeforces analytics** after proving handle ownership with a one-time compile-error challenge: rating, solved counts, verdicts, per-topic stats, and weak/strong tags.
- **Problem Hub**: the imported Codeforces catalogue with search, tag and rating filters, and rule-based recommendations from weak topics.
- **Coaching workspace**: groups, training plans, assigned tasks, and progress computed from synced submissions.
- **Team Builder**: opted-in students scored on topic coverage, overlap, and rating spread, with a readable reason.
- **Student profile**: display name, read-only email and join date, Codeforces identity, team-search preference, and password access.
- **Landing page** with live interactive demos (3D topic graph, Codeforces profile, team formation).

## Stack

- **Frontend:** React 19, TypeScript, Vite, TanStack Query, React Router, Tailwind CSS 4, lucide-react.
- **Backend:** Node.js 24, Express 5, TypeScript (ESM), Prisma 7, PostgreSQL 18, Zod, Argon2id.
- **Deployment:** Docker Compose, Nginx, GitHub Actions, GHCR images.

## Repository layout

```text
client/    React + Vite application (pages, features, styles, public assets)
server/    Express API (modules, integrations, Prisma schema and migrations, tests)
docs/      Project, technical, security, UI/UX and verification documents
assets/    Brand SVGs and designer source files
```

## Quick start

Requirements: Node 24, npm, and PostgreSQL 18 (local or Docker).

```bash
cp .env.example .env        # fill local values
npm install
npm exec --workspace server -- prisma migrate deploy
npm run dev:server         # API on http://127.0.0.1:3000
npm run dev:client         # client on http://localhost:5173
```

The client dev server proxies `/api` to the backend, so frontend and API share one origin.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:server` | Start the API in watch mode |
| `npm run dev:client` | Start the Vite client |
| `npm run build` | Type-check and build both workspaces |
| `npm run typecheck` | TypeScript checks without emitting |
| `npm run lint` | ESLint across the repository |
| `npm run test --workspace server` | Vitest + Supertest server suite |

## Deployment

Production runs with Docker Compose on a single VPS:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

GitHub Actions runs the checks, builds both images, and publishes `ghcr.io/abdrahman-dev/trio-server` and `ghcr.io/abdrahman-dev/trio-client` on `main`. Nginx serves the built client, proxies `/api/` to Express, redirects HTTP to HTTPS, and sets HSTS and the other security headers. PostgreSQL and Express are never published to the host.

## Security

- Argon2id password hashing, opaque server-side sessions in an `HttpOnly; Secure; SameSite=Strict` cookie.
- CSRF protection through an exact-origin check and the required `X-Requested-With` header on mutations.
- Zod validation on every input, authorization and ownership checks on every protected resource, rate limits on auth and Codeforces endpoints.
- Codeforces requests are paced to one per two seconds and stay inside `server/src/integrations/codeforces`.
- Details: `docs/SECURITY.md`.

## Team

Built by the Trio team at BATU for the Judge Hackathon 2026. The product contains no AI or LLM features; the Landing's "3D" visuals are deterministic SVG and canvas graphics.
