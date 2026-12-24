# Design: Payroll Transfer Approval Portal

Status: Approved 23 Dec 2026. Changes approved 24 Dec 2026: `mock_bank.attempts`, `audit_log.batch_id` and batch history.
Figma: https://www.figma.com/design/Kasn84UGMAXBduBBR8WVeq
Based on: `REQUIREMENTS.md`, approved 23 Dec 2026

## 1. Architecture

```mermaid
flowchart LR
  Web[Vue app] --> API[Fastify API]
  API --> DB[(PostgreSQL)]
  Worker[Payment worker] --> DB
  Worker --> Bank[Simulated bank]
  Core[packages/core] -.-> Web
  Core -.-> API
```

- **`apps/web`:** what the user sees. It may hide actions, but it never decides permissions.
- **`apps/api`:** checks identity, company, role and status, then changes data. The payment worker runs in the same process.
- **`packages/core`:** money, CSV row validation, status rules and API types.
- **Simulated bank:** a module with its own database tables. The rest of the app can only pay through its interface.

In production, Fastify also serves the built Vue files. One origin means simpler cookies, no CORS and one deployment.

## 2. Screens

| Screen | Path | Who | Main content |
|---|---|---|---|
| Sign in | `/sign-in` | Everyone | Demo accounts shown on the page, language switch, "fake data only" notice |
| Batches | `/batches` | All roles | Table, filters, page controls; "New batch" for makers |
| New batch | `/batches/new` | Maker | Currency, reference, file upload, errors by row |
| Batch detail | `/batches/:id` | All roles | Summary, items, status, read-only history, and only the actions allowed now |
| Audit log | `/audit` | Auditor | Batch and entry type filters; time, person, action, before and after status |

### Batch detail by status

| Status | What the user sees |
|---|---|
| Draft | Expected-total field, Submit and Cancel (creator only) |
| Submitted | Approve and Reject (a checker who is not the creator) |
| Processing | Progress by item; refreshes every 2 seconds |
| Needs attention | Failed and unknown counts, Check unknown, Retry failed (creator only) |
| Completed, Rejected, Cancelled | Read-only result |

Rules for every screen:
- Show loading, empty, error and unknown states.
- Never use color alone for status. Add text and an icon.
- Move focus to the error summary when an action fails.
- Approve asks for confirmation and shows the total, currency and number of people.

### Visual design
The Figma file is the source for layout, components and color. `apps/web/src/styles/tokens.css` holds the same values for code.

- Font: Kantumruy Pro, for both Khmer and English.
- Main color: `#316064`. White text on it has 7.03:1 contrast.
- `#4B908E` is for control borders only. White text on it reaches 3.7:1, below the 4.5:1 needed.
- Yellow, red and blue are kept for status, so problems stand out from the teal interface.

### Who can see which batches
- Makers see batches they created.
- Checkers see their company's batches from Submitted onward, not drafts or cancelled drafts.
- Auditors see all of their company's batches.
- A user with two roles gets the combined view, but can never decide on their own batch.

## 3. Data model

| Table | Main columns |
|---|---|
| `companies` | id, name |
| `users` | id, company_id, email (unique), name, password_hash |
| `user_roles` | user_id, role |
| `sessions` | token_hash, user_id, csrf_token, last_active_at |
| `batches` | id, company_id, created_by, reference, currency, status, calculated_total, expected_total, item_count, decided_by, decided_at, rejection_reason, created_at |
| `batch_items` | id, batch_id, row_number, employee_id, employee_name, account_number, amount, status, idempotency_key, updated_at |
| `audit_log` | id, company_id, actor_id (empty means system), action, entity_type, entity_id, batch_id, from_status, to_status, details, created_at |
| `mock_bank.payments` | idempotency_key (unique), amount, currency, result (paid or failed), created_at |
| `mock_bank.attempts` | id, idempotency_key, call_type (pay or lookup), outcome, created_at |

`mock_bank.payments` holds only requests the bank received. A lookup that finds no payment means the bank never received it. `mock_bank.attempts` records every simulated call, including ones the bank never received. The simulation uses it to tell a first attempt from a retry. The rest of the app never reads it.

`audit_log.batch_id` is set on both batch and payment item entries, so one filter finds every entry for a batch.

