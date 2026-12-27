/**
 * Authoritative accessor for per-user documents (settings, RSS sources, daily
 * stats).
 *
 * When the `USER_COORDINATION` Durable Object binding is available, every read
 * and write for a user's documents routes to that user's SQLite-backed Durable
 * Object (`user:<encodedUserId>`), which serializes writes with optimistic
 * version checks, batches multi-day reads into a single RPC call, and lazily
 * imports legacy KV data at most once per key.
 *
 * Steady-state writes do NOT mirror back into KV, preserving the 1,000 writes/day
 * Cloudflare KV Free plan ceiling while leveraging the 100,000 row writes/day and
 * 5,000,000 row reads/day SQLite Durable Objects Free plan quotas.
 *
 * When `USER_COORDINATION` is unavailable (e.g. mocked unit tests or KV-only
 * environments), the KV helpers are used as a fallback.
 */
import {
  getMultipleStorageItems,
  getStorageItem,
  getStorageItemStrict,
  setStorageItem,
} from '@/lib/storage'
import {
  coordinatedRead,
  coordinatedReadMany,
  coordinatedUpdate,
  hasCoordination,
} from '@/lib/server/user-coordination'
import { APIError } from '@/lib/utils/error-handler'

export interface UpdateOptions {
  expirationSeconds?: number
}

/**
 * Read a user document. Returns null when nothing has been stored yet.
 */
export async function readUserDoc<T>(
  key: string,
  options: { strict?: boolean } = {}
): Promise<T | null> {
  if (hasCoordination()) {
    const result = await coordinatedRead(key)
    return result ? (result.value as T | null) : null
  }

  return options.strict ? getStorageItemStrict<T>(key) : getStorageItem<T>(key)
}

/**
 * Read-modify-write a user document.
 *
 * `updater` receives the current value and returns the next value, or null when
 * the document should not change. When a strict store is in use, the updater
 * may be invoked more than once (optimistic retry), so it must not have side
 * effects.
 */
export async function updateUserDoc<T>(
  key: string,
  updater: (current: T | null) => T | null,
  options: UpdateOptions = {}
): Promise<{ updated: boolean; value: T | null }> {
  const result = await coordinatedUpdate<T>(key, updater, options)

  if (result.supported) {
    if (!result.updated) {
      if (result.conflicted) {
        throw new APIError('The document was modified concurrently, please retry', 409, 'CONFLICT')
      }
      return { updated: false, value: result.value }
    }

    return { updated: true, value: result.value }
  }

  // KV fallback: strict read so a transient failure cannot wipe stored data.
  const current = await getStorageItemStrict<T>(key)
  const next = updater(current)
  if (next === null) {
    return { updated: false, value: current }
  }

  await (options.expirationSeconds
    ? setStorageItem(key, next, options.expirationSeconds)
    : setStorageItem(key, next))
  return { updated: true, value: next }
}

/**
 * Read many user documents at once (used by 30-day date-range stats reads).
 *
 * With per-user Durable Object sharding, all keys for a user execute as a single
 * batched RPC call (`readMany`) and a single SQLite `WHERE key IN (...)` query.
 */
export async function readUserDocs(keys: string[]): Promise<(unknown | null)[]> {
  if (keys.length === 0) {
    return []
  }

  if (hasCoordination()) {
    try {
      const map = await coordinatedReadMany(keys)
      if (!map) {
        return keys.map(() => null)
      }
      return keys.map((key) => (key in map ? (map[key] ?? null) : null))
    } catch (error) {
      console.error('[user-doc] Failed batched coordinated read', error)
      return keys.map(() => null)
    }
  }

  return getMultipleStorageItems(keys)
}
