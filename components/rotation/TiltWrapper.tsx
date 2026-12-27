import { m } from 'framer-motion'
import { useRotationStore } from '@/lib/stores/rotation-store'
import { useEffect, useRef, useCallback, useSyncExternalStore } from 'react'
import { usePathname } from '@/lib/router'
import { getLocalStatsDate, recordRotationViaApi } from '@/lib/api/stats-client'
import { cn } from '@/lib/utils'

interface TiltWrapperProps {
  children: React.ReactNode
  mode?: 'fixed' | 'continuous'
  interval?: number
  /** Only authenticated sessions should buffer and transmit rotation telemetry. */
  telemetryEnabled?: boolean
}

interface PendingRotation {
  angle: number
  duration: number
}

interface FetchLaterInit extends RequestInit {
  activateAfter?: number
}

interface FetchLaterResult {
  readonly activated: boolean
}

type FetchLaterFn = (url: string, init?: FetchLaterInit) => FetchLaterResult

declare global {
  var fetchLater: FetchLaterFn | undefined
}

const BATCH_INTERVAL_MS = 5 * 60 * 1000 // Flush every 5 minutes
const MAX_PENDING_ROTATIONS = 300
// Server `recordRotation` enforces `duration <= 3600` and `count <= 300`.
const MAX_BATCH_DURATION_SECONDS = 3600
const MAX_BATCH_COUNT = 300
const MIN_MOUSE_ANGLE_DELTA = 0.2
const subscribeToHydration = () => () => {}
const getHydratedSnapshot = () => true
const getServerHydratedSnapshot = () => false
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const MIN_RANDOM_ANGLE_DEGREES = 8
const MAX_RANDOM_ANGLE_DEGREES = 20
const MIN_RANDOM_ANGLE_DELTA_DEGREES = 8

/**
 * Install the minimal `fetchLater()` fallback when native browser support is
 * absent, using `visibilitychange` + `fetch(..., { keepalive: true })` / `sendBeacon`
 * so end-of-session flushes never require `beforeunload` (preserving bfcache).
 */
function ensureFetchLaterPolyfill(): FetchLaterFn | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null
  }

  if (typeof globalThis.fetchLater === 'function') {
    return globalThis.fetchLater
  }

  globalThis.fetchLater = function fetchLaterFallback(
    url: string,
    init: FetchLaterInit = {}
  ): FetchLaterResult {
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined
    let activated = false

    function destroy() {
      document.removeEventListener('visibilitychange', handleVisibility)
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle)
      }
    }

    function sendNow() {
      if (activated) {
        destroy()
        return
      }
      if (!(init.signal && init.signal.aborted)) {
        if (
          (typeof Request !== 'undefined' && 'keepalive' in Request.prototype) ||
          init.method !== 'POST' ||
          init.headers
        ) {
          void fetch(url, { ...init, keepalive: true }).catch(() => undefined)
          activated = true
        } else if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          activated = navigator.sendBeacon(url, init.body as BodyInit | null)
        }
      }
      destroy()
    }

    function handleVisibility() {
      if (document.visibilityState === 'hidden') {
        sendNow()
      }
    }

    if (document.visibilityState === 'hidden') {
      queueMicrotask(sendNow)
    } else {
      document.addEventListener('visibilitychange', handleVisibility)
      if (typeof init.activateAfter === 'number' && init.activateAfter >= 0) {
        timeoutHandle = setTimeout(sendNow, init.activateAfter)
      }
    }

    if (init.signal) {
      init.signal.addEventListener('abort', destroy, { once: true })
    }

    return {
      get activated() {
        return activated
      },
    }
  }

  return globalThis.fetchLater
}

function getNextRandomAngle(previousAngle: number): number {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const angleMagnitude =
      Math.random() * (MAX_RANDOM_ANGLE_DEGREES - MIN_RANDOM_ANGLE_DEGREES) +
      MIN_RANDOM_ANGLE_DEGREES
    const sign = Math.random() < 0.5 ? 1 : -1
    const nextAngle = angleMagnitude * sign

    if (Math.abs(nextAngle - previousAngle) >= MIN_RANDOM_ANGLE_DELTA_DEGREES) {
      return nextAngle
    }
  }

  const fallbackMagnitude = Math.max(Math.abs(previousAngle), MIN_RANDOM_ANGLE_DEGREES)
  const fallbackSign = previousAngle >= 0 ? -1 : 1
  return fallbackMagnitude * fallbackSign
}

function subscribeToReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {}
  }

  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY)
  mediaQuery.addEventListener('change', callback)
  return () => mediaQuery.removeEventListener('change', callback)
}

