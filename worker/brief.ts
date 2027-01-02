/**
 * Bilingual brief aggregator for Cloudflare Workers Free Plan.
 *
 * - `zh`: Self-hosted `60s` Worker via Cloudflare Service Binding (`SIXTY_S_API`)
 *   with optional external URL override and fallback to static mirrors
 *   (`cdn.jsdelivr.net` -> `raw.githubusercontent.com`) across Shanghai date offsets.
 * - `en`: BBC Top Stories RSS with fallback to NPR Top News RSS through
 *   SSRF-safe HTTPS fetching and bounded streaming XML parsing.
 *
 * Stores ONLY plain settled JSON values in isolate memory (never cross-request
 * active I/O Promises, preserving workerd IoContext request isolation) with
 * 1-hour stale-while-error fallback and bounded total wall-clock deadlines.
 */

import type { BriefApiResponse, BriefItem, BriefLanguage, BriefProvider } from '@/src/types/brief'
import { decodeHtmlEntities, parseFeedXml, readBoundedBodyText } from './rss'
import { safeFetchHttps } from './safe-fetch'

export interface BriefWorkerEnv {
  ASSETS?: Fetcher
  SIXTY_S_API?: Fetcher
  SIXTY_S_WORKER_ENABLED?: string
  SIXTY_S_WORKER_BASE_URL?: string
  SIXTY_S_WORKER_API_KEY?: string
  HOT_LIST_API_BASE_URL?: string
  HOT_LIST_API_KEY?: string
  NODE_ENV?: string
}

const SERVICE_BINDING_ORIGIN = 'https://sixty-s-api.internal'
const WORKER_TIMEOUT_MS = 4_500
const MIRROR_TIMEOUT_MS = 3_500
const MIRROR_TOTAL_BUDGET_MS = 10_000
const RSS_TIMEOUT_MS = 5_000
const MAX_JSON_BYTES = 256 * 1024 // 256 KiB
const MAX_RSS_BYTES = 1024 * 1024 // 1 MiB

const ZH_BRIEF_TTL_MS = 30 * 60 * 1000
const EN_BRIEF_TTL_MS = 15 * 60 * 1000
const STALE_GRACE_MS = 60 * 60 * 1000
const MAX_CACHE_ENTRIES = 16

const ENGLISH_BRIEF_PRIMARY = {
  url: 'https://feeds.bbci.co.uk/news/rss.xml',
  sourceName: 'BBC Top Stories',
  provider: 'bbc-rss' as const,
}

const ENGLISH_BRIEF_FALLBACK = {
  url: 'https://feeds.npr.org/1001/rss.xml',
  sourceName: 'NPR Top News',
  provider: 'npr-rss' as const,
}

const USER_AGENT = 'Mozilla/5.0 (compatible; ShakingHeadNewsCloudflare/2.0; +https://sn.oheng.com)'

interface CacheEntry {
  expiresAt: number
  staleUntil: number
  value: BriefApiResponse
}

// Plain JSON cache only — never store active I/O Promises across requests in workerd.
const memoryCache = new Map<string, CacheEntry>()

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function redactHost(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl)
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return 'invalid-url'
  }
}

function normalizeHttpsUrl(raw: unknown): string {
  const value = asString(raw).trim()
  if (!value) return ''
  const candidate = value.startsWith('//')
    ? `https:${value}`
    : value.startsWith('http://')
      ? `https://${value.slice('http://'.length)}`
      : value
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return ''
    }
    return parsed.toString()
  } catch {
    return ''
  }
}

function stripLeadingIndex(text: string): string {
  return text.replace(/^\s*\d+\s*[.、:：)）]\s*/, '').trim()
}

function trimBriefDescription(text: string, maxLen = 140): string {
  const clean = text.trim()
  if (!clean) return ''
  if (clean.length <= maxLen) return clean
  return `${clean.slice(0, maxLen).trimEnd()}…`
}

