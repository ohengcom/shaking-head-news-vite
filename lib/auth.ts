import { betterAuth } from 'better-auth'
import { getCurrentEnv, getCurrentRequest } from '@/lib/server/request-context'
import type { KVNamespaceLike } from '@/lib/server/env'
import { createCoordinatedAuthStorage, hasCoordination } from '@/lib/server/user-coordination'

function getRuntimeEnvValue(key: keyof CloudflareEnv) {
  const workerValue = getCurrentEnv()?.[key as keyof CloudflareEnv]
  if (typeof workerValue === 'string' && workerValue.trim().length > 0) {
    return workerValue.trim()
  }

  const processValue = process.env[key]
  return typeof processValue === 'string' && processValue.trim().length > 0
    ? processValue.trim()
    : undefined
}

function toAbsoluteURL(baseURL: string | undefined, pathOrURL: string): string | undefined {
  if (!baseURL || !pathOrURL) {
    return undefined
  }

  try {
    return new URL(pathOrURL).toString()
  } catch {
    const normalizedPath = pathOrURL.startsWith('/') ? pathOrURL : `/${pathOrURL}`
    try {
      return new URL(normalizedPath, baseURL).toString()
    } catch {
      return undefined
    }
  }
}

function getSecondaryKV(): KVNamespaceLike | null {
  return getCurrentEnv()?.APP_SETTINGS_KV ?? null
}

function createKVSecondaryStorage(prefix: string) {
  const requireKV = (): KVNamespaceLike => {
    const kv = getSecondaryKV()
    if (!kv) {
      throw new Error('APP_SETTINGS_KV is not available')
    }
    return kv
  }

  return {
    get: async (key: string) => {
      const kv = getSecondaryKV()
      if (!kv) return null
      return kv.get(`${prefix}${key}`, 'text')
    },
    set: async (key: string, value: string, ttl?: number) => {
      const kv = requireKV()
      if (typeof ttl === 'number' && ttl > 0) {
        await kv.put(`${prefix}${key}`, value, { expirationTtl: ttl })
        return
      }

      await kv.put(`${prefix}${key}`, value)
    },
    delete: async (key: string) => {
      const kv = requireKV()
      await kv.delete(`${prefix}${key}`)
    },
    getAndDelete: async (key: string) => {
      const kv = getSecondaryKV()
      if (!kv) return null
      const value = await kv.get(`${prefix}${key}`, 'text')
      if (value !== null) {
        await kv.delete(`${prefix}${key}`)
      }
      return value
    },
    increment: async (key: string, ttl: number = 60) => {
      if (!Number.isInteger(ttl) || ttl <= 0) {
        throw new TypeError('Secondary storage increment TTL must be a positive integer')
      }

      const kv = requireKV()
      const storageKey = `${prefix}${key}`
      const raw = await kv.get(storageKey, 'text')
      const current = raw !== null ? Number.parseInt(raw, 10) : 0
      const next = (Number.isFinite(current) ? current : 0) + 1
      await kv.put(storageKey, String(next), { expirationTtl: ttl })
      return next
    },
  }
}

/**
 * Dynamic request-context secondary storage: resolves `USER_COORDINATION` or
 * `APP_SETTINGS_KV` from the active `AsyncLocalStorage` request context on each
 * operation so no Worker `env` binding reference is ever retained across requests.
 */
function createDynamicSecondaryStorage(prefix: string) {
  const coordinated = createCoordinatedAuthStorage(prefix)
  const kvFallback = createKVSecondaryStorage(prefix)

  return {
    get: (key: string) => (hasCoordination() ? coordinated.get(key) : kvFallback.get(key)),
    set: (key: string, value: string, ttl?: number) =>
      hasCoordination() ? coordinated.set(key, value, ttl) : kvFallback.set(key, value, ttl),
    delete: (key: string) => (hasCoordination() ? coordinated.delete(key) : kvFallback.delete(key)),
    getAndDelete: (key: string) =>
      hasCoordination() ? coordinated.getAndDelete(key) : kvFallback.getAndDelete(key),
    increment: (key: string, ttl: number = 60) =>
      hasCoordination() ? coordinated.increment(key, ttl) : kvFallback.increment(key, ttl),
  }
}

function resolveBaseURL(request?: Request): string | null {
  const authBaseURL = getRuntimeEnvValue('BETTER_AUTH_URL')

  if (authBaseURL?.trim()) {
    return authBaseURL
  }

  if (!request) {
    return null
  }

  return new URL(request.url).origin
}

