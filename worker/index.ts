import { Hono } from 'hono'
import { handleAuthRequest } from '@/lib/auth'
import { getAiNewsItems, getHotListNews, getNews, getUserCustomNews } from '@/lib/actions/news'
import {
  getDefaultRSSSources,
  getRSSSources,
  addRSSSource,
  updateRSSSource,
  deleteRSSSource,
  reorderRSSSources,
  exportOPML,
  importOPML,
} from '@/lib/actions/rss'
import {
  getUserSettings,
  resetSettings,
  toggleProStatus,
  updateSettings,
} from '@/lib/actions/settings'
import { checkHealthReminder, getSummaryStats, recordRotation } from '@/lib/actions/stats'
import { getUserTier } from '@/lib/tier-server'
import { HOT_LIST_SOURCES } from '@/lib/constants/hot-list-sources'
import { getAdSenseClientId } from '@/lib/config/adsense'
import { isNonProductionRuntime } from '@/lib/config/runtime-env'
import type { UserSettings } from '@/types/settings'
import { APIError, ValidationError } from '@/lib/utils/error-handler'
import type { AppWorkerEnv } from '@/lib/server/env'
import { runWithRequestContext } from '@/lib/server/request-context'
import type { HomeFeedResponse } from '@/types/news'

export { UserCoordination } from './user-coordination'

type Bindings = AppWorkerEnv
type CloudflareCacheStorage = CacheStorage & { default: Cache }

const app = new Hono<{ Bindings: Bindings }>()
const GOOGLE_SELLER_ID = 'f08c47fec0942fa0'
const HOME_FEED_CACHE_TTL_SECONDS = 60 * 60
const HOME_FEED_STALE_WHILE_REVALIDATE_SECONDS = 6 * 60 * 60
const LEGACY_MICROSOFT_CALLBACK_PATH = '/api/auth/callback/microsoft-entra-id'
const LEGACY_MICROSOFT_OAUTH2_CALLBACK_PATH = '/api/auth/oauth2/callback/microsoft-entra-id'
// Guard against oversized OPML uploads burning the 10 ms CPU budget of the
// Workers free tier while parsing.
const MAX_OPML_IMPORT_BYTES = 512 * 1024
const MAX_JSON_BODY_BYTES = 64 * 1024
const homeFeedInFlight = new Map<string, Promise<HomeFeedResponse>>()
// Paths whose state-changing requests must come from the same origin.
// `/api/auth/*` is intentionally excluded: OAuth providers may POST back to the
// callback URL from their own origin (form_post response mode), and those
// requests must still be handled.
const PRIVATE_API_PATH_PREFIXES = ['/api/settings', '/api/home', '/api/rss', '/api/stats'] as const
// Paths whose responses must never be stored by a shared cache (they carry
// session state or per-user data). The public home feed stays cacheable.
const NO_STORE_API_PATH_PREFIXES = [...PRIVATE_API_PATH_PREFIXES, '/api/auth'] as const

function toErrorPayload(error: unknown, fallback: string) {
  if (error instanceof APIError) {
    return {
      status: error.statusCode,
      body: {
        success: false,
        error: error.message,
      },
    }
  }

  return {
    status: 500,
    body: {
      success: false,
      // Never leak internal messages (e.g. runtime TypeErrors) to clients in
      // production; they are still logged server-side.
      error: isNonProductionRuntime() && error instanceof Error ? error.message : fallback,
    },
  }
}

/**
 * Strip query strings and fragments before logging a URL: OAuth callbacks carry
 * authorization codes and state in the query.
 */
function redactUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl)
    return `${url.origin}${url.pathname}`
  } catch {
    return rawUrl
  }
}

function normalizePublisherId(clientId: string | undefined): string | null {
  if (!clientId) {
    return null
  }

  const trimmed = clientId.trim()
  if (!trimmed) {
    return null
  }

  if (trimmed.startsWith('ca-pub-')) {
    return trimmed.replace('ca-', '')
  }

  if (trimmed.startsWith('pub-')) {
    return trimmed
  }

  return null
}

