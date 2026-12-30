import { Hono } from 'hono'
import packageJson from '../package.json'
import type { BriefLanguage } from '@/src/types/brief'
import { getBriefData, type BriefWorkerEnv } from './brief'
import { checkMemoryRateLimit, getClientIpKey, tryConsumeRefreshCooldown } from './rate-limit'

type CloudflareCacheStorage = CacheStorage & { default: Cache }

const REFRESH_COOLDOWN_MS = 30_000
const PRIMARY_BROWSER_TTL_SECONDS = 15 * 60
const PRIMARY_EDGE_TTL_SECONDS = 30 * 60
const PRIMARY_SWR_SECONDS = 60 * 60
const FALLBACK_BROWSER_TTL_SECONDS = 5 * 60
const FALLBACK_EDGE_TTL_SECONDS = 10 * 60
const FALLBACK_SWR_SECONDS = 30 * 60

const app = new Hono<{ Bindings: BriefWorkerEnv }>()

function redactUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl)
    return `${url.origin}${url.pathname}`
  } catch {
    return rawUrl
  }
}

function getDefaultCache(): Cache | null {
  try {
    return (caches as CloudflareCacheStorage).default ?? null
  } catch {
    return null
  }
}

function getBriefCacheRequest(request: Request, lang: BriefLanguage): Request {
  const url = new URL(request.url)
  url.pathname = '/api/brief'
  url.search = ''
  url.searchParams.set('lang', lang)
  return new Request(url.toString(), { method: 'GET' })
}

function toMutableResponse(response: Response): Response {
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  })
}

function isNonProduction(env: BriefWorkerEnv): boolean {
  return env.NODE_ENV === 'development' || env.NODE_ENV === 'test'
}

app.use('/api/*', async (c, next) => {
  await next()
  // Rebuild Response before mutating headers so Cache API hits never throw
  // "Can't modify immutable headers".
  c.res = toMutableResponse(c.res)
  c.res.headers.set('x-content-type-options', 'nosniff')
  c.res.headers.set('referrer-policy', 'strict-origin-when-cross-origin')
})

app.get('/api/healthz', (c) => {
  return c.json(
    {
      ok: true,
      service: 'shaking-head-news-cloudflare',
      version: packageJson.version,
    },
    200,
    { 'cache-control': 'no-store' }
  )
})

app.get('/api/brief', async (c) => {
  const rawLang = c.req.query('lang')?.trim().toLowerCase()
  const lang: BriefLanguage = rawLang === 'en' ? 'en' : 'zh'
  const requestedRefresh = c.req.query('refresh') === '1'
  const edgeCache = getDefaultCache()
  const cacheKey = getBriefCacheRequest(c.req.raw, lang)

  let allowRefresh = false
  let refreshThrottled = false

  if (requestedRefresh) {
    const ipKey = getClientIpKey(c.req.raw)
    const rate = checkMemoryRateLimit(`brief-refresh:${ipKey}`, {
      limit: 6,
      windowSeconds: 60,
    })

    if (!rate.allowed) {
      return c.json(
        {
          ok: false,
          error:
            lang === 'en'
              ? 'Too many refresh requests. Please wait a moment.'
              : '刷新过于频繁，请稍后再试',
        },
        429,
        {
          'cache-control': 'no-store',
          'retry-after': String(rate.retryAfterSeconds),
        }
      )
    }

    const cooldown = tryConsumeRefreshCooldown(`brief-refresh:${lang}`, REFRESH_COOLDOWN_MS)
    if (cooldown.allowed) {
      allowRefresh = true
    } else {
      refreshThrottled = true
    }
  } else if (edgeCache) {
    const cached = await edgeCache.match(cacheKey)
    if (cached) {
      return cached
    }
  }

  try {
    const payload = await getBriefData(lang, c.env, { refresh: allowRefresh })
    const isEmptyOrStaticFallback = payload.items.length === 0 || payload.provider === 'fallback'

    const cacheControl =
      requestedRefresh || isEmptyOrStaticFallback
        ? 'no-store'
        : payload.fallbackUsed
          ? `public, max-age=${FALLBACK_BROWSER_TTL_SECONDS}, s-maxage=${FALLBACK_EDGE_TTL_SECONDS}, stale-while-revalidate=${FALLBACK_SWR_SECONDS}`
          : `public, max-age=${PRIMARY_BROWSER_TTL_SECONDS}, s-maxage=${PRIMARY_EDGE_TTL_SECONDS}, stale-while-revalidate=${PRIMARY_SWR_SECONDS}`

    const headers: Record<string, string> = {
      'cache-control': cacheControl,
      vary: 'Accept-Encoding',
      ...(refreshThrottled ? { 'x-refresh-cooldown': '1' } : {}),
    }

    const response = Response.json(payload, { status: 200, headers })

    // Warm/update Cloudflare edge cache asynchronously for non-empty briefs
    // (including healthy forced refreshes so subsequent visitors get fresh data).
    if (edgeCache && !isEmptyOrStaticFallback) {
      const edgeHeaders = new Headers({
        'content-type': 'application/json; charset=utf-8',
        'cache-control': payload.fallbackUsed
          ? `public, max-age=${FALLBACK_BROWSER_TTL_SECONDS}, s-maxage=${FALLBACK_EDGE_TTL_SECONDS}, stale-while-revalidate=${FALLBACK_SWR_SECONDS}`
          : `public, max-age=${PRIMARY_BROWSER_TTL_SECONDS}, s-maxage=${PRIMARY_EDGE_TTL_SECONDS}, stale-while-revalidate=${PRIMARY_SWR_SECONDS}`,
        vary: 'Accept-Encoding',
      })
      const cacheableResponse = new Response(JSON.stringify(payload), {
        status: 200,
        headers: edgeHeaders,
      })
      c.executionCtx.waitUntil(edgeCache.put(cacheKey, cacheableResponse).catch(() => undefined))
    }

    return response
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        message: 'Failed to serve /api/brief',
        lang,
        error: error instanceof Error ? error.message : String(error),
      })
    )

    const fallbackMessage =
      lang === 'en' ? 'Daily brief temporarily unavailable' : '今日简报暂时不可用'
    const message =
      isNonProduction(c.env) && error instanceof Error && error.message
        ? error.message
        : fallbackMessage

    return Response.json(
      { ok: false, error: message },
      {
        status: 503,
        headers: { 'cache-control': 'no-store' },
      }
    )
  }
})

app.notFound(async (c) => {
  if (new URL(c.req.url).pathname.startsWith('/api/')) {
    return c.json({ ok: false, error: 'Not Found' }, 404, { 'cache-control': 'no-store' })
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
  console.error(
    JSON.stringify({
      level: 'error',
      message: 'Worker runtime error',
      error: error instanceof Error ? error.message : String(error),
      url: redactUrl(c.req.url),
      method: c.req.method,
    })
  )

  return c.json(
    {
      ok: false,
      error:
        isNonProduction(c.env) && error instanceof Error ? error.message : 'Worker runtime error',
    },
    500,
    { 'cache-control': 'no-store' }
  )
})

export default app
