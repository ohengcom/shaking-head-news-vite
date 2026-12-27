import { getSettingsViaApi, type SettingsApiResponse } from './settings-client'

/**
 * Shared client-side cache for `/api/settings`.
 *
 * Collapses concurrent calls (Header, CloudSettingsSync, StatsPage, AdsenseScript)
 * into one request and keeps successful responses for a short window. Failed
 * responses are never cached so transient errors can recover immediately.
 */
const SETTINGS_CACHE_TTL_MS = 30 * 1000

let cached: { at: number; value: SettingsApiResponse } | null = null
let inFlight: Promise<SettingsApiResponse> | null = null

export function invalidateSettingsCache(): void {
  cached = null
  inFlight = null
}

export function primeSettingsCache(value: SettingsApiResponse): void {
  if (!value.success) {
    return
  }
  cached = { at: Date.now(), value }
}

export async function getCachedSettings(
  options: { force?: boolean } = {}
): Promise<SettingsApiResponse | null> {
  if (!options.force && cached && Date.now() - cached.at < SETTINGS_CACHE_TTL_MS) {
    return cached.value
  }

  if (!options.force && inFlight) {
    return inFlight
  }

  const request = getSettingsViaApi()
    .then((value) => {
      if (value.success) {
        cached = { at: Date.now(), value }
      }
      return value
    })
    .finally(() => {
      if (inFlight === request) {
        inFlight = null
      }
    })

  inFlight = request
  return request
}
