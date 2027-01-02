import { useCallback, useEffect, useRef, useState } from 'react'
import {
  TOTAL_ROUTINE_SECONDS,
  evaluateRoutineFrame,
  type RoutineConfig,
} from '@/src/lib/routine-engine'
import { voiceGuidance } from '@/src/lib/voice-guidance'

interface UseRoutineClockOptions {
  isRunning: boolean
  config: RoutineConfig
  voiceGateActive: boolean
  onComplete: () => void
}

/**
 * React 19 StrictMode-pure requestAnimationFrame clock for Desktop Neck Lab.
 *
 * Keeps mutable time accumulation in `elapsedRef` so completion callbacks and
 * voice-boundary gating execute outside React state updaters.
 */
export function useRoutineClock({
  isRunning,
  config,
  voiceGateActive,
  onComplete,
}: UseRoutineClockOptions) {
  const [elapsedSec, setElapsedSec] = useState(0)
  const elapsedRef = useRef(0)
  const configRef = useRef(config)
  const voiceGateRef = useRef(voiceGateActive)
  const onCompleteRef = useRef(onComplete)
  const voiceHoldStartMsRef = useRef<number | null>(null)

  useEffect(() => {
    configRef.current = config
  }, [config])

  useEffect(() => {
    voiceGateRef.current = voiceGateActive
    if (!voiceGateActive) {
      voiceHoldStartMsRef.current = null
    }
  }, [voiceGateActive])

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const seekTo = useCallback((seconds: number) => {
    const clamped = Math.min(TOTAL_ROUTINE_SECONDS, Math.max(0, seconds))
    voiceHoldStartMsRef.current = null
    elapsedRef.current = clamped
    setElapsedSec(clamped)
  }, [])

  const clearVoiceHold = useCallback(() => {
    voiceHoldStartMsRef.current = null
  }, [])

  useEffect(() => {
    if (!isRunning) {
      voiceHoldStartMsRef.current = null
      return
    }

    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, (now - lastTs) / 1000))
      lastTs = now

      const prev = elapsedRef.current
      const next = prev + dt

      if (voiceGateRef.current) {
        const cfg = configRef.current
        const curCue = evaluateRoutineFrame(prev, cfg).audioCueKey
        const nextCue = evaluateRoutineFrame(next, cfg).audioCueKey
        if (curCue !== nextCue && voiceGuidance.isSpeaking()) {
          if (voiceHoldStartMsRef.current === null) {
            voiceHoldStartMsRef.current = now
          }
          if (now - voiceHoldStartMsRef.current < 3500) {
            rafId = requestAnimationFrame(tick)
            return
          }
        }
        voiceHoldStartMsRef.current = null
      }

      if (next >= TOTAL_ROUTINE_SECONDS) {
        elapsedRef.current = TOTAL_ROUTINE_SECONDS
        setElapsedSec(TOTAL_ROUTINE_SECONDS)
        onCompleteRef.current()
        return
      }

      elapsedRef.current = next
      setElapsedSec(next)
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isRunning])

  return { elapsedSec, seekTo, clearVoiceHold }
}
