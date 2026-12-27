import { DurableObject } from 'cloudflare:workers'

interface StoredRow extends Record<string, SqlStorageValue> {
  key: string
  value: string
  expiry: number | null
  version: number
}

interface ImportedRow extends Record<string, SqlStorageValue> {
  key: string
}

export interface CoordinatedReadResult {
  value: unknown
  version: number
}

export interface CoordinatedWriteResult {
  written: boolean
  version: number
}

export interface CoordinatedRateLimitResult {
  success: boolean
  remaining: number
  reset: number
}

interface CoordinationEnv {
  APP_SETTINGS_KV?: KVNamespace
}

const PRUNE_INTERVAL_MS = 60 * 1000
const MAX_KV_IMPORT_TRACKING_ROWS = 512

function parseLegacyValue(raw: string | null): unknown {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed === 'object' && parsed !== null && 'value' in parsed) {
      return (parsed as { value: unknown }).value
    }
    return parsed
  } catch {
    return null
  }
}

function parseJsonColumn(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function parseCounterValue(raw: string | undefined): number {
  if (!raw) return 0
  const direct = Number.parseInt(raw, 10)
  if (Number.isFinite(direct)) return direct

  // Self-heal rows from older versions where string counters were JSON-stringified.
  try {
    const unwrapped = JSON.parse(raw) as unknown
    const parsed = Number.parseInt(String(unwrapped), 10)
    return Number.isFinite(parsed) ? parsed : 0
  } catch {
    return 0
  }
}

function shouldAttemptLegacyImport(key: string): boolean {
  return key.startsWith('user:')
}

/**
 * Per-user (and bounded-shard) coordination backed by Durable Object SQLite storage.
 *
 * All documents for a given user (`settings`, `rss-sources`, `stats:<YYYY-MM-DD>`,
 * and per-user rate limits) colocate inside one Durable Object instance so
 * multi-day statistics reads execute as a single RPC + SQLite query, and steady-state
 * writes consume zero Cloudflare KV write quota on the Workers Free plan.
 */
export class UserCoordination extends DurableObject<CoordinationEnv> {
  private lastPruneAt = 0

  constructor(ctx: DurableObjectState, env: CoordinationEnv) {
    super(ctx, env)
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS values_store (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          expiry INTEGER,
          version INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS kv_imports (
          key TEXT PRIMARY KEY,
          imported_at INTEGER NOT NULL
        );
      `)
    })
  }

  private maybePruneExpired(now = Date.now()): void {
    if (now - this.lastPruneAt < PRUNE_INTERVAL_MS) {
      return
    }
    this.lastPruneAt = now
    this.ctx.storage.sql.exec(
      'DELETE FROM values_store WHERE expiry IS NOT NULL AND expiry <= ?',
      now
    )

    const countRow = this.ctx.storage.sql
      .exec<{ total: number }>('SELECT COUNT(*) AS total FROM kv_imports')
      .toArray()[0]
    if (countRow && countRow.total > MAX_KV_IMPORT_TRACKING_ROWS) {
      const excess = countRow.total - MAX_KV_IMPORT_TRACKING_ROWS
      this.ctx.storage.sql.exec(
        `DELETE FROM kv_imports WHERE key IN (
          SELECT key FROM kv_imports ORDER BY imported_at ASC LIMIT ?
        )`,
        excess
      )
    }
  }

  private getRow(key: string, now = Date.now()): StoredRow | null {
    const row = this.ctx.storage.sql
      .exec<StoredRow>('SELECT key, value, expiry, version FROM values_store WHERE key = ?', key)
      .toArray()[0]
    if (!row) return null
    if (row.expiry !== null && row.expiry <= now) {
      this.ctx.storage.sql.exec('DELETE FROM values_store WHERE key = ?', key)
      return null
    }
    return row
  }

  private putRawRow(key: string, rawValue: string, expiry: number | null, version: number): void {
    const now = Date.now()
    this.maybePruneExpired(now)
    this.ctx.storage.sql.exec(
      `INSERT INTO values_store (key, value, expiry, version) VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, expiry = excluded.expiry, version = excluded.version`,
      key,
      rawValue,
      expiry,
      version
    )
  }

  private hasImportedFromKV(key: string): boolean {
    const row = this.ctx.storage.sql
      .exec<ImportedRow>('SELECT key FROM kv_imports WHERE key = ?', key)
      .toArray()[0]
    return Boolean(row)
  }

  private markImportedFromKV(key: string, now = Date.now()): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO kv_imports (key, imported_at) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET imported_at = excluded.imported_at`,
      key,
      now
    )
  }

  private async importFromLegacyKVIfNeeded(key: string): Promise<CoordinatedReadResult> {
    if (
      !shouldAttemptLegacyImport(key) ||
      !this.env.APP_SETTINGS_KV ||
      this.hasImportedFromKV(key)
    ) {
      return { value: null, version: 0 }
    }

    let rawLegacy: string | null
    try {
      rawLegacy = await this.env.APP_SETTINGS_KV.get(key, 'text')
    } catch {
      return { value: null, version: 0 }
    }

    // Re-check local SQLite after awaiting external KV I/O: a concurrent RPC
    // write may have committed a newer version while the KV request was in flight.
    const concurrentRow = this.getRow(key)
    this.markImportedFromKV(key)
    if (concurrentRow) {
      return {
        value: parseJsonColumn(concurrentRow.value),
        version: concurrentRow.version,
      }
    }

    const legacyValue = parseLegacyValue(rawLegacy)
    if (legacyValue !== null) {
      this.putRawRow(key, JSON.stringify(legacyValue), null, 1)
      return { value: legacyValue, version: 1 }
    }

    return { value: null, version: 0 }
  }

  async read(key: string): Promise<CoordinatedReadResult> {
    const existing = this.getRow(key)
    if (existing) {
      return { value: parseJsonColumn(existing.value), version: existing.version }
    }

    return this.importFromLegacyKVIfNeeded(key)
  }

  async readMany(keys: string[]): Promise<Record<string, unknown>> {
    if (keys.length === 0) {
      return {}
    }

    const uniqueKeys = Array.from(new Set(keys))
    const now = Date.now()
    const placeholders = uniqueKeys.map(() => '?').join(', ')
    const rows = this.ctx.storage.sql
      .exec<StoredRow>(
        `SELECT key, value, expiry, version FROM values_store WHERE key IN (${placeholders})`,
        ...uniqueKeys
      )
      .toArray()

    const results: Record<string, unknown> = {}
    const expiredKeys: string[] = []
    const foundKeys = new Set<string>()

    for (const row of rows) {
      if (row.expiry !== null && row.expiry <= now) {
        expiredKeys.push(row.key)
        continue
      }
      foundKeys.add(row.key)
      results[row.key] = parseJsonColumn(row.value)
    }

    if (expiredKeys.length > 0) {
      const expPlaceholders = expiredKeys.map(() => '?').join(', ')
      this.ctx.storage.sql.exec(
        `DELETE FROM values_store WHERE key IN (${expPlaceholders})`,
        ...expiredKeys
      )
    }

    const missingKeys = uniqueKeys.filter((key) => !foundKeys.has(key))
    if (missingKeys.length === 0) {
      return results
    }

    // Only check legacy KV once per missing user key, recorded in kv_imports.
    const unimportedKeys = missingKeys.filter(
      (key) => shouldAttemptLegacyImport(key) && !this.hasImportedFromKV(key)
    )

    if (unimportedKeys.length > 0 && this.env.APP_SETTINGS_KV) {
      const importedEntries = await Promise.all(
        unimportedKeys.map(async (key) => {
          const imported = await this.importFromLegacyKVIfNeeded(key)
          return [key, imported.value] as const
        })
      )

      for (const [key, value] of importedEntries) {
        results[key] = value
      }
    }

    for (const key of uniqueKeys) {
      if (!(key in results)) {
        results[key] = null
      }
    }

    return results
  }

  write(
    key: string,
    expectedVersion: number,
    value: unknown,
    expirationSeconds?: number
  ): CoordinatedWriteResult {
    const existing = this.getRow(key)
    const currentVersion = existing?.version ?? 0
    if (currentVersion !== expectedVersion) {
      return { written: false, version: currentVersion }
    }

    const expiry =
      typeof expirationSeconds === 'number' && expirationSeconds > 0
        ? Date.now() + expirationSeconds * 1000
        : null
    const version = currentVersion + 1
    this.putRawRow(key, JSON.stringify(value), expiry, version)
    if (shouldAttemptLegacyImport(key)) {
      this.markImportedFromKV(key)
    }
    return { written: true, version }
  }

  get(key: string): string | null {
    const raw = this.getRow(key)?.value ?? null
    if (raw === null) return null

    // Self-heal legacy double-JSON-encoded strings produced by 2026.10.27 (`"\"...\""`).
    if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
      try {
        const parsed = JSON.parse(raw) as unknown
        if (typeof parsed === 'string') {
          return parsed
        }
      } catch {
        // Return raw value as-is.
      }
    }

    return raw
  }

  set(key: string, value: string, ttl?: number): void {
    const version = (this.getRow(key)?.version ?? 0) + 1
    const expiry = typeof ttl === 'number' && ttl > 0 ? Date.now() + ttl * 1000 : null
    this.putRawRow(key, value, expiry, version)
  }

  delete(key: string): void {
    this.ctx.storage.sql.exec('DELETE FROM values_store WHERE key = ?', key)
    if (shouldAttemptLegacyImport(key)) {
      this.markImportedFromKV(key)
    }
  }

  getAndDelete(key: string): string | null {
    const value = this.get(key)
    if (value !== null) {
      this.ctx.storage.sql.exec('DELETE FROM values_store WHERE key = ?', key)
    }
    return value
  }

  increment(key: string, ttl: number): number {
    if (!Number.isInteger(ttl) || ttl <= 0) {
      throw new TypeError('TTL must be a positive integer')
    }
    const existing = this.getRow(key)
    const next = parseCounterValue(existing?.value) + 1
    this.putRawRow(
      key,
      String(next),
      existing?.expiry ?? Date.now() + ttl * 1000,
      (existing?.version ?? 0) + 1
    )
    return next
  }

  rateLimit(key: string, limit: number, window: number): CoordinatedRateLimitResult {
    const now = Date.now()
    const existing = this.getRow(key, now)
    const count = parseCounterValue(existing?.value)
    const reset = existing?.expiry ?? now + window * 1000
    if (count >= limit) {
      return { success: false, remaining: 0, reset }
    }

    const next = count + 1
    this.putRawRow(key, String(next), reset, (existing?.version ?? 0) + 1)
    return { success: true, remaining: limit - next, reset }
  }
}
