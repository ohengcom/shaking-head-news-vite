import { afterEach, describe, expect, it } from 'vitest'
import {
  checkMemoryRateLimit,
  getClientIpKey,
  resetRateLimiters,
  tryConsumeRefreshCooldown,
} from '@/worker/rate-limit'

describe('worker rate-limit & IP extraction', () => {
  afterEach(() => {
    resetRateLimiters()
  })

  it('prefers CF-Connecting-IP and falls back to rightmost X-Forwarded-For', () => {
    const withCf = new Request('https://sn.oheng.com/api/brief', {
      headers: {
        'cf-connecting-ip': '203.0.113.9',
        'x-forwarded-for': '1.1.1.1, 2.2.2.2',
      },
    })
    expect(getClientIpKey(withCf)).toBe('203.0.113.9')

    const spoofed = new Request('https://sn.oheng.com/api/brief', {
      headers: {
        'x-forwarded-for': '9.9.9.9, 198.51.100.42',
      },
    })
    expect(getClientIpKey(spoofed)).toBe('198.51.100.42')
  })

  it('enforces sliding-window limit and recovers after window expiry', () => {
    const t0 = 1_700_000_000_000
    expect(checkMemoryRateLimit('ip:1', { limit: 2, windowSeconds: 60 }, t0).allowed).toBe(true)
    expect(checkMemoryRateLimit('ip:1', { limit: 2, windowSeconds: 60 }, t0 + 1000).allowed).toBe(
      true
    )
    const blocked = checkMemoryRateLimit('ip:1', { limit: 2, windowSeconds: 60 }, t0 + 2000)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)

    expect(checkMemoryRateLimit('ip:1', { limit: 2, windowSeconds: 60 }, t0 + 61_000).allowed).toBe(
      true
    )
  })

  it('enforces per-scope refresh cooldown', () => {
    const t0 = 1_700_000_000_000
    expect(tryConsumeRefreshCooldown('zh', 30_000, t0).allowed).toBe(true)
    expect(tryConsumeRefreshCooldown('zh', 30_000, t0 + 5_000).allowed).toBe(false)
    expect(tryConsumeRefreshCooldown('zh', 30_000, t0 + 31_000).allowed).toBe(true)
  })
})
