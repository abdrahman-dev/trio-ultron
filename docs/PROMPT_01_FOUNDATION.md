# PROMPT 01: Project Foundation (Scaffold Only)

This is a prompt file for the coding agent. Give the agent this file as its task.

## 0. Start Gate (check first)

Application code must not exist before the sprint starts: **Dec 16, 2026 at 6:00 PM Cairo time (UTC+2).**

Before doing anything else, read the current date and time from the system clock. If it is earlier than that moment, **stop**, write nothing, and tell the user: "The sprint has not started yet. I will not create any application code before Dec 16, 2026, 6:00 PM Cairo time." Only continue if the gate has passed.

## 1. Goal

Create the project skeleton for **Trio** so the sprint can start building features immediately: the monorepo layout, a working Vite frontend shell, a working Express backend shell, Prisma initialized without models, Docker Compose with PostgreSQL, design tokens from the UI guide, environment handling, and scripts.

This task is **scaffold only**. Do not build any feature.

## 2. Read First (in this order)

1. `AGENTS.md`: your working rules. They apply to this task.
2. `docs/PROJECT.md`: scope.
3. `docs/TECH_STRUCTURE.md`: stack, repository layout (section 2), API conventions.
4. `docs/SECURITY.md`: read sections on infrastructure, API security, web application security, and supply chain. The scaffold must not violate any MUST requirement.
5. `docs/UI_UX_GUIDE.md` and `docs/UI_UX_ADDENDUM.md`: design tokens, typography, icons.
6. `docs/CODEFORCES_API_GUIDE.md`: skim only, no Codeforces code in this task.
7. `docs/ROADMAP.md`: Day 1 context.
8. `docs/WORK_LOG.md`: current state, and the rules for adding an entry.

If any of these files contradict each other, stop and ask the user one short question.

## 3. In Scope

### 3.1 Repository root
- `package.json` with npm workspaces for `server` and `client`, and root scripts: `dev:server`, `dev:client`, `typecheck`, `build`, `lint`.
- `.nvmrc` containing exactly `24` (the pinned Node major; do not resolve it yourself).
- `.gitignore` already exists at the repository root: it covers `node_modules`, build output, `.env` and every `.env.*` file except `.env.example`, logs, coverage, editor folders, OS files, and the local-only `HANDOFF_FOR_EXTERNAL_AI.md`. Keep it; extend it only if a required entry is missing.
- `.env.example` with every variable the scaffold reads, placeholders only, no real values. Include the variables listed in section 3.5.
- `.editorconfig`.
- `docker-compose.yml` (see section 3.6).
- Do not create `README.md`. It is written on Day 5.
- Keep the existing documentation files under `docs/`, the root `AGENTS.md`, and the `.github/` templates untouched. `assets/brand/` holds the brand files; do not move, edit, or delete any file there.

**Version pins (deliberate, not preferences):** Node is `24`, Prisma and `@prisma/client` are the latest stable `7.x` release pinned exactly, and PostgreSQL is major `18` — Prisma 7 supports Node 20.19, 22.12, and 24 and PostgreSQL up to 18, Prisma 8 is a release candidate, and Node 26 and PostgreSQL 19 are outside Prisma 7 support. For every other package (Vite, React, Tailwind, Express, TanStack Query, React Router) resolve the current stable version from official sources and pin it exactly.

### 3.2 Backend: `server/`
Follow the layout in `docs/TECH_STRUCTURE.md` section 2 exactly:

```
server/
├── package.json
├── tsconfig.json
├── prisma/schema.prisma
├── src/
│   ├── config/
│   ├── common/{middleware,errors,utils}/
│   ├── modules/{auth,users,analytics,problems,coaching,teams}/
│   ├── integrations/codeforces/
│   ├── database/
│   ├── app.ts
│   └── server.ts
└── tests/
```

