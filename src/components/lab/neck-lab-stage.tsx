import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CameraOff,
  Check,
  ExternalLink,
  Eye,
  Play,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Wind,
} from 'lucide-react'
import {
  EXERCISE_BY_ID,
  REPLACEABLE_BLOCK3_EXERCISES,
  getSourcesByIds,
  type ExerciseId,
} from '@/src/data/authority-exercises'
import { useAppPreferences } from '@/src/components/app-preferences-provider'
import { LabFooter } from '@/src/components/lab/lab-footer'
import { LabTopBar } from '@/src/components/lab/lab-top-bar'
import {
  SettledPostureCompanion,
  TransitionMotionDemo,
  type TransitionDemoKind,
} from '@/src/components/lab/transition-motion-demo'
import { useTheme } from '@/src/components/theme-provider'
import { Button } from '@/src/components/ui/button'
import { useRoutineClock } from '@/src/hooks/use-routine-clock'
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

const ChinTuckDemoPlayer = lazy(() =>
  import('@/src/components/lab/chin-tuck-demo-player').then((m) => ({
    default: m.ChinTuckDemoPlayer,
  }))
)
const ScapularRetractionDemoPlayer = lazy(() =>
  import('@/src/components/lab/scapular-retraction-demo-player').then((m) => ({
    default: m.ScapularRetractionDemoPlayer,
  }))
)
const SourceCitationDialog = lazy(() =>
  import('@/src/components/lab/source-citation-dialog').then((m) => ({
    default: m.SourceCitationDialog,
  }))
)
const LabSettingsDialog = lazy(() =>
  import('@/src/components/lab/lab-dialogs').then((m) => ({
    default: m.LabSettingsDialog,
  }))
)
const LabBriefReaderDialog = lazy(() =>
  import('@/src/components/lab/lab-dialogs').then((m) => ({
    default: m.LabBriefReaderDialog,
  }))
)
const LabPrivacyDialog = lazy(() =>
  import('@/src/components/lab/lab-dialogs').then((m) => ({
    default: m.LabPrivacyDialog,
  }))
)

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '2027.1.3'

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

  const [briefs, setBriefs] = useState<Record<BriefLanguage, BriefApiResponse | null>>(() => ({
    zh: loadCachedBrief('zh'),
    en: loadCachedBrief('en'),
  }))
  const [briefLoading, setBriefLoading] = useState(false)
  const [briefNotice, setBriefNotice] = useState<string | null>(null)

  const [prefs, setPrefs] = useState<LabPrefs>(() => loadLabPrefs())
  const [autoPreset, setAutoPreset] = useState<DisplayPreset>(() =>
    typeof window !== 'undefined' ? recommendDisplayPreset(window.innerWidth) : 'desktop'
  )
  const [feelChecks, setFeelChecks] = useState<FeelCheckEntry[]>(() => loadFeelChecks())
  const [votedThisRound, setVotedThisRound] = useState<FeelRating | null>(null)

  const [status, setStatus] = useState<SessionStatus>('idle')
  const [citationExerciseId, setCitationExerciseId] = useState<ExerciseId>('neck_rotation')
  const [citationOpen, setCitationOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [briefDrawerOpen, setBriefDrawerOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const [pipSupported, setPipSupported] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(false)
  const [companionActive, setCompanionActive] = useState(false)
  const [companionSecondsLeft, setCompanionSecondsLeft] = useState(
    () => loadLabPrefs().breakIntervalMinutes * 60
  )
  const pipHandleRef = useRef<PipCompanionHandle | null>(null)
  const prefsRef = useRef<LabPrefs>(prefs)
  const companionActiveRef = useRef(false)
  const voiceSupportedRef = useRef(false)
  const languageRef = useRef(language)
  const startRoutineRef = useRef<(startAtSec?: number) => void>(() => {})

  const stageRef = useRef<HTMLDivElement | null>(null)
  const [stageSize, setStageSize] = useState({ width: 1200, height: 640 })
  const [manualBatchShift, setManualBatchShift] = useState(0)
  const lastAudioCueKeyRef = useRef<string>('')
  const lastVoiceCueKeyRef = useRef<string>('')

  const baseDocumentTitle = isZh
    ? '摇头新闻 · Desktop Neck Lab'
    : 'Shaking Head News · Desktop Neck Lab'
  const baseTitleRef = useRef(baseDocumentTitle)

  useEffect(() => {
    baseTitleRef.current = baseDocumentTitle
  }, [baseDocumentTitle])

  useEffect(() => {
    setPipSupported(isDocumentPipSupported())
    setVoiceSupported(isVoiceGuidanceSupported())
    setIsFullscreen(Boolean(document.fullscreenElement))

    const onResize = () => setAutoPreset(recommendDisplayPreset(window.innerWidth))
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement))

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
      voiceGuidance.stop()
      soundCues.suspend()
      document.title = baseTitleRef.current
      window.removeEventListener('resize', onResize)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
    }
  }, [])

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

  const routineConfigRef = useRef(routineConfig)
  useEffect(() => {
    routineConfigRef.current = routineConfig
  }, [routineConfig])

  const handleRoutineComplete = useCallback(() => {
    setStatus('complete')
  }, [])

  const { elapsedSec, seekTo, clearVoiceHold } = useRoutineClock({
    isRunning: status === 'running',
    config: routineConfig,
    voiceGateActive: prefs.voiceEnabled && voiceSupported,
    onComplete: handleRoutineComplete,
  })

  const frame = useMemo(
    () => evaluateRoutineFrame(elapsedSec, routineConfig),
    [elapsedSec, routineConfig]
  )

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
    if (status === 'idle' || status === 'paused') {
      if (status === 'idle') lastVoiceCueKeyRef.current = ''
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

  const startRoutine = useCallback(
    (startAtSec = 0) => {
      preloadMotionDemos()
      const currentPrefs = prefsRef.current
      const currentLang = languageRef.current
      if (currentPrefs.soundEnabled) {
        soundCues.unlock()
        soundCues.playRoutineStart()
      }
      setVotedThisRound(null)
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
      seekTo(startAtSec)
      setStatus('running')
      if (companionActiveRef.current) {
        setCompanionSecondsLeft(currentPrefs.breakIntervalMinutes * 60)
      }
    },
    [seekTo]
  )

  useEffect(() => {
    startRoutineRef.current = startRoutine
  }, [startRoutine])

  const togglePlayPause = useCallback(() => {
    if (status === 'idle' || status === 'complete') {
      startRoutine(0)
      return
    }
    if (prefs.soundEnabled) soundCues.unlock()
    clearVoiceHold()
    if (status === 'running') {
      voiceGuidance.stop()
      setStatus('paused')
    } else {
      if (prefs.voiceEnabled && voiceSupported) voiceGuidance.unlock()
      setStatus('running')
    }
  }, [status, startRoutine, prefs.soundEnabled, prefs.voiceEnabled, voiceSupported, clearVoiceHold])

  const resetToNeutral = useCallback(() => {
    voiceGuidance.stop()
    soundCues.suspend()
    setStatus('idle')
    seekTo(0)
    lastAudioCueKeyRef.current = ''
    lastVoiceCueKeyRef.current = ''
  }, [seekTo])

  const jumpToPhase = useCallback(
    (phaseId: Exclude<RoutinePhaseId, 'complete'>) => {
      preloadMotionDemos()
      const targetSec = getBlockStartSec(phaseId)
      if (prefs.soundEnabled) soundCues.unlock()
      setVotedThisRound(null)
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
      seekTo(targetSec)
      setStatus('running')
    },
    [prefs.soundEnabled, prefs.voiceEnabled, voiceSupported, routineConfig, language, seekTo]
  )

  const skipCurrentBlock = useCallback(() => {
    const nextBlock = ROUTINE_BLOCKS.find((b) => b.startSec > elapsedSec + 0.1)
    if (nextBlock) {
      if (prefs.voiceEnabled && voiceSupported) voiceGuidance.unlock()
      seekTo(nextBlock.startSec)
      if (status === 'idle') setStatus('running')
    } else {
      seekTo(TOTAL_ROUTINE_SECONDS)
      setStatus('complete')
    }
  }, [elapsedSec, status, prefs.voiceEnabled, voiceSupported, seekTo])

  const toggleVoiceEnabled = useCallback(
    (nextValue?: boolean) => {
      const next = typeof nextValue === 'boolean' ? nextValue : !prefs.voiceEnabled
      updatePrefs({ voiceEnabled: next })
      if (!next) {
        clearVoiceHold()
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
      clearVoiceHold,
      voiceSupported,
      status,
      frame.audioCueKey,
      frame.cueText,
      language,
    ]
  )

  const handleToggleVoiceButton = useCallback(() => {
    toggleVoiceEnabled()
  }, [toggleVoiceEnabled])

  const handleToggleSound = useCallback(() => {
    const next = !prefsRef.current.soundEnabled
    updatePrefs({ soundEnabled: next })
    if (next) {
      soundCues.unlock()
      soundCues.playStageCue()
    }
  }, [updatePrefs])

  const handleReplaceBlock3 = useCallback(() => {
    const currentIdx = REPLACEABLE_BLOCK3_EXERCISES.indexOf(prefs.block3Exercise)
    const nextExercise =
      REPLACEABLE_BLOCK3_EXERCISES[(currentIdx + 1) % REPLACEABLE_BLOCK3_EXERCISES.length] ??
      'lateral_flexion'
    updatePrefs({ block3Exercise: nextExercise })
    if (frame.phase === 'block3') {
      seekTo(getBlockStartSec('block3'))
    }
  }, [prefs.block3Exercise, updatePrefs, frame.phase, seekTo])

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

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen()
  }, [toggleFullscreen])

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

  // Micro-break companion countdown
  useEffect(() => {
    if (!companionActive) {
      document.title = baseTitleRef.current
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
      document.title = baseTitleRef.current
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

  const handleToggleCompanion = useCallback(() => {
    void toggleCompanion()
  }, [toggleCompanion])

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

  const cycleTheme = useCallback(() => {
    const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
    setTheme(next)
  }, [theme, setTheme])

  const toggleLanguage = useCallback(() => {
    voiceGuidance.stop()
    setLanguage(language === 'zh' ? 'en' : 'zh')
  }, [language, setLanguage])

  const openBriefs = useCallback(() => setBriefDrawerOpen(true), [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const openPrivacy = useCallback(() => setPrivacyOpen(true), [])
  const handleRefreshBrief = useCallback(() => {
    void refreshBrief()
  }, [refreshBrief])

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

  // Quantize header progress to whole seconds so LabTopBar doesn't re-render at 60fps
  const wholeElapsedSec = Math.floor(elapsedSec)
  const phaseFillPcts = useMemo(
    () =>
      mainPhases.map((block) => {
        if (status === 'idle') return 0
        if (wholeElapsedSec >= block.startSec + block.durationSec) return 100
        if (frame.phase === block.id) {
          return Math.round(
            Math.min(1, Math.max(0, (wholeElapsedSec - block.startSec) / block.durationSec)) * 100
          )
        }
        return 0
      }),
    [mainPhases, status, wholeElapsedSec, frame.phase]
  )

  const remainingClock =
    status !== 'idle' && !showCompleteScreen
      ? formatClock(Math.max(0, TOTAL_ROUTINE_SECONDS - wholeElapsedSec))
      : null
  const companionClock = formatClock(companionSecondsLeft)

  const openCitationFor = (exId: ExerciseId) => {
    setCitationExerciseId(exId)
    setCitationOpen(true)
  }

  return (
    <div className="shn-paper-canvas flex h-dvh w-full flex-col overflow-hidden text-[hsl(var(--foreground))]">
      <LabTopBar
        brandName={t('brandName')}
        navLabel={t('navLabel')}
        navGuide={t('navGuide')}
        navAbout={t('navAbout')}
        switchLangLabel={t('switchLang')}
        switchThemeLabel={t('switchTheme')}
        language={language}
        theme={theme}
        briefCount={activeItems.length}
        mainPhases={mainPhases}
        phaseFillPcts={phaseFillPcts}
        remainingClock={remainingClock}
        companionActive={companionActive}
        companionClock={companionClock}
        voiceSupported={voiceSupported}
        voiceEnabled={prefs.voiceEnabled}
        readingMode={prefs.readingMode}
        classicTiltDeg={prefs.classicTiltDeg}
        isFullscreen={isFullscreen}
        onResetToNeutral={resetToNeutral}
        onOpenBriefs={openBriefs}
        onJumpToPhase={jumpToPhase}
        onOpenSettings={openSettings}
        onToggleVoice={handleToggleVoiceButton}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleLanguage={toggleLanguage}
        onCycleTheme={cycleTheme}
      />

      {/* FULL-VIEWPORT ZEN EDITORIAL FIXED-REFERENCE CANVAS */}
      <main
        ref={stageRef}
        data-testid="neck-lab-stage"
        className="relative w-full flex-1 overflow-hidden"
      >
        {/* Subtle Architectural Corner Reference Marks */}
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

        {/* IDLE / READY EDITORIAL CANVAS */}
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
                  onClick={openBriefs}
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
                        onClick={openPrivacy}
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
                <Suspense fallback={<div className="h-[340px]" aria-hidden="true" />}>
                  <ChinTuckDemoPlayer
                    breathPhase={frame.breathPhase}
                    breathProgress={frame.breathProgress}
                    countdownSec={frame.countdownSec}
                    repLabel={frame.repLabel}
                    language={language}
                    reducedMotion={prefersReducedMotion}
                  />
                </Suspense>
              ) : frame.exerciseId === 'scapular_retraction' ? (
                <Suspense fallback={<div className="h-[340px]" aria-hidden="true" />}>
                  <ScapularRetractionDemoPlayer
                    breathPhase={frame.breathPhase}
                    breathProgress={frame.breathProgress}
                    countdownSec={frame.countdownSec}
                    repLabel={frame.repLabel}
                    language={language}
                    reducedMotion={prefersReducedMotion}
                  />
                </Suspense>
              ) : (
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

        {/* 20-SECOND TRUE EYES-OFF-SCREEN FAR GAZE SCREEN */}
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

        {/* SERENE COMPLETION SCREEN */}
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

      <LabFooter
        showPlaybackControls={status !== 'idle' && !showFarGazeScreen && !showCompleteScreen}
        isRunning={isRunning}
        pose={frame.pose}
        countdownSec={frame.countdownSec}
        language={language}
        prefersReducedMotion={prefersReducedMotion}
        voiceSupported={voiceSupported}
        voiceEnabled={prefs.voiceEnabled}
        soundEnabled={prefs.soundEnabled}
        readingMode={prefs.readingMode}
        classicTiltDeg={prefs.classicTiltDeg}
        appVersion={APP_VERSION}
        onTogglePlayPause={togglePlayPause}
        onSkipBlock={skipCurrentBlock}
        onResetToNeutral={resetToNeutral}
        onOpenPrivacy={openPrivacy}
        onToggleVoice={handleToggleVoiceButton}
        onToggleSound={handleToggleSound}
        onOpenSettings={openSettings}
      />

      {/* LAZY-LOADED DIALOGS (zero initial bundle overhead until opened) */}
      {settingsOpen && (
        <Suspense fallback={null}>
          <LabSettingsDialog
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            language={language}
            navGuide={t('navGuide')}
            navAbout={t('navAbout')}
            prefs={prefs}
            effectivePreset={effectivePreset}
            voiceSupported={voiceSupported}
            pipSupported={pipSupported}
            companionActive={companionActive}
            activeItemsCount={activeItems.length}
            onUpdatePrefs={updatePrefs}
            onJumpToPhase={jumpToPhase}
            onReplaceBlock3={handleReplaceBlock3}
            onToggleVoice={toggleVoiceEnabled}
            onToggleCompanion={handleToggleCompanion}
            onOpenBriefs={openBriefs}
            onOpenPrivacy={openPrivacy}
          />
        </Suspense>
      )}

      {briefDrawerOpen && (
        <Suspense fallback={null}>
          <LabBriefReaderDialog
            open={briefDrawerOpen}
            onOpenChange={setBriefDrawerOpen}
            language={language}
            activeBrief={activeBrief}
            activeItems={activeItems}
            briefLoading={briefLoading}
            briefNotice={briefNotice}
            onRefreshBrief={handleRefreshBrief}
          />
        </Suspense>
      )}

      {privacyOpen && (
        <Suspense fallback={null}>
          <LabPrivacyDialog open={privacyOpen} onOpenChange={setPrivacyOpen} language={language} />
        </Suspense>
      )}

      {citationOpen && (
        <Suspense fallback={null}>
          <SourceCitationDialog
            exerciseId={citationExerciseId}
            language={language}
            open={citationOpen}
            onOpenChange={setCitationOpen}
          />
        </Suspense>
      )}
    </div>
  )
}