function normalizeLegacyMicrosoftCallbackRequest(request: Request): Request {
  const url = new URL(request.url)

  if (
    url.pathname !== LEGACY_MICROSOFT_CALLBACK_PATH &&
    url.pathname !== LEGACY_MICROSOFT_OAUTH2_CALLBACK_PATH
  ) {
    return request
  }

  url.pathname = url.pathname.replace('microsoft-entra-id', 'microsoft')
  return new Request(url.toString(), request)
}

function getRequestLocale(request: Request): 'zh' | 'en' {
  const urlLocale = new URL(request.url).searchParams.get('locale')
  if (urlLocale === 'en') {
    return 'en'
  }

  if (urlLocale === 'zh') {
    return 'zh'
  }

  const cookieHeader = request.headers.get('cookie') || ''
  const localeCookie = cookieHeader.match(/(?:^|;\s*)locale=(zh|en)(?:;|$)/)?.[1]
  if (localeCookie === 'en') {
    return 'en'
  }

  if (localeCookie === 'zh') {
    return 'zh'
  }

  const acceptLanguage = request.headers.get('accept-language') || ''
  if (acceptLanguage.toLowerCase().startsWith('en')) {
    return 'en'
  }

  return 'zh'
}

function getHomeFeedCacheRequest(request: Request, locale: 'zh' | 'en'): Request {
  const url = new URL(request.url)
  url.pathname = '/api/feed/home'
  url.search = ''
  url.searchParams.set('locale', locale)
  return new Request(url.toString(), { method: 'GET' })
}

