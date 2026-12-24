# Payroll Transfer Approval Portal: Plan and Requirements

Status: Approved 23 Dec 2026
Owner: (your name)
Time available: 8 hours a day, Monday to Friday
Target: version 1 public demo ready by 13 Jan 2027

> Demo project for a fictional bank. All people, accounts and payments are fake.

## 1. Planning

### Problem
A company pays its staff by sending a salary file to its bank. Mistakes are costly: a wrong account, a wrong total, or one person approving their own transfer. This portal lets staff check, approve and trace a salary batch safely.

### Goals for version 1
- Catch file errors before a batch can be approved.
- Require two different people for every batch.
- Never pay the same batch item twice.
- Make every action traceable.
- Keep business rules independent of the frontend framework, so other frontends can reuse them.

### Left for version 2
- FR-13 Download a validation error report
- FR-14 Notify checkers about waiting batches
- FR-15 Different approval limits by amount

### Where this fits in the portfolio

| Project | Framework | Dates |
|---|---|---|
| 1. Payroll approval portal (this project) | Vue 3 | 23 Dec-13 Jan |
| 2. Transaction monitoring dashboard | React and Next.js | 14-25 Jan |
| 3. Loan application form | Angular | 26 Jan-4 Feb |
| Portfolio page linking everything | - | 5 Feb |

Projects 2 and 3 get their own requirements documents. Finish this one first.

### Out of scope
- Real bank connections or real payments
- Self sign-up and password reset
- Currency exchange (each batch uses one currency)

### Schedule

| Dates | SDLC stage | Work |
|---|---|---|
| 23-24 Dec | Requirements | Review and approve this document |
| 25-28 Dec | Design | Screens, data model, API, security risks |
| 29 Dec | Setup | Project, CI and first deployment |
| 30-31 Dec | Development and testing | Sign-in, roles, upload, validation |
| 4-5 Jan | Development and testing | Control total, submit, approve, reject, audit log |
| 6-7 Jan | Development and testing | Simulated payments, unknown results, safe retries |
| 8-11 Jan | Development and testing | Khmer and English, filters, accessibility |
| 12-13 Jan | Deployment | Final tests, demo, README, HRMS case study |
| From 14 Jan | Maintenance | Fix issues; start applying for jobs |

Weekends and 1 January are left free as a buffer. Tests are written with each feature, not left to the end.

### If you fall behind
Cut in this order:
1. Visual polish
2. Cancel draft batch
3. Batch filters (FR-12)
4. Virtual scrolling (use simple pagination)

Never cut the approval rules, duplicate-payment protection, server permission checks, audit log or their tests.

## 2. Users

| Role | Can do | Cannot do |
|---|---|---|
| Maker | Upload, submit and cancel own draft batches; check unknown payments; retry failed payments | Approve or reject any batch |
| Checker | View submitted batches; approve or reject | Create batches; decide on a batch they created |
| Auditor | View batches and the audit log | Change anything |

Each user belongs to one company and sees only that company's data.

## 3. Functional requirements (version 1)

- **FR-1 Sign in:** Seeded demo users can sign in and out. The server ends a session after 10 minutes without activity.
- **FR-2 Upload:** A maker uploads a CSV with employee ID, name, account number and amount, and chooses USD or KHR.
- **FR-3 Validate:** The app reports errors by row: missing values, invalid account format, zero or negative amounts, duplicate employees, and too many decimals. The maker fixes the file and uploads it again.
- **FR-4 Control total:** The maker enters the expected total. The batch cannot be submitted if it differs from the calculated total.
- **FR-5 Submit:** Submitting locks the batch against editing.
- **FR-6 Decide:** A checker approves or rejects. Rejection requires a reason.
- **FR-7 Process:** Approval starts simulated payments. Each item shows its own status.
- **FR-8 Unknown results:** A timed-out payment shows "Unknown", never "Paid" or "Failed", until its real status is checked.
- **FR-9 Retry:** A maker can retry failed items only. Unknown items must be checked first.
- **FR-10 Audit log:** Record who, what, when, and the before and after status. No screen or API can edit or delete entries.
- **FR-11 Languages:** The interface is available in Khmer and English.
- **FR-12 Filters:** Filter batches by status, date and currency.

### Batch statuses

| From | Action | To |
|---|---|---|
| Draft | Maker submits | Submitted |
| Draft | Maker cancels | Cancelled |
| Submitted | Checker approves | Processing |
| Submitted | Checker rejects | Rejected |
| Processing | All items paid | Completed |
| Processing | No items pending; some failed or unknown | Needs attention |
| Needs attention | Maker retries failed items | Processing |
| Needs attention | Unknown items are checked and all items are now paid | Completed |

Any other change is refused by the server. A rejected batch stays closed; the maker uploads a new one. Every screen that shows payments says clearly that they are simulated.

## 4. Non-functional requirements

- **Money:** Store integers with a currency code. USD is stored in cents. KHR is stored in whole riel for this project. Never use floating-point arithmetic.
- **Duplicate prevention:** Every payment item has one idempotency key, reused on every retry and protected by a unique database constraint.
- **Concurrency:** If two checkers act at once, only the first decision succeeds. The other sees a clear message.
- **Security:** Check role and company on the server for every request. Use secure, HTTP-only cookies, CSRF protection, a content security policy and upload size limits. Never log full account numbers.
- **Privacy:** Mask account numbers, showing only the last 4 digits.
- **Accessibility:** Target WCAG 2.2 AA. Every flow works with only a keyboard.
- **Performance:** Validate a 5,000-row file and show results within 3 seconds in the demo environment, once the server is awake.

## 5. Acceptance tests (version 1)

| ID | Test | Covers |
|---|---|---|
| AT-1 | A maker calling the approve API directly is refused | FR-6 |
| AT-2 | A user holding both roles cannot approve a batch they created | FR-6 |
| AT-3 | Sending the same payment request twice creates one payment | FR-9 |
| AT-4 | Two approvals at the same moment produce one decision | FR-6 |
| AT-5 | A mismatched control total blocks submission | FR-4 |
| AT-6 | A timed-out payment shows "Unknown" and cannot be retried until checked | FR-8, FR-9 |
| AT-7 | A user cannot open another company's batch by changing the URL | Security |
| AT-8 | Every status change creates one audit entry | FR-10 |
| AT-9 | An auditor's attempts to change data are refused | Roles |
| AT-10 | The upload-to-approval flow can be completed by keyboard | Accessibility |

## 6. Technology

| Part | Choice | Reason |
|---|---|---|
| Frontend | Vue 3, TypeScript, Vite, Vue Router, Pinia | Your strongest framework, so it gets the full build |
| Shared core | Plain TypeScript and Zod in `packages/core` | Money, validation and status rules work with any frontend |
| Interface | Element Plus, Tailwind CSS | Saves time on tables and forms |
| Data and language | Axios, Zod, i18next | Not tied to one framework |
| Tests | Vitest, Vue Test Utils, Playwright | Covers rules, components and full user flows |
| Backend | Small Fastify API with PostgreSQL | Rules must be enforced on a server, not only in Vue |
| Tooling | pnpm, Node 24, GitHub Actions | One repository for web, API and shared code, checked on every change |

## 7. Approve before design

- [x] The version 1 scope is right
- [x] The roles and approval rules are right
- [x] The schedule fits your holidays and other work
