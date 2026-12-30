import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchBrief } from '@/src/lib/brief-client'
import { saveCachedBrief } from '@/src/lib/lab-storage'
import type { BriefApiResponse } from '@/src/types/brief'

const mockZhPayload: BriefApiResponse = {
  ok: true,
  lang: 'zh',
  date: '2026-12-30',
  sourceName: '每日 60s 简报',
  provider: '60s-worker',
  fallbackUsed: false,
  generatedAt: '2026-12-30T08:00:00.000Z',
  items: [{ id: 'zh-1', title: '缓存命中条目', source: '每日 60s 简报' }],
}

describe('brief-client 3-tier Free Plan caching', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('serves localStorage-cached brief with zero network calls', async () => {
    saveCachedBrief('zh', mockZhPayload)
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const result = await fetchBrief('zh')
    expect(result.fromCache).toBe(true)
    expect(result.data?.items[0]?.title).toBe('缓存命中条目')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('bypasses localStorage cache on refresh=true and handles 429 cleanly', async () => {
    saveCachedBrief('zh', mockZhPayload)
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: false }), { status: 429 }))

    const result = await fetchBrief('zh', { refresh: true })
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/brief?lang=zh&refresh=1',
      expect.objectContaining({ cache: 'no-store' })
    )
    expect(result.rateLimited).toBe(true)
    expect(result.data).toBeNull()
  })
})
