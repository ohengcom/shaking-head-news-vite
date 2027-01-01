import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  CameraOff,
  Check,
  ExternalLink,
  Eye,
  Languages,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  MonitorSmartphone,
  Moon,
  Newspaper,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Repeat2,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react'
import {
  DISCLAIMER,
  EXERCISE_BY_ID,
  REPLACEABLE_BLOCK3_EXERCISES,
  getSourcesByIds,
  type ExerciseId,
} from '@/src/data/authority-exercises'
import { useAppPreferences } from '@/src/components/app-preferences-provider'
import { ChinTuckDemoPlayer } from '@/src/components/lab/chin-tuck-demo-player'
import { PostureFigureSvg } from '@/src/components/lab/posture-figure-svg'
import { ScapularRetractionDemoPlayer } from '@/src/components/lab/scapular-retraction-demo-player'
import { SourceCitationDialog } from '@/src/components/lab/source-citation-dialog'
import {
  SettledPostureCompanion,
  TransitionMotionDemo,
  type TransitionDemoKind,
} from '@/src/components/lab/transition-motion-demo'
import { useTheme } from '@/src/components/theme-provider'
import { Button } from '@/src/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog'
import { Slider } from '@/src/components/ui/slider'
import { Switch } from '@/src/components/ui/switch'
import { fetchBrief } from '@/src/lib/brief-client'
import { useI18n } from '@/src/lib/i18n'
import {
  appendFeelCheck,
  loadCachedBrief,
  loadFeelChecks,
  loadLabPrefs,
  saveLabPrefs,
  summarizeFeelChecks,
  type FeelCheckEntry,
  type FeelRating,
  type LabPrefs,
} from '@/src/lib/lab-storage'
import { preloadMotionDemos, resolveTransitionSide } from '@/src/lib/motion-demos'
import {
  isDocumentPipSupported,
  openPipCompanion,
  type PipCompanionHandle,
} from '@/src/lib/pip-companion'
import {
  ROUTINE_BLOCKS,
  TOTAL_ROUTINE_SECONDS,
  computeSafeCardGeometry,
  evaluateRoutineFrame,
  getBlockStartSec,
  recommendDisplayPreset,
  type DisplayPreset,
  type RoutinePhaseId,
} from '@/src/lib/routine-engine'
import { soundCues } from '@/src/lib/sound-cues'
import { cn, sanitizeExternalUrl } from '@/src/lib/utils'
import { isVoiceGuidanceSupported, voiceGuidance } from '@/src/lib/voice-guidance'
import type { BriefApiResponse, BriefItem, BriefLanguage } from '@/src/types/brief'
import packageJson from '../../../package.json'

type SessionStatus = 'idle' | 'running' | 'paused' | 'complete'

const FALLBACK_ITEMS: Record<BriefLanguage, BriefItem[]> = {
  zh: [
    {
      id: 'fallback-zh-1',
      title: '给脖子放个三分钟的小假：慢转头、停稳读、再远眺',
      description: '当前使用内置护颈短句，你依然可以完整跟练全部循证动作。',
      source: '摇头新闻',
    },
    {
      id: 'fallback-zh-2',
      title: '每 20 至 30 分钟一次短暂主动微休息，有助缓解久坐带来的颈肩僵硬',
      description: '双肩自然下沉，全程保持缓慢、无痛。',
      source: '摇头新闻',
    },
    {
      id: 'fallback-zh-3',
      title: '下巴水平后缩与肩胛后缩，是办公人群最循证的深层颈肌激活组合',
      description: '呼气时轻轻保持 5 秒，眼睛始终平视前方。',
      source: '摇头新闻',
    },
    {
      id: 'fallback-zh-4',
      title: '最好的姿势不是僵硬不动，而是你的下一个姿势',
      description: '打开右上角简报抽屉可随时重新拉取今日实时简报。',
      source: '摇头新闻',
    },
  ],
  en: [
    {
      id: 'fallback-en-1',
      title: 'Give your neck a calm three-minute break: turn gently, settle, then look far',
      description: 'Built-in fallback prompts keep your guided desk break smooth anytime.',
      source: 'Shaking Head News',
    },
    {
      id: 'fallback-en-2',
      title: 'Brief active micro-breaks every 20 to 30 minutes help ease desk stiffness',
      description: 'Keep shoulders dropped and move strictly within a pain-free range.',
      source: 'Shaking Head News',
    },
    {
      id: 'fallback-en-3',
      title: 'Chin tucks paired with scapular retraction activate deep cervical stabilizers',
      description: 'Glide horizontally on a slow 5-second exhale—keep eyes level.',
      source: 'Shaking Head News',
    },
    {
      id: 'fallback-en-4',
      title: 'Your next posture is your best posture—calm variety beats rigidity',
      description: 'Open Briefs in the top bar anytime to refresh live BBC headlines.',
      source: 'Shaking Head News',
    },
  ],
}

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'])

function isEditableOrInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (INTERACTIVE_TAGS.has(target.tagName)) return true
  return (
    target.closest(
      'input, textarea, select, button, a[href], [contenteditable="true"], [role="button"], [role="slider"], [role="switch"], [role="tab"], [role="dialog"], dialog'
    ) !== null
  )
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds))
  const m = Math.floor(clamped / 60)
  const s = clamped % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function NeckLabStage() {
  const { language, t } = useI18n()
  const { setLanguage, prefersReducedMotion } = useAppPreferences()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const isZh = language === 'zh'
  const isDark = resolvedTheme === 'dark'

  // Hydrate instantly from browser localStorage cache (0 Worker requests on repeat visits)
  const [briefs, setBriefs] = useState<Record<BriefLanguage, BriefApiResponse | null>>(() => ({
    zh: loadCachedBrief('zh'),
    en: loadCachedBrief('en'),
  }))
  const [briefLoading, setBriefLoading] = useState(false)
  const [briefNotice, setBriefNotice] = useState<string | null>(null)

  // Local preferences & Feel Check history
  const [prefs, setPrefs] = useState<LabPrefs>(() => loadLabPrefs())
  const [autoPreset, setAutoPreset] = useState<DisplayPreset>(() =>
    typeof window !== 'undefined' ? recommendDisplayPreset(window.innerWidth) : 'desktop'
  )
  const [feelChecks, setFeelChecks] = useState<FeelCheckEntry[]>(() => loadFeelChecks())
  const [votedThisRound, setVotedThisRound] = useState<FeelRating | null>(null)

  // Routine & modal state
  const [status, setStatus] = useState<SessionStatus>('idle')
  const [elapsedSec, setElapsedSec] = useState(0)
  const [citationExerciseId, setCitationExerciseId] = useState<ExerciseId>('neck_rotation')
  const [citationOpen, setCitationOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [briefDrawerOpen, setBriefDrawerOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Optional Document PiP / micro-break timer companion & Web Speech voice guidance
  const [pipSupported, setPipSupported] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(false)
  const [companionActive, setCompanionActive] = useState(false)
  const [companionSecondsLeft, setCompanionSecondsLeft] = useState(
    () => loadLabPrefs().breakIntervalMinutes * 60
  )
  const pipHandleRef = useRef<PipCompanionHandle | null>(null)
  const originalTitleRef = useRef<string>('')
  const prefsRef = useRef<LabPrefs>(prefs)
  const companionActiveRef = useRef(false)
  const voiceSupportedRef = useRef(false)
  const languageRef = useRef(language)
  const startRoutineRef = useRef<(startAtSec?: number) => void>(() => {})

  // Stage measurement ref for exact zero-clipping bounding-box math (no card height feedback loop)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [stageSize, setStageSize] = useState({ width: 1200, height: 640 })
  const [manualBatchShift, setManualBatchShift] = useState(0)
  const lastAudioCueKeyRef = useRef<string>('')
  const lastVoiceCueKeyRef = useRef<string>('')
  const voiceGateActiveRef = useRef<boolean>(false)
  const voiceHoldStartMsRef = useRef<number | null>(null)

  useEffect(() => {
    setPipSupported(isDocumentPipSupported())
    setVoiceSupported(isVoiceGuidanceSupported())
    originalTitleRef.current = document.title
    setIsFullscreen(Boolean(document.fullscreenElement))

    const onResize = () => setAutoPreset(recommendDisplayPreset(window.innerWidth))
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement))

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
      voiceGuidance.stop()
      window.removeEventListener('resize', onResize)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
    }
  }, [])

  // Measure full-viewport stage dimensions via ResizeObserver
  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: Math.round(rect.width), height: Math.round(rect.height) })
      }
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const updatePrefs = useCallback((patch: Partial<LabPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      prefsRef.current = next
      saveLabPrefs(next)
      if (patch.breakIntervalMinutes && companionActiveRef.current) {
        setCompanionSecondsLeft(next.breakIntervalMinutes * 60)
      }
      return next
    })
  }, [])

  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])

  useEffect(() => {
    companionActiveRef.current = companionActive
  }, [companionActive])

  useEffect(() => {
    voiceSupportedRef.current = voiceSupported
  }, [voiceSupported])

  useEffect(() => {
    languageRef.current = language
  }, [language])

  // Fetch missing active-language brief only when not already in state/localStorage
  useEffect(() => {
    if (briefs[language]) return
    let cancelled = false
    const controller = new AbortController()

    void (async () => {
      try {
        const result = await fetchBrief(language, { signal: controller.signal })
        if (!cancelled && result.data) {
          setBriefs((prev) => ({ ...prev, [language]: result.data }))
        }
      } catch {
        // Built-in fallback items keep the break functional offline.
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [language, briefs])

  const refreshBrief = useCallback(async () => {
    setBriefLoading(true)
    setBriefNotice(null)
    try {
      const result = await fetchBrief(language, { refresh: true })
      if (result.rateLimited) {
        setBriefNotice(
          isZh ? '刷新过于频繁，请稍候片刻再试。' : 'Refreshed too often—please wait a moment.'
        )
        return
      }
      if (!result.data) {
        setBriefNotice(
          isZh ? '实时简报暂不可用，继续使用已缓存内容。' : 'Live feed temporarily unavailable.'
        )
        return
      }
      setBriefs((prev) => ({ ...prev, [language]: result.data }))
    } catch {
      setBriefNotice(
        isZh ? '实时简报暂不可用，继续使用已缓存内容。' : 'Live feed temporarily unavailable.'
      )
    } finally {
      setBriefLoading(false)
    }
  }, [language, isZh])

  const activeBrief = briefs[language]
  const activeItems = useMemo<BriefItem[]>(() => {
    if (activeBrief && activeBrief.items.length > 0) return activeBrief.items
    return FALLBACK_ITEMS[language]
  }, [activeBrief, language])

  const effectivePreset: DisplayPreset = prefs.displayPreset ?? autoPreset

  const routineConfig = useMemo(
    () => ({
      readingMode: prefs.readingMode,
      classicTiltDeg: prefs.classicTiltDeg,
      displayPreset: effectivePreset,
      block3Exercise: prefs.block3Exercise,
      reducedMotion: prefersReducedMotion,
    }),
    [
      prefs.readingMode,
      prefs.classicTiltDeg,
      effectivePreset,
      prefs.block3Exercise,
      prefersReducedMotion,
    ]
  )

  const frame = useMemo(
    () => evaluateRoutineFrame(elapsedSec, routineConfig),
    [elapsedSec, routineConfig]
  )

  const routineConfigRef = useRef(routineConfig)

  useEffect(() => {
    routineConfigRef.current = routineConfig
  }, [routineConfig])

  useEffect(() => {
    voiceGateActiveRef.current = prefs.voiceEnabled && voiceSupported
    if (!voiceGateActiveRef.current) {
      voiceHoldStartMsRef.current = null
    }
  }, [prefs.voiceEnabled, voiceSupported])

  // Animation clock while running (waits gracefully at cue boundaries if voice is still finishing)
  useEffect(() => {
    if (status !== 'running') {
      voiceHoldStartMsRef.current = null
      return
    }
    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, (now - lastTs) / 1000))
      lastTs = now
      setElapsedSec((prev) => {
        const next = prev + dt
        if (voiceGateActiveRef.current) {
          const cfg = routineConfigRef.current
          const curCue = evaluateRoutineFrame(prev, cfg).audioCueKey
          const nextCue = evaluateRoutineFrame(next, cfg).audioCueKey
          if (curCue !== nextCue && voiceGuidance.isSpeaking()) {
            if (voiceHoldStartMsRef.current === null) {
              voiceHoldStartMsRef.current = now
            }
            if (now - voiceHoldStartMsRef.current < 3500) {
              return prev
            }
          }
          voiceHoldStartMsRef.current = null
        }

        if (next >= TOTAL_ROUTINE_SECONDS) {
          setStatus('complete')
          return TOTAL_ROUTINE_SECONDS
        }
        return next
      })
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [status])

  // Gentle synthesized Web Audio milestone chimes
  useEffect(() => {
    if (status === 'idle') {
      lastAudioCueKeyRef.current = ''
      return
    }
    if (!prefs.soundEnabled) return
    if (frame.audioCueKey === lastAudioCueKeyRef.current) return
    lastAudioCueKeyRef.current = frame.audioCueKey

    if (frame.audioCueKey === 'complete') {
      soundCues.playRoutineComplete()
    } else if (frame.audioCueKey === 'far_gaze-start') {
      soundCues.playFarGazeStart()
    } else if (frame.audioCueKey === 'far_gaze-mid') {
      soundCues.playFarGazeMidpoint()
    } else if (
      frame.audioCueKey === 'rotation-0-cue' ||
      frame.audioCueKey === 'chin_tuck-intro' ||
      frame.audioCueKey === 'scapular-intro' ||
      (frame.audioCueKey.startsWith('block3-') &&
        (frame.audioCueKey.endsWith('-intro') || frame.audioCueKey.endsWith('-0-cue')))
    ) {
      soundCues.playStageCue()
    }
  }, [frame.audioCueKey, status, prefs.soundEnabled])

  // Calm bilingual spoken guidance synchronized to discrete movement milestones
  useEffect(() => {
    if (status === 'idle') {
      lastVoiceCueKeyRef.current = ''
      voiceGuidance.stop()
      return
    }
    if (status === 'paused') {
      voiceGuidance.stop()
      return
    }
    if (!prefs.voiceEnabled || !voiceSupported) {
      voiceGuidance.stop()
      return
    }
    if (frame.audioCueKey === lastVoiceCueKeyRef.current) return
    lastVoiceCueKeyRef.current = frame.audioCueKey
    voiceGuidance.speakCue(frame.audioCueKey, language)
  }, [frame.audioCueKey, status, prefs.voiceEnabled, voiceSupported, language])

  const startRoutine = useCallback((startAtSec = 0) => {
    preloadMotionDemos()
    const currentPrefs = prefsRef.current
    const currentLang = languageRef.current
    if (currentPrefs.soundEnabled) {
      soundCues.unlock()
      soundCues.playRoutineStart()
    }
    setVotedThisRound(null)
    voiceHoldStartMsRef.current = null
    lastAudioCueKeyRef.current = ''
    if (currentPrefs.voiceEnabled && voiceSupportedRef.current) {
      voiceGuidance.unlock()
      const initialFrame = evaluateRoutineFrame(startAtSec, routineConfigRef.current)
      lastVoiceCueKeyRef.current = initialFrame.audioCueKey
      voiceGuidance.speakCue(initialFrame.audioCueKey, currentLang)
    } else {
      lastVoiceCueKeyRef.current = ''
      voiceGuidance.stop()
    }
    setElapsedSec(startAtSec)
    setStatus('running')
    if (companionActiveRef.current) {
      setCompanionSecondsLeft(currentPrefs.breakIntervalMinutes * 60)
    }
  }, [])

  useEffect(() => {
    startRoutineRef.current = startRoutine
  }, [startRoutine])

  const togglePlayPause = useCallback(() => {
    if (status === 'idle' || status === 'complete') {
      startRoutine(0)
      return
    }
    if (prefs.soundEnabled) soundCues.unlock()
    voiceHoldStartMsRef.current = null
    if (status === 'running') {
      voiceGuidance.stop()
      setStatus('paused')
    } else {
      if (prefs.voiceEnabled && voiceSupported) voiceGuidance.unlock()
      setStatus('running')
    }
  }, [status, startRoutine, prefs.soundEnabled, prefs.voiceEnabled, voiceSupported])

  const resetToNeutral = useCallback(() => {
    voiceHoldStartMsRef.current = null
    voiceGuidance.stop()
    setStatus('idle')
    setElapsedSec(0)
    lastAudioCueKeyRef.current = ''
    lastVoiceCueKeyRef.current = ''
  }, [])

  const jumpToPhase = useCallback(
    (phaseId: Exclude<RoutinePhaseId, 'complete'>) => {
      preloadMotionDemos()
      const targetSec = getBlockStartSec(phaseId)
      if (prefs.soundEnabled) soundCues.unlock()
      setVotedThisRound(null)
      voiceHoldStartMsRef.current = null
      lastAudioCueKeyRef.current = ''
      if (prefs.voiceEnabled && voiceSupported) {
        voiceGuidance.unlock()
        const targetFrame = evaluateRoutineFrame(targetSec, routineConfig)
        lastVoiceCueKeyRef.current = targetFrame.audioCueKey
        voiceGuidance.speakCue(targetFrame.audioCueKey, language)
      } else {
        lastVoiceCueKeyRef.current = ''
        voiceGuidance.stop()
      }
      setElapsedSec(targetSec)
      setStatus('running')
    },
    [prefs.soundEnabled, prefs.voiceEnabled, voiceSupported, routineConfig, language]
  )

  const skipCurrentBlock = useCallback(() => {
    voiceHoldStartMsRef.current = null
    const nextBlock = ROUTINE_BLOCKS.find((b) => b.startSec > elapsedSec + 0.1)
    if (nextBlock) {
      if (prefs.voiceEnabled && voiceSupported) voiceGuidance.unlock()
      setElapsedSec(nextBlock.startSec)
      if (status === 'idle') setStatus('running')
    } else {
      setElapsedSec(TOTAL_ROUTINE_SECONDS)
      setStatus('complete')
    }
  }, [elapsedSec, status, prefs.voiceEnabled, voiceSupported])

  const toggleVoiceEnabled = useCallback(
    (nextValue?: boolean) => {
      const next = typeof nextValue === 'boolean' ? nextValue : !prefs.voiceEnabled
      updatePrefs({ voiceEnabled: next })
      if (!next) {
        voiceHoldStartMsRef.current = null
        voiceGuidance.stop()
        return
      }
      if (!voiceSupported) return
      voiceGuidance.unlock()
      if (status === 'running') {
        lastVoiceCueKeyRef.current = frame.audioCueKey
        if (!voiceGuidance.speakCue(frame.audioCueKey, language)) {
          voiceGuidance.speak(frame.cueText[language], language)
        }
      } else {
        voiceGuidance.speakSample(language)
      }
    },
    [
      prefs.voiceEnabled,
      updatePrefs,
      voiceSupported,
      status,
      frame.audioCueKey,
      frame.cueText,
      language,
    ]
  )

  const handleReplaceBlock3 = useCallback(() => {
    const currentIdx = REPLACEABLE_BLOCK3_EXERCISES.indexOf(prefs.block3Exercise)
    const nextExercise =
      REPLACEABLE_BLOCK3_EXERCISES[(currentIdx + 1) % REPLACEABLE_BLOCK3_EXERCISES.length] ??
      'lateral_flexion'
    updatePrefs({ block3Exercise: nextExercise })
    if (frame.phase === 'block3') {
      voiceHoldStartMsRef.current = null
      setElapsedSec(getBlockStartSec('block3'))
    }
  }, [prefs.block3Exercise, updatePrefs, frame.phase])

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore fullscreen denial cleanly.
    }
  }, [])

  // Keyboard shortcuts: Space start/pause, Esc level immediately, F toggle fullscreen
  useEffect(() => {
    const anyModalOpen = citationOpen || settingsOpen || briefDrawerOpen || privacyOpen
    const onKeyDown = (event: KeyboardEvent) => {
      if (anyModalOpen) return
      if (event.key === 'Escape' && status !== 'idle') {
        event.preventDefault()
        resetToNeutral()
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (isEditableOrInteractive(event.target)) return

      if (event.code === 'Space' && !event.repeat && !event.defaultPrevented) {
        event.preventDefault()
        togglePlayPause()
      } else if ((event.key === 'f' || event.key === 'F') && !event.repeat) {
        event.preventDefault()
        void toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    citationOpen,
    settingsOpen,
    briefDrawerOpen,
    privacyOpen,
    status,
    resetToNeutral,
    togglePlayPause,
    toggleFullscreen,
  ])

  // Micro-break companion countdown (pause while actively taking a break, reset on complete)
  useEffect(() => {
    if (!companionActive) {
      if (originalTitleRef.current) document.title = originalTitleRef.current
      return
    }
    if (status === 'complete') {
      queueMicrotask(() => {
        setCompanionSecondsLeft(prefsRef.current.breakIntervalMinutes * 60)
      })
      return
    }
    if (status === 'running') {
      return
    }
    const timer = setInterval(() => {
      setCompanionSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [companionActive, status])

  useEffect(() => {
    if (!companionActive) return
    const isDue = companionSecondsLeft === 0
    const isDueSoon = companionSecondsLeft > 0 && companionSecondsLeft <= 30

    if (pipHandleRef.current?.isOpen()) {
      pipHandleRef.current.update({
        remainingSeconds: companionSecondsLeft,
        language,
        isDark,
        isDueSoon,
        isDue,
      })
    } else {
      const mins = Math.ceil(companionSecondsLeft / 60)
      const base = isZh ? '摇头新闻' : 'Shaking Head News'
      document.title = isDue
        ? isZh
          ? `[休息提醒] ${base}`
          : `[Break Due] ${base}`
        : `[${mins}m] ${base}`
    }
  }, [companionActive, companionSecondsLeft, language, isDark, isZh])

  useEffect(() => {
    return () => {
      pipHandleRef.current?.close()
      pipHandleRef.current = null
    }
  }, [])

  const toggleCompanion = useCallback(async () => {
    if (companionActive) {
      pipHandleRef.current?.close()
      pipHandleRef.current = null
      setCompanionActive(false)
      if (originalTitleRef.current) document.title = originalTitleRef.current
      return
    }

    const freshSeconds = prefs.breakIntervalMinutes * 60
    setCompanionSecondsLeft(freshSeconds)

    if (pipSupported) {
      const handle = await openPipCompanion(
        {
          remainingSeconds: freshSeconds,
          language,
          isDark,
          isDueSoon: false,
          isDue: false,
        },
        {
          onStartBreak: () => startRoutineRef.current(0),
          onSnooze5Min: () => setCompanionSecondsLeft((prev) => prev + 5 * 60),
          onClose: () => {
            pipHandleRef.current = null
            setCompanionActive(false)
          },
        }
      )
      if (handle) {
        pipHandleRef.current = handle
        setCompanionActive(true)
        return
      }
    }
    setCompanionActive(true)
  }, [companionActive, prefs.breakIntervalMinutes, pipSupported, language, isDark])

  const handleFeelVote = useCallback(
    (rating: FeelRating) => {
      const updated = appendFeelCheck({
        mode: prefs.readingMode,
        tiltDeg: prefs.readingMode === 'classic_tilt' ? prefs.classicTiltDeg : 0,
        rating,
      })
      setFeelChecks(updated)
      setVotedThisRound(rating)
    },
    [prefs.readingMode, prefs.classicTiltDeg]
  )

  const feelSummary = useMemo(() => summarizeFeelChecks(feelChecks), [feelChecks])

  const cycleTheme = () => {
    const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
    setTheme(next)
  }

  const toggleLanguage = () => {
    voiceGuidance.stop()
    setLanguage(language === 'zh' ? 'en' : 'zh')
  }

  // Active exercise & multi-item news batch
  const activeExerciseId: ExerciseId = status === 'idle' ? 'neck_rotation' : frame.exerciseId
  const activeExercise = EXERCISE_BY_ID[activeExerciseId]
  const primarySource = getSourcesByIds(activeExercise.sourceIds)[0]

  const effectiveAnchor = status === 'idle' ? 'center' : frame.anchor
  const effectiveTilt = status === 'idle' ? 0 : frame.cardTiltDeg

  const batchSize = useMemo(() => {
    if (status === 'idle') return isZh ? 4 : 3
    if (effectiveTilt !== 0) return 4
    if (isZh) return stageSize.height >= 640 ? 4 : 3
    return 2
  }, [status, effectiveTilt, isZh, stageSize.height])

  const currentBatch = useMemo(() => {
    const pool = activeItems.length > 0 ? activeItems : FALLBACK_ITEMS[language]
    const total = pool.length
    const count = Math.min(batchSize, total)
    const baseBatchIdx = status === 'idle' ? 0 : frame.newsIndex
    const startOffset = ((baseBatchIdx + manualBatchShift) * count) % total
    const slice: Array<{ item: BriefItem; displayNum: number }> = []
    for (let i = 0; i < count; i += 1) {
      const idx = (startOffset + i) % total
      slice.push({ item: pool[idx], displayNum: idx + 1 })
    }
    return slice
  }, [activeItems, language, batchSize, status, frame.newsIndex, manualBatchShift])

  const geom = useMemo(
    () =>
      computeSafeCardGeometry({
        stageWidth: stageSize.width,
        stageHeight: stageSize.height,
        displayPreset: effectivePreset,
        anchor: effectiveAnchor,
        tiltDeg: effectiveTilt,
      }),
    [stageSize.width, stageSize.height, effectivePreset, effectiveAnchor, effectiveTilt]
  )

  const leftSlotGeom = useMemo(
    () =>
      computeSafeCardGeometry({
        stageWidth: stageSize.width,
        stageHeight: stageSize.height,
        displayPreset: effectivePreset,
        anchor: 'left',
        tiltDeg: 0,
      }),
    [stageSize.width, stageSize.height, effectivePreset]
  )

  const rightSlotGeom = useMemo(
    () =>
      computeSafeCardGeometry({
        stageWidth: stageSize.width,
        stageHeight: stageSize.height,
        displayPreset: effectivePreset,
        anchor: 'right',
        tiltDeg: 0,
      }),
    [stageSize.width, stageSize.height, effectivePreset]
  )

  const isRunning = status === 'running'
  const showFarGazeScreen = status !== 'idle' && frame.phase === 'far_gaze'
  const showCompleteScreen = status === 'complete' || frame.phase === 'complete'
  const showMotionDemoPlayer =
    status !== 'idle' &&
    !showFarGazeScreen &&
    !showCompleteScreen &&
    frame.showReadingText &&
    (frame.phase === 'chin_tuck' || frame.exerciseId === 'scapular_retraction')
  const activeTransitionDemoKind: TransitionDemoKind | null =
    status !== 'idle' && !showFarGazeScreen && !showCompleteScreen
      ? frame.phase === 'rotation'
        ? 'neck-rotation'
        : frame.exerciseId === 'lateral_flexion'
          ? 'lateral-tilt'
          : null
      : null
  const showTransitionStudioDemo = activeTransitionDemoKind !== null && !frame.showReadingText
  const transitionSide = resolveTransitionSide(frame)
  const canFitSideCompanion = geom.bounds.left >= 256 && stageSize.width - geom.bounds.right >= 256
  const activeCardWidth = showMotionDemoPlayer
    ? Math.min(Math.max(geom.cardWidth, 760), Math.max(320, stageSize.width - 48))
    : showTransitionStudioDemo
      ? Math.min(geom.cardWidth, 580)
      : geom.cardWidth
  const showBreathingHalo =
    status !== 'idle' &&
    !showFarGazeScreen &&
    !showCompleteScreen &&
    (frame.exerciseId === 'chin_tuck' ||
      frame.exerciseId === 'scapular_retraction' ||
      frame.exerciseId === 'shoulder_shrug_drop')

  const mainPhases = useMemo(() => ROUTINE_BLOCKS.filter((b) => b.id !== 'prep'), [])

  const openCitationFor = (exId: ExerciseId) => {
    setCitationExerciseId(exId)
    setCitationOpen(true)
  }

  return (
    <div className="shn-paper-canvas flex h-dvh w-full flex-col overflow-hidden text-[hsl(var(--foreground))]">
      {/* SINGLE ULTRA-QUIET EDITORIAL TOP BAR */}
      <header className="z-30 flex min-h-12 shrink-0 items-center justify-between gap-4 border-b border-[hsl(var(--border)/0.75)] bg-[hsl(var(--card)/0.72)] px-4 py-1.5 backdrop-blur-md sm:px-6">
        {/* Left: Brand + Quiet Secondary Links */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={resetToNeutral}
            className="flex cursor-pointer items-center gap-2 rounded-lg py-0.5 text-left focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <img
              src="/icon.svg"
              alt=""
              aria-hidden="true"
              className="h-6 w-6 rounded-md shadow-[var(--shadow-sm)]"
            />
            <span className="shn-trim-text text-[0.9375rem] font-semibold tracking-[-0.01em]">
              {t('brandName')}
            </span>
          </button>

          <span
            className="hidden h-3.5 w-px bg-[hsl(var(--border))] sm:inline-block"
            aria-hidden="true"
          />

          <nav
            className="hidden items-center gap-4 text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] sm:flex"
            aria-label={t('navLabel')}
          >
            <button
              type="button"
              onClick={() => setBriefDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md py-1 transition-colors hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
            >
              <Newspaper className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="shn-trim-text">{isZh ? '今日简报' : 'Briefs'}</span>
              <span className="shn-num shn-trim-text rounded-full bg-[hsl(var(--primary)/0.1)] px-1.5 py-0.5 text-[0.6875rem] font-semibold text-[hsl(var(--primary))]">
                {activeItems.length}
              </span>
            </button>
            <Link
              to="/guide"
              className="inline-flex items-center gap-1.5 rounded-md py-1 transition-colors hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="shn-trim-text">{t('navGuide')}</span>
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center rounded-md py-1 transition-colors hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
            >
              <span className="shn-trim-text">{t('navAbout')}</span>
            </Link>
          </nav>
        </div>

        {/* Center: Hairline 5-Segment Interactive Stepper */}
        <div
          className="hidden items-center gap-1.5 md:flex"
          role="group"
          aria-label={isZh ? '微休息阶段进度' : 'Micro-break stages'}
        >
          {mainPhases.map((block) => {
            const isCurrent = status !== 'idle' && frame.phase === block.id
            const isDone = status !== 'idle' && elapsedSec >= block.startSec + block.durationSec
            const fillPct = isDone
              ? 100
              : isCurrent
                ? Math.round(
                    Math.min(1, Math.max(0, (elapsedSec - block.startSec) / block.durationSec)) *
                      100
                  )
                : 0
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => jumpToPhase(block.id)}
                title={block.title[language]}
                aria-label={block.title[language]}
                className="group flex cursor-pointer flex-col items-center gap-1 px-1 py-1.5 focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
              >
                <span className="block h-[3.5px] w-10 overflow-hidden rounded-full bg-[hsl(var(--border))] transition-colors group-hover:bg-[hsl(var(--muted-foreground)/0.45)]">
                  <span
                    className="block h-full bg-[hsl(var(--primary))] transition-[width] duration-200 ease-linear"
                    style={{ width: `${fillPct}%` }}
                  />
                </span>
              </button>
            )
          })}
          {status !== 'idle' && !showCompleteScreen && (
            <span className="shn-num shn-trim-text ml-2 text-xs font-medium text-[hsl(var(--muted-foreground))]">
              {formatClock(Math.max(0, TOTAL_ROUTINE_SECONDS - elapsedSec))}
            </span>
          )}
        </div>

        {/* Right: Quiet Utility Controls (Voice + Settings + Fullscreen + Lang + Theme) */}
        <div className="flex items-center gap-1">
          {companionActive && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="shn-num mr-1 hidden min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[hsl(var(--primary))] transition-colors hover:bg-[hsl(var(--accent))] sm:inline-flex"
              title={isZh ? '距下次微休提醒' : 'Until next break reminder'}
            >
              <PictureInPicture2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="shn-trim-text">{formatClock(companionSecondsLeft)}</span>
            </button>
          )}

          {voiceSupported && (
            <button
              type="button"
              data-testid="btn-toggle-voice-header"
              aria-pressed={prefs.voiceEnabled}
              onClick={() => toggleVoiceEnabled()}
              aria-label={
                prefs.voiceEnabled
                  ? isZh
                    ? '关闭语音动作指引'
                    : 'Disable voice guidance'
                  : isZh
                    ? '开启语音动作指引'
                    : 'Enable voice guidance'
              }
              title={
                prefs.voiceEnabled
                  ? isZh
                    ? '语音动作指引：已开启（点击关闭）'
                    : 'Voice guidance: On (click to mute)'
                  : isZh
                    ? '语音动作指引：已关闭（点击开启）'
                    : 'Voice guidance: Off (click to enable)'
              }
              className={cn(
                'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[0.8125rem] font-medium transition-colors hover:bg-[hsl(var(--accent))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none',
                prefs.voiceEnabled
                  ? 'text-[hsl(var(--primary))]'
                  : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
              )}
            >
              <AudioLines className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="shn-trim-text hidden lg:inline">
                {prefs.voiceEnabled ? (isZh ? '语音' : 'Voice') : isZh ? '静音' : 'Muted'}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="btn-open-settings"
            onClick={() => setSettingsOpen(true)}
            aria-label={isZh ? '微休息参数设置' : 'Break settings'}
            title={isZh ? '模式、倾角、屏幕校准与语音设置' : 'Mode, tilt, monitor & voice settings'}
            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shn-num shn-trim-text hidden lg:inline">
              {prefs.readingMode === 'scientific'
                ? isZh
                  ? '0° 水平'
                  : '0° Level'
                : `${prefs.classicTiltDeg}°`}
            </span>
          </button>

          <button
            type="button"
            data-testid="btn-fullscreen"
            onClick={() => void toggleFullscreen()}
            aria-label={
              isFullscreen
                ? isZh
                  ? '退出全屏'
                  : 'Exit fullscreen'
                : isZh
                  ? '全屏专注模式'
                  : 'Fullscreen mode'
            }
            title={
              isFullscreen
                ? isZh
                  ? '退出全屏 (F)'
                  : 'Exit fullscreen (F)'
                : isZh
                  ? '全屏沉浸 (F)'
                  : 'Fullscreen (F)'
            }
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('switchLang')}
            title={isZh ? 'Switch to English' : '切换为中文'}
            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shn-trim-text">{isZh ? 'EN' : '中文'}</span>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={t('switchTheme')}
            title={t('switchTheme')}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            {theme === 'dark' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : theme === 'light' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Monitor className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* FULL-VIEWPORT ZEN EDITORIAL FIXED-REFERENCE CANVAS */}
      <main
        ref={stageRef}
        data-testid="neck-lab-stage"
        className="relative w-full flex-1 overflow-hidden"
      >
        {/* Subtle Architectural Corner Reference Marks (Fixed Monitor Frame, zero plastic bezel) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-4 h-3 w-3 border-t border-l border-[hsl(var(--foreground)/0.14)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 right-4 h-3 w-3 border-t border-r border-[hsl(var(--foreground)/0.14)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-4 h-3 w-3 border-b border-l border-[hsl(var(--foreground)/0.14)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-4 bottom-4 h-3 w-3 border-r border-b border-[hsl(var(--foreground)/0.14)]"
        />

        {/* IDLE / READY EDITORIAL CANVAS — Tactile Broadsheet Card + Proportional Editorial Type Scale */}
        {status === 'idle' && (
          <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-4 sm:px-6">
            <div
              data-testid="stage-news-card"
              data-show-reading-text="true"
              data-tilt-deg="0"
              className="shn-editorial-sheet mx-auto flex w-full max-w-[44rem] flex-col rounded-2xl border border-[hsl(var(--border)/0.85)] px-5 py-5 sm:px-8 sm:py-6"
            >
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 pb-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))]"
                  />
                  <h1 className="shn-trim-text text-[0.9375rem] font-semibold tracking-[-0.01em] text-[hsl(var(--foreground))]">
                    {activeBrief?.sourceName || (isZh ? '每日 60s 简报' : 'BBC Top Stories')}
                  </h1>
                  {activeBrief?.date && (
                    <>
                      <span aria-hidden="true" className="text-[hsl(var(--muted-foreground)/0.45)]">
                        ·
                      </span>
                      <span className="shn-num shn-trim-text text-[0.8125rem] font-normal text-[hsl(var(--muted-foreground))]">
                        {activeBrief.date}
                      </span>
                    </>
                  )}
                  {activeBrief?.dayOfWeek && (
                    <span className="shn-trim-text hidden text-[0.8125rem] text-[hsl(var(--muted-foreground))] sm:inline">
                      {activeBrief.dayOfWeek}
                    </span>
                  )}
                  {activeBrief?.lunarDate && (
                    <span className="shn-trim-text hidden text-[0.8125rem] text-[hsl(var(--muted-foreground))] md:inline">
                      · {activeBrief.lunarDate}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setBriefDrawerOpen(true)}
                  className="group inline-flex cursor-pointer items-center gap-1 rounded-md py-0.5 text-[0.8125rem] font-medium text-[hsl(var(--primary))] transition-colors hover:text-[hsl(var(--primary)/0.82)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
                >
                  <span className="shn-num shn-trim-text">
                    {isZh
                      ? `查看全部 ${activeItems.length} 条`
                      : `All ${activeItems.length} stories`}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <ol className="divide-y divide-[hsl(var(--border)/0.6)] border-y border-[hsl(var(--border)/0.7)]">
                {currentBatch.map(({ item, displayNum }) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 py-3 text-left sm:gap-3.5 sm:py-3.5"
                  >
                    <span className="shn-num shn-trim-text mt-[0.2rem] inline-flex min-w-[1.6rem] shrink-0 items-center justify-center rounded-md bg-[hsl(var(--primary)/0.08)] px-1.5 py-0.5 text-xs font-medium tracking-[0.02em] text-[hsl(var(--primary))]">
                      {String(displayNum).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'shn-reading-pretty text-[clamp(0.875rem,0.85rem+0.1vw,0.9375rem)] leading-[1.72] font-normal text-[hsl(var(--foreground)/0.92)]',
                          isZh ? 'tracking-[0.006em]' : 'tracking-[-0.005em]'
                        )}
                      >
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="shn-reading-pretty mt-1 text-[0.8125rem] leading-[1.6] text-[hsl(var(--muted-foreground))]">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[0.78125rem] text-[hsl(var(--muted-foreground))]">
                  <span>
                    {isZh
                      ? '慢转头 · 深层颈肌 · 20 秒远眺'
                      : 'Gentle turns · Deep stability · 20s far gaze'}
                  </span>
                  <span aria-hidden="true" className="hidden text-[hsl(var(--border))] sm:inline">
                    |
                  </span>
                  <span className="hidden items-center gap-1.5 sm:inline-flex">
                    <kbd className="shn-kbd shn-trim-text">Space</kbd>
                    <span>{isZh ? '开始' : 'Start'}</span>
                    <span aria-hidden="true" className="text-[hsl(var(--border))]">
                      ·
                    </span>
                    <kbd className="shn-kbd shn-trim-text">F</kbd>
                    <span>{isZh ? '全屏' : 'Fullscreen'}</span>
                  </span>
                </div>
                <Button
                  data-testid="btn-start-routine"
                  onClick={() => startRoutine(0)}
                  className="min-h-10 gap-2 rounded-full px-5 py-2 text-[0.84375rem] font-medium tracking-[0.01em] shadow-[var(--shadow-md)]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span className="shn-num shn-trim-text">
                    {isZh ? '开始 3 分钟放松' : 'Start 3-Min Break'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE ROUTINE VIEW */}
        {status !== 'idle' && !showFarGazeScreen && !showCompleteScreen && (
          <>
            {/* Whisper-Quiet Top Center Cue Line (Zero Pill Box) */}
            <div className="absolute top-5 right-6 left-6 z-20 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              <span className="text-[0.8125rem] font-semibold text-[hsl(var(--primary))]">
                {activeExercise.name[language].split('（')[0].split('(')[0].trim()}
              </span>
              <span aria-hidden="true" className="text-[hsl(var(--border))]">
                /
              </span>
              <span
                aria-live="polite"
                aria-atomic="true"
                className="text-sm font-medium text-[hsl(var(--foreground))]"
              >
                {frame.cueText[language]}
              </span>
              {frame.repLabel && (
                <span className="shn-num text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  {frame.repLabel}
                </span>
              )}
              {primarySource && (
                <button
                  type="button"
                  data-testid="authority-badge-btn"
                  onClick={() => openCitationFor(activeExerciseId)}
                  className="cursor-pointer text-xs text-[hsl(var(--muted-foreground))] underline decoration-[hsl(var(--border))] underline-offset-4 transition-colors hover:text-[hsl(var(--primary))] hover:decoration-[hsl(var(--primary))]"
                >
                  {primarySource.shortOrg[language]}
                </button>
              )}
              {frame.phase === 'block3' && (
                <button
                  type="button"
                  data-testid="btn-replace-block3"
                  onClick={handleReplaceBlock3}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[hsl(var(--primary))] underline-offset-4 hover:underline"
                >
                  <Repeat2 className="h-3 w-3" aria-hidden="true" />
                  <span className="shn-trim-text">{isZh ? '换一个' : 'Replace'}</span>
                </button>
              )}
            </div>

            {/* Subtle Left / Right Rotation Ghost Guides OR Frozen Peak Companion during 10s Reading */}
            {frame.phase === 'rotation' && (
              <>
                {!(frame.showReadingText && frame.directionCue === 'left') &&
                  (frame.showReadingText && frame.directionCue === 'right' ? (
                    <div
                      style={{
                        width: `${leftSlotGeom.cardWidth}px`,
                        left: '50%',
                        top: '50%',
                        transform: `translate3d(calc(-50% + ${leftSlotGeom.offsetX}px), calc(-50% + ${leftSlotGeom.offsetY}px), 0)`,
                      }}
                      className="pointer-events-none absolute z-[2] hidden items-center justify-center md:flex"
                    >
                      <SettledPostureCompanion
                        kind="neck-rotation"
                        side="right"
                        language={language}
                        className="w-[264px] opacity-90"
                      />
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      style={{
                        width: `${leftSlotGeom.cardWidth}px`,
                        height: `${Math.min(340, leftSlotGeom.maxCardHeight)}px`,
                        left: '50%',
                        top: '50%',
                        transform: `translate3d(calc(-50% + ${leftSlotGeom.offsetX}px), calc(-50% + ${leftSlotGeom.offsetY}px), 0)`,
                      }}
                      className={cn(
                        'pointer-events-none absolute z-[2] flex flex-col items-center justify-center rounded-2xl border border-dashed transition-colors duration-300',
                        frame.directionCue === 'left'
                          ? 'border-[hsl(var(--primary)/0.45)] text-[hsl(var(--primary))]'
                          : 'border-[hsl(var(--border)/0.65)] text-[hsl(var(--muted-foreground)/0.45)]'
                      )}
                    >
                      <ArrowLeft className="h-5 w-5" />
                      <span className="mt-1.5 text-xs font-medium">
                        {effectivePreset === 'laptop'
                          ? isZh
                            ? '鼻尖转向左框外缘'
                            : 'Nose toward left bezel'
                          : isZh
                            ? '左侧停留位'
                            : 'Left anchor'}
                      </span>
                    </div>
                  ))}

                {!(frame.showReadingText && frame.directionCue === 'right') &&
                  (frame.showReadingText && frame.directionCue === 'left' ? (
                    <div
                      style={{
                        width: `${rightSlotGeom.cardWidth}px`,
                        left: '50%',
                        top: '50%',
                        transform: `translate3d(calc(-50% + ${rightSlotGeom.offsetX}px), calc(-50% + ${rightSlotGeom.offsetY}px), 0)`,
                      }}
                      className="pointer-events-none absolute z-[2] hidden items-center justify-center md:flex"
                    >
                      <SettledPostureCompanion
                        kind="neck-rotation"
                        side="left"
                        language={language}
                        className="w-[264px] opacity-90"
                      />
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      style={{
                        width: `${rightSlotGeom.cardWidth}px`,
                        height: `${Math.min(340, rightSlotGeom.maxCardHeight)}px`,
                        left: '50%',
                        top: '50%',
                        transform: `translate3d(calc(-50% + ${rightSlotGeom.offsetX}px), calc(-50% + ${rightSlotGeom.offsetY}px), 0)`,
                      }}
                      className={cn(
                        'pointer-events-none absolute z-[2] flex flex-col items-center justify-center rounded-2xl border border-dashed transition-colors duration-300',
                        frame.directionCue === 'right'
                          ? 'border-[hsl(var(--primary)/0.45)] text-[hsl(var(--primary))]'
                          : 'border-[hsl(var(--border)/0.65)] text-[hsl(var(--muted-foreground)/0.45)]'
                      )}
                    >
                      <ArrowRight className="h-5 w-5" />
                      <span className="mt-1.5 text-xs font-medium">
                        {effectivePreset === 'laptop'
                          ? isZh
                            ? '鼻尖转向右框外缘'
                            : 'Nose toward right bezel'
                          : isZh
                            ? '右侧停留位'
                            : 'Right anchor'}
                      </span>
                    </div>
                  ))}
              </>
            )}

            {/* Calm Static Peak Companion for Stage 4 Lateral Flexion (guaranteed zero overlap) */}
            {frame.exerciseId === 'lateral_flexion' &&
              frame.showReadingText &&
              canFitSideCompanion && (
                <div
                  className={cn(
                    'pointer-events-none absolute top-1/2 z-[4] -translate-y-1/2',
                    transitionSide === 'left' ? 'left-6' : 'right-6'
                  )}
                >
                  <SettledPostureCompanion
                    kind="lateral-tilt"
                    side={transitionSide}
                    language={language}
                    className="w-[224px] opacity-95"
                  />
                </div>
              )}

            {/* Quiet Breathing Hairline Ring (Chin Tuck / Scapular / Shrug) */}
            {showBreathingHalo && (
              <div
                aria-hidden="true"
                style={{
                  width: `${Math.min(activeCardWidth + 36, stageSize.width - 40)}px`,
                  height: `${Math.min(geom.maxCardHeight + 36, stageSize.height - 140)}px`,
                  left: '50%',
                  top: '50%',
                  transform: `translate3d(calc(-50% + ${geom.offsetX}px), calc(-50% + ${geom.offsetY}px), 0) scale(${
                    prefersReducedMotion ? 1 : frame.breathPhase === 'exhale' ? 1.03 : 0.99
                  })`,
                }}
                className={cn(
                  'pointer-events-none absolute z-[3] rounded-[22px] border transition-[transform,border-color] duration-700 ease-out',
                  frame.breathPhase === 'exhale'
                    ? 'border-[hsl(var(--primary)/0.42)]'
                    : 'border-[hsl(var(--border)/0.55)]'
                )}
              />
            )}

            {/* SETTLED EDITORIAL READING CARD / STAGE 2-3 ANIMATION / TRANSITION CUE */}
            <div
              data-testid="stage-news-card"
              data-show-reading-text={String(frame.showReadingText)}
              data-tilt-deg={String(effectiveTilt)}
              style={{
                width: `${activeCardWidth}px`,
                maxHeight: `${geom.maxCardHeight}px`,
                left: '50%',
                top: '50%',
                transform: `translate3d(calc(-50% + ${geom.offsetX}px), calc(-50% + ${geom.offsetY}px), 0) rotate(${effectiveTilt}deg)`,
              }}
              className={cn(
                'shn-editorial-sheet absolute z-10 overflow-y-auto rounded-2xl border',
                Math.abs(effectiveTilt) >= 30
                  ? 'px-4 py-3.5 sm:px-5 sm:py-4'
                  : showMotionDemoPlayer || showTransitionStudioDemo
                    ? 'px-4 py-4 sm:px-5 sm:py-4'
                    : 'px-6 py-5 sm:px-7 sm:py-6',
                prefersReducedMotion || frame.showReadingText
                  ? 'transition-[border-color] duration-200'
                  : 'transition-[transform,border-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                !frame.showReadingText
                  ? 'border-[hsl(var(--primary)/0.38)]'
                  : 'border-[hsl(var(--border)/0.88)]'
              )}
            >
              {!frame.showReadingText ? (
                showTransitionStudioDemo && activeTransitionDemoKind ? (
                  /* STAGE 1 & STAGE 4 PHOTOREALISTIC TRANSITION STUDIO DEMO (Zero reading text while moving) */
                  <TransitionMotionDemo
                    kind={activeTransitionDemoKind}
                    side={transitionSide}
                    subPhase={frame.subPhase}
                    progress={frame.breathProgress}
                    countdownSec={frame.countdownSec}
                    cueText={frame.cueText[language]}
                    subCueText={frame.subCueText[language]}
                    language={language}
                    reducedMotion={prefersReducedMotion}
                  />
                ) : (
                  /* HARD SAFETY INVARIANT: Strictly zero body news text during movement/transition */
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <div className="mb-3 text-[hsl(var(--primary))]">
                      {frame.directionCue === 'left' ? (
                        <ArrowLeft className="h-7 w-7" aria-hidden="true" />
                      ) : frame.directionCue === 'right' ? (
                        <ArrowRight className="h-7 w-7" aria-hidden="true" />
                      ) : frame.directionCue === 'down' ? (
                        <ArrowDown className="h-7 w-7" aria-hidden="true" />
                      ) : (
                        <RotateCcw className="h-6 w-6" aria-hidden="true" />
                      )}
                    </div>
                    <p className="shn-heading-balance text-base font-semibold text-[hsl(var(--foreground))] sm:text-lg">
                      {frame.cueText[language]}
                    </p>
                    <p className="shn-reading-pretty mt-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                      {frame.subCueText[language]}
                    </p>
                    {frame.phase === 'prep' && (
                      <button
                        type="button"
                        onClick={() => setPrivacyOpen(true)}
                        className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[hsl(var(--primary)/0.25)] bg-[hsl(var(--primary)/0.07)] px-3 py-1 text-[0.75rem] font-medium text-[hsl(var(--primary))] transition-colors hover:bg-[hsl(var(--primary)/0.14)]"
                      >
                        <CameraOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="shn-trim-text">
                          {isZh
                            ? '全程零摄像头 · 浏览器已封禁相机权限（点击核验）'
                            : 'Zero Camera · Blocked by Browser Policy (Verify)'}
                        </span>
                      </button>
                    )}
                    <span className="shn-num mt-3 text-sm font-semibold text-[hsl(var(--primary))]">
                      {frame.countdownSec}s
                    </span>
                  </div>
                )
              ) : frame.phase === 'chin_tuck' ? (
                /* STAGE 2 BIOMECHANICAL FORM ANIMATION PLAYER */
                <ChinTuckDemoPlayer
                  breathPhase={frame.breathPhase}
                  breathProgress={frame.breathProgress}
                  countdownSec={frame.countdownSec}
                  repLabel={frame.repLabel}
                  language={language}
                  reducedMotion={prefersReducedMotion}
                />
              ) : frame.exerciseId === 'scapular_retraction' ? (
                /* STAGE 3 (AND SWAPPABLE STAGE 4) SCAPULAR RETRACTION ANIMATION PLAYER */
                <ScapularRetractionDemoPlayer
                  breathPhase={frame.breathPhase}
                  breathProgress={frame.breathProgress}
                  countdownSec={frame.countdownSec}
                  repLabel={frame.repLabel}
                  language={language}
                  reducedMotion={prefersReducedMotion}
                />
              ) : (
                /* CRISP SETTLED EDITORIAL DIGEST (4 items when tilted or level desktop) */
                <div
                  className={cn('flex flex-col text-left', effectiveTilt !== 0 ? 'gap-2' : 'gap-3')}
                >
                  <div
                    className={cn(
                      'flex items-center justify-between gap-2 border-b border-[hsl(var(--border)/0.65)] text-xs text-[hsl(var(--muted-foreground))]',
                      effectiveTilt !== 0 ? 'pb-2' : 'pb-2.5'
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[hsl(var(--foreground))]">
                        {activeBrief?.sourceName || (isZh ? '每日 60s 简报' : 'BBC Top Stories')}
                      </span>
                      <span className="shn-num text-xs text-[hsl(var(--muted-foreground))]">
                        {currentBatch.length <= 1
                          ? `${currentBatch[0]?.displayNum ?? 1} / ${activeItems.length}`
                          : `${currentBatch[0]?.displayNum}–${currentBatch[currentBatch.length - 1]?.displayNum} / ${activeItems.length}`}
                      </span>
                      {effectiveTilt !== 0 && (
                        <span className="shn-num text-xs font-semibold text-[hsl(var(--primary))]">
                          {effectiveTilt > 0 ? `+${effectiveTilt}°` : `${effectiveTilt}°`}
                        </span>
                      )}
                      {showBreathingHalo && (
                        <span className="shn-num inline-flex items-center gap-1 text-xs font-medium text-[hsl(var(--primary))]">
                          <Wind className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {frame.breathPhase === 'exhale'
                              ? isZh
                                ? `慢呼气保持 ${frame.countdownSec}s`
                                : `Slow exhale ${frame.countdownSec}s`
                              : isZh
                                ? `轻吸气放松 ${frame.countdownSec}s`
                                : `Inhale & soften ${frame.countdownSec}s`}
                          </span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setManualBatchShift((prev) => prev + 1)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:text-[hsl(var(--primary))]"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span className="shn-trim-text">
                        {currentBatch.length <= 1
                          ? isZh
                            ? '换一条'
                            : 'Next'
                          : isZh
                            ? '换一批'
                            : 'Next'}
                      </span>
                    </button>
                  </div>

                  <ol className="divide-y divide-[hsl(var(--border)/0.6)]">
                    {currentBatch.map(({ item, displayNum }) => {
                      const safeHref = sanitizeExternalUrl(item.url)
                      return (
                        <li
                          key={`${item.id}-${displayNum}`}
                          className={cn(
                            'flex items-start justify-between gap-2.5 first:pt-0.5 last:pb-0',
                            effectiveTilt !== 0 ? 'py-1.5' : 'py-2.5'
                          )}
                        >
                          <div
                            className={cn(
                              'flex items-start',
                              effectiveTilt !== 0 ? 'gap-2.5' : 'gap-3'
                            )}
                          >
                            <span className="shn-num shn-trim-text mt-[0.15rem] inline-flex min-w-[1.5rem] shrink-0 items-center justify-center rounded-md bg-[hsl(var(--primary)/0.08)] px-1 py-0.5 text-[0.72rem] font-medium text-[hsl(var(--primary))]">
                              {String(displayNum).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={cn(
                                  'shn-reading-pretty font-normal text-[hsl(var(--foreground)/0.94)]',
                                  effectiveTilt !== 0
                                    ? 'text-[0.875rem] leading-[1.55]'
                                    : 'text-[clamp(0.9375rem,0.9rem+0.12vw,1rem)] leading-[1.68]',
                                  isZh ? 'tracking-[0.006em]' : 'tracking-[-0.005em]'
                                )}
                              >
                                {item.title}
                              </p>
                              {!effectiveTilt && item.description && (
                                <p className="shn-reading-pretty mt-1.5 text-[0.8125rem] leading-[1.6] text-[hsl(var(--muted-foreground))]">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </div>
                          {safeHref && (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={isZh ? '阅读原文' : 'Open story'}
                              className="mt-1 shrink-0 text-[hsl(var(--muted-foreground))] transition-colors hover:text-[hsl(var(--primary))]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )}
            </div>
          </>
        )}

        {/* 20-SECOND TRUE EYES-OFF-SCREEN FAR GAZE SCREEN (Zero news text) */}
        {showFarGazeScreen && (
          <div
            data-testid="far-gaze-screen"
            className="absolute inset-0 z-25 flex flex-col items-center justify-center bg-[hsl(152_24%_94%)] px-6 text-center dark:bg-[hsl(168_18%_10%)]"
          >
            <Eye className="mb-5 h-8 w-8 text-[hsl(var(--primary))]" aria-hidden="true" />
            <h2 className="shn-heading-balance max-w-xl text-2xl font-semibold tracking-[-0.015em] text-[hsl(var(--foreground))] sm:text-3xl">
              {isZh ? '视线离开屏幕，望向 6 米以外' : 'Look 6 meters (20 ft) away from your screen'}
            </h2>
            <p className="shn-reading-pretty mt-3 max-w-md text-sm leading-[1.7] text-[hsl(var(--muted-foreground))]">
              {prefs.voiceEnabled && voiceSupported
                ? isZh
                  ? '看看窗外或房间最远处，自然多眨几次眼。全程有温和语音和提示音提醒，不必盯着倒计时。'
                  : 'Gaze out a window or across the room and blink naturally. Calm voice cues and a soft chime will let you know when finished.'
                : isZh
                  ? '看看窗外或房间最远处，自然多眨几次眼。结束时会响起轻柔提示音，不必盯着倒计时。'
                  : 'Gaze out a window or across the room and blink naturally. A soft chime will sound when finished.'}
            </p>

            <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-[hsl(var(--primary)/0.16)]">
              <div
                className="h-full bg-[hsl(var(--primary)/0.65)] transition-[width] duration-300"
                style={{ width: `${Math.round(frame.breathProgress * 100)}%` }}
              />
            </div>
            <span className="shn-num mt-2.5 text-sm font-medium text-[hsl(var(--muted-foreground))]">
              {frame.countdownSec}s
            </span>

            <div className="mt-8 flex items-center gap-5 text-xs text-[hsl(var(--muted-foreground))]">
              <button
                type="button"
                onClick={() => openCitationFor('far_gaze_blink')}
                className="cursor-pointer underline decoration-[hsl(var(--border))] underline-offset-4 hover:text-[hsl(var(--primary))]"
              >
                AOA 20-20-20
              </button>
              <button
                type="button"
                onClick={skipCurrentBlock}
                className="cursor-pointer hover:text-[hsl(var(--foreground))]"
              >
                {isZh ? '提前完成' : 'Finish early'}
              </button>
            </div>
          </div>
        )}

        {/* SERENE COMPLETION SCREEN (Zero emoji, zero anxiety scores) */}
        {showCompleteScreen && (
          <div
            data-testid="routine-complete-screen"
            className="shn-paper-canvas absolute inset-0 z-25 flex flex-col items-center justify-center px-6 text-center"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-[hsl(var(--primary)/0.3)] bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]">
              <Check className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="shn-heading-balance shn-num text-2xl font-semibold tracking-[-0.015em] sm:text-3xl">
              {isZh ? '3 分钟微休息已完成' : '3-minute break complete'}
            </h2>
            <p className="shn-reading-pretty mt-2 max-w-md text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
              {isZh
                ? '这轮放松后颈肩感觉如何？（仅记录在本浏览器）'
                : 'How did your neck feel after this round? (Saved locally only)'}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {(
                [
                  { id: 'relieved', zh: '轻松多了', en: 'Felt relieved' },
                  { id: 'neutral', zh: '差不多', en: 'About the same' },
                  { id: 'tight', zh: '偏紧，下次更轻柔', en: 'Felt tight' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleFeelVote(opt.id)}
                  className={cn(
                    'cursor-pointer rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                    votedThisRound === opt.id
                      ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]'
                      : 'border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary)/0.5)]'
                  )}
                >
                  <span className="shn-trim-text">{isZh ? opt.zh : opt.en}</span>
                </button>
              ))}
            </div>

            {feelSummary.total > 0 && (
              <p className="shn-num mt-3 text-xs text-[hsl(var(--muted-foreground))]">
                {isZh
                  ? `本机对比：0° 水平 ${feelSummary.scientific.relieved}/${feelSummary.scientific.total} 次轻松 · 倾斜模式 ${feelSummary.classicTilt.relieved}/${feelSummary.classicTilt.total} 次轻松`
                  : `Local log: 0° Level ${feelSummary.scientific.relieved}/${feelSummary.scientific.total} relieved · Side Tilt ${feelSummary.classicTilt.relieved}/${feelSummary.classicTilt.total} relieved`}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => startRoutine(0)} className="rounded-full px-6">
                <span className="shn-trim-text">{isZh ? '再来一轮' : 'Run Again'}</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  updatePrefs({
                    readingMode: prefs.readingMode === 'scientific' ? 'classic_tilt' : 'scientific',
                  })
                  resetToNeutral()
                }}
                className="rounded-full"
              >
                <span className="shn-num shn-trim-text">
                  {prefs.readingMode === 'scientific'
                    ? isZh
                      ? `切回 ${prefs.classicTiltDeg}° 侧倾阅读`
                      : `Switch to ${prefs.classicTiltDeg}° Tilt`
                    : isZh
                      ? '试试 0° 水平阅读'
                      : 'Try 0° Level'}
                </span>
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setBriefDrawerOpen(true)
                  resetToNeutral()
                }}
                className="rounded-full"
              >
                <span className="shn-trim-text">{isZh ? '浏览今日简报' : 'Read Briefs'}</span>
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* FULL-WIDTH EDITORIAL FOOTER BAR (Matches/exceeds top bar height, centered zero-camera shield) */}
      <footer
        data-testid="lab-footer"
        className="z-30 flex min-h-14 shrink-0 items-center border-t border-[hsl(var(--border)/0.75)] bg-[hsl(var(--card)/0.8)] px-4 py-2 backdrop-blur-md sm:px-6"
      >
        {status !== 'idle' && !showFarGazeScreen && !showCompleteScreen ? (
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
            {/* Bottom-left: Minimal vector posture guide */}
            <div className="hidden items-center justify-self-start sm:flex">
              <PostureFigureSvg
                pose={frame.pose}
                language={language}
                reducedMotion={prefersReducedMotion}
              />
            </div>

            {/* Bottom-center: Calm playback + countdown + prominent zero-camera shield */}
            <div className="col-span-3 flex items-center justify-center gap-2 justify-self-center sm:col-span-1">
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isRunning ? (isZh ? '暂停' : 'Pause') : isZh ? '继续' : 'Resume'}
                title={`${isRunning ? (isZh ? '暂停' : 'Pause') : isZh ? '继续' : 'Resume'} (Space)`}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-[var(--shadow-sm)] transition-colors hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))]"
              >
                {isRunning ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={skipCurrentBlock}
                aria-label={isZh ? '跳过当前段' : 'Skip stage'}
                title={isZh ? '跳过当前段' : 'Skip stage'}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={resetToNeutral}
                title={isZh ? '立即回正 (Esc)' : 'Level immediately (Esc)'}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <kbd className="shn-kbd shn-trim-text">Esc</kbd>
              </button>

              <span className="shn-num ml-1.5 text-xl font-semibold text-[hsl(var(--primary))]">
                {frame.countdownSec}s
              </span>

              <span
                aria-hidden="true"
                className="mx-1.5 hidden h-4 w-px bg-[hsl(var(--border))] lg:inline-block"
              />

              <button
                type="button"
                data-testid="btn-privacy-shield"
                onClick={() => setPrivacyOpen(true)}
                title={
                  isZh
                    ? '全程零摄像头 · 浏览器已硬禁相机权限（点击核验）'
                    : 'Zero Camera · Blocked by Browser Policy (Verify)'
                }
                className="hidden min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[hsl(var(--primary)/0.35)] bg-[hsl(var(--primary)/0.09)] px-3 py-1 text-xs font-semibold text-[hsl(var(--primary))] transition-colors hover:bg-[hsl(var(--primary)/0.16)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none lg:inline-flex"
              >
                <CameraOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="shn-trim-text">{isZh ? '全程零摄像头' : 'Zero Camera'}</span>
              </button>
            </div>

            {/* Bottom-right: Voice + chime toggles & mode indicator */}
            <div className="hidden items-center gap-1.5 justify-self-end text-[0.8125rem] text-[hsl(var(--muted-foreground))] sm:flex">
              {voiceSupported && (
                <button
                  type="button"
                  data-testid="btn-toggle-voice"
                  aria-pressed={prefs.voiceEnabled}
                  onClick={() => toggleVoiceEnabled()}
                  aria-label={
                    prefs.voiceEnabled
                      ? isZh
                        ? '关闭语音指引'
                        : 'Disable voice guidance'
                      : isZh
                        ? '开启语音指引'
                        : 'Enable voice guidance'
                  }
                  title={
                    prefs.voiceEnabled
                      ? isZh
                        ? '语音动作指引：已开启'
                        : 'Voice guidance: On'
                      : isZh
                        ? '语音动作指引：已关闭'
                        : 'Voice guidance: Off'
                  }
                  className={cn(
                    'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 font-medium transition-colors hover:bg-[hsl(var(--accent))]',
                    prefs.voiceEnabled
                      ? 'text-[hsl(var(--primary))]'
                      : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                  )}
                >
                  <AudioLines className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="shn-trim-text">
                    {prefs.voiceEnabled ? (isZh ? '语音' : 'Voice') : isZh ? '语音关' : 'Off'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !prefs.soundEnabled
                  updatePrefs({ soundEnabled: next })
                  if (next) {
                    soundCues.unlock()
                    soundCues.playStageCue()
                  }
                }}
                aria-label={
                  prefs.soundEnabled
                    ? isZh
                      ? '关闭提示音'
                      : 'Mute chimes'
                    : isZh
                      ? '开启提示音'
                      : 'Unmute chimes'
                }
                title={
                  prefs.soundEnabled
                    ? isZh
                      ? '柔和提示音：已开启'
                      : 'Chimes: On'
                    : isZh
                      ? '柔和提示音：已关闭'
                      : 'Chimes: Off'
                }
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
              >
                {prefs.soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-[hsl(var(--primary))]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="shn-num cursor-pointer rounded-md px-2 py-1 font-medium transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
              >
                {prefs.readingMode === 'scientific'
                  ? isZh
                    ? '0° 水平读'
                    : '0° Level'
                  : isZh
                    ? `${prefs.classicTiltDeg}° 侧倾`
                    : `${prefs.classicTiltDeg}° Tilt`}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid w-full grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
            {/* Left: Evidence reference matching top bar scale */}
            <span className="hidden max-w-full min-w-0 justify-self-start truncate text-[0.8125rem] text-[hsl(var(--muted-foreground))] md:block">
              {isZh
                ? '基于 Mayo Clinic · Cleveland Clinic · NHS · AOA 公开指南（非医疗建议）'
                : 'Grounded in Mayo Clinic · Cleveland Clinic · NHS · AOA (not medical advice)'}
            </span>

            {/* Center: Prominent Zero-Camera Privacy Notice */}
            <button
              type="button"
              data-testid="btn-privacy-shield"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 justify-self-center rounded-full border border-[hsl(var(--primary)/0.38)] bg-[hsl(var(--primary)/0.1)] px-4 py-1.5 text-[0.875rem] font-semibold tracking-[0.005em] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)] transition-colors hover:bg-[hsl(var(--primary)/0.16)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
            >
              <CameraOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="shn-trim-text">
                {isZh ? '全程零摄像头 · 浏览器已硬禁相机权限' : 'Zero Camera · Blocked by Browser'}
              </span>
              <span className="shn-trim-text hidden rounded-full bg-[hsl(var(--primary)/0.16)] px-2 py-0.5 text-[0.75rem] font-medium sm:inline">
                {isZh ? '点击核验' : 'Verify'}
              </span>
            </button>

            {/* Right: Version matching top bar typography */}
            <span className="shn-num hidden justify-self-end text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] md:block">
              v{packageJson.version}
            </span>
          </div>
        )}
      </footer>

      {/* UNIFIED CLEAN SETTINGS DIALOG (All secondary options tucked calmly away) */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent
          className="max-h-[86vh] max-w-md overflow-y-auto"
          closeLabel={isZh ? '关闭设置' : 'Close settings'}
        >
          <DialogHeader>
            <DialogTitle>{isZh ? '微休息参数设置' : 'Break Settings'}</DialogTitle>
            <DialogDescription>
              {isZh
                ? '偏好仅保存在本浏览器，随时可调整侧倾角度、屏幕校准与语音。'
                : 'Saved locally in your browser. Adjust side-tilt angle, display scale, and voice.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 text-sm">
            {/* 1. Reading Mode Switch */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {isZh ? '耳朵贴肩阅读卡片模式' : 'Side-Tilt Reading Card Mode'}
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[hsl(var(--surface-subtle))] p-1">
                <button
                  type="button"
                  data-testid="mode-classic-tilt"
                  onClick={() => updatePrefs({ readingMode: 'classic_tilt' })}
                  className={cn(
                    'cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors',
                    prefs.readingMode === 'classic_tilt'
                      ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                      : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                  )}
                >
                  {isZh
                    ? `侧倾跟随 · ±${prefs.classicTiltDeg}°`
                    : `Side Tilt · ±${prefs.classicTiltDeg}°`}
                </button>
                <button
                  type="button"
                  data-testid="mode-scientific"
                  onClick={() => updatePrefs({ readingMode: 'scientific' })}
                  className={cn(
                    'cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors',
                    prefs.readingMode === 'scientific'
                      ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                      : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                  )}
                >
                  {isZh ? '全程水平 · 0°' : 'Always Level · 0°'}
                </button>
              </div>

              {prefs.readingMode === 'classic_tilt' && (
                <div className="space-y-2.5 rounded-xl border border-[hsl(var(--border))] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[hsl(var(--muted-foreground))]">
                      {isZh
                        ? '耳朵贴肩旋转角度（左 - / 右 +）'
                        : 'Ear-to-shoulder tilt (Left - / Right +)'}
                    </span>
                    <span className="shn-num font-semibold text-[hsl(var(--primary))]">
                      ±{prefs.classicTiltDeg}°
                    </span>
                  </div>
                  <Slider
                    min={10}
                    max={45}
                    step={1}
                    aria-label={
                      isZh
                        ? '耳朵贴肩卡片旋转角度 10 到 45 度'
                        : 'Ear-to-shoulder card rotation angle 10 to 45 degrees'
                    }
                    value={[prefs.classicTiltDeg]}
                    onValueChange={([val]) => {
                      if (typeof val === 'number') updatePrefs({ classicTiltDeg: val })
                    }}
                  />
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-[hsl(var(--muted-foreground))]">
                      {isZh
                        ? `停稳后同步旋转 ±${prefs.classicTiltDeg}°，转场自动隐藏正文`
                        : `Rotates ±${prefs.classicTiltDeg}° once settled; hidden while moving`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        updatePrefs({ block3Exercise: 'lateral_flexion' })
                        setSettingsOpen(false)
                        jumpToPhase('block3')
                      }}
                      className="shrink-0 cursor-pointer text-xs font-semibold text-[hsl(var(--primary))] hover:underline"
                    >
                      {isZh ? '直达侧倾体验 →' : 'Try Side Tilt →'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Display EOR Calibration */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {isZh ? '显示器尺寸校准（EOR 偏角）' : 'Monitor Calibration (EOR)'}
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[hsl(var(--surface-subtle))] p-1 text-xs">
                {(
                  [
                    { id: 'laptop', icon: Laptop, zh: '13–16"', en: '13–16"' },
                    { id: 'desktop', icon: Monitor, zh: '22–27"', en: '22–27"' },
                    { id: 'ultrawide', icon: MonitorSmartphone, zh: '32"+', en: '32"+' },
                  ] as const
                ).map((preset) => {
                  const Icon = preset.icon
                  const active = effectivePreset === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updatePrefs({ displayPreset: preset.id })}
                      className={cn(
                        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition-colors',
                        active
                          ? 'bg-[hsl(var(--card))] font-semibold text-[hsl(var(--foreground))] shadow-[var(--shadow-sm)]'
                          : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isZh ? preset.zh : preset.en}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 3. Swappable Block 3 Exercise */}
            <div className="flex items-center justify-between gap-3 border-t border-[hsl(var(--border)/0.7)] pt-4">
              <div>
                <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                  {isZh ? '第 4 段舒缓动作' : 'Stage 4 Release Drill'}
                </div>
                <div className="text-xs text-[hsl(var(--muted-foreground))]">
                  {EXERCISE_BY_ID[prefs.block3Exercise].name[language]}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleReplaceBlock3}
                className="gap-1.5 rounded-lg text-xs"
              >
                <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isZh ? '换一个' : 'Swap'}</span>
              </Button>
            </div>

            {/* 4. Voice Guidance, Audio Chimes & Desktop PiP Companion */}
            <div className="space-y-3 border-t border-[hsl(var(--border)/0.7)] pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                    {isZh ? '语音动作指引（中/英双语）' : 'Spoken Voice Guidance (ZH/EN)'}
                  </div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">
                    {voiceSupported
                      ? isZh
                        ? '温和播报慢转头、呼气保持与 20 秒远眺，无需紧盯屏幕'
                        : 'Calm spoken cues for turns, breathing & 20s far gaze'
                      : isZh
                        ? '当前浏览器暂不支持系统语音合成，将继续使用提示音'
                        : 'System speech synthesis unavailable in this browser'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {voiceSupported && (
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="btn-test-voice"
                      onClick={() => voiceGuidance.speakSample(language)}
                      className="rounded-lg px-2.5 text-xs"
                    >
                      <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="shn-trim-text">{isZh ? '试听' : 'Test'}</span>
                    </Button>
                  )}
                  <Switch
                    checked={prefs.voiceEnabled && voiceSupported}
                    disabled={!voiceSupported}
                    aria-label={isZh ? '开关语音动作指引' : 'Toggle spoken voice guidance'}
                    onCheckedChange={(checked) => toggleVoiceEnabled(checked)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                    {isZh ? '轻柔 Web Audio 提示音' : 'Gentle Web Audio Chimes'}
                  </div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">
                    {isZh
                      ? '用于阶段切换与 20 秒离屏远眺起止'
                      : 'Signals stage transitions & 20s far gaze'}
                  </div>
                </div>
                <Switch
                  checked={prefs.soundEnabled}
                  aria-label={isZh ? '开关轻柔提示音' : 'Toggle gentle chimes'}
                  onCheckedChange={(checked) => {
                    updatePrefs({ soundEnabled: checked })
                    if (checked) {
                      soundCues.unlock()
                      soundCues.playStageCue()
                    }
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                    {isZh
                      ? `桌面微休提醒小窗（每 ${prefs.breakIntervalMinutes} 分钟）`
                      : `Floating Break Timer (${prefs.breakIntervalMinutes} min)`}
                  </div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">
                    {pipSupported
                      ? isZh
                        ? '弹出置顶小胶囊，到点一键唤回'
                        : 'Always-on-top Picture-in-Picture pill'
                      : isZh
                        ? '在浏览器标签页标题温和倒计时'
                        : 'Gentle countdown in browser tab title'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded-lg bg-[hsl(var(--surface-subtle))] p-0.5 text-[11px]">
                    {([25, 30] as const).map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => updatePrefs({ breakIntervalMinutes: mins })}
                        className={cn(
                          'shn-num cursor-pointer rounded-md px-2 py-1 font-medium transition-colors',
                          prefs.breakIntervalMinutes === mins
                            ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                            : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                        )}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                  <Button
                    variant={companionActive ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => void toggleCompanion()}
                    className="rounded-lg text-xs"
                  >
                    {companionActive ? (isZh ? '关闭' : 'Stop') : isZh ? '开启' : 'Start'}
                  </Button>
                </div>
              </div>
            </div>

            {/* Quiet Safety Footnote & Quick Links inside Settings */}
            <div className="space-y-2 border-t border-[hsl(var(--border)/0.7)] pt-3 text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[hsl(var(--foreground))] sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false)
                    setBriefDrawerOpen(true)
                  }}
                  className="cursor-pointer underline underline-offset-4"
                >
                  {isZh ? `今日简报 (${activeItems.length})` : `Briefs (${activeItems.length})`}
                </button>
                <Link
                  to="/guide"
                  onClick={() => setSettingsOpen(false)}
                  className="underline underline-offset-4"
                >
                  {t('navGuide')}
                </Link>
                <Link
                  to="/about"
                  onClick={() => setSettingsOpen(false)}
                  className="underline underline-offset-4"
                >
                  {t('navAbout')}
                </Link>
              </div>
              <p>
                {DISCLAIMER[language]}{' '}
                <Link
                  to="/guide#red-flags"
                  onClick={() => setSettingsOpen(false)}
                  className="font-medium text-[hsl(var(--primary))] underline underline-offset-2"
                >
                  {isZh ? '查看红旗警示' : 'Red flags'}
                </Link>
                {' · '}
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false)
                    setPrivacyOpen(true)
                  }}
                  className="cursor-pointer font-medium text-[hsl(var(--primary))] underline underline-offset-2"
                >
                  {isZh ? '零摄像头隐私核验' : 'Zero-camera verification'}
                </button>
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* EDITORIAL FULL BRIEF READER DIALOG (0° Static List on Demand) */}
      <Dialog open={briefDrawerOpen} onOpenChange={setBriefDrawerOpen}>
        <DialogContent
          className="max-h-[85vh] max-w-2xl overflow-y-auto"
          closeLabel={isZh ? '关闭简报列表' : 'Close briefs'}
        >
          <DialogHeader>
            <div className="flex items-center justify-between gap-3 pr-7">
              <div>
                <DialogTitle>
                  {activeBrief?.sourceName || (isZh ? '每日 60s 简报' : 'BBC Top Stories')}
                </DialogTitle>
                <DialogDescription className="shn-num">
                  {activeBrief?.date || ''}
                  {activeBrief?.lunarDate
                    ? ` · ${activeBrief.dayOfWeek} · ${activeBrief.lunarDate}`
                    : ''}
                </DialogDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={briefLoading}
                onClick={() => void refreshBrief()}
                className="gap-1.5 rounded-lg text-xs"
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5', briefLoading && 'animate-spin')}
                  aria-hidden="true"
                />
                <span className="shn-trim-text">
                  {briefLoading ? (isZh ? '刷新中' : 'Loading') : isZh ? '刷新' : 'Refresh'}
                </span>
              </Button>
            </div>
          </DialogHeader>

          {briefNotice && (
            <p className="mb-3 rounded-lg bg-[hsl(var(--surface-subtle))] px-3 py-2 text-xs text-[hsl(var(--muted-foreground))]">
              {briefNotice}
            </p>
          )}

          {activeBrief?.tip && (
            <p className="shn-reading-pretty mb-4 rounded-xl border-l-2 border-[hsl(var(--primary)/0.65)] bg-[hsl(var(--surface-subtle)/0.7)] px-4 py-3 text-[0.8125rem] leading-[1.65] text-[hsl(var(--foreground))]">
              {activeBrief.tip}
            </p>
          )}

          <ol className="divide-y divide-[hsl(var(--border)/0.7)]">
            {activeItems.map((item, idx) => {
              const safeHref = sanitizeExternalUrl(item.url)
              return (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3.5 text-sm">
                  <div className="flex items-start gap-3">
                    <span className="shn-num shn-trim-text mt-[0.2rem] inline-flex min-w-[1.6rem] shrink-0 items-center justify-center rounded-md bg-[hsl(var(--primary)/0.08)] px-1 py-0.5 text-xs font-medium text-[hsl(var(--primary))]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <p
                        className={cn(
                          'shn-reading-pretty text-[0.9375rem] leading-[1.7] font-normal text-[hsl(var(--foreground)/0.92)]',
                          isZh ? 'tracking-[0.006em]' : 'tracking-[-0.005em]'
                        )}
                      >
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="shn-reading-pretty mt-1 text-[0.8125rem] leading-[1.6] text-[hsl(var(--muted-foreground))]">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>
                  {safeHref && (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </li>
              )
            })}
          </ol>
        </DialogContent>
      </Dialog>

      {/* ZERO-CAMERA PRIVACY VERIFICATION DIALOG */}
      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent
          data-testid="privacy-dialog"
          className="max-h-[86vh] max-w-lg overflow-y-auto"
          closeLabel={isZh ? '关闭隐私说明' : 'Close privacy guarantee'}
        >
          <DialogHeader>
            <div className="flex items-center gap-2 text-[hsl(var(--primary))]">
              <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <DialogTitle>
                {isZh ? '隐私与零摄像头保障' : 'Zero-Camera Privacy Guarantee'}
              </DialogTitle>
            </div>
            <DialogDescription>
              {isZh
                ? '护颈放松绝不该让人觉得像“人脸活体检测”。本站从浏览器内核到交互文案均做了可自证的零摄像头防护。'
                : 'A neck break should never feel like a facial liveness check. This app enforces verifiable browser-level camera blocking.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 text-sm leading-relaxed">
            <div className="rounded-xl border border-[hsl(var(--primary)/0.25)] bg-[hsl(var(--primary)/0.05)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[hsl(var(--primary))]">
                <CameraOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isZh
                    ? '1. 浏览器底层硬封禁（可打开 F12 Network 自证）'
                    : '1. Enforced by Browser HTTP Headers (Verifiable in DevTools)'}
                </span>
              </div>
              <p className="shn-reading-pretty mt-1.5 text-xs text-[hsl(var(--foreground)/0.88)]">
                {isZh
                  ? '本站所有页面响应头均强制下发以下策略，浏览器内核会直接拦截任何相机、麦克风调用及第三方 iframe 嵌套：'
                  : 'Every page sends strict HTTP security headers that instruct your browser to deny all camera/mic APIs and forbid iframe embedding:'}
              </p>
              <code className="shn-num mt-2 block overflow-x-auto rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2.5 py-2 text-[11px] text-[hsl(var(--foreground))]">
                Permissions-Policy: camera=(), microphone=(), geolocation=()
                <br />
                Content-Security-Policy: frame-ancestors &apos;none&apos;
              </code>
            </div>

            <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5">
              <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {isZh
                  ? '2. 零视觉采集、零账号登录、纯本地节奏控制'
                  : '2. Zero Tracking SDKs, Zero Accounts, Local Only'}
              </div>
              <p className="shn-reading-pretty mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                {isZh
                  ? '代码完全不包含 getUserMedia、人脸识别或录屏逻辑；动作引导语音由你的系统本地合成。偏好设置与放松感受仅保存在本机浏览器，不上传任何服务器。'
                  : 'No getUserMedia, face tracking, or recording code exists anywhere in this app. Voice cues run locally via your OS speech engine and preferences stay in localStorage.'}
              </p>
            </div>

            <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5">
              <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {isZh
                  ? '3. 固定透明的 5 步放松流程，全程由你掌控'
                  : '3. Fixed, Transparent 5-Step Flow Under Your Control'}
              </div>
              <p className="shn-reading-pretty mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                {isZh
                  ? '区别于随机指令的活体校验，这里的 5 个动作公开固定（顶部进度条可随时预览和跳转）；第 2 步以侧面动画示范水平后收，第 5 步引导离开屏幕望向窗外远景。随时可按 Space 暂停或 Esc 立即回正。'
                  : 'Unlike randomized liveness prompts, all 5 steps are fixed and inspectable in the top bar. Stage 2 uses a side-profile animation, Stage 5 asks you to look away from the screen, and Space/Esc remain under your control.'}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AUTHORITY CITATION DIALOG */}
      <SourceCitationDialog
        exerciseId={citationExerciseId}
        language={language}
        open={citationOpen}
        onOpenChange={setCitationOpen}
      />
    </div>
  )
}
