import { SELF } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'

describe('Cloudflare Worker /api/brief & /api/healthz', () => {
  it('serves /api/healthz with no-store and full hardening headers', async () => {
    const res = await SELF.fetch('https://sn.oheng.com/api/healthz')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.headers.get('strict-transport-security')).toContain('max-age=31536000')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(res.headers.get('permissions-policy')).toContain('camera=()')
    expect(res.headers.get('permissions-policy')).toContain('display-capture=()')

    const body = (await res.json()) as { ok: boolean; service: string; version: string }
    expect(body.ok).toBe(true)
    expect(body.service).toBe('shaking-head-news-cloudflare')
    expect(body.version.length).toBeGreaterThan(0)
  })

  it('serves /api/brief?lang=zh from SIXTY_S_API Service Binding and handles edge cache hits without immutable header errors', async () => {
    const first = await SELF.fetch('https://sn.oheng.com/api/brief?lang=zh')
    expect(first.status).toBe(200)
    expect(first.headers.get('cache-control')).toContain('s-maxage=1800')
    expect(first.headers.get('x-content-type-options')).toBe('nosniff')
    expect(first.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")

    const payload = (await first.json()) as {
      ok: boolean
      lang: string
      provider: string
      fallbackUsed: boolean
      items: Array<{ title: string }>
    }
    expect(payload.ok).toBe(true)
    expect(payload.lang).toBe('zh')
    expect(payload.provider).toBe('60s-worker')
    expect(payload.fallbackUsed).toBe(false)
    expect(payload.items).toHaveLength(4)
    expect(payload.items[0]?.title).toBe('多地推进冬季供暖与电网保供，保障居民温暖过冬')
    expect(payload.items[1]?.title).toBe('我国新建高速铁路运营里程持续刷新纪录')

    // Second request hits Cloudflare Cache API and passes through API hardening middleware cleanly.
    const second = await SELF.fetch('https://sn.oheng.com/api/brief?lang=zh')
    expect(second.status).toBe(200)
    expect(second.headers.get('x-content-type-options')).toBe('nosniff')
    const cachedPayload = (await second.json()) as { ok: boolean; items: Array<{ title: string }> }
    expect(cachedPayload.ok).toBe(true)
    expect(cachedPayload.items).toHaveLength(4)
  })

  it('enforces 30s per-lang refresh cooldown (serving no-store warm cache) and per-IP 429 rate limiting', async () => {
    const headers = { 'cf-connecting-ip': '203.0.113.55' }

    const r1 = await SELF.fetch('https://sn.oheng.com/api/brief?lang=zh&refresh=1', { headers })
    expect(r1.status).toBe(200)
    expect(r1.headers.get('cache-control')).toBe('no-store')
    expect(r1.headers.get('x-refresh-cooldown')).toBeNull()

    const r2 = await SELF.fetch('https://sn.oheng.com/api/brief?lang=zh&refresh=1', { headers })
    expect(r2.status).toBe(200)
    expect(r2.headers.get('cache-control')).toBe('no-store')
    expect(r2.headers.get('x-refresh-cooldown')).toBe('1')

    // Exhaust the 6 req/60s per-IP quota.
    for (let i = 0; i < 4; i += 1) {
      const r = await SELF.fetch('https://sn.oheng.com/api/brief?lang=zh&refresh=1', { headers })
      expect(r.status).toBe(200)
    }

    const throttled = await SELF.fetch('https://sn.oheng.com/api/brief?lang=zh&refresh=1', {
      headers,
    })
    expect(throttled.status).toBe(429)
    expect(throttled.headers.get('cache-control')).toBe('no-store')
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('returns 404 JSON with no-store for unknown /api routes', async () => {
    const res = await SELF.fetch('https://sn.oheng.com/api/does-not-exist')
    expect(res.status).toBe(404)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = (await res.json()) as { ok: boolean; error: string }
    expect(body.ok).toBe(false)
  })
})
