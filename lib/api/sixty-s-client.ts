import { getEnvValue } from '@/lib/config/runtime-env'
import { getCurrentEnv } from '@/lib/server/request-context'

const DEFAULT_FALLBACK_BASE_URL = 'https://60s.viki.moe/v3'
const SERVICE_BINDING_ORIGIN = 'https://sixty-s-api.internal'

export interface SixtySRequestTarget {
  url: string
  viaServiceBinding: boolean
}

function normalizePath(v3Path: string): string {
  return v3Path.replace(/^\/+/, '')
}

function buildExternalUrl(baseUrl: string, v3Path: string, refresh?: boolean): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  const cleanPath = normalizePath(v3Path)
  const isV2Base = /\/v2$/i.test(trimmed)
  const hasVersionSuffix = /\/v[23]$/i.test(trimmed)
  const resolvedPath = isV2Base && cleanPath === 'history' ? 'today-in-history' : cleanPath
  const url = new URL(
    hasVersionSuffix ? `${trimmed}/${resolvedPath}` : `${trimmed}/v3/${resolvedPath}`
  )

  if (refresh) {
    url.searchParams.set('refresh', '1')
  }

  return url.toString()
}

export function resolveSixtySTarget(v3Path: string, refresh?: boolean): SixtySRequestTarget {
  const configuredBaseUrl = getEnvValue('HOT_LIST_API_BASE_URL')
  if (configuredBaseUrl) {
    return {
      url: buildExternalUrl(configuredBaseUrl, v3Path, refresh),
      viaServiceBinding: false,
    }
  }

  const serviceBinding = getCurrentEnv()?.SIXTY_S_API
  if (serviceBinding && typeof serviceBinding.fetch === 'function') {
    const url = new URL(`${SERVICE_BINDING_ORIGIN}/v3/${normalizePath(v3Path)}`)
    if (refresh) {
      url.searchParams.set('refresh', '1')
    }
    return {
      url: url.toString(),
      viaServiceBinding: true,
    }
  }

  return {
    url: buildExternalUrl(DEFAULT_FALLBACK_BASE_URL, v3Path, refresh),
    viaServiceBinding: false,
  }
}

export async function fetchSixtyS(
  v3Path: string,
  options: { timeoutMs?: number; refresh?: boolean } = {}
): Promise<{ response: Response; target: SixtySRequestTarget }> {
  const target = resolveSixtySTarget(v3Path, options.refresh)
  const signal = options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined

  if (target.viaServiceBinding) {
    const serviceBinding = getCurrentEnv()?.SIXTY_S_API
    if (serviceBinding && typeof serviceBinding.fetch === 'function') {
      const response = await serviceBinding.fetch(
        new Request(target.url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          ...(signal ? { signal } : {}),
        })
      )
      return { response, target }
    }
  }

  const response = await fetch(target.url, {
    headers: { Accept: 'application/json' },
    ...(signal ? { signal } : {}),
  })
  return { response, target }
}