Database rules, as a second line of defense:
- `batch_items.idempotency_key` is unique.
- One employee appears once per batch: unique (`batch_id`, `employee_id`).
- `amount > 0`.
- `decided_by` can never equal `created_by`.
- The app's database user owns no table. It can only read and insert into `audit_log`.
- The app cannot set an audit entry's `id` or `created_at`.
- Every new batch starts as a draft: the app cannot set `status`, `expected_total`, the decision columns or `created_at` when it inserts a batch.
- Every new item starts as pending: the app cannot set `status`, `idempotency_key` or `updated_at` when it inserts an item.
- A batch's creator, company, currency and calculated total can never change. Nor can an item's amount, account number or idempotency key.
- Items can be added only while their batch is a draft. A trigger locks the batch row, so an insert cannot race with a submit.
- A batch cannot leave Draft, except to Cancelled, unless `expected_total` equals `calculated_total`.
- A batch has `decided_by` and `decided_at` exactly when it has been decided, and `rejection_reason` exactly when it is rejected.
- A batch, its creator, its checker and its audit entries all belong to one company.

The database does not check roles or the order of status changes. The API must check both.

To decide in the submit story: whether a trigger should also enforce the order of status changes. Without it, an API bug could move a submitted batch back to Draft and add items to it.

When the API starts, it checks its own database user. It refuses to run as a user that owns the database or a table, or that could change audit entries.

Amounts use `bigint` in PostgreSQL and TypeScript. JSON sends them as strings, for example `"125050"` for USD 1,250.50.

## 4. Status rules

### Batch

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Submitted
  Draft --> Cancelled
  Submitted --> Processing
  Submitted --> Rejected
  Processing --> Completed
  Processing --> NeedsAttention
  NeedsAttention --> Processing
  NeedsAttention --> Completed
```

### Payment item

| From | Event | To |
|---|---|---|
| Pending | Worker picks it up | Sending |
| Sending | Bank confirms | Paid |
| Sending | Bank refuses | Failed |
| Sending | No answer within 2 seconds, or the server restarted | Unknown |
| Unknown | Check says paid | Paid |
| Unknown | Check says failed, or the bank never received it | Failed |
| Unknown | The check also times out | Unknown (no change) |
| Failed | Maker retries | Pending |

Each batch or item status change is saved with one audit entry in the same transaction.

### Submitting safely
Submit does all of this in one transaction:
1. Lock the batch row, and check that it is still a draft.
2. In a separate query after the lock, recalculate the total and the item count from `batch_items`. A query that started before the lock could miss an item that was just added.
3. Refuse if they differ from `calculated_total`, `item_count` or the maker's expected total.
4. Save the new status and its audit entry.

### Preventing double payment
1. Each item gets one idempotency key when it is created. It never changes.
2. The worker takes only items whose batch is Processing, and saves "Sending" before it calls the bank.
3. If the server stops during a call, items left in "Sending" for over 1 minute become "Unknown", not "Pending".
4. If the bank already paid that key, it returns the original result and does not pay again.
5. The simulated bank allows a new attempt with the same key only when the earlier attempt failed. Real banks can differ, so a real integration must check this.

### Preventing two decisions
The update succeeds only while the batch is still Submitted:

```sql
UPDATE batches SET status = 'processing', decided_by = $1, decided_at = now()
WHERE id = $2 AND company_id = $3 AND status = 'submitted' AND created_by <> $1;
```

If no row changes, the API reads the batch again and returns the right error.

## 5. API

All paths start with `/api`. Every path except sign-in and health needs a session.

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/sign-in` | Everyone | Start a session |
| `POST /auth/sign-out` | Signed in | End the session |
| `GET /auth/me` | Signed in | User, roles and CSRF token |
| `GET /batches` | All roles | List with status, currency, date and page filters |
| `POST /batches` | Maker | Upload and validate; creates a Draft only if the file is valid |
| `GET /batches/:id` | All roles | Summary, item counts by status and read-only history |
| `GET /batches/:id/items` | All roles | Items, by page |
| `POST /batches/:id/submit` | Creator | Send the expected total and lock the batch |
| `POST /batches/:id/cancel` | Creator | Cancel a draft |
| `POST /batches/:id/approve` | Checker, not creator | Approve and start payments |
| `POST /batches/:id/reject` | Checker, not creator | Reject with a reason |
| `POST /batches/:id/check-unknown` | Creator | Ask the bank for real results |
| `POST /batches/:id/retry-failed` | Creator | Queue failed items again |
| `GET /audit-log` | Auditor | Entries, by batch, type (all or batch changes only) and page |
| `GET /health` | Everyone | Server status |

The history in `GET /batches/:id` lists the batch's own status changes: who, what, when, and the before and after status. It is returned only when the user may view that batch, by the rules in section 2. Payment item entries and the full audit log stay auditor-only.

Errors return a stable code, such as `{ "code": "BATCH_ALREADY_DECIDED" }`. The Vue app translates it into Khmer or English.