function withHomeFeedCacheHeaders(response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set(
    'cache-control',
    `public, max-age=${HOME_FEED_CACHE_TTL_SECONDS}, s-maxage=${HOME_FEED_CACHE_TTL_SECONDS}, stale-while-revalidate=${HOME_FEED_STALE_WHILE_REVALIDATE_SECONDS}`
  )
  headers.set('vary', 'Accept-Encoding')

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

function withHtmlCacheHeaders(response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set('cache-control', 'public, max-age=0, must-revalidate')
  headers.set('content-type', 'text/html; charset=utf-8')
  headers.set('vary', 'Accept-Encoding')
  headers.set('x-content-type-options', 'nosniff')
  headers.set('referrer-policy', 'strict-origin-when-cross-origin')
  headers.set('x-frame-options', 'SAMEORIGIN')
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()')

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

function getDefaultCache(): Cache {
  return (caches as CloudflareCacheStorage).default
}

async function buildHomeFeedResponse(
  locale: 'zh' | 'en',
  options: { refresh?: boolean } = {}
): Promise<HomeFeedResponse> {
  const [dailyNewsResult, aiNewsResult] = await Promise.allSettled([
    getNews(locale),
    getAiNewsItems({ refresh: options.refresh }),
  ])

  const dailyNews = dailyNewsResult.status === 'fulfilled' ? dailyNewsResult.value.items : []
  const aiNews = aiNewsResult.status === 'fulfilled' ? aiNewsResult.value : []
  const dailyFailed = dailyNewsResult.status === 'rejected'
  const aiFailed = aiNewsResult.status === 'rejected'

  if (dailyFailed && aiFailed) {
    return {
      success: false,
      error: 'Unable to load news feeds right now. Please try again shortly.',
    }
  }

  return {
    success: true,
    degraded: dailyFailed || aiFailed,
    payload: {
      dailyNews,
      aiNews,
    },
  }
}

async function getHomeFeedResponse(
  locale: 'zh' | 'en',
  options: { refresh?: boolean } = {}
): Promise<HomeFeedResponse> {
  if (options.refresh) {
    return buildHomeFeedResponse(locale, options)
  }

  const existing = homeFeedInFlight.get(locale)
  if (existing) {
    return existing
  }

  const pending = buildHomeFeedResponse(locale)
  homeFeedInFlight.set(locale, pending)

  try {
    return await pending
  } finally {
    homeFeedInFlight.delete(locale)
  }
}

async function putHomeFeedCache(
  cache: Cache,
  cacheRequest: Request,
  locale: 'zh' | 'en'
): Promise<Response> {
  const data = await getHomeFeedResponse(locale)
  if (!data.success || data.degraded) {
    return Response.json(data, {
      headers: {
        'cache-control': 'no-store',
      },
    })
  }

  const response = withHomeFeedCacheHeaders(Response.json(data))
  await cache.put(cacheRequest, response.clone())
  return response
}

function getHomeFeedScript(locale: 'zh' | 'en', data: HomeFeedResponse): string {
  const json = JSON.stringify({ locale, data }).replace(/</g, '\\u003c')
  return `<script>window.__HOME_FEED__=${json};</script>`
}

async function injectHomeFeedSnapshot(html: string, locale: 'zh' | 'en', data: HomeFeedResponse) {
  const script = getHomeFeedScript(locale, data)
  if (html.includes('</body>')) {
    return html.replace('</body>', `${script}</body>`)
  }

  return `${html}${script}`
}

async function parseJsonBody<T>(request: Request): Promise<T> {
  const contentLengthHeader = request.headers.get('content-length')
  const contentLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : NaN
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    throw new ValidationError('Request body is too large')
  }

  const text = await request.text()
  if (text.length > MAX_JSON_BODY_BYTES) {
    throw new ValidationError('Request body is too large')
  }

  try {
    return JSON.parse(text) as T
  } catch {
    throw new ValidationError('Request body must be valid JSON')
  }
}

function isPrivateApiPath(pathname: string): boolean {
  return PRIVATE_API_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function isNoStoreApiPath(pathname: string): boolean {
  return NO_STORE_API_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function isCrossSiteStateChange(request: Request): boolean {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    return false
  }

  const url = new URL(request.url)
  const origin = request.headers.get('origin')

  if (origin) {
    try {
      return new URL(origin).origin !== url.origin
    } catch {
      return true
    }
  }

  const fetchSite = request.headers.get('sec-fetch-site')
  if (fetchSite && fetchSite !== 'same-origin') {
    return true
  }

  return false
}

function toMutableResponse(response: Response): Response {
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  })
}

function applyApiHardeningHeaders(response: Response, pathname: string): void {
  response.headers.set('x-content-type-options', 'nosniff')
  response.headers.set('referrer-policy', 'strict-origin-when-cross-origin')

  if (isNoStoreApiPath(pathname)) {
    // The client `cache: 'no-store'` option is a request hint, not a response
    // privacy policy: per-user payloads must also be marked uncacheable here.
    response.headers.set('cache-control', 'no-store')
  }
}

app.use('*', async (c, continueMiddleware) => {
  await runWithRequestContext(
    {
      request: c.req.raw,
      env: c.env,
      ctx: c.executionCtx,
    },
    async () => {
      await continueMiddleware()
    }
  )
})

app.use('/api/*', async (c, next) => {
  const pathname = new URL(c.req.url).pathname
  const rejected =
    isPrivateApiPath(pathname) && isCrossSiteStateChange(c.req.raw)
      ? c.json(
          {
            success: false,
            error: 'Cross-site API requests are not allowed',
          },
          403
        )
      : null

  if (rejected) {
    // Still apply hardening headers to the rejection itself.
    const response = toMutableResponse(rejected)
    applyApiHardeningHeaders(response, pathname)
    return response
  }

  await next()

  // Cache API responses expose immutable headers; rebuild the response before
  // mutating it so cache hits never fail with "Can't modify immutable headers".
  c.res = toMutableResponse(c.res)
  applyApiHardeningHeaders(c.res, pathname)
})

