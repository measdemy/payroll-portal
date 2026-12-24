// Creates .env from .env.example with random passwords. Never replaces an existing .env.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const target = join(root, '.env')

if (existsSync(target)) {
  console.error('.env already exists, so it was not changed.')
  process.exit(1)
}

let text = readFileSync(join(root, '.env.example'), 'utf8')
for (const placeholder of new Set(text.match(/change-me-\w+/g))) {
  text = text.replaceAll(placeholder, randomBytes(24).toString('hex'))
}
writeFileSync(target, text, { mode: 0o600, flag: 'wx' })
console.log('Created .env with random passwords.')