| HTTP status | Meaning here |
|---|---|
| 401 | Not signed in, or session expired |
| 403 | Your role does not allow this |
| 404 | Not found, or not visible to you |
| 409 | The batch status has changed |
| 413 | File is too large |
| 422 | Invalid data, with row errors for uploads |
| 429 | Too many sign-in attempts |

## 6. CSV file

- UTF-8, with the header `employee_id,name,account_number,amount`
- At most 5,000 rows and 2 MB
- Account numbers are text of exactly 12 digits, so leading zeros are kept
- USD allows up to 2 decimals; KHR allows none
- No thousands separators
- If any row is invalid, nothing is saved

Example:

```csv
employee_id,name,account_number,amount
E001,Demo Person One,000100000009,1250.50
```

### Demo results
The last 4 digits of the account number decide the simulated result, so demos and tests are repeatable.

| Ending | Result |
|---|---|
| `0001` | Fails first, succeeds on retry |
| `0002` | Times out, but the bank did pay |
| `0003` | Times out, and the bank never received it; succeeds on retry |
| Anything else | Paid |

For `0003`, the first pay call is saved in `mock_bank.attempts` but not in `mock_bank.payments`. A lookup then finds no payment, so the item becomes Failed. The retry sees the earlier attempt and succeeds.

## 7. Security risks

| Risk | Protection | Test |
|---|---|---|
| Opening another company's batch | Every query includes the user's company; returns 404 | AT-7 |
| History showing a hidden batch | History uses the same visibility check as the batch | API test |
| Calling actions without permission | Role and creator checks in the API | AT-1, AT-2, AT-9 |
| Paying twice | Fixed idempotency key and unique constraint | AT-3, AT-6 |
| Two decisions | Conditional update | AT-4 |
| Paying a batch nobody approved | The worker takes only items whose batch is Processing | Worker test: a draft or submitted batch is never paid |
| Items changed after the check | Items can be added only to a draft; submit recalculates the total and count | Database and API tests |
| Stolen session | Secure, HTTP-only, SameSite cookie; only a hash is stored; 10-minute limit | Session test |
| API running with too many database rights | The API refuses to start as the migration user | Startup test |
| CSRF | SameSite cookie and a token header on every change | API test |
| XSS from names in the file | Vue escaping, no `v-html`, content security policy | Browser test |
| Dangerous upload | Size and row limits, strict parsing, file never stored | Upload test |
| Password guessing | Slow password hash (Node `scrypt`) and rate limit | API test |
| Account numbers leaking | API returns only the last 4 digits; logs remove them | API and log test |
| Visitors uploading real data | Clear notice; demo database is rebuilt every day | Manual check |

Automatic refresh during Processing must not keep a session alive. Those requests are marked as background and do not update `last_active_at`.

The daily rebuild uses a separate admin database user. The app itself still cannot delete audit entries.

## 8. Decisions for you to write

Create one short file for each in `docs/decisions/`. Write the reason in your own words, because interviewers will ask.

| Decision | Chosen | Alternative | Think about |
|---|---|---|---|
| 1. Live progress | Refresh every 2 seconds | WebSocket | Simplicity versus speed |
| 2. Sign-in | Server session cookie | JWT in the browser | Ending a session at once |
| 3. Invalid files | Save nothing | Save valid rows only | What happens to the control total |
| 4. Payment queue | PostgreSQL table | Redis queue | One less service versus scale |
| 5. Deployment | One app serves web and API | Two separate deployments | Cookies, CORS and cost |

## 9. Build order

| Date | Build | Done when |
|---|---|---|
| 29 Dec | Repository, CI, database, health page, first deployment | Public URL works |
| 30 Dec | Sign-in, sessions, roles, seeded users | Session and CSRF tests pass |
| 31 Dec | CSV rules in `packages/core`, upload screen | Row errors show; 5,000 rows within 3 seconds |
| 4 Jan | Batch list and detail, control total, submit, cancel | AT-5, AT-7 pass |
| 5 Jan | Approve, reject, audit log | AT-1, AT-2, AT-4, AT-9 pass |
| 6 Jan | Simulated bank and worker | AT-3 passes |
| 7 Jan | Unknown, check and retry | AT-6, AT-8 pass |
| 8 Jan | Khmer and English | No missing translations |
| 11 Jan | Filters and accessibility | AT-10 passes |
| 12-13 Jan | Security review, demo data, README, HRMS case study | All acceptance tests pass on the final version |

## 10. Approve before setup

- [x] The five screens cover the work of each role
- [x] You can explain how double payment is prevented
- [x] You can explain why permissions are checked in the API
- [x] You agree with the five decisions, or have changed them