export function getShanghaiDateParts(
  offsetDays = 0,
  nowMs = Date.now()
): {
  year: string
  month: string
  day: string
  iso: string
  weekday: string
} {
  const target = new Date(nowMs + offsetDays * 24 * 60 * 60 * 1000)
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

export function clearBriefCaches(): void {
  memoryCache.clear()
}

function readFreshCache(key: string): BriefApiResponse | null {
  const now = Date.now()
  const entry = memoryCache.get(key)
  if (!entry) return null
  if (now >= entry.staleUntil) {
    memoryCache.delete(key)
    return null
  }
  if (now >= entry.expiresAt) return null
  return entry.value
}

function readStaleCache(key: string): BriefApiResponse | null {
  const now = Date.now()
  const entry = memoryCache.get(key)
  if (!entry) return null
  if (now >= entry.staleUntil) {
    memoryCache.delete(key)
    return null
  }
  return entry.value
}

function writeCache(key: string, value: BriefApiResponse, ttlMs: number): void {
  const now = Date.now()
  if (memoryCache.has(key)) {
    memoryCache.delete(key)
  }
  while (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value
    if (oldest === undefined) break
    memoryCache.delete(oldest)
  }
  memoryCache.set(key, {
    expiresAt: now + ttlMs,
    staleUntil: now + ttlMs + STALE_GRACE_MS,
    value,
  })
}

async function resolveCached(
  cacheKey: string,
  ttlMs: number,
  forceRefresh: boolean,
  loader: () => Promise<BriefApiResponse>
): Promise<BriefApiResponse> {
  if (!forceRefresh) {
    const cached = readFreshCache(cacheKey)
    if (cached) return cached
  }

  try {
    const value = await loader()
    if (value.items.length > 0) {
      writeCache(cacheKey, value, ttlMs)
    }
    return value
  } catch (error) {
    const stale = readStaleCache(cacheKey)
    if (stale) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'Serving stale isolate brief cache after upstream failure',
          cacheKey,
          error: error instanceof Error ? error.message : String(error),
        })
      )
      return stale
    }
    throw error
  }
}

function isSixtySWorkerEnabled(env: BriefWorkerEnv): boolean {
  return env.SIXTY_S_WORKER_ENABLED?.trim().toLowerCase() !== 'false'
}

function getExternalSixtySUrl(env: BriefWorkerEnv, refresh: boolean): string | null {
  const raw = env.SIXTY_S_WORKER_BASE_URL?.trim() || env.HOT_LIST_API_BASE_URL?.trim()
  if (!raw) return null
  const trimmed = raw.replace(/\/+$/, '')
  const hasVersionSuffix = /\/v[23]$/i.test(trimmed)
  const isV2 = /\/v2$/i.test(trimmed)
  const url = new URL(hasVersionSuffix ? `${trimmed}/60s` : `${trimmed}/v3/60s`)
  if (refresh) {
    url.searchParams.set(isV2 ? 'refresh' : 'forceUpdate', isV2 ? '1' : 'true')
  }
  return url.toString()
}

function getSixtySApiKey(env: BriefWorkerEnv): string | undefined {
  const raw = env.SIXTY_S_WORKER_API_KEY?.trim() || env.HOT_LIST_API_KEY?.trim()
  return raw || undefined
}