Requirements:
- Node and Express with TypeScript, `strict` on. The server uses **ES modules**, mandated: `"type": "module"` in `server/package.json`, NodeNext module settings in `tsconfig.json`, and `tsx` as the dev runner. Do not use CommonJS anywhere.
- A dev runner with auto-reload (`tsx` or equivalent) and a production build script.
- `config/env.ts`: loads environment variables and validates them with **Zod**. The server refuses to start with a clear message if a required variable is missing or malformed. Never log values.
- `app.ts`: builds the Express app, sets `trust proxy` from `TRUST_PROXY_HOPS` (an integer, default `0` for local development, `1` behind Nginx in production), disables `x-powered-by`, applies `helmet` with defaults, parses JSON with a body size limit of 16 KB, mounts routes under `/api/v1`, and ends with a not-found handler and the global error handler.
- `common/errors`: a base `AppError` class with `statusCode`, `code`, and `message`, plus typed subclasses: `ValidationError` (400), `UnauthorizedError` (401), `ForbiddenError` (403), `NotFoundError` (404), `ConflictError` (409), `TooManyRequestsError` (429). The global error handler returns `{ error: { code, message } }` and never returns stack traces or internal details. Unknown errors become a generic 500 with a generic message and are logged server-side without secrets.
- `common/utils`: response helpers that produce `{ data }` and paginated `{ data, page, pageSize, total }`.
- `common/middleware`: an async handler wrapper and a request validation middleware that takes a Zod schema and rejects unknown fields (strict objects).
- A single route: `GET /api/v1/health` returning `{ data: { status: "ok" } }`. No database call.
- Each module folder contains empty placeholders only (`.gitkeep`). Do not create `routes.ts`, `controller.ts`, `service.ts`, or `schemas.ts` files yet.
- `integrations/codeforces/` and `database/` contain `.gitkeep` only.
- `database/` will hold the Prisma client later. Do not create it now.
- `server.ts`: starts the server on the configured port, binds to the configured host, and shuts down gracefully on `SIGTERM` and `SIGINT`.
- Test tooling: install and configure Vitest and Supertest (config only). **Write no tests.**

### 3.3 Prisma
- Install `prisma` and `@prisma/client` pinned to the latest stable **7.x** release, as one exact version in `package.json` (`npm install prisma@7 @prisma/client@7` with `save-exact` enabled). Do not install `8.x` or any release candidate. Initialize Prisma for PostgreSQL.
- `prisma/schema.prisma` contains only the `generator` and `datasource` blocks. **No models.** The schema is the next task.
- The database URL comes from the environment variable only.

### 3.4 Frontend: `client/`
Follow the layout in `docs/TECH_STRUCTURE.md` section 2:

```
client/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── app/
    ├── components/{ui,layout,charts}/
    ├── features/{auth,analytics,problems,coaching,teams}/
    ├── hooks/
    ├── lib/
    ├── services/
    ├── styles/
    └── types/
```

Requirements:
- Vite, React, and **TypeScript with TSX only**. No plain JavaScript files anywhere. `strict` on.
- Tailwind CSS **v4**, CSS-first: install the official `@tailwindcss/vite` plugin and add it to `vite.config.ts`, put `@import "tailwindcss";` in `styles/globals.css`, and map the design tokens with an `@theme` block in the same CSS layer. Do not create `tailwind.config.js` and do not use the v3 PostCSS setup.
- React Router and TanStack Query installed and wired: `QueryClientProvider` and the router in `app/`.
- Fonts: install **self-hosted** font packages (`@fontsource` packages for Manrope, Inter, and JetBrains Mono, only the weights listed in `docs/UI_UX_GUIDE.md` section 4.1). Do not load fonts from a third-party CDN, and add no external scripts or stylesheets to `index.html`.
- `lucide-react` installed with an **exact pinned version** (no caret) and a note that icons use `strokeWidth` 1.65.
- `styles/tokens.css`: all color, surface, spacing, and radius tokens from `docs/UI_UX_GUIDE.md` section 2.4 and section 3 (light theme as the default on `:root`, dark theme under `[data-theme="dark"]`), using the canonical names from section 2.4 (`--brand`, `--surface`, `--raised`, `--ink`, `--muted`, `--edge`, and so on), plus `--info` and `--warning`, plus `--space-*` and `--radius-*` (radius `8px` as the base). Map these tokens into Tailwind's `@theme` block so classes use them. Include the global `:focus-visible` rule from the guide with the `2px` offset.
- `styles/globals.css`: Tailwind entry, font-face imports, base body styles (background from `--surface`, text from `--ink`, Inter as the body font, antialiased).
- `app/`: `App.tsx`, router setup, and a basic layout shell with a header placeholder, main area, and footer placeholder. Use the tokens. Include a skip-to-content link.
- Placeholder routes (each is a component with a heading only): `/` (Landing), `/login`, `/register`, `/dashboard`, and a not-found route. No forms, no logic.
- `services/api.ts`: a small typed fetch wrapper that targets `/api/v1`, sends credentials, sets the header `X-Requested-With: XMLHttpRequest` on every mutating request, expects the `{ data }` and `{ error }` response shapes, and throws a typed error. Do not call any endpoint yet.
- Vite dev server proxies `/api` to the backend, so the browser sees a single origin.
- Never read secrets in client code. Only variables prefixed `VITE_` that are safe to publish may be used, and none are needed yet.
- Add `public/` with no files other than what Vite needs. `assets/brand/` holds the brand files; do not move, edit, or delete any file there.

