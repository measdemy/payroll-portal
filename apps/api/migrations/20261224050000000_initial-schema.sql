-- First migration: every table from docs/design.md section 3.
--
-- Run by payroll_migrator, which therefore owns every table. payroll_app owns
-- nothing and gets only the permissions listed at the end of this file.
--
-- Money is bigint: USD in cents, KHR in whole riel.

-- Companies and users ---------------------------------------------------------

CREATE TABLE companies (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,

  CONSTRAINT companies_name_not_blank CHECK (btrim(name) <> '')
);

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies (id),
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,

  CONSTRAINT users_email_unique UNIQUE (email),
  CONSTRAINT users_email_lowercase CHECK (email = lower(email)),
  -- Needed by the foreign keys that keep a batch and its people in one company.
  CONSTRAINT users_id_company_unique UNIQUE (id, company_id)
);

CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES users (id),
  role    text NOT NULL,

  CONSTRAINT user_roles_pkey PRIMARY KEY (user_id, role),
  CONSTRAINT user_roles_role_valid CHECK (role IN ('maker', 'checker', 'auditor'))
);

CREATE TABLE sessions (
  -- SHA-256 of the cookie value. The value itself is never stored.
  token_hash     bytea PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES users (id),
  csrf_token     text NOT NULL,
  last_active_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT sessions_token_hash_length CHECK (octet_length(token_hash) = 32)
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- Batches ---------------------------------------------------------------------

CREATE TABLE batches (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       uuid NOT NULL REFERENCES companies (id),
  created_by       uuid NOT NULL,
  reference        text NOT NULL,
  currency         text NOT NULL,
  status           text NOT NULL DEFAULT 'draft',
  calculated_total bigint NOT NULL,
  expected_total   bigint,
  item_count       integer NOT NULL,
  decided_by       uuid,
  decided_at       timestamptz,
  rejection_reason text,
  created_at       timestamptz NOT NULL DEFAULT now(),

  -- Needed by the audit_log foreign key.
  CONSTRAINT batches_id_company_unique UNIQUE (id, company_id),

  -- The creator and the checker must belong to the batch's company.
  CONSTRAINT batches_created_by_same_company
    FOREIGN KEY (created_by, company_id) REFERENCES users (id, company_id),
  CONSTRAINT batches_decided_by_same_company
    FOREIGN KEY (decided_by, company_id) REFERENCES users (id, company_id),

  CONSTRAINT batches_reference_length
    CHECK (btrim(reference) <> '' AND char_length(reference) <= 100),
  CONSTRAINT batches_currency_valid CHECK (currency IN ('USD', 'KHR')),
  CONSTRAINT batches_status_valid CHECK (status IN (
    'draft', 'submitted', 'cancelled', 'processing', 'needs_attention', 'completed', 'rejected'
  )),
  CONSTRAINT batches_calculated_total_positive CHECK (calculated_total > 0),
  CONSTRAINT batches_expected_total_positive CHECK (expected_total > 0),
  CONSTRAINT batches_item_count_valid CHECK (item_count BETWEEN 1 AND 5000),

  -- A user can never decide on a batch they created.
  CONSTRAINT batches_decided_by_not_creator CHECK (decided_by <> created_by),

  -- Past draft, the totals must match. IS NOT DISTINCT FROM also refuses a missing
  -- expected total; a plain "=" would let NULL through.
  CONSTRAINT batches_control_total_matches CHECK (
    status IN ('draft', 'cancelled') OR expected_total IS NOT DISTINCT FROM calculated_total
  ),

  -- A batch has a checker exactly when it has been decided.
  CONSTRAINT batches_decision_matches_status CHECK (
    (decided_by IS NOT NULL)
      = (status IN ('processing', 'needs_attention', 'completed', 'rejected'))
  ),
  CONSTRAINT batches_decision_complete CHECK ((decided_by IS NULL) = (decided_at IS NULL)),

  -- A reason exists exactly when the batch is rejected.
  CONSTRAINT batches_rejection_has_reason CHECK (
    (status = 'rejected') = (rejection_reason IS NOT NULL)
  ),
  CONSTRAINT batches_rejection_reason_length CHECK (
    btrim(rejection_reason) <> '' AND char_length(rejection_reason) <= 500
  )
);

CREATE INDEX batches_company_created_idx ON batches (company_id, created_at DESC);

CREATE TABLE batch_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id        uuid NOT NULL REFERENCES batches (id),
  row_number      integer NOT NULL,
  employee_id     text NOT NULL,
  employee_name   text NOT NULL,
  account_number  text NOT NULL,
  amount          bigint NOT NULL,
  status          text NOT NULL DEFAULT 'pending',
  -- Created once. payroll_app has no permission to change it.
  idempotency_key uuid NOT NULL DEFAULT gen_random_uuid(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT batch_items_idempotency_key_unique UNIQUE (idempotency_key),
  CONSTRAINT batch_items_employee_once_per_batch UNIQUE (batch_id, employee_id),
  CONSTRAINT batch_items_row_once_per_batch UNIQUE (batch_id, row_number),

  CONSTRAINT batch_items_row_number_positive CHECK (row_number > 0),
  CONSTRAINT batch_items_employee_not_blank
    CHECK (btrim(employee_id) <> '' AND btrim(employee_name) <> ''),
  CONSTRAINT batch_items_account_number_format CHECK (account_number ~ '^[0-9]{12}$'),
  CONSTRAINT batch_items_amount_positive CHECK (amount > 0),
  CONSTRAINT batch_items_status_valid
    CHECK (status IN ('pending', 'sending', 'paid', 'failed', 'unknown'))
);

-- Items can be added only while their batch is a draft. The lock makes an insert wait
-- for a submit that is in progress, and a submit wait for an insert, so an item can
-- never slip into a batch that has just been submitted.
CREATE FUNCTION require_draft_batch() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  batch_status text;
BEGIN
  SELECT status INTO batch_status
  FROM public.batches
  WHERE id = NEW.batch_id
  FOR NO KEY UPDATE;

  IF batch_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'Items can be added only to a draft batch'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'batch_items_batch_is_draft';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER batch_items_batch_is_draft
  BEFORE INSERT ON batch_items
  FOR EACH ROW EXECUTE FUNCTION require_draft_batch();

-- Lets the payment worker find its work without scanning finished items.
CREATE INDEX batch_items_open_idx ON batch_items (updated_at)
  WHERE status IN ('pending', 'sending');

-- Audit log -------------------------------------------------------------------

CREATE TABLE audit_log (
  -- Always generated, so the app cannot choose an entry's position.
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id  uuid NOT NULL REFERENCES companies (id),
  actor_id    uuid, -- NULL means the system
  action      text NOT NULL,
  entity_type text NOT NULL,
  entity_id   uuid NOT NULL,
  batch_id    uuid NOT NULL,
  from_status text, -- NULL when the batch or item is created
  to_status   text NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}', -- Never put full account numbers here
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT audit_log_batch_same_company
    FOREIGN KEY (batch_id, company_id) REFERENCES batches (id, company_id),
  CONSTRAINT audit_log_actor_same_company
    FOREIGN KEY (actor_id, company_id) REFERENCES users (id, company_id),

  CONSTRAINT audit_log_action_not_blank CHECK (btrim(action) <> ''),
  CONSTRAINT audit_log_entity_type_valid CHECK (entity_type IN ('batch', 'batch_item')),
  CONSTRAINT audit_log_batch_entry_matches CHECK (entity_type <> 'batch' OR entity_id = batch_id),
  CONSTRAINT audit_log_status_changed CHECK (from_status IS DISTINCT FROM to_status)
);

