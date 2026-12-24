import { randomUUID } from 'node:crypto'
import { Pool, type PoolClient } from 'pg'
import { inject } from 'vitest'

/** Owns the tables, like a migration. Used to prepare data the app may not create. */
export const owner = new Pool({ connectionString: inject('ownerUrl') })
/** The same user the API runs as. */
export const app = new Pool({ connectionString: inject('appUrl') })

export async function closePools(): Promise<void> {
  await Promise.all([owner.end(), app.end()])
}

export const PERMISSION_DENIED = { code: '42501' }

export type Company = { id: string; maker: string; checker: string }

export async function createCompany(): Promise<Company> {
  const company = { id: randomUUID(), maker: randomUUID(), checker: randomUUID() }
  await owner.query('INSERT INTO companies (id, name) VALUES ($1, $2)', [company.id, 'Demo Co'])
  for (const user of [company.maker, company.checker]) {
    await owner.query(
      `INSERT INTO users (id, company_id, email, name, password_hash)
       VALUES ($1, $2, $3, 'Demo Person', 'not-a-real-hash')`,
      [user, company.id, `${user}@example.com`],
    )
  }
  return company
}

type Row = Record<string, unknown>

/** Inserts exactly the given columns, so a test can add one the app may not set. */
export async function insert(db: Pool | PoolClient, table: string, row: Row): Promise<void> {
  const columns = Object.keys(row)
  const values = columns.map((_, i) => `$${String(i + 1)}`)
  await db.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${values.join(', ')})`,
    Object.values(row),
  )
}

export function newBatch(company: Company) {
  return {
    id: randomUUID(),
    company_id: company.id,
    created_by: company.maker,
    reference: 'Test salaries',
    currency: 'USD',
    calculated_total: 125050n,
    item_count: 1,
  }
}

export function newItem(batchId: string) {
  return {
    id: randomUUID(),
    batch_id: batchId,
    row_number: 1,
    employee_id: 'E001',
    employee_name: 'Demo Person One',
    account_number: '000100000009',
    amount: 125050n,
  }
}

export function newAuditEntry(company: Company, batchId: string) {
  return {
    company_id: company.id,
    actor_id: company.maker,
    action: 'create',
    entity_type: 'batch',
    entity_id: batchId,
    batch_id: batchId,
    to_status: 'draft',
  }
}

export async function createDraft(company: Company): Promise<string> {
  const batch = newBatch(company)
  await insert(app, 'batches', batch)
  return batch.id
}

export const submitSql = `UPDATE batches SET status = 'submitted', expected_total = 125050 WHERE id = $1`
export const approveSql = `UPDATE batches SET status = 'processing', decided_by = $2, decided_at = now() WHERE id = $1`
