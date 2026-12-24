# Payroll Transfer Approval Portal

A portfolio demo for a fictional bank. Staff upload a salary file, and a different person approves it.
All people, accounts and payments are fake. Never enter real data.

**Status:** project setup. The app shows an empty Batches page. Payroll features are not built yet.

## Run it locally

You need Node 24, Git and Docker.

```bash
corepack enable pnpm
pnpm install
pnpm env:create   # makes .env with random passwords
pnpm db:up        # starts PostgreSQL in Docker
pnpm db:migrate   # creates the tables
pnpm dev
```

Open <http://localhost:5173>. The API runs on <http://127.0.0.1:3000/api/health>, and Vite forwards `/api` to it.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Run the web app and API, and reload on changes |
| `pnpm typecheck` | Check all types |
| `pnpm lint` | Check code rules and formatting |
| `pnpm format` | Fix formatting |
| `pnpm test` | Run all tests; needs `pnpm db:up` first |
| `pnpm build` | Build every package to JavaScript |
| `pnpm db:up` / `pnpm db:down` | Start or stop PostgreSQL; stopping keeps the data |
| `pnpm db:migrate` | Apply new migrations |
| `docker compose down --volumes` | Delete the local database, to start again from empty |
| `pnpm start` | Run the production build on port 3000; needs `pnpm build` first |

`pnpm start` does not read `.env`. Set `HOST`, `PORT` and `LOG_LEVEL` in the environment. Use `HOST=0.0.0.0` inside a container.

## Database users

| User | Used by | Rights |
|---|---|---|
| `payroll_migrator` | `pnpm db:migrate` | Owns every table |
| `payroll_app` | The API | Owns nothing; can only read and add audit entries |

The API refuses to start as `payroll_migrator`.

Tests use a separate database, `payroll_test`, which is emptied on every run.

## Continuous integration

GitHub Actions runs the type check, lint, tests and build on every pull request and on `main`.
The tests use a new PostgreSQL database with random passwords, so CI needs no secrets.
See [`ci.yml`](.github/workflows/ci.yml).

## Structure

| Folder | Role |
|---|---|
| `apps/web` | What the user sees. It never decides permissions. |
| `apps/api` | Checks every request and changes data. In production it also serves the web app. |
| `packages/core` | Money, validation, status rules and API types. It cannot import a framework or browser API. |

In development, Node and Vite read the TypeScript source directly. In production, everything runs as built JavaScript.

## Documents

- [Requirements](REQUIREMENTS.md)
- [Design](docs/design.md)
- [Workflow](docs/WORKFLOW.md)