CREATE INDEX audit_log_batch_idx ON audit_log (batch_id, id);
CREATE INDEX audit_log_company_idx ON audit_log (company_id, id);

-- Simulated bank --------------------------------------------------------------
-- A separate system in real life, so it has its own schema and no foreign keys
-- to the app's tables.

CREATE SCHEMA mock_bank;

-- Only requests the bank received. A lookup that finds no row means "never received".
CREATE TABLE mock_bank.payments (
  idempotency_key uuid NOT NULL,
  amount          bigint NOT NULL,
  currency        text NOT NULL,
  result          text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),

  -- One key can never create two payments.
  CONSTRAINT payments_pkey PRIMARY KEY (idempotency_key),
  CONSTRAINT payments_amount_positive CHECK (amount > 0),
  CONSTRAINT payments_currency_valid CHECK (currency IN ('USD', 'KHR')),
  CONSTRAINT payments_result_valid CHECK (result IN ('paid', 'failed'))
);

-- Every simulated call, including ones the bank never received.
-- outcome is what the caller saw, so a payment that worked can still be 'timed_out'.
CREATE TABLE mock_bank.attempts (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idempotency_key uuid NOT NULL,
  call_type       text NOT NULL,
  outcome         text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT attempts_outcome_valid CHECK (
    (call_type = 'pay' AND outcome IN ('paid', 'failed', 'timed_out'))
    OR (call_type = 'lookup' AND outcome IN ('paid', 'failed', 'not_found', 'timed_out'))
  )
);

CREATE INDEX attempts_idempotency_key_idx ON mock_bank.attempts (idempotency_key);

-- Permissions for the app user ------------------------------------------------
-- Anything not listed here is refused. No table allows TRUNCATE, and only
-- sessions allows DELETE.

GRANT USAGE ON SCHEMA public, mock_bank TO payroll_app;

GRANT SELECT ON companies, users, user_roles TO payroll_app;

GRANT SELECT, INSERT, DELETE ON sessions TO payroll_app;
GRANT UPDATE (last_active_at) ON sessions TO payroll_app;

-- Every new batch starts as a draft: the app cannot set the status or decision columns
-- on insert. Who created a batch, its company, currency and calculated total never change.
GRANT SELECT ON batches TO payroll_app;
GRANT INSERT (id, company_id, created_by, reference, currency, calculated_total, item_count)
  ON batches TO payroll_app;
GRANT UPDATE (status, expected_total, decided_by, decided_at, rejection_reason)
  ON batches TO payroll_app;

-- Every new item starts as pending, with a key made by the database. Its amount, account
-- number and idempotency key can never change.
GRANT SELECT ON batch_items TO payroll_app;
GRANT INSERT (id, batch_id, row_number, employee_id, employee_name, account_number, amount)
  ON batch_items TO payroll_app;
GRANT UPDATE (status, updated_at) ON batch_items TO payroll_app;

-- Audit entries can only be added. The database sets id and created_at, so the app cannot
-- choose an entry's position or time.
GRANT SELECT ON audit_log TO payroll_app;
GRANT INSERT (company_id, actor_id, action, entity_type, entity_id, batch_id,
              from_status, to_status, details)
  ON audit_log TO payroll_app;

GRANT SELECT, INSERT ON mock_bank.payments TO payroll_app;
GRANT UPDATE (result) ON mock_bank.payments TO payroll_app;
GRANT SELECT, INSERT ON mock_bank.attempts TO payroll_app;
