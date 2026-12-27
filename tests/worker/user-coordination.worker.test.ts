import { env } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import { runWithRequestContext } from '@/lib/server/request-context'
import {
  coordinatedRateLimit,
  createCoordinatedAuthStorage,
  resolveObjectNameForKey,
} from '@/lib/server/user-coordination'
import { readUserDoc, readUserDocs, updateUserDoc } from '@/lib/server/user-doc'

describe('UserCoordination Durable Object in Workers runtime', () => {
  it('colocates per-user documents into one DO per user without email punctuation collisions', () => {
    const settingsObj = resolveObjectNameForKey('user:alice.smith@example.com:settings')
    const rssObj = resolveObjectNameForKey('user:alice.smith@example.com:rss-sources')
    const statsObj = resolveObjectNameForKey('user:alice.smith@example.com:stats:2026-12-26')
    const rlObj = resolveObjectNameForKey(
      'rate-limit-action:user:alice.smith@example.com:action:add-rss'
    )
    const distinctEmailObj = resolveObjectNameForKey('user:alice_smith@example.com:settings')

    expect(settingsObj).toBe(rssObj)
    expect(settingsObj).toBe(statsObj)
    expect(settingsObj).toBe(rlObj)
    expect(settingsObj).not.toBe(distinctEmailObj)
  })

  it('bounds ephemeral auth tokens into the shared shard pool', () => {
    const shard = resolveObjectNameForKey(`better-auth:${crypto.randomUUID()}`)
    expect(shard).toMatch(/^shared-shard-\d{2}$/)
  })

  it('preserves exact string payloads for Better Auth secondaryStorage without double JSON encoding', async () => {
    await runWithRequestContext(
      {
        request: new Request('https://example.test/'),
        env,
      },
      async () => {
        const storage = createCoordinatedAuthStorage('better-auth:')
        const oauthKey = `oauth-state:${crypto.randomUUID()}`
        const sessionKey = `session:${crypto.randomUUID()}`
        const sessionPayload = JSON.stringify({
          session: { id: 's-1', userId: 'u-1' },
          user: { id: 'u-1', email: 'alice@example.com' },
        })

        await storage.set(oauthKey, 'plain-state-token-123', 60)
        await expect(storage.get(oauthKey)).resolves.toBe('plain-state-token-123')
        await expect(storage.getAndDelete(oauthKey)).resolves.toBe('plain-state-token-123')
        await expect(storage.get(oauthKey)).resolves.toBeNull()

        await storage.set(sessionKey, sessionPayload, 60)
        await expect(storage.get(sessionKey)).resolves.toBe(sessionPayload)
        await storage.delete(sessionKey)
        await expect(storage.get(sessionKey)).resolves.toBeNull()
      }
    )
  })

  it('increments counters and enforces rate limits across consecutive calls without NaN corruption', async () => {
    await runWithRequestContext(
      {
        request: new Request('https://example.test/'),
        env,
      },
      async () => {
        const storage = createCoordinatedAuthStorage('better-auth:')
        const counterKey = `counter:${crypto.randomUUID()}`

        await expect(storage.increment(counterKey, 60)).resolves.toBe(1)
        await expect(storage.increment(counterKey, 60)).resolves.toBe(2)
        await expect(storage.increment(counterKey, 60)).resolves.toBe(3)

        const rlKey = `rate-limit-user:user:${crypto.randomUUID()}`
        const first = await coordinatedRateLimit(rlKey, 2, 60)
        const second = await coordinatedRateLimit(rlKey, 2, 60)
        const third = await coordinatedRateLimit(rlKey, 2, 60)

        expect(first).toMatchObject({ success: true, remaining: 1 })
        expect(second).toMatchObject({ success: true, remaining: 0 })
        expect(third).toMatchObject({ success: false, remaining: 0 })
      }
    )
  })

  it('supports versioned updates, batched multi-day reads, and one-time legacy KV import', async () => {
    const userId = `user-${crypto.randomUUID()}@example.com`
    const legacySettingsKey = `user:${userId}:settings`
    const day1Key = `user:${userId}:stats:2026-12-25`
    const day2Key = `user:${userId}:stats:2026-12-26`
    const missingDayKey = `user:${userId}:stats:2026-12-24`

    await runWithRequestContext(
      {
        request: new Request('https://example.test/'),
        env,
      },
      async () => {
        // Seed legacy KV directly to verify lazy one-time import into DO SQLite.
        await env.APP_SETTINGS_KV.put(
          legacySettingsKey,
          JSON.stringify({ value: { userId, isPro: true, language: 'en' } })
        )

        const imported = await readUserDoc<{ userId: string; isPro: boolean; language: string }>(
          legacySettingsKey
        )
        expect(imported).toEqual({ userId, isPro: true, language: 'en' })

        await updateUserDoc(day1Key, () => ({ date: '2026-12-25', rotationCount: 12 }))
        await updateUserDoc(day2Key, () => ({ date: '2026-12-26', rotationCount: 18 }))

        const batch = await readUserDocs([missingDayKey, day1Key, day2Key])
        expect(batch).toEqual([
          null,
          { date: '2026-12-25', rotationCount: 12 },
          { date: '2026-12-26', rotationCount: 18 },
        ])
      }
    )
  })
})
