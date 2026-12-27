import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getHotList, parseHotListPayload, resetHotListCache } from '@/lib/api/hot-list'
import { runWithRequestContext } from '@/lib/server/request-context'
import type { AppWorkerEnv } from '@/lib/server/env'

const mockFetch = vi.fn()
const ORIGINAL_ENV = { ...process.env }

describe('hot-list v3 client and parser', () => {
  beforeEach(() => {
    resetHotListCache()
    vi.clearAllMocks()
    process.env = { ...ORIGINAL_ENV, NODE_ENV: 'test' }
    delete (process.env as Record<string, string | undefined>).HOT_LIST_API_BASE_URL
    global.fetch = mockFetch as unknown as typeof fetch
  })

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV }
    vi.restoreAllMocks()
  })

  it('parses v3 direct array responses with camelCase hotValue and descriptions', () => {
    const items = parseHotListPayload(
      [
        {
          id: '1',
          title: '知乎热点 1',
          description: '问题摘要',
          hot: '1234 万热度',
          url: 'https://www.zhihu.com/question/1',
        },
        {
          id: '2',
          title: '抖音热点 2',
          hotValue: 1250000,
          url: 'https://www.douyin.com/search/test',
        },
      ],
      'zhihu'
    )

    expect(items).toEqual([
      {
        title: '知乎热点 1',
        url: 'https://www.zhihu.com/question/1',
        hot: '1234 万热度',
        description: '问题摘要',
      },
      {
        title: '抖音热点 2',
        url: 'https://www.douyin.com/search/test',
        hot: '125w',
      },
    ])
  })

  it('parses v3 history payload and legacy v2 envelope responses', () => {
    const historyItems = parseHotListPayload(
      {
        date: '2026-12-27',
        month: '12',
        day: '27',
        items: [
          {
            title: '历史事件',
            year: '1999',
            description: '事件描述',
            url: 'https://baike.baidu.com/item/test',
          },
        ],
      },
      'today-in-history'
    )

    expect(historyItems).toEqual([
      {
        title: '历史事件',
        url: 'https://baike.baidu.com/item/test',
        hot: '1999',
        description: '事件描述',
      },
    ])

    const v2Items = parseHotListPayload(
      {
        code: 200,
        message: 'ok',
        data: [{ title: '旧版条目', link: 'https://example.com/old', hot_value: '999' }],
      },
      'weibo'
    )

    expect(v2Items).toEqual([
      {
        title: '旧版条目',
        url: 'https://example.com/old',
        hot: '999',
      },
    ])
  })

  it('routes through the SIXTY_S_API Service Binding when available in Worker context', async () => {
    const serviceFetch = vi.fn().mockResolvedValue(
      Response.json([
        {
          title: '知乎热榜条目',
          hot: '500 万热度',
          url: 'https://www.zhihu.com/question/42',
        },
      ])
    )

    const mockEnv = {
      APP_SETTINGS_KV: {} as AppWorkerEnv['APP_SETTINGS_KV'],
      SIXTY_S_API: { fetch: serviceFetch } as unknown as Fetcher,
    } satisfies AppWorkerEnv

    const items = await runWithRequestContext(
      {
        request: new Request('https://sn.oheng.com/api/home'),
        env: mockEnv,
      },
      () => getHotList('zhihu')
    )

    expect(items).toHaveLength(1)
    expect(items[0].title).toBe('知乎热榜条目')
    expect(serviceFetch).toHaveBeenCalledTimes(1)
    expect((serviceFetch.mock.calls[0]?.[0] as Request).url).toBe(
      'https://sixty-s-api.internal/v3/zhihu?limit=30'
    )
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('honors HOT_LIST_API_BASE_URL overrides and maps today-in-history for v2 vs v3 bases', async () => {
    process.env.HOT_LIST_API_BASE_URL = 'https://custom-60s.example.com/v2'
    mockFetch.mockResolvedValueOnce(
      Response.json({
        code: 200,
        data: { items: [{ title: '历史今天', year: '2000', link: 'https://example.com/h' }] },
      })
    )

    const items = await getHotList('today-in-history')
    expect(items).toHaveLength(1)
    expect(mockFetch).toHaveBeenCalledWith(
      'https://custom-60s.example.com/v2/today-in-history',
      expect.any(Object)
    )
  })

  it('does not cache empty payloads and supports forced refresh', async () => {
    mockFetch
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([{ title: '恢复后条目', url: 'https://example.com/1' }]))
      .mockResolvedValueOnce(
        Response.json([{ title: '强制刷新条目', url: 'https://example.com/2' }])
      )

    await expect(getHotList('toutiao')).resolves.toEqual([])
    const recovered = await getHotList('toutiao')
    expect(recovered[0]?.title).toBe('恢复后条目')

    // Cached hit should not re-fetch
    const cached = await getHotList('toutiao')
    expect(cached[0]?.title).toBe('恢复后条目')
    expect(mockFetch).toHaveBeenCalledTimes(2)

    // Forced refresh bypasses cache and passes ?forceUpdate=true
    const refreshed = await getHotList('toutiao', { refresh: true })
    expect(refreshed[0]?.title).toBe('强制刷新条目')
    expect(mockFetch).toHaveBeenCalledTimes(3)
    expect(String(mockFetch.mock.calls[2]?.[0])).toContain('forceUpdate=true')
  })
})
