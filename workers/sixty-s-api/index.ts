/**
 * Self-hosted 60s & Chinese hot-list aggregator Worker (`sixty-s-api`).
 *
 * Upstream endpoints and parsing contracts are adapted from the MIT-licensed
 * `vikiboss/60s` project (https://github.com/vikiboss/60s), trimmed to zero
 * runtime dependencies so cold start and execution stay well inside the
 * Cloudflare Workers Free plan 10 ms CPU ceiling.
 *
 * Exposed privately to `shaking-head-news-vite` via Cloudflare Service Binding
 * (`SIXTY_S_API`), serving `/v3/*` direct JSON payloads alongside `/v2/*`
 * compatibility envelopes.
 */

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

const WEIBO_COOKIE =
  'WEIBOCN_FROM=1110006030; SUB=_2AkMe1h3tf8NxqwFRmvsXxG7ia4h2wwrEieKoiuw2JRM3HRl-yT9kqnc9tRB6NVYzAmxCM1izZSWe9-xcPQmmL_NGEnIl; SUBP=0033WrSXqPxfM72-Ws9jqgMF55529P9D9WhR9EPgz3BDPWy-YHwFuiIb; MLOGIN=0; _T_WM=38152265571; XSRF-TOKEN=86baeb; M_WEIBOCN_PARAMS=luicode%3D10000011%26lfid%3D102803%26launchid%3D10000360-page_H5%26fid%3D106003type%253D25%2526t%253D3%2526disable_hot%253D1%2526filter_type%253Drealtimehot%26uicode%3D10000011'

const UPSTREAM_TIMEOUT_MS = 6_000
const MEMORY_CACHE_TTL_MS = 5 * 60 * 1000
const EDGE_CACHE_TTL_SECONDS = 10 * 60
const HISTORY_EDGE_CACHE_TTL_SECONDS = 6 * 60 * 60
const DAILY_60S_EDGE_CACHE_TTL_SECONDS = 30 * 60

interface CacheEntry {
  expiresAt: number
  value: unknown
}

const memoryCache = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<unknown>>()

interface HotBoardItem {
  id?: string
  title: string
  url: string
  hot?: string
  hotValue?: number
  description?: string
  cover?: string
}

interface HistoryPayload {
  date: string
  month: string
  day: string
  items: Array<{
    title: string
    year: string
    type: string
    description: string
    url: string
  }>
}

interface AiNewsItem {
  title: string
  description: string
  url: string
  source: string
  date: string
}

interface AiNewsPayload {
  date: string
  news: AiNewsItem[]
}

interface Daily60sPayload {
  date: string
  news: string[]
  cover: string
  tip: string
  image: string
  url: string
  link: string
  dayOfWeek: string
  day_of_week: string
  lunarDate: string
  lunar_date: string
  updated: string
}

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function formatHotScore(score: number): string {
  if (!Number.isFinite(score) || score <= 0) return ''
  return score >= 10_000 ? `${Math.round(score / 100) / 100}w` : String(Math.round(score))
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function getShanghaiDateParts(offsetDays = 0): {
  year: string
  month: string
  day: string
  iso: string
  weekday: string
} {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000)
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  })
  const parts = formatter.formatToParts(target)
  const pick = (type: string) => parts.find((p) => p.type === type)?.value || ''
  const year = pick('year')
  const month = pick('month')
  const day = pick('day')
  const weekdayMap: Record<string, string> = {
    Sun: '星期日',
    Mon: '星期一',
    Tue: '星期二',
    Wed: '星期三',
    Thu: '星期四',
    Fri: '星期五',
    Sat: '星期六',
  }
  return {
    year,
    month,
    day,
    iso: `${year}-${month}-${day}`,
    weekday: weekdayMap[pick('weekday')] || '',
  }
}

async function fetchUpstream(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<Response> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  })

  if (!response.ok) {
    throw new Error(`Upstream ${new URL(url).hostname} returned HTTP ${response.status}`)
  }

  return response
}

