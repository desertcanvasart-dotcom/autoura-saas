// ============================================
// Webhook signing secrets — made, shown once, sealed at rest
// ============================================
// Signing needs the secret itself, so it cannot only be hashed: it is sealed
// with AES-256-GCM under EVENTS_SECRET_KEY (same construction as
// lib/token-crypto.ts). Unlike Gmail tokens there is no plain-text fallback —
// with no key, no subscription can be created and nothing is signed: the
// feature fails closed rather than storing secrets readable from a backup.

import crypto from 'crypto'

const PREFIX = 'evs:v1:'

export class EventsKeyMissingError extends Error {
  constructor() {
    super('EVENTS_SECRET_KEY is not set, so webhook secrets cannot be stored or used.')
  }
}

function key(): Buffer {
  const raw = process.env.EVENTS_SECRET_KEY
  if (!raw || raw.trim().length < 16) throw new EventsKeyMissingError()
  return crypto.createHash('sha256').update(raw.trim()).digest()
}

export function eventsKeyConfigured(): boolean {
  const raw = process.env.EVENTS_SECRET_KEY
  return !!raw && raw.trim().length >= 16
}

/** A new signing secret, shown to the admin once. */
export function newSigningSecret(): string {
  return 'whsec_' + crypto.randomBytes(32).toString('base64url')
}

export function sealSecret(secret: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const ct = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()])
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64')
}

export function openSecret(sealed: string): string {
  if (!sealed.startsWith(PREFIX)) throw new Error('A webhook secret is not in the sealed format')
  const raw = Buffer.from(sealed.slice(PREFIX.length), 'base64')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
}

/** How long the old secret keeps signing after a rotation. */
export const ROTATION_OVERLAP_HOURS = 24