app.get('/', async (c) => {
  if (!c.env.ASSETS) {
    return c.text('Not Found', 404)
  }

  const assetResponse = await c.env.ASSETS.fetch(c.req.raw)
  if (!assetResponse.ok) {
    return assetResponse
  }

  const locale = getRequestLocale(c.req.raw)
  const homeFeedCache = getDefaultCache()
  const cacheRequest = getHomeFeedCacheRequest(c.req.raw, locale)
  const cachedFeedResponse = await homeFeedCache.match(cacheRequest)

  if (!cachedFeedResponse) {
    c.executionCtx.waitUntil(putHomeFeedCache(homeFeedCache, cacheRequest, locale))
    return withHtmlCacheHeaders(assetResponse)
  }

  try {
    const feed = (await cachedFeedResponse.clone().json()) as HomeFeedResponse
    if (!feed.success || !feed.payload) {
      return withHtmlCacheHeaders(assetResponse)
    }

    const html = await assetResponse.text()
    return withHtmlCacheHeaders(
      new Response(await injectHomeFeedSnapshot(html, locale, feed), {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers: assetResponse.headers,
      })
    )
  } catch {
    return withHtmlCacheHeaders(assetResponse)
  }
})

app.get('/api/feed/home', async (c) => {
  try {
    const locale = getRequestLocale(c.req.raw)
    const cacheRequest = getHomeFeedCacheRequest(c.req.raw, locale)
    const homeFeedCache = getDefaultCache()
    // `?refresh=1` lets the client revalidate instead of receiving the same
    // hour-old payload from the edge cache.
    const forceRefresh = c.req.query('refresh') === '1'
    const cachedResponse = forceRefresh ? undefined : await homeFeedCache.match(cacheRequest)
    if (cachedResponse) {
      return cachedResponse
    }

    const data = await getHomeFeedResponse(locale, { refresh: forceRefresh })
    if (!data.success || data.degraded) {
      return Response.json(data, {
        headers: {
          'cache-control': 'no-store',
        },
      })
    }

    const response = withHomeFeedCacheHeaders(Response.json(data))
    c.executionCtx.waitUntil(homeFeedCache.put(cacheRequest, response.clone()))
    return response
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to load home feed')
    return Response.json(body, { status })
  }
})

