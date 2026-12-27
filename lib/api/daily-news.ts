import { getRuntimeMode, isNonProductionRuntime } from '@/lib/config/runtime-env'
import { fetchSixtyS, resolveSixtySTarget } from '@/lib/api/sixty-s-client'
import { logError } from '@/lib/utils/error-handler'

export interface DailyNewsItem {
  news: string[]
  tip: string
  date: string
  lunar_date: string
  image: string
  cover: string
  link: string // url to original article
  updated: string
  day_of_week: string
}

export interface AiNewsItem {
  title: string
  description: string
  pic: string
  link: string
  source: string
  date: string
}

const UPSTREAM_FETCH_TIMEOUT_MS = 8 * 1000
const suppressedDailyNewsWarnings = new Set<string>()

class DailyNewsUpstreamError extends Error {
  constructor(
    message: string,
    public statusCode?: number
  ) {
    super(message)
    this.name = 'DailyNewsUpstreamError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function getUrlHostname(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase()
  } catch {
    return null
  }
}

function isLocalHostname(hostname: string | null): boolean {
  if (!hostname) {
    return false
  }

  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local')
  )
}

function shouldSuppressOptionalUpstreamError(error: unknown, url: string): boolean {
  if (!isNonProductionRuntime()) {
    return false
  }

  if (isLocalHostname(getUrlHostname(url))) {
    return false
  }

  return (
    error instanceof DailyNewsUpstreamError ||
    error instanceof TypeError ||
    error instanceof SyntaxError
  )
}

function logOptionalUpstreamFailure(
  error: unknown,
  context: {
    action: 'fetchDailyNews' | 'fetchAiNews'
    url: string
    fallbackLabel: string
  }
) {
  if (!shouldSuppressOptionalUpstreamError(error, context.url)) {
    logError(error, context)
    return
  }

  const status =
    error instanceof DailyNewsUpstreamError && typeof error.statusCode === 'number'
      ? error.statusCode
      : 'network'
  const warningKey = `${getRuntimeMode()}:${context.action}:${context.url}:${status}`

  if (suppressedDailyNewsWarnings.has(warningKey)) {
    return
  }

  suppressedDailyNewsWarnings.add(warningKey)

  const hostname = getUrlHostname(context.url) || context.url
  console.warn(
    `[daily-news] Suppressed expected upstream ${status} from ${hostname} during ${getRuntimeMode()}; using empty ${context.fallbackLabel} fallback.`
  )
}

function parseDailyNewsPayload(json: unknown): DailyNewsItem | null {
  if (!isRecord(json)) {
    return null
  }

  const payload = isRecord(json.data) ? json.data : json
  if (!Array.isArray(payload.news)) {
    return null
  }

  const news = payload.news
    .map((entry) => {
      if (typeof entry === 'string') return entry
      if (isRecord(entry) && typeof entry.title === 'string') return entry.title
      return ''
    })
    .filter(Boolean)

  return {
    news,
    tip: asString(payload.tip),
    date: asString(payload.date),
    lunar_date: asString(payload.lunar_date || payload.lunarDate),
    image: asString(payload.image),
    cover: asString(payload.cover),
    link: asString(payload.link || payload.url),
    updated: asString(payload.updated),
    day_of_week: asString(payload.day_of_week || payload.dayOfWeek),
  }
}

function parseAiNewsPayload(json: unknown): AiNewsItem[] | null {
  if (!isRecord(json)) {
    return null
  }

  const payload = isRecord(json.data) ? json.data : json
  const rawList = Array.isArray(payload.news)
    ? payload.news
    : Array.isArray(json.news)
      ? json.news
      : null

  if (!rawList) {
    return null
  }

  const defaultDate = asString(payload.date)

  return rawList
    .map((entry): AiNewsItem | null => {
      if (!isRecord(entry)) return null
      const title = asString(entry.title).trim()
      if (!title) return null

      return {
        title,
        description: asString(entry.description || entry.detail).trim(),
        pic: asString(entry.pic || entry.cover).trim(),
        link: asString(entry.url || entry.link).trim(),
        source: asString(entry.source).trim() || 'AI News',
        date: asString(entry.date).trim() || defaultDate,
      }
    })
    .filter((item): item is AiNewsItem => item !== null)
}

export async function fetchDailyNews(): Promise<DailyNewsItem | null> {
  const { url } = resolveSixtySTarget('60s')

  try {
    const { response: res } = await fetchSixtyS('60s', {
      timeoutMs: UPSTREAM_FETCH_TIMEOUT_MS,
    })
    if (!res.ok) {
      throw new DailyNewsUpstreamError('Failed to fetch daily news', res.status)
    }

    return parseDailyNewsPayload(await res.json())
  } catch (error) {
    logOptionalUpstreamFailure(error, {
      action: 'fetchDailyNews',
      url,
      fallbackLabel: 'daily news',
    })
    return null
  }
}

const MAX_AI_NEWS_ITEMS = 25

export async function fetchAiNews(
  options: { refresh?: boolean } = {}
): Promise<AiNewsItem[] | null> {
  const requestOptions = {
    refresh: options.refresh,
    query: { all: 'true' },
  }
  const { url } = resolveSixtySTarget('ai-news', requestOptions)

  try {
    const { response: res } = await fetchSixtyS('ai-news', {
      timeoutMs: UPSTREAM_FETCH_TIMEOUT_MS,
      ...requestOptions,
    })
    if (!res.ok) {
      throw new DailyNewsUpstreamError('Failed to fetch AI news', res.status)
    }

    const items = parseAiNewsPayload(await res.json())
    return items ? items.slice(0, MAX_AI_NEWS_ITEMS) : null
  } catch (error) {
    logOptionalUpstreamFailure(error, {
      action: 'fetchAiNews',
      url,
      fallbackLabel: 'AI news',
    })
    return null
  }
}