async function fetchUpstreamJson(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<unknown> {
  const response = await fetchUpstream(url, headers, timeoutMs)
  return response.json()
}

async function fetchUpstreamText(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<string> {
  const response = await fetchUpstream(url, headers, timeoutMs)
  return response.text()
}

function normalizeHttpsUrl(raw: unknown): string {
  const value = asString(raw).trim()
  if (!value) return ''
  if (value.startsWith('//')) return `https:${value}`
  if (value.startsWith('http://')) return `https://${value.slice('http://'.length)}`
  return value.startsWith('https://') ? value : ''
}

async function fetchDouyin(): Promise<HotBoardItem[]> {
  const body = await fetchUpstreamJson(
    'https://aweme-lq.snssdk.com/aweme/v1/hot/search/list/?aid=1128&version_code=880'
  )
  const data = isRecord(body) && isRecord(body.data) ? body.data : null
  const list = data && Array.isArray(data.word_list) ? data.word_list : []

  return list
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.word).trim()
      if (!title) return null
      const hotValue = Number(entry.hot_value ?? 0) || 0
      const wordCover = isRecord(entry.word_cover) ? entry.word_cover : null
      const coverList = wordCover && Array.isArray(wordCover.url_list) ? wordCover.url_list : []
      return {
        id: asString(entry.sentence_id),
        title,
        hotValue,
        hot: formatHotScore(hotValue),
        cover: normalizeHttpsUrl(coverList[0]),
        url: `https://www.douyin.com/search/${encodeURIComponent(title)}`,
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

async function fetchWeibo(): Promise<HotBoardItem[]> {
  // Prefer the unauthenticated web ajax endpoint first; fall back to m.weibo.cn.
  try {
    const body = await fetchUpstreamJson('https://weibo.com/ajax/side/hotSearch', {
      Referer: 'https://weibo.com/',
    })
    const data = isRecord(body) && isRecord(body.data) ? body.data : null
    const realtime = data && Array.isArray(data.realtime) ? data.realtime : []
    const items = realtime
      .filter((entry) => isRecord(entry) && !entry.is_ad)
      .map((entry): HotBoardItem | null => {
        if (!isRecord(entry)) return null
        const title = asString(entry.note || entry.word).trim()
        if (!title) return null
        const hotValue = Number(entry.num ?? entry.raw_hot ?? 0) || 0
        return {
          title,
          hotValue,
          hot: formatHotScore(hotValue),
          url: `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${title}#`)}`,
        }
      })
      .filter((item): item is HotBoardItem => item !== null)

    if (items.length > 0) {
      return items
    }
  } catch {
    // Fall back to mobile container API below.
  }

  const body = await fetchUpstreamJson(
    'https://m.weibo.cn/api/container/getIndex?containerid=106003type%3D25%26t%3D3%26disable_hot%3D1%26filter_type%3Drealtimehot',
    { Cookie: WEIBO_COOKIE }
  )
  const data = isRecord(body) && isRecord(body.data) ? body.data : null
  const cards = data && Array.isArray(data.cards) ? data.cards : []
  const firstCard = isRecord(cards[0]) ? cards[0] : null
  const cardGroup = firstCard && Array.isArray(firstCard.card_group) ? firstCard.card_group : []

  return cardGroup
    .filter((entry) => isRecord(entry) && /img_search_\d+/.test(asString(entry.pic)))
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.desc).trim()
      if (!title) return null
      return {
        title,
        hot: asString(entry.desc_extr),
        url: `https://s.weibo.com/weibo?q=${encodeURIComponent(title)}`,
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

function mapBiliItems(list: unknown[]): HotBoardItem[] {
  return list
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.keyword || entry.show_name).trim()
      if (!title) return null
      return {
        id: asString(entry.hot_id),
        title,
        url: `https://search.bilibili.com/all?keyword=${encodeURIComponent(title)}`,
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

async function fetchBili(): Promise<HotBoardItem[]> {
  try {
    const body = await fetchUpstreamJson('https://s.search.bilibili.com/main/hotword?limit=50')
    if (isRecord(body) && Array.isArray(body.list) && body.list.length > 0) {
      return mapBiliItems(body.list)
    }
  } catch {
    // Try secondary endpoint.
  }

  try {
    const body = await fetchUpstreamJson(
      'https://api.bilibili.com/x/web-interface/wbi/search/square?limit=50'
    )
    const data = isRecord(body) && isRecord(body.data) ? body.data : null
    const trending = data && isRecord(data.trending) ? data.trending : null
    if (trending && Array.isArray(trending.list) && trending.list.length > 0) {
      return mapBiliItems(trending.list)
    }
  } catch {
    // Try mobile ranking endpoint.
  }

  const body = await fetchUpstreamJson(
    'https://app.bilibili.com/x/v2/search/trending/ranking?limit=50'
  )
  const data = isRecord(body) && isRecord(body.data) ? body.data : null
  const list = data && Array.isArray(data.list) ? data.list : []
  return mapBiliItems(list.filter((entry) => isRecord(entry) && Number(entry.is_commercial) === 0))
}

async function fetchZhihu(): Promise<HotBoardItem[]> {
  const body = await fetchUpstreamJson('https://api.zhihu.com/topstory/hot-lists/total?limit=30')
  const list = isRecord(body) && Array.isArray(body.data) ? body.data : []

  return list
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry) || !isRecord(entry.target)) return null
      const target = entry.target
      const title = asString(target.title).trim()
      if (!title) return null
      const targetUrl = asString(target.url)
      const children = Array.isArray(entry.children) ? entry.children : []
      const firstChild = isRecord(children[0]) ? children[0] : null
      return {
        id: targetUrl.match(/\/(\d+)(?:\?.*)?$/)?.[1] || '',
        title,
        description: asString(target.excerpt),
        hot: asString(entry.detail_text),
        cover: normalizeHttpsUrl(firstChild?.thumbnail),
        url: targetUrl.replace('api.', 'www.').replace('questions', 'question'),
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

async function fetchBaiduHot(): Promise<HotBoardItem[]> {
  const html = await fetchUpstreamText('https://top.baidu.com/board?tab=realtime')
  const raw = html.match(/<!--s-data:([\s\S]*?)-->/)?.[1]
  if (!raw) {
    return []
  }

  const parsed = JSON.parse(raw.replace(/\\-/g, '-')) as unknown
  const data = isRecord(parsed) && isRecord(parsed.data) ? parsed.data : null
  const cards = data && Array.isArray(data.cards) ? data.cards : []
  const firstCard = isRecord(cards[0]) ? cards[0] : null
  const content = firstCard && Array.isArray(firstCard.content) ? firstCard.content : []

  return content
    .filter((entry) => isRecord(entry) && !entry.isTop)
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.word).trim()
      if (!title) return null
      const hotValue = Number(entry.hotScore ?? 0) || 0
      return {
        title,
        description: asString(entry.desc),
        hotValue,
        hot: formatHotScore(hotValue),
        cover: normalizeHttpsUrl(entry.img),
        url: `https://www.baidu.com/s?wd=${encodeURIComponent(title)}`,
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

async function fetchToutiao(): Promise<HotBoardItem[]> {
  const body = await fetchUpstreamJson(
    'https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc'
  )
  const list = isRecord(body) && Array.isArray(body.data) ? body.data : []

  return list
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.Title).trim()
      if (!title) return null
      const hotValue = Number(entry.HotValue ?? 0) || 0
      const image = isRecord(entry.Image) ? entry.Image : null
      return {
        id: asString(entry.ClusterIdStr),
        title,
        hotValue,
        hot: formatHotScore(hotValue),
        cover: normalizeHttpsUrl(image?.url),
        url: asString(entry.Url).split('?')[0].replace(/\/$/, ''),
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

async function fetchHistory(): Promise<HistoryPayload> {
  const { month, day, iso } = getShanghaiDateParts(0)
  const monthKey = `${month}${day}`
  const body = await fetchUpstreamJson(
    `https://baike.baidu.com/cms/home/eventsOnHistory/${month}.json`
  )
  const monthBucket = isRecord(body) && isRecord(body[month]) ? body[month] : null
  const todayEvents =
    monthBucket && Array.isArray(monthBucket[monthKey]) ? monthBucket[monthKey] : []

  const items = todayEvents
    .map((entry) => {
      if (!isRecord(entry)) return null
      const title = decodeHtmlEntities(asString(entry.title))
      if (!title) return null
      let description = decodeHtmlEntities(asString(entry.desc))
      if (description && !description.endsWith('.') && !description.endsWith('。')) {
        description += '...'
      }
      return {
        title,
        year: asString(entry.year),
        type: asString(entry.type) || 'event',
        description,
        url: asString(entry.link),
      }
    })
    .filter((item): item is HistoryPayload['items'][number] => item !== null)
    .sort((a, b) => Number(a.year) - Number(b.year))

  return { date: iso, month, day, items }
}

async function fetchQuark(): Promise<HotBoardItem[]> {
  const body = await fetchUpstreamJson(
    'https://iflow.quark.cn/iflow/api/v1/article/aggregation?aggregation_id=16665090098771297825&count=50&bottom_pos=0'
  )
  const data = isRecord(body) && isRecord(body.data) ? body.data : null
  const articles = data && Array.isArray(data.articles) ? data.articles : []

  return articles
    .map((entry): HotBoardItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.title).trim()
      const id = asString(entry.id)
      if (!title || !id) return null
      const thumbs = Array.isArray(entry.thumbnails) ? entry.thumbnails : []
      const images = Array.isArray(entry.images) ? entry.images : []
      const coverObj = [...thumbs, ...images].find((img) => isRecord(img) && asString(img.url))
      return {
        id,
        title,
        description: asString(entry.summary)
          .replace(/[，；,;。]?(查看)?((更多)|(详情))(>>)?/, '。')
          .replace(/>>/, '。'),
        cover: isRecord(coverObj) ? normalizeHttpsUrl(coverObj.url) : '',
        url: `https://123.quark.cn/detail?item_id=${id}`,
      }
    })
    .filter((item): item is HotBoardItem => item !== null)
}

function normalizeAiBotDate(dateText: string, fallbackIso: string): string {
  const match = dateText.match(/(\d+)月(\d+)[日·]?/)
  if (!match) return fallbackIso
  const year = fallbackIso.slice(0, 4) || getShanghaiDateParts(0).year
  return `${year}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`
}

function parseAiBotHtml(html: string): AiNewsItem[] {
  const items: AiNewsItem[] = []
  const fallbackIso = getShanghaiDateParts(0).iso
  const dateSections = html.split(/<div[^>]*class="[^"]*news-date[^"]*"[^>]*>/i)

  for (let i = 1; i < dateSections.length; i += 1) {
    const section = dateSections[i]
    const dateEndIdx = section.indexOf('</div>')
    const rawDateText = dateEndIdx >= 0 ? decodeHtmlEntities(section.slice(0, dateEndIdx)) : ''
    const normalizedDate = normalizeAiBotDate(rawDateText, fallbackIso)
    const itemChunks = section.split(/<div[^>]*class="[^"]*news-item[^"]*"[^>]*>/i)

    for (let j = 1; j < itemChunks.length; j += 1) {
      const chunk = itemChunks[j]
      const linkMatch = chunk.match(/<h2[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
      if (!linkMatch) continue

      const rawHref = linkMatch[1].trim()
      const title = decodeHtmlEntities(linkMatch[2])
      if (!title) continue

      const descMatch = chunk.match(/<p[^>]*class="[^"]*text-muted[^"]*"[^>]*>([\s\S]*?)<\/p>/i)
      const sourceMatch = chunk.match(
        /<span[^>]*class="[^"]*news-time[^"]*"[^>]*>([\s\S]*?)<\/span>/i
      )
      const source = sourceMatch
        ? decodeHtmlEntities(sourceMatch[1]).replace(/^来源[:：]\s*/, '')
        : 'AI-Bot'

      // Strip the trailing `<span class="news-time">...</span>` before extracting description text.
      const rawDescHtml = descMatch
        ? descMatch[1].replace(/<span[^>]*class="[^"]*news-time[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
        : ''
      const description = decodeHtmlEntities(rawDescHtml)

      items.push({
        title,
        description,
        url: rawHref.startsWith('http') ? rawHref : `https://ai-bot.cn${rawHref}`,
        source: source || 'AI-Bot',
        date: normalizedDate,
      })
    }
  }

  return items
}

async function fetchItNewsRss(limit = 30): Promise<AiNewsItem[]> {
  const xml = await fetchUpstreamText('https://www.ithome.com/rss/')
  const items: AiNewsItem[] = []
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)

  for (const match of itemMatches) {
    const block = match[1]
    const title = decodeHtmlEntities(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '')
    const url = decodeHtmlEntities(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '')
    const rawDesc = decodeHtmlEntities(
      block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || ''
    )
    const pubDate = decodeHtmlEntities(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '')
    const parsedDate = pubDate ? new Date(pubDate) : new Date()
    const date = Number.isNaN(parsedDate.getTime())
      ? getShanghaiDateParts(0).iso
      : parsedDate.toISOString().slice(0, 10)

    if (title && url) {
      items.push({
        title,
        description: rawDesc.length > 300 ? `${rawDesc.slice(0, 300)}...` : rawDesc,
        url,
        source: 'IT之家',
        date,
      })
    }

    if (items.length >= limit) {
      break
    }
  }

  return items
}

async function fetchAiNews(all = false): Promise<AiNewsPayload> {
  try {
    const html = await fetchUpstreamText('https://ai-bot.cn/daily-ai-news/')
    const parsed = parseAiBotHtml(html)
    if (parsed.length > 0) {
      if (all) {
        return { date: 'all', news: parsed.slice(0, 50) }
      }
      const latestDate = parsed[0].date
      const latestItems = parsed.filter((item) => item.date === latestDate)
      return {
        date: latestDate,
        news: latestItems.length >= 5 ? latestItems : parsed.slice(0, 20),
      }
    }
  } catch {
    // Fall back to IT Home RSS so the IT/AI tab stays populated if ai-bot.cn is unreachable.
  }

  const itNews = await fetchItNewsRss(25)
  return {
    date: itNews[0]?.date || getShanghaiDateParts(0).iso,
    news: itNews,
  }
}

async function fetchDaily60s(): Promise<Daily60sPayload> {
  const candidates = [0, -1, -2].map((offset) => getShanghaiDateParts(offset))

  for (const candidate of candidates) {
    const urls = [
      `https://cdn.jsdmirror.com/gh/vikiboss/60s-static-host@main/static/60s/${candidate.iso}.json`,
      `https://raw.githubusercontent.com/vikiboss/60s-static-host/main/static/60s/${candidate.iso}.json`,
    ]

    for (const url of urls) {
      try {
        const body = await fetchUpstreamJson(url, {}, 3_500)
        if (!isRecord(body) || !Array.isArray(body.news) || body.news.length === 0) {
          continue
        }
        const news = body.news.map((item) => asString(item)).filter(Boolean)
        if (news.length === 0) continue
        const link = asString(body.link)
        return {
          date: asString(body.date) || candidate.iso,
          news,
          cover: asString(body.cover),
          tip: asString(body.tip),
          image: asString(body.image),
          url: link,
          link,
          dayOfWeek: candidate.weekday,
          day_of_week: candidate.weekday,
          lunarDate: asString(body.lunar_date),
          lunar_date: asString(body.lunar_date),
          updated: asString(body.updated),
        }
      } catch {
        // Try next mirror or previous day.
      }
    }
  }

  throw new Error('Unable to load recent 60s daily brief')
}

function getDefaultCache(): Cache | null {
  try {
    const storage = globalThis.caches as (CacheStorage & { default?: Cache }) | undefined
    return storage?.default ?? null
  } catch {
    return null
  }
}

function isNonEmptyPayload(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0
  if (isRecord(value)) {
    if (Array.isArray(value.items)) return value.items.length > 0
    if (Array.isArray(value.news)) return value.news.length > 0
    return Object.keys(value).length > 0
  }
  return false
}

async function resolveCached<T>(
  cacheKey: string,
  edgeTtlSeconds: number,
  forceRefresh: boolean,
  ctx: ExecutionContext,
  loader: () => Promise<T>
): Promise<T> {
  if (!forceRefresh) {
    const mem = memoryCache.get(cacheKey)
    if (mem && Date.now() < mem.expiresAt) {
      return mem.value as T
    }

    const edgeCache = getDefaultCache()
    if (edgeCache) {
      try {
        const cached = await edgeCache.match(new Request(`https://sixty-s-api.cache/${cacheKey}`))
        if (cached) {
          const parsed = (await cached.json()) as T
          memoryCache.set(cacheKey, { expiresAt: Date.now() + MEMORY_CACHE_TTL_MS, value: parsed })
          return parsed
        }
      } catch {
        // Ignore edge cache read failures.
      }
    }
  }

  const existing = inFlight.get(cacheKey)
  if (existing) {
    return existing as Promise<T>
  }

  const pending = (async () => {
    const value = await loader()
    if (isNonEmptyPayload(value)) {
      memoryCache.set(cacheKey, { expiresAt: Date.now() + MEMORY_CACHE_TTL_MS, value })
      const edgeCache = getDefaultCache()
      if (edgeCache) {
        const cacheReq = new Request(`https://sixty-s-api.cache/${cacheKey}`)
        const cacheRes = new Response(JSON.stringify(value), {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': `public, max-age=${edgeTtlSeconds}`,
          },
        })
        ctx.waitUntil(edgeCache.put(cacheReq, cacheRes).catch(() => {}))
      }
    }
    return value
  })()

  inFlight.set(cacheKey, pending)
  try {
    return await pending
  } finally {
    inFlight.delete(cacheKey)
  }
}

function jsonResponse(payload: unknown, status = 200, cacheMaxAge = 0): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cacheMaxAge > 0 ? `public, max-age=${cacheMaxAge}` : 'no-store',
    },
  })
}

const ROUTE_HANDLERS: Record<string, { ttlSeconds: number; load: (url: URL) => Promise<unknown> }> =
  {
    douyin: { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchDouyin },
    weibo: { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchWeibo },
    bili: { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchBili },
    zhihu: { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchZhihu },
    'baidu/hot': { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchBaiduHot },
    toutiao: { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchToutiao },
    history: { ttlSeconds: HISTORY_EDGE_CACHE_TTL_SECONDS, load: fetchHistory },
    'today-in-history': { ttlSeconds: HISTORY_EDGE_CACHE_TTL_SECONDS, load: fetchHistory },
    quark: { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: fetchQuark },
    'ai-news': {
      ttlSeconds: EDGE_CACHE_TTL_SECONDS,
      load: (url) =>
        fetchAiNews(url.searchParams.get('all') === 'true' || url.searchParams.get('all') === '1'),
    },
    'it-news': { ttlSeconds: EDGE_CACHE_TTL_SECONDS, load: () => fetchItNewsRss(30) },
    '60s': { ttlSeconds: DAILY_60S_EDGE_CACHE_TTL_SECONDS, load: fetchDaily60s },
  }

export default {
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse(
        { error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } },
        405
      )
    }

    const url = new URL(request.url)
    const pathname = url.pathname.replace(/\/+$/, '') || '/'

    if (pathname === '/' || pathname === '/health') {
      return jsonResponse({
        ok: true,
        service: 'sixty-s-api',
        routes: Object.keys(ROUTE_HANDLERS).map((key) => `/v3/${key}`),
      })
    }

    const match = pathname.match(/^\/(v2|v3)\/(.+)$/)
    if (!match) {
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Endpoint not found' } }, 404)
    }

    const [, version, routeKey] = match
    const handler = ROUTE_HANDLERS[routeKey]
    if (!handler) {
      return jsonResponse(
        { error: { code: 'NOT_FOUND', message: `Unknown route: ${routeKey}` } },
        404
      )
    }

    const forceRefresh =
      url.searchParams.get('refresh') === '1' || url.searchParams.get('force') === '1'
    const cacheKey =
      routeKey === 'ai-news' &&
      (url.searchParams.get('all') === '1' || url.searchParams.get('all') === 'true')
        ? 'ai-news:all'
        : routeKey === 'today-in-history'
          ? 'history'
          : routeKey

    try {
      const data = await resolveCached(cacheKey, handler.ttlSeconds, forceRefresh, ctx, () =>
        handler.load(url)
      )

      const maxAge = isNonEmptyPayload(data) ? handler.ttlSeconds : 0
      if (version === 'v2') {
        return jsonResponse({ code: 200, message: 'ok', data }, 200, maxAge)
      }

      return jsonResponse(data, 200, maxAge)
    } catch (error) {
      console.error(
        JSON.stringify({
          service: 'sixty-s-api',
          route: pathname,
          error: error instanceof Error ? error.message : String(error),
        })
      )
      return jsonResponse(
        {
          error: {
            code: 'UPSTREAM_ERROR',
            message: error instanceof Error ? error.message : 'Upstream fetch failed',
          },
        },
        502
      )
    }
  },
}