app.get('/api/home', async (c) => {
  try {
    const settings = await getUserSettings()

    if (!settings.userId) {
      return c.json(
        {
          success: false,
          error: 'Unauthorized',
        },
        401
      )
    }

    const enabledSourceIds = Array.from(
      new Set(
        settings.newsSources
          .filter((id) => id !== 'everydaynews')
          .filter((id) => HOT_LIST_SOURCES.some((source) => source.id === id))
      )
    )

    const forceRefresh = c.req.query('refresh') === '1'
    const { features } = await getUserTier()
    const [customNews, ...dynamicSourcesData] = await Promise.all([
      features.customRssEnabled ? getUserCustomNews().catch(() => []) : Promise.resolve([]),
      ...enabledSourceIds.map((id) => {
        const sourceName = HOT_LIST_SOURCES.find((source) => source.id === id)?.name || id
        return getHotListNews(id, sourceName, { refresh: forceRefresh }).catch(() => [])
      }),
    ])

    const dynamicNewsMap = enabledSourceIds.reduce<Record<string, Awaited<typeof customNews>>>(
      (acc, id, index) => {
        acc[id] = dynamicSourcesData[index] || []
        return acc
      },
      {}
    )

    return c.json({
      success: true,
      payload: {
        settings,
        customNews,
        dynamicNewsMap,
      },
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to load home personalization')
    return Response.json(body, { status })
  }
})

app.get('/api/settings', async (c) => {
  try {
    const settings = await getUserSettings()

    return c.json({
      success: true,
      authenticated: Boolean(settings.userId),
      settings,
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Settings API failed')
    return Response.json(body, { status })
  }
})

app.post('/api/settings', async (c) => {
  try {
    const body = await parseJsonBody<{
      action?: 'update' | 'reset' | 'togglePro'
      payload?: unknown
    }>(c.req.raw)

    if (body.action === 'update') {
      if (!body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
        throw new ValidationError('Invalid settings payload')
      }

      const result = await updateSettings(body.payload as Partial<UserSettings>)
      return c.json(result, result.success ? 200 : 400)
    }

    if (body.action === 'reset') {
      const result = await resetSettings()
      return c.json(result, result.success ? 200 : 400)
    }

    if (body.action === 'togglePro') {
      const result = await toggleProStatus()
      return c.json(result, result.success ? 200 : 400)
    }

    throw new ValidationError('Unsupported action')
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Settings API failed')
    return Response.json(body, { status })
  }
})

app.get('/api/stats/summary', async (c) => {
  try {
    const date = c.req.query('date')
    const { features } = await getUserTier()

    if (!features.statsFullEnabled) {
      return c.json(
        {
          success: false,
          error: 'Full statistics require a Pro subscription',
        },
        403
      )
    }

    const settings = await getUserSettings()

    return c.json({
      success: true,
      payload: {
        ...(await getSummaryStats(date)),
        dailyGoal: settings.dailyGoal || 30,
        isPro: Boolean(settings.isPro),
      },
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to load summary stats')
    return Response.json(body, { status })
  }
})

app.get('/api/stats/health-reminder', async (c) => {
  try {
    const { features } = await getUserTier()
    if (!features.healthRemindersEnabled) {
      return c.json({ shouldRemind: false, lastRotationTime: null })
    }

    return c.json(await checkHealthReminder(c.req.query('date')))
  } catch {
    return c.json({ shouldRemind: false, lastRotationTime: null })
  }
})

app.post('/api/stats/rotation', async (c) => {
  try {
    const payload = await parseJsonBody<{
      angle?: unknown
      duration?: unknown
      count?: unknown
      date?: unknown
    }>(c.req.raw)
    const angle = Number(payload.angle)
    const duration = Number(payload.duration)
    const count = payload.count === undefined ? 1 : Number(payload.count)
    const date = typeof payload.date === 'string' ? payload.date : undefined

    if (!Number.isFinite(angle) || !Number.isFinite(duration) || !Number.isFinite(count)) {
      throw new ValidationError('Rotation payload must contain numeric angle, duration, and count')
    }

    const result = await recordRotation(angle, duration, count, date)
    if (result && typeof result === 'object' && 'error' in result) {
      if (result.error === 'UNAUTHORIZED') {
        return c.json({ success: false, error: 'Unauthorized' }, 401)
      }

      if (result.error === 'RATE_LIMIT') {
        return c.json({ success: false, error: 'Rate limit exceeded' }, 429)
      }

      return c.json(
        {
          success: false,
          error: result.error,
        },
        500
      )
    }

    return c.body(null, 204)
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to record rotation')
    return Response.json(body, { status })
  }
})

app.get('/api/rss/defaults', async (c) => {
  return c.json({
    success: true,
    payload: await getDefaultRSSSources(),
  })
})

app.get('/api/rss', async (c) => {
  try {
    const { isGuest, features } = await getUserTier()
    if (isGuest) {
      return c.json({ success: false, error: 'Unauthorized' }, 401)
    }
    if (!features.customRssEnabled) {
      return c.json(
        {
          success: false,
          error: 'Custom RSS requires a Pro subscription',
        },
        403
      )
    }

    return c.json({
      success: true,
      payload: await getRSSSources(),
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to load RSS sources')
    return Response.json(body, { status })
  }
})

app.post('/api/rss', async (c) => {
  try {
    const payload = await parseJsonBody<unknown>(c.req.raw)

    return c.json(
      {
        success: true,
        payload: await addRSSSource(payload),
      },
      201
    )
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to add RSS source')
    return Response.json(body, { status })
  }
})

app.patch('/api/rss/:id', async (c) => {
  try {
    const payload = await parseJsonBody<Record<string, unknown>>(c.req.raw)
    return c.json({
      success: true,
      payload: await updateRSSSource(c.req.param('id'), payload),
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to update RSS source')
    return Response.json(body, { status })
  }
})

app.delete('/api/rss/:id', async (c) => {
  try {
    await deleteRSSSource(c.req.param('id'))
    return c.json({
      success: true,
      payload: null,
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to delete RSS source')
    return Response.json(body, { status })
  }
})

app.post('/api/rss/reorder', async (c) => {
  try {
    const payload = await parseJsonBody<{ sourceIds?: unknown }>(c.req.raw)
    if (
      !Array.isArray(payload.sourceIds) ||
      payload.sourceIds.some((id) => typeof id !== 'string')
    ) {
      throw new ValidationError('Invalid RSS reorder payload')
    }

    return c.json({
      success: true,
      payload: await reorderRSSSources(payload.sourceIds),
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to reorder RSS sources')
    return Response.json(body, { status })
  }
})

app.get('/api/rss/export', async (c) => {
  try {
    const { features } = await getUserTier()

    if (!features.opmlImportExportEnabled) {
      return c.json(
        {
          success: false,
          error: 'OPML export requires a Pro subscription',
        },
        403
      )
    }

    return c.body(await exportOPML(), 200, {
      'content-type': 'application/xml; charset=utf-8',
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to export OPML')
    return Response.json(body, { status })
  }
})

app.post('/api/rss/import', async (c) => {
  try {
    const contentLengthHeader = c.req.header('content-length')
    const contentLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : NaN
    if (Number.isFinite(contentLength) && contentLength > MAX_OPML_IMPORT_BYTES) {
      return c.json(
        {
          success: false,
          error: 'OPML file is too large',
        },
        413
      )
    }

    const opmlContent = await c.req.text()
    if (opmlContent.length > MAX_OPML_IMPORT_BYTES) {
      return c.json(
        {
          success: false,
          error: 'OPML file is too large',
        },
        413
      )
    }

    return c.json({
      success: true,
      payload: await importOPML(opmlContent),
    })
  } catch (error) {
    const { status, body } = toErrorPayload(error, 'Failed to import OPML')
    return Response.json(body, { status })
  }
})

app.all('/api/auth/*', async (c) => {
  return handleAuthRequest(normalizeLegacyMicrosoftCallbackRequest(c.req.raw))
})

app.get('/ads.txt', (c) => {
  const publisherId = normalizePublisherId(getAdSenseClientId())

  if (!publisherId) {
    return c.body('adsense client id is not configured\n', 404, {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=300',
    })
  }

  return c.body(`google.com, ${publisherId}, DIRECT, ${GOOGLE_SELLER_ID}\n`, 200, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'public, max-age=3600',
  })
})

app.notFound(async (c) => {
  if (new URL(c.req.url).pathname.startsWith('/api/')) {
    return c.json(
      {
        success: false,
        error: 'Not Found',
      },
      404
    )
  }

  if (c.env.ASSETS) {
    const response = await c.env.ASSETS.fetch(c.req.raw)
    if (response.status !== 404) {
      return response
    }
  }

  return c.text('Not Found', 404)
})

app.onError((error, c) => {
  const { status, body } = toErrorPayload(error, 'Worker runtime error')
  console.error(
    JSON.stringify({
      level: 'error',
      message: 'Worker runtime error',
      error: error instanceof Error ? error.message : String(error),
      // Logged for debugging; redacted because auth callbacks carry codes.
      url: redactUrl(c.req.url),
      method: c.req.method,
      status,
    })
  )
  return Response.json(body, { status })
})

export default app
