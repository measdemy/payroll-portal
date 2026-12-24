# Payroll Transfer Approval Portal

Portfolio demo for a fictional bank. Read `REQUIREMENTS.md` before planning any work. Use fake data only.

I work on this 8 hours a day. Build version 1 only. If a request goes beyond it, say so before starting.

## Language
- Talk to me in simple Khmer: questions, plans, summaries and explanations. Keep technical terms in English.
- Write code, comments, commit messages, the README and project docs in English.
- `REQUIREMENTS.md` is the source of truth.
- When a design or decision document is ready, give me a short Khmer summary before asking for approval.

## Design source
- Figma: https://www.figma.com/design/Kasn84UGMAXBduBBR8WVeq
- Use the tokens in `docs/tokens.css` (later `apps/web/src/styles/tokens.css`). Never hardcode a color in a component.
- If Figma and `docs/design.md` disagree, ask me.

## Stack
- **Frontend (`apps/web`):** Vue 3, strict TypeScript, Vite, Vue Router, Pinia, Element Plus, Tailwind CSS, Axios, Zod, i18next
- **Shared core (`packages/core`):** plain TypeScript and Zod for money, validation, status rules and API types
- **Backend (`apps/api`):** Fastify, strict TypeScript, Zod, PostgreSQL
- **Tests:** Vitest, Vue Test Utils, Playwright
- **Tooling:** pnpm workspaces, Node 24, ESLint, Prettier, GitLab CI

Ask before adding any other dependency, and explain why it is needed.

## How we work
Follow these stages in order. Finish requirements and design, with my approval, before writing features.

1. **Requirements:** Ask about gaps in `REQUIREMENTS.md`. Do not write code.
2. **Design:** Write `docs/design.md` covering screens, data model, API, status changes and security risks. After I approve it, set up the project and make a first deployment.
3. **Development and testing:** Build one requirement at a time. Show a short plan and wait for approval first. Write tests with each feature and link them to the acceptance test IDs.
4. **Deployment:** Publish the final demo with seeded users.
5. **Maintenance:** Update the README and list known issues.

For each feature:
- Use one branch and keep the change small enough to review.
- Run type checks, linting and tests before saying it is done.
- Summarize what changed, the trade-offs, and what I should review closely.
- Record major decisions in `docs/decisions/`. Give me the options; I write the reasoning.

## Rules that must never be broken
- A user can never approve or reject a batch they created.
- A payment retry reuses the same idempotency key and never pays twice.
- A timeout means "Unknown". Never show it as paid or failed.
- Store money as integers with a currency code: USD in cents, KHR in whole riel. No floating-point arithmetic.
- Check role and company in the API for every request. Hiding a button or guarding a Vue route is not security.
- Save each status change and its audit entry in the same database transaction.
- Audit entries can only be added, never edited or deleted.
- Mask account numbers in the UI and never write full ones to logs.
- Never commit secrets.

## Framework independence
- `packages/core` must never import Vue, React, Angular or browser APIs.
- Both the API and the frontends use `packages/core`. Do not copy its rules into components.
- Playwright tests find elements by role and label, never by framework-specific selectors.

## Vue standards
- Use the Composition API with `<script setup lang="ts">`.
- Use Pinia only for state shared between screens. Keep other state local.
- Put reusable logic in composables and business rules in `packages/core`.
- Never use `v-html` with uploaded or user-entered data.
- Lazy-load routes.

## Code standards
- No `any`. Validate all external input with Zod.
- Handle loading, empty, error and unknown states on every screen.
- Use semantic HTML, visible focus and full keyboard support. Check Element Plus components too.
- Keep interface text in translation files for English and Khmer.

## Tests
- Test behavior, not implementation details.
- Never weaken or delete a failing test to make it pass. Explain the failure instead.
- For each critical rule, show that its test fails when the rule is removed.
