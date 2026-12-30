import { loadCachedBrief, saveCachedBrief } from '@/src/lib/lab-storage'
import type { BriefApiResponse, BriefLanguage } from '@/src/types/brief'

export interface BriefFetchResult {
  data: BriefApiResponse | null
  rateLimited?: boolean
  fromCache?: boolean
  error?: string
}

const inFlightRequests = new Map<string, Promise<BriefFetchResult>>()

function isValidBriefResponse(value: unknown): value is BriefApiResponse {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<BriefApiResponse>
  return record.ok === true && Array.isArray(record.items) && record.items.length > 0
}

/**
 * Fetch bilingual daily brief using 3-tier Free-Plan-friendly caching:
 * 1. Browser localStorage cache (0 Worker requests on repeat visits & breaks)
 * 2. Browser HTTP cache (`Cache-Control: public, max-age=...`)
 * 3. Cloudflare Edge Cache API + Worker `/api/brief?lang=zh|en`
 */
export async function fetchBrief(
  lang: BriefLanguage,
  options: { refresh?: boolean; signal?: AbortSignal } = {}
): Promise<BriefFetchResult> {
  const refresh = Boolean(options.refresh)

  if (!refresh) {
    const localCached = loadCachedBrief(lang)
    if (localCached) {
      return { data: localCached, fromCache: true }
    }
  }

  const key = `${lang}:${refresh ? 'refresh' : 'normal'}`
  if (!options.signal) {
    const existing = inFlightRequests.get(key)
    if (existing) return existing
  }

  const run = async (): Promise<BriefFetchResult> => {
    try {
      const endpoint = refresh ? `/api/brief?lang=${lang}&refresh=1` : `/api/brief?lang=${lang}`
      const res = await fetch(endpoint, {
        cache: refresh ? 'no-store' : 'default',
        ...(options.signal ? { signal: options.signal } : {}),
      })

      if (res.status === 429) {
        return { data: null, rateLimited: true, error: 'rate_limited' }
      }

      if (!res.ok) {
        return { data: null, error: `HTTP ${res.status}` }
      }

      const json: unknown = await res.json()
      if (!isValidBriefResponse(json)) {
        return { data: null, error: 'Invalid brief payload' }
      }

      saveCachedBrief(lang, json)
      return { data: json, fromCache: false }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Network error',
      }
    }
  }

  if (options.signal) {
    return run()
  }

  const pending = run()
  inFlightRequests.set(key, pending)
  try {
    return await pending
  } finally {
    inFlightRequests.delete(key)
  }
}