### 3.5 Environment variables (`.env.example`)
Placeholders only. At minimum:
- `NODE_ENV`, `HOST`, `PORT`
- `DATABASE_URL`
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (used by Docker Compose)
- `FRONTEND_ORIGIN` (the single exact origin allowed by CORS, used later)
- No session secret is used: sessions are opaque random tokens stored only hashed in the database. Do not add a session secret or any `SESSION_SECRET` variable.
- `CF_API_BASE_URL` (default `https://codeforces.com/api`)
- `CHALLENGE_CONTEST_ID`, `CHALLENGE_INDEX` (the fixed verification problem; empty placeholders until the Day 1 probe)
- `SYNC_COOLDOWN_SECONDS` (default `120`)
- `TRUST_PROXY_HOPS` (integer; `0` for local development, `1` behind Nginx in production)
Document each variable with a one-line comment in `.env.example`.

### 3.6 Docker Compose
- `docker-compose.yml` with one service now: **PostgreSQL major `18`** (`postgres:18`, pinned by major, not `latest`), a named volume, credentials from environment variables, a healthcheck, and **no published ports** to the host by default. For local development, provide an optional override file `docker-compose.dev.yml` that publishes the database port bound to `127.0.0.1` only.
- Do not add Dockerfiles for the app yet. They are written in the deployment task.

### 3.7 Quality of the scaffold
- ESLint and Prettier configured for both packages, with the root `lint` script working. Use the current officially recommended flat config approach. Keep rules sensible and minimal.
- `tsconfig` paths and project references kept simple. No path alias magic that complicates builds.
- Pin dependency versions exactly (`save-exact`) via `.npmrc` (`save-exact=true`). Do not add dependencies that are not needed by this task.
- No unused dependencies, no commented-out code, no example or demo code.

## 4. Out of Scope (do not do)

- Prisma models, migrations, or the database client.
- Authentication, sessions, users, or any route other than `/api/v1/health`.
- Codeforces code.
- Real pages, forms, charts, the landing page, or logo integration.
- Application Dockerfiles, Nginx config, CI workflows, or deployment steps.
- Tests (tooling only).
- README.
- Any AI feature.

## 5. Verification (the only checks you may run)

After the scaffold is created, run only these, once each, and report the results:
1. `npm install` at the root.
2. `npm run typecheck`.
3. `npm run build`.
4. `npm run lint`.

Do not start servers, do not call endpoints, do not write or run extra scripts or tests.

## 6. Rules

- Follow `AGENTS.md`. Complete files only, TypeScript and TSX only, concise English comments only where needed.
- Do not run any git command. Do not commit. The user will ask for a commit when they want one.
- No secrets anywhere. Placeholders only.
- If an official-documentation fact is needed (the stable version of a package not pinned in section 3.1, or setup steps), use the Firecrawl MCP on the official site and say which URL you used. Do not guess versions. Node, Prisma, and PostgreSQL are already pinned: do not raise them.
- If something is ambiguous or a requirement conflicts with a document, ask one short question.

## 7. Work Log

When finished, add one entry to `docs/WORK_LOG.md` following the Work Log rules in `AGENTS.md`, and rewrite the Current State section (sprint phase Day 1, what works now, what is next, how to run locally). Do not write secrets.

## 8. Report (final message)

Report only:
- The exact stack versions installed (Node, Express, TypeScript, Prisma, Vite, React, Tailwind, React Router, TanStack Query, PostgreSQL major version, lucide-react), each with its source URL.
- The file tree you created (directories and top-level files only).
- The results of the four verification commands.
- Confirm in one line that the server uses ES modules (mandated above) and why.
- Any deviation from this prompt or from the documents, and any contradiction you noticed. Do not fix contradictions.
- The next recommended task (expected: Prisma schema and first migration).
