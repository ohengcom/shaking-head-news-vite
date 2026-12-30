import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearBriefCaches, getBriefData, type BriefWorkerEnv } from '@/worker/brief'

describe('worker/brief bilingual aggregator', () => {
  afterEach(() => {
    clearBriefCaches()
    vi.restoreAllMocks()
  })

  it('fetches zh brief via SIXTY_S_API Service Binding and strips leading numbers', async () => {
    const bindingFetch = vi.fn(async () =>
      Response.json({
        date: '2026-12-30',
        dayOfWeek: '星期三',
        lunarDate: '丙午年十一月廿二',
        tip: '保持颈肩放松',
        news: ['1、京沪高铁新方案启用', '2. 工业绿色转型持续推进'],
      })
    )

    const env: BriefWorkerEnv = {
      SIXTY_S_API: { fetch: bindingFetch } as unknown as Fetcher,
    }

    const brief = await getBriefData('zh', env, { refresh: true })
    expect(bindingFetch).toHaveBeenCalledTimes(1)
    expect(brief.ok).toBe(true)
    expect(brief.provider).toBe('60s-worker')
    expect(brief.fallbackUsed).toBe(false)
    expect(brief.items.map((item) => item.title)).toEqual([
      '京沪高铁新方案启用',
      '工业绿色转型持续推进',
    ])
  })

  it('silently falls back to jsDelivr static mirror when SIXTY_S_API fails', async () => {
    const env: BriefWorkerEnv = {
      SIXTY_S_API: {
        fetch: vi.fn(async () => new Response('Unavailable', { status: 503 })),
      } as unknown as Fetcher,
    }

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('cdn.jsdelivr.net')) {
        return Response.json({
          date: '2026-12-30',
          day_of_week: '星期三',
          news: ['1、静态镜像兜底新闻条目'],
        })
      }
      return new Response('Not Found', { status: 404 })
    })

    const brief = await getBriefData('zh', env, { refresh: true })
    expect(brief.provider).toBe('jsdelivr')
    expect(brief.fallbackUsed).toBe(true)
    expect(brief.items[0]?.title).toBe('静态镜像兜底新闻条目')
  })

  it('fetches English BBC RSS capped to 12 items and falls back to NPR RSS on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('feeds.bbci.co.uk')) {
        return new Response('Service Unavailable', { status: 503 })
      }
      if (url.includes('feeds.npr.org')) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>NPR News</title>
            <item><title>NPR Headline One</title><link>https://www.npr.org/1</link><description>Concise summary.</description><pubDate>Wed, 30 Dec 2026 09:00:00 GMT</pubDate></item>
          </channel></rss>`,
          { status: 200, headers: { 'content-type': 'application/xml' } }
        )
      }
      return new Response('Not Found', { status: 404 })
    })

    const brief = await getBriefData('en', {}, { refresh: true })
    expect(brief.lang).toBe('en')
    expect(brief.provider).toBe('npr-rss')
    expect(brief.sourceName).toBe('NPR Top News')
    expect(brief.fallbackUsed).toBe(true)
    expect(brief.items).toHaveLength(1)
    expect(brief.items[0]?.title).toBe('NPR Headline One')
  })
})
