import { useEffect } from 'react'

const RELOAD_WINDOW_MS = 5 * 60 * 1000
const MAX_RELOADS_PER_WINDOW = 3
const RELOAD_STATE_KEY = '__shn_cf_runtime_reload_state__'
const PENDING_RELOAD_KEY = '__shn_cf_runtime_pending_reload__'

function getMessage(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return value.message
  if (value && typeof value === 'object' && 'message' in value) {
    const message = (value as { message?: unknown }).message
    if (typeof message === 'string') return message
  }
  return ''
}

function looksLikeChunkLoadError(message: string): boolean {
  const normalized = message.toLowerCase()
  return (
    normalized.includes('chunkloaderror') ||
    normalized.includes('loading chunk') ||
    normalized.includes('css chunk load failed') ||
    normalized.includes('failed to fetch dynamically imported module') ||
    normalized.includes('importing a module script failed') ||
    normalized.includes('error loading dynamically imported module')
  )
}

function looksLikeHashedAssetUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.href)
    return (
      parsed.pathname.includes('/assets/') &&
      (parsed.pathname.endsWith('.js') || parsed.pathname.endsWith('.css'))
    )
  } catch {
    return false
  }
}

export function canHardReloadNow(): boolean {
  if (typeof sessionStorage === 'undefined') return false
  try {
    const now = Date.now()
    const raw = sessionStorage.getItem(RELOAD_STATE_KEY)
    const parsed = raw ? (JSON.parse(raw) as { windowStart?: number; count?: number }) : {}
    const windowStart = typeof parsed.windowStart === 'number' ? parsed.windowStart : now
    const count = typeof parsed.count === 'number' ? parsed.count : 0
    const nextState =
      now - windowStart < RELOAD_WINDOW_MS ? { windowStart, count } : { windowStart: now, count: 0 }

    if (nextState.count >= MAX_RELOADS_PER_WINDOW) {
      return false
    }

    sessionStorage.setItem(
      RELOAD_STATE_KEY,
      JSON.stringify({ windowStart: nextState.windowStart, count: nextState.count + 1 })
    )
    return true
  } catch {
    return false
  }
}

function markPendingReload(reason: string): void {
  try {
    sessionStorage.setItem(PENDING_RELOAD_KEY, reason || '1')
  } catch {
    // Ignore private-mode storage errors.
  }
}

function hasPendingReload(): boolean {
  try {
    return Boolean(sessionStorage.getItem(PENDING_RELOAD_KEY))
  } catch {
    return false
  }
}

function triggerHardReload(reason: string): void {
  if (typeof window === 'undefined') return
  if (!navigator.onLine || !canHardReloadNow()) {
    markPendingReload(reason)
    return
  }
  try {
    sessionStorage.removeItem(PENDING_RELOAD_KEY)
  } catch {
    // Ignore.
  }
  window.location.reload()
}

/**
 * Recovers gracefully when a stale browser tab attempts to load a hashed Vite
 * chunk removed by a fresh Cloudflare Workers deployment. Does NOT perform
 * idle timer reloads (preserving active micro-break sessions and Free Plan quota).
 */
export function RuntimeRecovery() {
  useEffect(() => {
    const handleOnline = () => {
      if (hasPendingReload()) {
        triggerHardReload('back_online')
      }
    }

    const handleVisibilityChange = () => {
      if (!document.hidden && hasPendingReload()) {
        triggerHardReload('pending_reload')
      }
    }

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const message = getMessage(event.reason)
      if (looksLikeChunkLoadError(message)) {
        triggerHardReload(`unhandledrejection:${message}`)
      }
    }

    const handleWindowError = (event: Event) => {
      if (event instanceof ErrorEvent) {
        const message = getMessage(event.error || event.message)
        if (looksLikeChunkLoadError(message)) {
          triggerHardReload(`error:${message}`)
        }
        return
      }

      const target = event.target
      if (
        target instanceof HTMLScriptElement &&
        target.src &&
        looksLikeHashedAssetUrl(target.src)
      ) {
        triggerHardReload(`script:${target.src}`)
      } else if (
        target instanceof HTMLLinkElement &&
        target.href &&
        looksLikeHashedAssetUrl(target.href)
      ) {
        triggerHardReload(`link:${target.href}`)
      }
    }

    window.addEventListener('error', handleWindowError, true)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)
    window.addEventListener('online', handleOnline)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('error', handleWindowError, true)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
      window.removeEventListener('online', handleOnline)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return null
}