function getSocialProviders(baseURL: string) {
  const googleClientId = getRuntimeEnvValue('GOOGLE_CLIENT_ID')
  const googleClientSecret = getRuntimeEnvValue('GOOGLE_CLIENT_SECRET')
  const microsoftClientId = getRuntimeEnvValue('AUTH_MICROSOFT_ENTRA_ID_ID')
  const microsoftClientSecret = getRuntimeEnvValue('AUTH_MICROSOFT_ENTRA_ID_SECRET')
  const microsoftTenantId = getRuntimeEnvValue('AUTH_MICROSOFT_ENTRA_ID_TENANT_ID') || 'common'
  const microsoftRedirectURI = toAbsoluteURL(baseURL, '/api/auth/callback/microsoft-entra-id')

  return {
    ...(googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {}),
    ...(microsoftClientId && microsoftClientSecret
      ? {
          microsoft: {
            clientId: microsoftClientId,
            clientSecret: microsoftClientSecret,
            tenantId: microsoftTenantId,
            disableDefaultScope: true,
            disableProfilePhoto: false,
            scope: ['openid', 'profile', 'email', 'offline_access', 'User.Read'],
            ...(microsoftRedirectURI ? { redirectURI: microsoftRedirectURI } : {}),
          },
        }
      : {}),
  }
}

function createAuthServer(baseURL: string, secret: string) {
  const hasAnyStorage = hasCoordination() || getSecondaryKV() !== null

  return betterAuth({
    baseURL,
    secret,
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    socialProviders: getSocialProviders(baseURL),
    ...(hasAnyStorage ? { secondaryStorage: createDynamicSecondaryStorage('better-auth:') } : {}),
  })
}

type AuthServer = ReturnType<typeof createAuthServer>

export function getAuthServer(request?: Request): AuthServer | null {
  const resolvedBaseURL = resolveBaseURL(request)
  const secret = getRuntimeEnvValue('BETTER_AUTH_SECRET')

  if (!resolvedBaseURL || !secret) {
    console.warn('[Auth] BETTER_AUTH_URL/BETTER_AUTH_SECRET is missing or unresolved')
    return null
  }

  try {
    return createAuthServer(resolvedBaseURL, secret)
  } catch (error) {
    console.error('[Auth] Failed to initialize Better Auth', error)
    return null
  }
}

export interface AppSession {
  user: {
    id: string
    providerUserId?: string
    name?: string | null
    email?: string | null
    emailVerified?: boolean
    image?: string | null
  }
  expires?: string
}

export async function auth(request?: Request): Promise<AppSession | null> {
  const resolvedRequest = request ?? getCurrentRequest()
  const authServer = getAuthServer(resolvedRequest ?? undefined)
  if (!authServer) {
    return null
  }

  let session: Awaited<ReturnType<typeof authServer.api.getSession>>
  try {
    session = await authServer.api.getSession({
      headers: resolvedRequest?.headers ?? new Headers(),
    })
  } catch (error) {
    console.error('[Auth] Failed to get session', error)
    return null
  }

  if (!session?.user) {
    return null
  }

  const providerUserId = session.user.id
  // Only link accounts across OAuth providers by email when the provider has
  // verified ownership of that email address (important for multi-tenant Entra ID).
  const isEmailVerified = session.user.emailVerified !== false
  const normalizedEmail = isEmailVerified ? session.user.email?.trim().toLowerCase() : undefined
  const stableUserId = normalizedEmail || providerUserId

  if (!stableUserId) {
    return null
  }

  return {
    user: {
      id: stableUserId,
      providerUserId,
      name: session.user.name,
      email: session.user.email,
      emailVerified: Boolean(session.user.emailVerified),
      image: session.user.image,
    },
    expires: session.session?.expiresAt
      ? new Date(session.session.expiresAt).toISOString()
      : undefined,
  }
}

export async function handleAuthRequest(request: Request): Promise<Response> {
  const authServer = getAuthServer(request)
  if (!authServer) {
    if (new URL(request.url).pathname.endsWith('/get-session')) {
      return Response.json(null, {
        headers: {
          'cache-control': 'no-store',
        },
      })
    }

    return Response.json({ error: 'Auth is not configured' }, { status: 503 })
  }

  return authServer.handler(request)
}