function getReducedMotionSnapshot() {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia(REDUCED_MOTION_QUERY).matches
    : false
}

const getServerReducedMotionSnapshot = () => false

function summarizeChunk(entries: PendingRotation[]): {
  consumed: number
  angle: number
  duration: number
} {
  const slice = entries.slice(0, MAX_BATCH_COUNT)
  let totalDuration = 0
  let consumed = 0
  let lastAngle = slice[0]?.angle ?? 0

  for (const item of slice) {
    const clampedItemDuration = Math.min(Math.max(0, item.duration), MAX_BATCH_DURATION_SECONDS)
    if (consumed > 0 && totalDuration + clampedItemDuration > MAX_BATCH_DURATION_SECONDS) {
      break
    }
    totalDuration = Math.min(MAX_BATCH_DURATION_SECONDS, totalDuration + clampedItemDuration)
    lastAngle = item.angle
    consumed += 1
  }

  return {
    consumed,
    angle: lastAngle,
    duration: totalDuration,
  }
}

export function TiltWrapper({
  children,
  mode: propMode,
  interval: propInterval,
  telemetryEnabled = true,
}: TiltWrapperProps) {
  const { angle, setAngle, isPaused, mode, interval } = useRotationStore()
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydratedSnapshot,
    getServerHydratedSnapshot
  )
  const lastRotationTime = useRef<number | null>(null)
  const previousAngle = useRef<number>(0)
  const pendingRotations = useRef<PendingRotation[]>([])
  const flushInFlight = useRef(false)
  const deferredController = useRef<AbortController | null>(null)
  const deferredResult = useRef<FetchLaterResult | null>(null)
  const mouseFrame = useRef<number | null>(null)
  const latestMouseAngle = useRef<number>(0)
  const pathname = usePathname()
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot
  )

  const effectiveMode = propMode ?? mode
  const effectiveInterval = propInterval ?? interval
  const fallbackPathname = typeof window !== 'undefined' ? window.location.pathname : ''
  const resolvedPathname = pathname || fallbackPathname

  const isSettingsPage =
    typeof resolvedPathname === 'string' && /(^|\/)(settings|rss)(\/|$)/.test(resolvedPathname)
  const safeAngle = Number.isFinite(angle) ? Math.max(-25, Math.min(25, angle)) : 0

  const cancelDeferredBeacon = useCallback(() => {
    if (deferredController.current) {
      deferredController.current.abort()
      deferredController.current = null
      deferredResult.current = null
    }
  }, [])

  const scheduleDeferredBeacon = useCallback(() => {
    if (!telemetryEnabled) {
      cancelDeferredBeacon()
      pendingRotations.current = []
      return
    }

    if (deferredResult.current?.activated) {
      pendingRotations.current = []
      deferredResult.current = null
      deferredController.current = null
    }

    if (pendingRotations.current.length === 0) {
      cancelDeferredBeacon()
      return
    }

    const fetchLaterFn = ensureFetchLaterPolyfill()
    if (!fetchLaterFn) {
      return
    }

    cancelDeferredBeacon()
    const chunk = summarizeChunk(pendingRotations.current)
    if (chunk.consumed === 0) {
      return
    }

    const controller = new AbortController()
    deferredController.current = controller

    try {
      deferredResult.current = fetchLaterFn('/api/stats/rotation', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          angle: chunk.angle,
          duration: chunk.duration,
          count: chunk.consumed,
          date: getLocalStatsDate(),
        }),
        signal: controller.signal,
      })
    } catch {
      deferredController.current = null
      deferredResult.current = null
    }
  }, [cancelDeferredBeacon, telemetryEnabled])

  // Flush pending rotations to server (confirmed batch upload)
  const flushRotations = useCallback(() => {
    if (!telemetryEnabled) {
      cancelDeferredBeacon()
      pendingRotations.current = []
      return
    }

    if (deferredResult.current?.activated) {
      pendingRotations.current = []
      deferredResult.current = null
      deferredController.current = null
      return
    }

    if (flushInFlight.current || pendingRotations.current.length === 0) {
      return
    }

    const chunk = summarizeChunk(pendingRotations.current)
    if (chunk.consumed === 0) {
      return
    }

    cancelDeferredBeacon()
    flushInFlight.current = true
    recordRotationViaApi(chunk.angle, chunk.duration, chunk.consumed)
      .then((outcome) => {
        if (outcome === 'delivered' || outcome === 'drop') {
          pendingRotations.current = pendingRotations.current.slice(chunk.consumed)
          scheduleDeferredBeacon()
          return
        }

        if (pendingRotations.current.length > MAX_PENDING_ROTATIONS) {
          pendingRotations.current = pendingRotations.current.slice(-MAX_PENDING_ROTATIONS)
        }
        scheduleDeferredBeacon()
      })
      .catch(() => {
        scheduleDeferredBeacon()
      })
      .finally(() => {
        flushInFlight.current = false
      })
  }, [cancelDeferredBeacon, scheduleDeferredBeacon, telemetryEnabled])

  // Periodically flush rotation batch while active
  useEffect(() => {
    if (!telemetryEnabled) {
      cancelDeferredBeacon()
      pendingRotations.current = []
      return
    }

    const timer = setInterval(flushRotations, BATCH_INTERVAL_MS)
    return () => {
      clearInterval(timer)
      flushRotations()
    }
  }, [cancelDeferredBeacon, flushRotations, telemetryEnabled])

  // Manually rehydrate zustand store after mount
  useEffect(() => {
    try {
      useRotationStore.persist?.rehydrate?.()
    } catch (e) {
      console.error('Rehydration failed:', e)
    }
  }, [])

  // Reset angle to 0 on settings page
  useEffect(() => {
    if (isSettingsPage || !Number.isFinite(angle)) {
      setAngle(0)
    }
  }, [angle, isSettingsPage, setAngle])

  // Handle continuous rotation logic
  useEffect(() => {
    if (!isHydrated) return

    if (isPaused || effectiveMode === 'fixed' || prefersReducedMotion || isSettingsPage) {
      lastRotationTime.current = null
      return
    }

    lastRotationTime.current = Date.now()
    const maxSingleStepSeconds = Math.max(effectiveInterval * 3, 180)

    const timer = setInterval(() => {
      const newAngle = getNextRandomAngle(previousAngle.current)
      setAngle(newAngle)

      const now = Date.now()
      const previousTime = lastRotationTime.current ?? now - effectiveInterval * 1000
      const rawDuration = Math.round((now - previousTime) / 1000)
      // Cap each step so background tab throttling or system sleep never poisons
      // the batch above the server's 3600s validation ceiling.
      const duration = Math.min(Math.max(0, rawDuration), maxSingleStepSeconds)
      lastRotationTime.current = now

      if (Math.abs(newAngle - previousAngle.current) > 0.5) {
        previousAngle.current = newAngle
        if (telemetryEnabled) {
          pendingRotations.current.push({ angle: newAngle, duration })
          if (pendingRotations.current.length > MAX_PENDING_ROTATIONS) {
            pendingRotations.current = pendingRotations.current.slice(-MAX_PENDING_ROTATIONS)
          }
          scheduleDeferredBeacon()
        }
      }
    }, effectiveInterval * 1000)

    return () => clearInterval(timer)
  }, [
    effectiveMode,
    effectiveInterval,
    isPaused,
    prefersReducedMotion,
    isSettingsPage,
    setAngle,
    isHydrated,
    telemetryEnabled,
    scheduleDeferredBeacon,
  ])

  // Handle manual mode (mouse follow)
  useEffect(() => {
    if (!isHydrated) return

    if (effectiveMode === 'fixed' && !prefersReducedMotion && !isSettingsPage) {
      const handleMouseMove = (e: MouseEvent) => {
        const xFactor = (e.clientX / window.innerWidth) * 2 - 1
        latestMouseAngle.current = xFactor * 15

        if (mouseFrame.current !== null) return

        mouseFrame.current = window.requestAnimationFrame(() => {
          mouseFrame.current = null
          const next = latestMouseAngle.current
          if (Math.abs(next - previousAngle.current) < MIN_MOUSE_ANGLE_DELTA) return
          previousAngle.current = next
          setAngle(next)
        })
      }

      window.addEventListener('mousemove', handleMouseMove)
      return () => {
        window.removeEventListener('mousemove', handleMouseMove)
        if (mouseFrame.current !== null) {
          window.cancelAnimationFrame(mouseFrame.current)
          mouseFrame.current = null
        }
      }
    }
  }, [effectiveMode, prefersReducedMotion, isSettingsPage, setAngle, isHydrated])

  if (prefersReducedMotion || isSettingsPage) {
    return (
      <div
        className={cn(
          'h-screen overflow-x-hidden overflow-y-auto',
          !isSettingsPage && 'scrollbar-hide'
        )}
        data-testid="tilt-wrapper"
      >
        {children}
      </div>
    )
  }

  return (
    <m.div
      animate={{ rotate: safeAngle }}
      transition={{ duration: 0.6, ease: 'easeInOut' }}
      className={cn(
        'h-screen overflow-x-hidden overflow-y-auto',
        !isSettingsPage && 'scrollbar-hide'
      )}
      data-testid="tilt-wrapper"
    >
      {children}
    </m.div>
  )
}
