# Payroll Transfer Approval Portal

A portfolio demo for a fictional bank. Staff upload a salary file, and a different person approves it.
All people, accounts and payments are fake. Never enter real data.

**Status:** project setup. The app shows an empty Batches page. Payroll features are not built yet.

## Run it locally

You need Node 24 and Git.

```bash
corepack enable pnpm
pnpm install
cp .env.example .env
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
| `pnpm test` | Run all tests |
| `pnpm build` | Build every package to JavaScript |
| `pnpm start` | Run the production build on port 3000; needs `pnpm build` first |

`pnpm start` does not read `.env`. Set `HOST`, `PORT` and `LOG_LEVEL` in the environment. Use `HOST=0.0.0.0` inside a container.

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
