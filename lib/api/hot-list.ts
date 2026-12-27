import {
  HOT_LIST_SOURCES,
  type HotItem,
  type HotListResponse,
  type HotListSourceId,
} from '@/lib/constants/hot-list-sources'
import { fetchSixtyS } from '@/lib/api/sixty-s-client'

export { HOT_LIST_SOURCES, type HotItem, type HotListResponse, type HotListSourceId }

const V3_PATH_MAP: Record<string, string> = {
  baidu: 'baidu/hot',
  bilibili: 'bili',
  'today-in-history': 'history',
  'it-news': 'it-news',
  juejin: 'juejin',
  netease: 'netease',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toHotString(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim()
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value >= 10_000 ? `${Math.round(value / 100) / 100}w` : String(Math.round(value))
  }

  return ''
}

function mapHotItem(item: unknown): HotItem | null {
  if (!isRecord(item) || typeof item.title !== 'string') {
    return null
  }

  const title = item.title.trim()
  if (!title) {
    return null
  }

  const url =
    (typeof item.url === 'string' && item.url.trim()) ||
    (typeof item.link === 'string' && item.link.trim()) ||
    ''
  const hot =
    toHotString(item.hot) ||
    toHotString(item.hotValue) ||
    toHotString(item.hot_value) ||
    toHotString(item.hot_value_desc) ||
    toHotString(item.year)
  const description = typeof item.description === 'string' ? item.description.trim() : ''

  return {
    title,
    url,
    ...(hot ? { hot } : {}),
    ...(description ? { description } : {}),
  }
}

const HOT_LIST_CACHE_TTL_MS = 5 * 60 * 1000
// Hot lists are identical for every visitor, so a shared per-colo Cache API
// entry shields the upstream API when many users hit /api/home at once.
const HOT_LIST_EDGE_CACHE_TTL_SECONDS = 10 * 60
const HOT_LIST_FETCH_TIMEOUT_MS = 8 * 1000
const hotListCache = new Map<string, { expiresAt: number; items: HotItem[] }>()

export function resetHotListCache(): void {
  hotListCache.clear()
}

interface EdgeCacheLike {
  match: (request: Request) => Promise<Response | undefined>
  put: (request: Request, response: Response) => Promise<undefined>
}

function getEdgeCache(): EdgeCacheLike | null {
  try {
    const cacheStorage = (globalThis as { caches?: { default?: EdgeCacheLike } }).caches
    return cacheStorage?.default ?? null
  } catch {
    return null
  }
}

function getHotListApiPath(sourceId: string): string {
  return V3_PATH_MAP[sourceId] || sourceId
}

function getHotListCacheRequest(sourceId: string): Request {
  return new Request(`https://hot-list.internal/v3/${getHotListApiPath(sourceId)}`, {
    method: 'GET',
  })
}

function getCachedHotList(sourceId: string): HotItem[] | null {
  const cached = hotListCache.get(sourceId)
  if (!cached) {
    return null
  }

  if (Date.now() >= cached.expiresAt) {
    hotListCache.delete(sourceId)
    return null
  }

  return cached.items
}

function setCachedHotList(sourceId: string, items: HotItem[]): void {
  if (items.length === 0) {
    return
  }

  // Hot lists change slowly; a short per-isolate cache keeps /api/home well
  // below the Workers free-tier subrequest limit and shields the upstream.
  hotListCache.set(sourceId, {
    expiresAt: Date.now() + HOT_LIST_CACHE_TTL_MS,
    items,
  })
}

export function parseHotListPayload(data: unknown, sourceId: string): HotItem[] {
  // v3 direct array payload (douyin, weibo, bili, zhihu, baidu/hot, toutiao, quark, it-news)
  if (Array.isArray(data)) {
    return data.map(mapHotItem).filter((item): item is HotItem => Boolean(item))
  }

  if (!isRecord(data)) {
    return []
  }

  // Unwrap v2 `{ code, message, data }` envelope when present
  const unwrapped = 'data' in data ? data.data : data

  if (Array.isArray(unwrapped)) {
    return unwrapped.map(mapHotItem).filter((item): item is HotItem => Boolean(item))
  }

  // Handle "today-in-history" / `/v3/history` structure (`{ date, items: [...] }`)
  if (isRecord(unwrapped) && Array.isArray(unwrapped.items)) {
    return unwrapped.items.map(mapHotItem).filter((item): item is HotItem => Boolean(item))
  }

  // Fallback for unexpected wrapped object shapes on non-history sources
  if (sourceId === 'today-in-history' && Array.isArray(data.items)) {
    return data.items.map(mapHotItem).filter((item): item is HotItem => Boolean(item))
  }

  return []
}

async function readEdgeCachedHotList(sourceId: string): Promise<HotItem[] | null> {
  const cache = getEdgeCache()
  if (!cache) {
    return null
  }

  try {
    const cached = await cache.match(getHotListCacheRequest(sourceId))
    if (!cached) {
      return null
    }

    const items = parseHotListPayload(await cached.json(), sourceId)
    if (items.length === 0) {
      return null
    }

    setCachedHotList(sourceId, items)
    return items
  } catch {
    return null
  }
}

async function writeEdgeCachedHotList(sourceId: string, data: unknown): Promise<void> {
  const cache = getEdgeCache()
  if (!cache) {
    return
  }

  try {
    await cache.put(
      getHotListCacheRequest(sourceId),
      new Response(JSON.stringify(data), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `public, max-age=${HOT_LIST_EDGE_CACHE_TTL_SECONDS}`,
        },
      })
    )
  } catch {
    // Edge cache writes are best-effort; the per-isolate cache still applies.
  }
}

export async function getHotList(
  sourceId: string,
  options: { refresh?: boolean } = {}
): Promise<HotItem[]> {
  if (!options.refresh) {
    const cached = getCachedHotList(sourceId)
    if (cached) {
      return cached
    }

    const edgeCached = await readEdgeCachedHotList(sourceId)
    if (edgeCached) {
      return edgeCached
    }
  }

  try {
    const apiPath = getHotListApiPath(sourceId)
    const { response: res } = await fetchSixtyS(apiPath, {
      timeoutMs: HOT_LIST_FETCH_TIMEOUT_MS,
      refresh: options.refresh,
      ...(sourceId === 'today-in-history' ? {} : { query: { limit: '30' } }),
    })

    if (!res.ok) {
      throw new Error(`Failed to fetch ${sourceId} hot list (HTTP ${res.status})`)
    }

    const data = await res.json()
    const items = parseHotListPayload(data, sourceId)

    if (items.length > 0) {
      setCachedHotList(sourceId, items)
      await writeEdgeCachedHotList(sourceId, data)
    }

    return items
  } catch (error) {
    console.error(`Error fetching hot list for ${sourceId}:`, error)
    return []
  }
}
