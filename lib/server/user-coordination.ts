import { getCurrentEnv } from '@/lib/server/request-context'

/**
 * RPC surface of the `UserCoordination` Durable Object.
 *
 * The stub is typed structurally instead of via the class type: the class
 * extends `DurableObject` from the `cloudflare:workers` module while global
 * `DurableObjectNamespace` comes from `@cloudflare/workers-types`, and mixing
 * the two collapses the RPC surface to `never`. The methods below are the
 * contract the object implements in `worker/user-coordination.ts`.
 */
export interface CoordinationStubLike {
  read(key: string): Promise<{ value: unknown; version: number }>
  readMany(keys: string[]): Promise<Record<string, unknown>>
  write(
    key: string,
    expectedVersion: number,
    value: unknown,
    expirationSeconds?: number
  ): Promise<{ written: boolean; version: number }>
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttl?: number): Promise<void>
  delete(key: string): Promise<void>
  getAndDelete(key: string): Promise<string | null>
  increment(key: string, ttl: number): Promise<number>
  rateLimit(
    key: string,
    limit: number,
    window: number
  ): Promise<{ success: boolean; remaining: number; reset: number }>
}

const MAX_UPDATE_ATTEMPTS = 5
const SHARED_SHARD_COUNT = 16

const USER_DOC_KEY_PATTERN = /^user:(.+):(settings|rss-sources)$/
const USER_STATS_KEY_PATTERN = /^user:(.+):stats:\d{4}-\d{2}-\d{2}$/
const USER_ACTION_RL_KEY_PATTERN = /^rate-limit-action:user:(.+):action:[^:]+$/
const USER_RL_KEY_PATTERN = /^rate-limit-user:user:(.+)$/

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Deterministically map a storage or rate-limit key to its Durable Object name:
 * - Every per-user document and rate-limit key colocates inside `user:<encodedUserId>`,
 *   avoiding collision across emails with dots/pluses and collapsing multi-day
 *   stats reads into a single DO RPC call.
 * - Ephemeral non-user keys (such as Better Auth OAuth state and session tokens)
 *   hash into a fixed pool of 16 shards so random tokens never spawn unbounded
 *   orphan SQLite Durable Objects on the Workers Free plan.
 */
export function resolveObjectNameForKey(key: string): string {
  const userId =
    USER_DOC_KEY_PATTERN.exec(key)?.[1] ??
    USER_STATS_KEY_PATTERN.exec(key)?.[1] ??
    USER_ACTION_RL_KEY_PATTERN.exec(key)?.[1] ??
    USER_RL_KEY_PATTERN.exec(key)?.[1]

  if (userId) {
    return `user:${encodeURIComponent(userId).slice(0, 512)}`
  }

  const shardIndex = fnv1aHash(key) % SHARED_SHARD_COUNT
  return `shared-shard-${String(shardIndex).padStart(2, '0')}`
}

function getNamespace(): DurableObjectNamespace | null {
  return (getCurrentEnv()?.USER_COORDINATION as unknown as DurableObjectNamespace) ?? null
}

function getStub(name: string): CoordinationStubLike | null {
  const namespace = getNamespace()
  if (!namespace) return null
  return namespace.getByName(name) as unknown as CoordinationStubLike
}

export function hasCoordination(): boolean {
  return getNamespace() !== null
}

export async function coordinatedRead(
  key: string
): Promise<{ value: unknown; version: number } | null> {
  const stub = getStub(resolveObjectNameForKey(key))
  if (!stub) return null
  return stub.read(key)
}

export async function coordinatedReadMany(keys: string[]): Promise<Record<string, unknown> | null> {
  if (!hasCoordination()) return null
  if (keys.length === 0) return {}

  const keysByObjectName = new Map<string, string[]>()
  for (const key of keys) {
    const objectName = resolveObjectNameForKey(key)
    const bucket = keysByObjectName.get(objectName)
    if (bucket) {
      bucket.push(key)
    } else {
      keysByObjectName.set(objectName, [key])
    }
  }

  const merged: Record<string, unknown> = {}
  await Promise.all(
    Array.from(keysByObjectName.entries()).map(async ([objectName, shardKeys]) => {
      const stub = getStub(objectName)
      if (!stub) return
      const shardResult = await stub.readMany(shardKeys)
      Object.assign(merged, shardResult)
    })
  )

  return merged
}

export async function coordinatedWrite(
  key: string,
  expectedVersion: number,
  value: unknown,
  expirationSeconds?: number
): Promise<{ written: boolean; version: number } | null> {
  const stub = getStub(resolveObjectNameForKey(key))
  if (!stub) return null
  return stub.write(key, expectedVersion, value, expirationSeconds)
}

export interface CoordinatedUpdateResult<T> {
  supported: boolean
  updated: boolean
  value: T | null
  /** True when every retry lost the version race (not a no-op). */
  conflicted?: boolean
}

export async function coordinatedUpdate<T>(
  key: string,
  updater: (current: T | null) => T | null,
  options?: { expirationSeconds?: number; attempts?: number }
): Promise<CoordinatedUpdateResult<T>> {
  const stub = getStub(resolveObjectNameForKey(key))
  if (!stub) return { supported: false, updated: false, value: null }

  const attempts = options?.attempts ?? MAX_UPDATE_ATTEMPTS

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const current = await stub.read(key)
    const next = updater(current.value === null ? null : (current.value as T))
    if (next === null) return { supported: true, updated: false, value: current.value as T | null }

    const result = await stub.write(key, current.version, next, options?.expirationSeconds)
    if (result.written) return { supported: true, updated: true, value: next }
  }

  return { supported: true, updated: false, value: null, conflicted: true }
}

export async function coordinatedRateLimit(
  identifier: string,
  limit: number,
  window: number
): Promise<{ success: boolean; remaining: number; reset: number } | null> {
  const stub = getStub(resolveObjectNameForKey(identifier))
  if (!stub) return null
  return stub.rateLimit(identifier, limit, window)
}

export function createCoordinatedAuthStorage(prefix: string) {
  const stubFor = (key: string) => getStub(resolveObjectNameForKey(`${prefix}${key}`))

  return {
    get: async (key: string) => {
      const stub = stubFor(key)
      if (!stub) return null
      return stub.get(`${prefix}${key}`)
    },
    set: async (key: string, value: string, ttl?: number) => {
      const stub = stubFor(key)
      if (!stub) throw new Error('USER_COORDINATION is not available')
      await stub.set(`${prefix}${key}`, value, ttl)
    },
    delete: async (key: string) => {
      const stub = stubFor(key)
      if (!stub) throw new Error('USER_COORDINATION is not available')
      await stub.delete(`${prefix}${key}`)
    },
    getAndDelete: async (key: string) => {
      const stub = stubFor(key)
      if (!stub) return null
      return stub.getAndDelete(`${prefix}${key}`)
    },
    increment: async (key: string, ttl: number) => {
      const stub = stubFor(key)
      if (!stub) throw new Error('USER_COORDINATION is not available')
      return stub.increment(`${prefix}${key}`, ttl)
    },
  }
}