function parseDaily60sEnvelope(
  body: unknown,
  provider: BriefProvider,
  fallbackDate = getShanghaiDateParts(0)
): BriefApiResponse | null {
  if (!isRecord(body)) return null
  const payload = isRecord(body.data) ? body.data : body
  if (!Array.isArray(payload.news) || payload.news.length === 0) return null

  const lines = payload.news
    .map((entry) => {
      if (typeof entry === 'string') return decodeHtmlEntities(entry)
      if (isRecord(entry) && typeof entry.title === 'string') return decodeHtmlEntities(entry.title)
      return ''
    })
    .filter(Boolean)

  if (lines.length === 0) return null

  const date = asString(payload.date).trim() || fallbackDate.iso
  const dayOfWeek =
    asString(payload.dayOfWeek || payload.day_of_week).trim() || fallbackDate.weekday
  const lunarDate = asString(payload.lunarDate || payload.lunar_date).trim() || undefined
  const tip = decodeHtmlEntities(asString(payload.tip)) || undefined
  const overviewUrl = normalizeHttpsUrl(payload.url || payload.link) || undefined

  const items: BriefItem[] = lines.slice(0, 15).map((line, idx) => ({
    id: `zh-60s-${date}-${idx + 1}`,
    title: stripLeadingIndex(line) || line.trim(),
    ...(overviewUrl ? { url: overviewUrl } : {}),
    source: '每日 60s 简报',
    publishedAt: date,
  }))

  return {
    ok: true,
    lang: 'zh',
    date,
    dayOfWeek,
    ...(lunarDate ? { lunarDate } : {}),
    ...(tip ? { tip } : {}),
    sourceName: '每日 60s 简报',
    provider,
    fallbackUsed: provider !== '60s-worker',
    generatedAt: new Date().toISOString(),
    items,
  }
}

async function fetchJsonBounded(response: Response): Promise<unknown> {
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    throw new Error(`Upstream returned HTTP ${response.status}`)
  }
  const text = await readBoundedBodyText(response, MAX_JSON_BYTES)
  return JSON.parse(text) as unknown
}

async function fetchChineseBriefFromWorker(
  env: BriefWorkerEnv,
  refresh: boolean
): Promise<BriefApiResponse | null> {
  const externalUrl = getExternalSixtySUrl(env, refresh)
  const apiKey = getSixtySApiKey(env)
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (apiKey) {
    headers['X-60s-Api-Key'] = apiKey
  }

  if (externalUrl) {
    const { response } = await safeFetchHttps(externalUrl, {
      headers: { ...headers, 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(WORKER_TIMEOUT_MS),
    })
    return parseDaily60sEnvelope(await fetchJsonBounded(response), '60s-worker')
  }

  if (env.SIXTY_S_API && typeof env.SIXTY_S_API.fetch === 'function') {
    const url = new URL(`${SERVICE_BINDING_ORIGIN}/v3/60s`)
    if (refresh) {
      url.searchParams.set('forceUpdate', 'true')
    }
    const response = await env.SIXTY_S_API.fetch(
      new Request(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(WORKER_TIMEOUT_MS),
      })
    )
    return parseDaily60sEnvelope(await fetchJsonBounded(response), '60s-worker')
  }

  return null
}

async function fetchChineseBriefFromMirrors(): Promise<BriefApiResponse> {
  const candidates = [0, -1, -2].map((offset) => getShanghaiDateParts(offset))
  const deadlineMs = Date.now() + MIRROR_TOTAL_BUDGET_MS

  for (const candidate of candidates) {
    const mirrors: Array<{ provider: 'jsdelivr' | 'github-raw'; url: string }> = [
      {
        provider: 'jsdelivr',
        url: `https://cdn.jsdelivr.net/gh/vikiboss/60s-static-host@main/static/60s/${candidate.iso}.json`,
      },
      {
        provider: 'github-raw',
        url: `https://raw.githubusercontent.com/vikiboss/60s-static-host/main/static/60s/${candidate.iso}.json`,
      },
    ]

    for (const mirror of mirrors) {
      const remainingMs = deadlineMs - Date.now()
      if (remainingMs <= 300) {
        throw new Error('Static mirror fallback budget exhausted')
      }
      try {
        const { response } = await safeFetchHttps(mirror.url, {
          headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(Math.min(MIRROR_TIMEOUT_MS, remainingMs)),
        })
        const parsed = parseDaily60sEnvelope(
          await fetchJsonBounded(response),
          mirror.provider,
          candidate
        )
        if (parsed) return parsed
      } catch (error) {
        console.warn(
          JSON.stringify({
            level: 'warn',
            message: 'Static 60s mirror fallback attempt failed',
            provider: mirror.provider,
            date: candidate.iso,
            url: redactHost(mirror.url),
            error: error instanceof Error ? error.message : String(error),
          })
        )
      }
    }
  }

  throw new Error('Unable to load Chinese 60s daily brief from Worker or static mirrors')
}

