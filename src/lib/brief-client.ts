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

function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      }
    )
  })
}

/**
 * Fetch bilingual daily brief using 3-tier Free-Plan-friendly caching:
 * 1. Browser localStorage cache (0 Worker requests on repeat visits & breaks)
 * 2. Browser HTTP cache (`Cache-Control: public, max-age=...`)
 * 3. Cloudflare Edge Cache API + Worker `/api/brief?lang=zh|en`
 *
 * Shares in-flight requests even when callers supply an AbortSignal (e.g., React
 * StrictMode double-mounts), racing each caller's abort signal without cancelling
 * the shared network promise.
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
  let pending = inFlightRequests.get(key)

  if (!pending) {
    const sharedPromise = (async (): Promise<BriefFetchResult> => {
      try {
        const endpoint = refresh ? `/api/brief?lang=${lang}&refresh=1` : `/api/brief?lang=${lang}`
        const res = await fetch(endpoint, {
          cache: refresh ? 'no-store' : 'default',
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
        return {
          data: null,
          error: error instanceof Error ? error.message : 'Network error',
        }
      }
    })()

    pending = sharedPromise
    inFlightRequests.set(key, sharedPromise)
    void sharedPromise.finally(() => {
      if (inFlightRequests.get(key) === sharedPromise) {
        inFlightRequests.delete(key)
      }
    })
  }

  return raceWithSignal(pending, options.signal)
}
