import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  app,
  approveSql,
  closePools,
  createCompany,
  createDraft,
  insert,
  newAuditEntry,
  newBatch,
  newItem,
  owner,
  PERMISSION_DENIED,
  submitSql,
  type Company,
} from './helpers.ts'

let company: Company
beforeAll(async () => {
  company = await createCompany()
})
afterAll(closePools)

it('the app user owns no table', async () => {
  const { rows } = await app.query(
    `SELECT tablename FROM pg_tables WHERE tableowner = current_user`,
  )
  expect(rows).toEqual([])
})

describe('audit log', () => {
  it('accepts a new entry from the app, and sets its time', async () => {
    const batchId = await createDraft(company)
    await insert(app, 'audit_log', newAuditEntry(company, batchId))
    const { rows } = await app.query(
      `SELECT now() - created_at < interval '1 minute' AS is_recent
       FROM audit_log WHERE batch_id = $1`,
      [batchId],
    )
    expect(rows).toEqual([{ is_recent: true }])
  })

  it('refuses an entry when the app chooses its time', async () => {
    const entry = newAuditEntry(company, await createDraft(company))
    await expect(
      insert(app, 'audit_log', { ...entry, created_at: '2020-01-01T00:00:00Z' }),
    ).rejects.toMatchObject(PERMISSION_DENIED)
  })

  it('refuses an entry when the app chooses its id', async () => {
    const batchId = await createDraft(company)
    // OVERRIDING SYSTEM VALUE gets past GENERATED ALWAYS, so only the permission stops it.
    await expect(
      app.query(
        `INSERT INTO audit_log (id, company_id, action, entity_type, entity_id, batch_id, to_status)
         OVERRIDING SYSTEM VALUE VALUES (-1, $1, 'create', 'batch', $2, $2, 'draft')`,
        [company.id, batchId],
      ),
    ).rejects.toMatchObject(PERMISSION_DENIED)
  })

  it.each([
    ['update', `UPDATE audit_log SET action = 'changed'`],
    ['delete', 'DELETE FROM audit_log'],
    ['truncate', 'TRUNCATE audit_log'],
  ])('does not let the app %s entries', async (_name, sql) => {
    await expect(app.query(sql)).rejects.toMatchObject(PERMISSION_DENIED)
  })
})

describe('new batches', () => {
  it('start as a draft', async () => {
    const id = await createDraft(company)
    const { rows } = await app.query('SELECT status FROM batches WHERE id = $1', [id])
    expect(rows).toEqual([{ status: 'draft' }])
  })

  it.each([
    ['status', () => 'cancelled'],
    ['expected_total', () => 125050n],
    ['decided_by', () => company.checker],
    ['decided_at', () => '2020-01-01T00:00:00Z'],
    ['rejection_reason', () => 'No'],
    ['created_at', () => '2020-01-01T00:00:00Z'],
  ])('are refused when the app sets %s', async (column, value) => {
    await expect(
      insert(app, 'batches', { ...newBatch(company), [column]: value() }),
    ).rejects.toMatchObject(PERMISSION_DENIED)
  })
})

describe('deciding', () => {
  it('refuses the creator, and accepts another person', async () => {
    const id = await createDraft(company)
    await app.query(submitSql, [id])
    await expect(app.query(approveSql, [id, company.maker])).rejects.toMatchObject({
      constraint: 'batches_decided_by_not_creator',
    })
    await expect(app.query(approveSql, [id, company.checker])).resolves.toMatchObject({
      rowCount: 1,
    })
  })
})

describe('new items', () => {
  it('start as pending, with their own idempotency key', async () => {
    const batchId = await createDraft(company)
    await insert(app, 'batch_items', newItem(batchId))
    const { rows } = await app.query(
      'SELECT status, idempotency_key FROM batch_items WHERE batch_id = $1',
      [batchId],
    )
    expect(rows).toEqual([{ status: 'pending', idempotency_key: expect.any(String) as string }])
  })

  it.each([
    ['status', 'paid'],
    ['idempotency_key', randomUUID()],
    ['updated_at', '2020-01-01T00:00:00Z'],
  ])('are refused when the app sets %s', async (column, value) => {
    const item = newItem(await createDraft(company))
    await expect(insert(app, 'batch_items', { ...item, [column]: value })).rejects.toMatchObject(
      PERMISSION_DENIED,
    )
  })

  it.each([
    ['submitted', submitSql],
    ['cancelled', `UPDATE batches SET status = 'cancelled' WHERE id = $1`],
  ])('are refused when the batch is %s', async (_status, sql) => {
    const batchId = await createDraft(company)
    await app.query(sql, [batchId])
    await expect(insert(app, 'batch_items', newItem(batchId))).rejects.toMatchObject({
      constraint: 'batch_items_batch_is_draft',
    })
  })
})

describe('adding an item during a submit', () => {
  /** Runs both steps in open transactions, and reports whether the second had to wait. */
  async function race(
    first: (db: PoolClient) => Promise<unknown>,
    second: (db: PoolClient) => Promise<unknown>,
  ) {
    const [a, b] = await Promise.all([app.connect(), app.connect()])
    try {
      const { rows } = await b.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')
      await a.query('BEGIN')
      await first(a)

      let settled = false
      const result = second(b).then(
        () => 'accepted',
        (error: unknown) => (error as { constraint?: string }).constraint,
      )
      void result.then(() => (settled = true))

      let waited = false
      while (!settled && !waited) {
        const blocked = await owner.query<{ waiting: boolean }>(
          'SELECT cardinality(pg_blocking_pids($1)) > 0 AS waiting',
          [rows[0]?.pid],
        )
        waited = blocked.rows[0]?.waiting === true
      }
      await a.query('COMMIT')
      return { waited, second: await result }
    } finally {
      a.release()
      b.release()
    }
  }

  it('waits for the submit, then refuses the item', async () => {
    const batchId = await createDraft(company)
    const outcome = await race(
      (db) => db.query(submitSql, [batchId]),
      (db) => insert(db, 'batch_items', newItem(batchId)),
    )
    expect(outcome).toEqual({ waited: true, second: 'batch_items_batch_is_draft' })
  })

  it('makes a submit wait until an earlier insert is saved', async () => {
    const batchId = await createDraft(company)
    const outcome = await race(
      (db) => insert(db, 'batch_items', newItem(batchId)),
      (db) => db.query(submitSql, [batchId]),
    )
    expect(outcome).toEqual({ waited: true, second: 'accepted' })
  })
})

describe('an idempotency key', () => {
  it('cannot belong to two items, even for the table owner', async () => {
    const [first, second] = [await createDraft(company), await createDraft(company)]
    const idempotency_key = randomUUID()
    await insert(owner, 'batch_items', { ...newItem(first), idempotency_key })
    await expect(
      insert(owner, 'batch_items', { ...newItem(second), idempotency_key }),
    ).rejects.toMatchObject({ constraint: 'batch_items_idempotency_key_unique' })
  })

  it('cannot create two payments at the bank', async () => {
    const payment = {
      idempotency_key: randomUUID(),
      amount: 125050n,
      currency: 'USD',
      result: 'paid',
    }
    await insert(app, 'mock_bank.payments', payment)
    await expect(insert(app, 'mock_bank.payments', payment)).rejects.toMatchObject({
      constraint: 'payments_pkey',
    })
  })
})