async function fetchChineseBriefRaw(
  env: BriefWorkerEnv,
  refresh: boolean
): Promise<BriefApiResponse> {
  if (isSixtySWorkerEnabled(env)) {
    try {
      const fromWorker = await fetchChineseBriefFromWorker(env, refresh)
      if (fromWorker) return fromWorker
    } catch (error) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'Primary 60s Worker fetch failed; falling back to static mirrors',
          error: error instanceof Error ? error.message : String(error),
        })
      )
    }
  }

  return fetchChineseBriefFromMirrors()
}

async function fetchEnglishBriefRaw(): Promise<BriefApiResponse> {
  const candidates = [
    { ...ENGLISH_BRIEF_PRIMARY, fallbackUsed: false },
    { ...ENGLISH_BRIEF_FALLBACK, fallbackUsed: true },
  ]

  let lastError: unknown = null

  for (const candidate of candidates) {
    try {
      const { finalUrl, response } = await safeFetchHttps(candidate.url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept:
            'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, text/plain;q=0.5',
        },
        signal: AbortSignal.timeout(RSS_TIMEOUT_MS),
      })

      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined)
        throw new Error(`RSS upstream returned HTTP ${response.status}`)
      }

      const xml = await readBoundedBodyText(response, MAX_RSS_BYTES)
      const parsed = parseFeedXml(xml, finalUrl, 12)
      const items: BriefItem[] = parsed.items
        .map((item, idx): BriefItem | null => {
          const title = item.title.trim()
          if (!title) return null
          const desc = trimBriefDescription(item.description || '')
          return {
            id: `${candidate.provider}-${idx + 1}`,
            title,
            ...(desc && desc !== title ? { description: desc } : {}),
            ...(item.link ? { url: item.link } : {}),
            source: candidate.sourceName,
            ...(item.pubDate ? { publishedAt: item.pubDate } : {}),
          }
        })
        .filter((item): item is BriefItem => item !== null)
        .slice(0, 12)

      if (items.length > 0) {
        const todayIso = new Date().toISOString().slice(0, 10)
        return {
          ok: true,
          lang: 'en',
          date: items[0]?.publishedAt || todayIso,
          sourceName: candidate.sourceName,
          provider: candidate.provider,
          fallbackUsed: candidate.fallbackUsed,
          generatedAt: new Date().toISOString(),
          items,
        }
      }
    } catch (error) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'English RSS brief source failed',
          provider: candidate.provider,
          url: redactHost(candidate.url),
          error: error instanceof Error ? error.message : String(error),
        })
      )
      lastError = error
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to fetch English brief from BBC or NPR RSS')
}

export async function getBriefData(
  lang: BriefLanguage,
  env: BriefWorkerEnv,
  options: { refresh?: boolean } = {}
): Promise<BriefApiResponse> {
  const refresh = Boolean(options.refresh)

  if (lang === 'en') {
    return resolveCached('brief:en:v2', EN_BRIEF_TTL_MS, refresh, fetchEnglishBriefRaw)
  }

  const scope = isSixtySWorkerEnabled(env)
    ? `worker:${env.SIXTY_S_WORKER_BASE_URL || env.HOT_LIST_API_BASE_URL || 'binding'}`
    : 'mirrors'

  return resolveCached(`brief:zh:v2:${scope}`, ZH_BRIEF_TTL_MS, refresh, () =>
    fetchChineseBriefRaw(env, refresh)
  )
}
