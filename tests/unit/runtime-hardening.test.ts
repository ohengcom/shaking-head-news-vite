import { afterEach, describe, expect, it, vi } from 'vitest'
import { canHardReloadNow } from '@/src/components/runtime-recovery'
import { loadCachedBrief, saveCachedBrief } from '@/src/lib/lab-storage'
import { sanitizeExternalUrl } from '@/src/lib/utils'
import { checkMemoryRateLimit, getClientIpKey, resetRateLimiters } from '@/worker/rate-limit'

describe('security & runtime hardening invariants', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    resetRateLimiters()
  })

  it('sanitizes external URLs including malformed protocol-relative and credentialed URLs', () => {
    expect(sanitizeExternalUrl('https://sn.oheng.com/guide')).toBe('https://sn.oheng.com/guide')
    expect(sanitizeExternalUrl('//example.com/news')).toBe('https://example.com/news')
    expect(sanitizeExternalUrl('//')).toBe('')
    expect(sanitizeExternalUrl('//user:pass@example.com/x')).toBe('')
    expect(sanitizeExternalUrl('https://user:pass@example.com/x')).toBe('')
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('')
    expect(sanitizeExternalUrl('data:text/html,<h1>x</h1>')).toBe('')
  })

  it('refuses hard reload when sessionStorage throws (strict privacy mode)', () => {
    vi.spyOn(window.sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(canHardReloadNow()).toBe(false)
  })

  it('invalidates cached briefs when system clock moves backward', () => {
    const savedAt = 1_800_000_000_000
    saveCachedBrief(
      'en',
      {
        ok: true,
        lang: 'en',
        date: '2027-01-02',
        sourceName: 'BBC Top Stories',
        provider: 'bbc-rss',
        fallbackUsed: false,
        generatedAt: new Date(savedAt).toISOString(),
        items: [{ id: '1', title: 'Test headline', source: 'BBC Top Stories' }],
      },
      savedAt
    )

    expect(loadCachedBrief('en', savedAt + 1000)).not.toBeNull()
    expect(loadCachedBrief('en', savedAt - 5000)).toBeNull()
  })

  it('normalizes IPv6 addresses to /64 prefixes and batch-evicts at capacity', () => {
    const req1 = new Request('https://sn.oheng.com/api/brief', {
      headers: { 'cf-connecting-ip': '2001:db8:abcd:0012::1' },
    })
    const req2 = new Request('https://sn.oheng.com/api/brief', {
      headers: { 'cf-connecting-ip': '2001:db8:abcd:12:ffff::99' },
    })
    expect(getClientIpKey(req1)).toBe('2001:0db8:abcd:0012::/64')
    expect(getClientIpKey(req1)).toBe(getClientIpKey(req2))

    // Exercise cap pruning cleanly without throwing or thrashing
    const now = Date.now()
    for (let i = 0; i < 4105; i += 1) {
      const res = checkMemoryRateLimit(`ip-${i}`, { limit: 6, windowSeconds: 60 }, now)
      expect(res.allowed).toBe(true)
    }
  })
})
