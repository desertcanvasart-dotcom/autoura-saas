#!/usr/bin/env node
// ============================================================================
// Encrypt the Google tokens already stored (Gmail mailboxes, company Drive).
//
//   node scripts/seal-google-tokens.mjs            (dry run: counts only)
//   node scripts/seal-google-tokens.mjs --apply    (encrypt the plain ones)
//
// Needs TOKEN_ENCRYPTION_KEY — THE SAME VALUE the web service runs with — and
// NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY. Variables already in
// the environment win; the rest are read from .env.local.
//
// Until 2026-12 a missing key stored tokens in plain text, and production ran
// that way. The app now refuses to store a plain token in production and still
// READS plain ones, so nothing disconnects; this script closes the gap for the
// rows written before.
//
// Safe to run again and again:
//   - a value already sealed is left alone;
//   - every sealed value is opened again before it is written;
//   - each update is compare-and-set on the value that was read, so a token the
//     app refreshed in between is not overwritten (it shows as "changed
//     meanwhile"; the app sealed it itself, or the next run will).
//
// Prints counts only: never a token, a key, an address or a row id.
// "Unreadable" means sealed with a DIFFERENT key — stop and find out why.
// ============================================================================

import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { deriveKey, planSeal } from '../lib/token-crypto-core.mjs'

if (fs.existsSync('.env.local')) {
  for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
}

const APPLY = process.argv.includes('--apply')

// table, the columns that hold tokens, and the column that names one row.
const TABLES = [
  { table: 'gmail_tokens', id: 'id', columns: ['access_token', 'refresh_token'] },
  { table: 'google_drive_connections', id: 'tenant_id', columns: ['refresh_token'] },
]

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}
const key = deriveKey(process.env.TOKEN_ENCRYPTION_KEY)
if (!key) {
  console.error('TOKEN_ENCRYPTION_KEY is not set (or is shorter than 16 characters). Nothing was read or written.')
  process.exit(1)
}

const db = createClient(url, serviceKey, { auth: { persistSession: false } })

function line(label, c) {
  console.log(`  ${label}: ${c.rows} rows, ${c.values} tokens: ${c.plain} plain, ${c.sealed} encrypted, ${c.unreadable} unreadable with this key`)
}

async function read({ table, id, columns }) {
  const { data, error } = await db.from(table).select([id, ...columns].join(', '))
  if (error) throw new Error(`${table} could not be read: ${error.message}`)
  return data ?? []
}

async function main() {
  console.log(`Database: ${new URL(url).host}`)
  console.log(APPLY ? 'Mode: APPLY (plain tokens will be encrypted)' : 'Mode: dry run (nothing is written)')

  let plainLeft = 0
  let unreadable = 0
  for (const spec of TABLES) {
    console.log(`\n${spec.table}`)
    const { counts, changes } = planSeal(key, await read(spec), spec.columns)
    line('found', counts)
    unreadable += counts.unreadable

    if (!APPLY) {
      plainLeft += counts.plain
      continue
    }

    let written = 0
    let changedMeanwhile = 0
    for (const change of changes) {
      const { data, error } = await db
        .from(spec.table)
        .update({ [change.column]: change.to })
        .eq(spec.id, change.row[spec.id])
        .eq(change.column, change.from)
        .select(spec.id)
      if (error) throw new Error(`${spec.table} could not be updated: ${error.message}`)
      if ((data ?? []).length === 1) written += 1
      else changedMeanwhile += 1
    }
    console.log(`  encrypted now: ${written}; changed meanwhile (left for the next run): ${changedMeanwhile}`)

    const after = planSeal(key, await read(spec), spec.columns).counts
    line('after', after)
    plainLeft += after.plain
  }

  console.log('')
  if (unreadable > 0) {
    console.error(`${unreadable} token(s) are encrypted with a DIFFERENT key. Do not change the key on the server until you know why.`)
    process.exit(2)
  }
  if (plainLeft > 0) {
    console.log(APPLY
      ? `${plainLeft} plain token(s) remain. Run the script again.`
      : `${plainLeft} plain token(s) would be encrypted. Run again with --apply.`)
    process.exit(APPLY ? 3 : 0)
  }
  console.log('Every stored Google token is encrypted.')
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : 'The run failed')
  process.exit(1)
})
