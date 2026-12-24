# Setup: guide and prompts for Claude Code

Goal: a repository, Vue app, API, database, CI and public URL. No payroll features yet.

## Before you start
Install Git, Node 24, pnpm, Docker Desktop and Claude Code. Create a GitHub account.

Check them in the terminal:

```bash
git --version
node --version
pnpm --version
docker --version
claude --version
```

Send one prompt at a time. Review the result and commit before moving to the next prompt. Never put a password or key in the chat.

## Prompt 1: Review the plan

```text
Read CLAUDE.md, REQUIREMENTS.md, docs/design.md and
apps/web/src/styles/tokens.css.
The requirements and design are approved. We are starting setup.

Don't write code yet. Give me:
1. Any contradiction that would block setup
2. The folder structure for apps/web, apps/api and packages/core
3. Every dependency you want to add, with one reason each
4. A plan in small commits

Wait for my approval. Explain in simple Khmer.
```

Check: is any dependency unnecessary? Can you explain why each one is there?

## Prompt 2: Create the repository

```text
Approved. Create the pnpm workspace with apps/web, apps/api and
packages/core. Use strict TypeScript, ESLint, Prettier and Vitest.

- apps/web: Vue 3, Vite, Vue Router, Pinia, Element Plus, Tailwind CSS.
  Move docs/tokens.css to src/styles/tokens.css and connect it to
  Tailwind and Element Plus. Show one empty Batches page.
- apps/api: Fastify with GET /api/health. In production it also
  serves the built Vue files.
- packages/core: one small money function with tests. Make linting fail
  if this package imports Vue, React, Angular or browser APIs.
- Add .gitignore and .env.example. Never commit .env.

Run type check, lint, tests and build. Show me the real results.
```

Check: open the app in the browser and try `/api/health`.

## Prompt 3: Database

```text
Add PostgreSQL for local development with Docker Compose.
Create the first migration from docs/design.md section 3, including
every database rule. Use a separate migration user and app user.
The app user may only read and insert into audit_log.

Write tests against a real PostgreSQL database that prove:
- the app user cannot update or delete an audit entry
- decided_by cannot equal created_by
- an idempotency key cannot be used twice

Show that each test fails when its rule is removed, then restore the rule.
```

Check: read the whole migration file. Interviewers may ask about this part.

## Prompt 4: CI

```text
Add a GitHub Actions workflow that runs type check, lint, tests with
PostgreSQL, and build on every pull request.
Explain each job to me in simple Khmer.
```

Create the GitHub repository and push to it yourself. Then open a test pull request that contains an error, to confirm that CI really blocks it.

## Prompt 5: First deployment

```text
Look up current hosting options that can run this Node app and its
background worker with PostgreSQL. Compare three options by current
price, free limits, sleep behavior and setup effort. Give links.
Recommend one, then wait for my choice.

After I choose, prepare the deployment files and give me step-by-step
instructions. I will create the account and enter all secrets myself.
```

## Setup is done when
- [ ] Someone else can run the app using only the README
- [ ] CI passes, and blocks a pull request that contains an error
- [ ] All three database tests pass
- [ ] The public URL opens over HTTPS and `/api/health` works
- [ ] There are no secrets in Git
- [ ] You can explain the roles of web, api and core in one minute
