import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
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
import { PostureFigureSvg } from '@/src/components/lab/posture-figure-svg'
import { SourceCitationDialog } from '@/src/components/lab/source-citation-dialog'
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

  // Brief cache hydrated instantaneously from localStorage (0 Worker requests on repeat visits)
  const [briefs, setBriefs] = useState<Record<BriefLanguage, BriefApiResponse | null>>(() => ({
    zh: loadCachedBrief('zh'),
    en: loadCachedBrief('en'),
  }))
  const [briefLoading, setBriefLoading] = useState(false)
  const [briefNotice, setBriefNotice] = useState<string | null>(null)

  // Local preferences & Feel Check history
  const [prefs, setPrefs] = useState<LabPrefs>(loadLabPrefs)
  const [autoPreset, setAutoPreset] = useState<DisplayPreset>(() =>
    typeof window !== 'undefined' ? recommendDisplayPreset(window.innerWidth) : 'desktop'
  )
  const [feelChecks, setFeelChecks] = useState<FeelCheckEntry[]>(loadFeelChecks)
  const [votedThisRound, setVotedThisRound] = useState<FeelRating | null>(null)

  // Routine & modal state
  const [status, setStatus] = useState<SessionStatus>('idle')
  const [elapsedSec, setElapsedSec] = useState(0)
  const [citationExerciseId, setCitationExerciseId] = useState<ExerciseId>('neck_rotation')
  const [citationOpen, setCitationOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [briefDrawerOpen, setBriefDrawerOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Optional Document PiP / micro-break timer companion
  const [pipSupported, setPipSupported] = useState(false)
  const [companionActive, setCompanionActive] = useState(false)
  const [companionSecondsLeft, setCompanionSecondsLeft] = useState(
    () => loadLabPrefs().breakIntervalMinutes * 60
  )
  const pipHandleRef = useRef<PipCompanionHandle | null>(null)
  const originalTitleRef = useRef<string>('')
  const prefsRef = useRef<LabPrefs>(prefs)
  const companionActiveRef = useRef(false)
  const startRoutineRef = useRef<(startAtSec?: number) => void>(() => {})

  // Stage measurement ref for exact zero-clipping bounding-box math
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [stageSize, setStageSize] = useState({ width: 1200, height: 640 })
  const [manualBatchShift, setManualBatchShift] = useState(0)
  const lastAudioCueKeyRef = useRef<string>('')

  useEffect(() => {
    setPipSupported(isDocumentPipSupported())
    originalTitleRef.current = document.title
    setIsFullscreen(Boolean(document.fullscreenElement))

    const onResize = () => setAutoPreset(recommendDisplayPreset(window.innerWidth))
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement))

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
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

  // Animation clock while running
  useEffect(() => {
    if (status !== 'running') return
    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, (now - lastTs) / 1000))
      lastTs = now
      setElapsedSec((prev) => {
        const next = prev + dt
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

  const startRoutine = useCallback((startAtSec = 0) => {
    const currentPrefs = prefsRef.current
    if (currentPrefs.soundEnabled) {
      soundCues.unlock()
      soundCues.playRoutineStart()
    }
    setVotedThisRound(null)
    lastAudioCueKeyRef.current = ''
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
    if (prefsRef.current.soundEnabled) soundCues.unlock()
    setStatus((prev) => (prev === 'running' ? 'paused' : 'running'))
  }, [status, startRoutine])

  const resetToNeutral = useCallback(() => {
    setStatus('idle')
    setElapsedSec(0)
    lastAudioCueKeyRef.current = ''
  }, [])

  const jumpToPhase = useCallback((phaseId: Exclude<RoutinePhaseId, 'complete'>) => {
    const targetSec = getBlockStartSec(phaseId)
    if (prefsRef.current.soundEnabled) soundCues.unlock()
    setVotedThisRound(null)
    lastAudioCueKeyRef.current = ''
    setElapsedSec(targetSec)
    setStatus('running')
  }, [])

  const skipCurrentBlock = useCallback(() => {
    const nextBlock = ROUTINE_BLOCKS.find((b) => b.startSec > elapsedSec + 0.1)
    if (nextBlock) {
      setElapsedSec(nextBlock.startSec)
      if (status === 'idle') setStatus('running')
    } else {
      setElapsedSec(TOTAL_ROUTINE_SECONDS)
      setStatus('complete')
    }
  }, [elapsedSec, status])

  const handleReplaceBlock3 = useCallback(() => {
    const currentIdx = REPLACEABLE_BLOCK3_EXERCISES.indexOf(prefs.block3Exercise)
    const nextExercise =
      REPLACEABLE_BLOCK3_EXERCISES[(currentIdx + 1) % REPLACEABLE_BLOCK3_EXERCISES.length] ??
      'lateral_flexion'
    updatePrefs({ block3Exercise: nextExercise })
    if (frame.phase === 'block3') {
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
    const anyModalOpen = citationOpen || settingsOpen || briefDrawerOpen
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
    status,
    resetToNeutral,
    togglePlayPause,
    toggleFullscreen,
  ])

  // Micro-break companion countdown (pauses while actively taking a break, resets on completion)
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
      companionActiveRef.current = false
      setCompanionActive(false)
      if (originalTitleRef.current) document.title = originalTitleRef.current
      return
    }

    const freshSeconds = prefsRef.current.breakIntervalMinutes * 60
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
            companionActiveRef.current = false
            setCompanionActive(false)
          },
        }
      )
      if (handle) {
        pipHandleRef.current = handle
        companionActiveRef.current = true
        setCompanionActive(true)
        return
      }
    }
    companionActiveRef.current = true
    setCompanionActive(true)
  }, [companionActive, pipSupported, language, isDark])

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
    setLanguage(language === 'zh' ? 'en' : 'zh')
  }

  const activeExerciseId: ExerciseId = status === 'idle' ? 'neck_rotation' : frame.exerciseId
  const activeExercise = EXERCISE_BY_ID[activeExerciseId]
  const primarySource = getSourcesByIds(activeExercise.sourceIds)[0]

  const effectiveAnchor = status === 'idle' ? 'center' : frame.anchor
  const effectiveTilt = status === 'idle' ? 0 : frame.cardTiltDeg

  const batchSize = useMemo(() => {
    if (status === 'idle') {
      if (stageSize.height < 560) return isZh ? 3 : 2
      return isZh ? 4 : 3
    }
    if (effectiveTilt !== 0) return 2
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
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[hsl(var(--background))] text-[hsl(var(--foreground))]">
      {/* SINGLE 48px ULTRA-QUIET EDITORIAL TOP BAR */}
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[hsl(var(--border)/0.75)] bg-[hsl(var(--background)/0.92)] px-4 backdrop-blur-md sm:px-6">
        {/* Left: Brand + Quiet Secondary Links */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={resetToNeutral}
            className="flex cursor-pointer items-center gap-2 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <img src="/icon.svg" alt="" aria-hidden="true" className="h-6 w-6 rounded-md" />
            <span className="text-sm font-semibold tracking-tight">{t('brandName')}</span>
          </button>

          <span
            className="hidden h-3.5 w-px bg-[hsl(var(--border))] sm:inline-block"
            aria-hidden="true"
          />

          <nav
            className="hidden items-center gap-4 text-xs font-medium text-[hsl(var(--muted-foreground))] sm:flex"
            aria-label={t('navLabel')}
          >
            <button
              type="button"
              onClick={() => setBriefDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-[hsl(var(--foreground))]"
            >
              <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isZh ? `今日简报 (${activeItems.length})` : `Briefs (${activeItems.length})`}
              </span>
            </button>
            <Link
              to="/guide"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-[hsl(var(--foreground))]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('navGuide')}</span>
            </Link>
            <Link to="/about" className="transition-colors hover:text-[hsl(var(--foreground))]">
              {t('navAbout')}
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
                <span className="block h-[3px] w-9 overflow-hidden rounded-full bg-[hsl(var(--border))] transition-colors group-hover:bg-[hsl(var(--muted-foreground)/0.45)]">
                  <span
                    className="block h-full bg-[hsl(var(--primary))] transition-[width] duration-200 ease-linear"
                    style={{ width: `${fillPct}%` }}
                  />
                </span>
              </button>
            )
          })}
          {status !== 'idle' && !showCompleteScreen && (
            <span className="ml-1.5 font-mono text-[11px] text-[hsl(var(--muted-foreground))] tabular-nums">
              {formatClock(Math.max(0, TOTAL_ROUTINE_SECONDS - elapsedSec))}
            </span>
          )}
        </div>

        {/* Right: Quiet Utility Controls (Settings + Fullscreen + Lang + Theme) */}
        <div className="flex items-center gap-0.5">
          {companionActive && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="mr-1 hidden cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-[hsl(var(--primary))] tabular-nums transition-colors hover:bg-[hsl(var(--accent))] sm:inline-flex"
              title={isZh ? '距下次微休提醒' : 'Until next break reminder'}
            >
              <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatClock(companionSecondsLeft)}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="btn-open-settings"
            onClick={() => setSettingsOpen(true)}
            aria-label={isZh ? '微休息参数设置' : 'Break settings'}
            title={isZh ? '模式、倾角、屏幕校准与音效设置' : 'Mode, tilt, monitor & sound settings'}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span className="hidden lg:inline">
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
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <Languages className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isZh ? 'EN' : '中文'}</span>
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
        {/* Subtle Architectural Corner Reference Marks (Fixed Monitor Frame) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-4 h-3.5 w-3.5 border-t border-l border-[hsl(var(--foreground)/0.16)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 right-4 h-3.5 w-3.5 border-t border-r border-[hsl(var(--foreground)/0.16)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-4 h-3.5 w-3.5 border-b border-l border-[hsl(var(--foreground)/0.16)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-4 bottom-4 h-3.5 w-3.5 border-r border-b border-[hsl(var(--foreground)/0.16)]"
        />

        {/* IDLE / READY EDITORIAL CANVAS — Rich Multi-Item Brief Preview + Single Primary Action */}
        {status === 'idle' && (
          <div className="flex h-full w-full flex-col overflow-y-auto px-6 py-4">
            <div
              data-testid="stage-news-card"
              data-show-reading-text="true"
              data-tilt-deg="0"
              className="mx-auto my-auto flex w-full max-w-3xl flex-col py-2"
            >
              <div className="mb-4 flex items-center justify-between text-xs font-medium tracking-wide text-[hsl(var(--muted-foreground))]">
                <div className="flex items-center gap-2">
                  <span>
                    {activeBrief?.sourceName || (isZh ? '每日 60s 简报' : 'BBC Top Stories')}
                  </span>
                  {activeBrief?.date && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{activeBrief.date}</span>
                    </>
                  )}
                  {activeBrief?.lunarDate && (
                    <span className="hidden sm:inline">· {activeBrief.lunarDate}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setBriefDrawerOpen(true)}
                  className="cursor-pointer font-medium text-[hsl(var(--primary))] underline-offset-4 hover:underline"
                >
                  {isZh
                    ? `查看全部 ${activeItems.length} 条 →`
                    : `All ${activeItems.length} stories →`}
                </button>
              </div>

              <ol className="divide-y divide-[hsl(var(--border)/0.75)] border-y border-[hsl(var(--border)/0.75)]">
                {currentBatch.map(({ item, displayNum }) => (
                  <li key={item.id} className="flex items-baseline gap-3.5 py-3.5 text-left">
                    <span className="w-6 shrink-0 font-mono text-xs font-semibold text-[hsl(var(--primary))] tabular-nums">
                      {String(displayNum).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[clamp(17px,1.55vw,21px)] leading-[1.45] font-semibold tracking-[-0.01em] text-[hsl(var(--foreground))]">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--muted-foreground))] sm:text-sm">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {isZh
                    ? '慢转头 · 深层颈肌 · 20 秒离屏远眺 · 快捷键 Space 开始 / F 全屏'
                    : 'Gentle turns · Deep neck stability · 20s far gaze · Space start / F fullscreen'}
                </p>
                <Button
                  size="lg"
                  data-testid="btn-start-routine"
                  onClick={() => startRoutine(0)}
                  className="h-11 gap-2 rounded-full px-7 text-sm font-semibold shadow-[var(--shadow-md)]"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{isZh ? '开始 3 分钟放松' : 'Start 3-Min Break'}</span>
                </Button>
              </div>
            </div>

            {/* Quiet Bottom Reference Strip on Idle (aligned with Google v2 — zero ICP) */}
            <div className="mt-auto flex shrink-0 items-center justify-between pt-4 text-[11px] text-[hsl(var(--muted-foreground))]">
              <span className="truncate">
                {isZh
                  ? '基于 Mayo Clinic · Cleveland Clinic · NHS · AOA 公开指南（非医疗建议）'
                  : 'Grounded in Mayo Clinic · Cleveland Clinic · NHS · AOA (not medical advice)'}
              </span>
              <span className="hidden shrink-0 font-mono sm:inline">v{packageJson.version}</span>
            </div>
          </div>
        )}

        {/* ACTIVE ROUTINE VIEW */}
        {status !== 'idle' && !showFarGazeScreen && !showCompleteScreen && (
          <>
            {/* Whisper-Quiet Top Center Cue Line */}
            <div className="absolute top-5 right-6 left-6 z-20 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              <span className="text-xs font-semibold text-[hsl(var(--primary))]">
                {activeExercise.name[language].split('（')[0].split('(')[0].trim()}
              </span>
              <span aria-hidden="true" className="text-[hsl(var(--border))]">
                /
              </span>
              <span className="text-sm font-medium text-[hsl(var(--foreground))]">
                {frame.cueText[language]}
              </span>
              {frame.repLabel && (
                <span className="font-mono text-xs text-[hsl(var(--muted-foreground))] tabular-nums">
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
                  <span>{isZh ? '换一个' : 'Replace'}</span>
                </button>
              )}
            </div>

            {/* Subtle Left / Right Rotation Ghost Guides */}
            {frame.phase === 'rotation' && (
              <>
                {!(frame.showReadingText && frame.directionCue === 'left') && (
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
                )}

                {!(frame.showReadingText && frame.directionCue === 'right') && (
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
                )}
              </>
            )}

            {/* Quiet Breathing Hairline Ring */}
            {showBreathingHalo && (
              <div
                aria-hidden="true"
                style={{
                  width: `${Math.min(geom.cardWidth + 36, stageSize.width - 40)}px`,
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

            {/* SETTLED EDITORIAL READING CARD / TRANSITION CUE */}
            <div
              data-testid="stage-news-card"
              data-show-reading-text={String(frame.showReadingText)}
              data-tilt-deg={String(effectiveTilt)}
              style={{
                width: `${geom.cardWidth}px`,
                maxHeight: `${geom.maxCardHeight}px`,
                left: '50%',
                top: '50%',
                transform: `translate3d(calc(-50% + ${geom.offsetX}px), calc(-50% + ${geom.offsetY}px), 0) rotate(${effectiveTilt}deg)`,
              }}
              className={cn(
                'absolute z-10 overflow-y-auto rounded-2xl border bg-[hsl(var(--card))] px-6 py-5 sm:px-7 sm:py-6',
                // Hard safety invariant: never animate transform/rotation while reading text is visible
                prefersReducedMotion || frame.showReadingText
                  ? 'transition-[border-color] duration-200'
                  : 'transition-[transform,border-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                !frame.showReadingText
                  ? 'border-[hsl(var(--primary)/0.38)]'
                  : 'border-[hsl(var(--border))]'
              )}
            >
              {!frame.showReadingText ? (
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
                  <p className="text-base font-semibold text-[hsl(var(--foreground))] sm:text-lg">
                    {frame.cueText[language]}
                  </p>
                  <p className="mt-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                    {frame.subCueText[language]}
                  </p>
                  <span className="mt-3 font-mono text-xs font-semibold text-[hsl(var(--primary))] tabular-nums">
                    {frame.countdownSec}s
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3 text-left">
                  <div className="flex items-center justify-between gap-2 border-b border-[hsl(var(--border)/0.65)] pb-2.5 text-xs text-[hsl(var(--muted-foreground))]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[hsl(var(--foreground))]">
                        {activeBrief?.sourceName || (isZh ? '每日 60s 简报' : 'BBC Top Stories')}
                      </span>
                      <span className="font-mono text-[11px]">
                        {currentBatch[0]?.displayNum}–
                        {currentBatch[currentBatch.length - 1]?.displayNum} / {activeItems.length}
                      </span>
                      {effectiveTilt !== 0 && (
                        <span className="font-mono text-[11px] font-semibold text-[hsl(var(--primary))]">
                          {effectiveTilt > 0 ? `+${effectiveTilt}°` : `${effectiveTilt}°`}
                        </span>
                      )}
                      {showBreathingHalo && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[hsl(var(--primary))]">
                          <Wind className="h-3 w-3" aria-hidden="true" />
                          {frame.breathPhase === 'exhale'
                            ? isZh
                              ? `慢呼气保持 ${frame.countdownSec}s`
                              : `Slow exhale ${frame.countdownSec}s`
                            : isZh
                              ? `轻吸气放松 ${frame.countdownSec}s`
                              : `Inhale & soften ${frame.countdownSec}s`}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setManualBatchShift((prev) => prev + 1)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:text-[hsl(var(--primary))]"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>{isZh ? '换一批' : 'Next'}</span>
                    </button>
                  </div>

                  <ol className="divide-y divide-[hsl(var(--border)/0.6)]">
                    {currentBatch.map(({ item, displayNum }) => {
                      const safeHref = sanitizeExternalUrl(item.url)
                      return (
                        <li
                          key={`${item.id}-${displayNum}`}
                          className="flex items-start justify-between gap-3 py-2.5 first:pt-0.5 last:pb-0"
                        >
                          <div className="flex items-baseline gap-2.5">
                            <span className="w-5 shrink-0 font-mono text-xs font-semibold text-[hsl(var(--primary))] tabular-nums">
                              {String(displayNum).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <p className="text-[clamp(16px,1.45vw,19px)] leading-[1.52] font-medium text-[hsl(var(--foreground))]">
                                {item.title}
                              </p>
                              {item.description && (
                                <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--muted-foreground))] sm:text-[13px]">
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

            {/* QUIET BOTTOM UTILITY BAR */}
            <div className="absolute right-6 bottom-4 left-6 z-20 flex items-center justify-between gap-4">
              <div className="hidden sm:block">
                <PostureFigureSvg
                  pose={frame.pose}
                  language={language}
                  reducedMotion={prefersReducedMotion}
                />
              </div>

              <div className="mx-auto flex items-center gap-2 sm:mx-0">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isRunning ? (isZh ? '暂停' : 'Pause') : isZh ? '继续' : 'Resume'}
                  title={`${isRunning ? (isZh ? '暂停' : 'Pause') : isZh ? '继续' : 'Resume'} (Space)`}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))]"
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
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Esc</span>
                </button>

                <span className="ml-2 font-mono text-xl font-semibold text-[hsl(var(--primary))] tabular-nums">
                  {frame.countdownSec}s
                </span>
              </div>

              <div className="hidden items-center gap-2 text-xs text-[hsl(var(--muted-foreground))] sm:flex">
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
                    prefs.soundEnabled ? (isZh ? '静音' : 'Mute') : isZh ? '开启提示音' : 'Unmute'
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
                  className="cursor-pointer rounded-md px-2 py-1 font-medium transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
                >
                  {prefs.readingMode === 'scientific'
                    ? isZh
                      ? '0° 水平读'
                      : '0° Level'
                    : isZh
                      ? `${prefs.classicTiltDeg}° 对比`
                      : `${prefs.classicTiltDeg}° Tilt`}
                </button>
              </div>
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
            <h2 className="max-w-xl text-2xl font-semibold tracking-[-0.02em] text-[hsl(var(--foreground))] sm:text-3xl">
              {isZh ? '视线离开屏幕，望向 6 米以外' : 'Look 6 meters (20 ft) away from your screen'}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
              {isZh
                ? '看看窗外或房间最远处，自然多眨几次眼。结束时会响起轻柔提示音，不必盯着倒计时。'
                : 'Gaze out a window or across the room and blink naturally. A soft chime will sound when finished.'}
            </p>

            <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-[hsl(var(--primary)/0.16)]">
              <div
                className="h-full bg-[hsl(var(--primary)/0.65)] transition-[width] duration-300"
                style={{ width: `${Math.round(frame.breathProgress * 100)}%` }}
              />
            </div>
            <span className="mt-2.5 font-mono text-xs text-[hsl(var(--muted-foreground))] tabular-nums">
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
            className="absolute inset-0 z-25 flex flex-col items-center justify-center bg-[hsl(var(--background))] px-6 text-center"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-[hsl(var(--primary)/0.3)] text-[hsl(var(--primary))]">
              <Check className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              {isZh ? '3 分钟微休息已完成' : '3-minute break complete'}
            </h2>
            <p className="mt-2 max-w-md text-sm text-[hsl(var(--muted-foreground))]">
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
                  {isZh ? opt.zh : opt.en}
                </button>
              ))}
            </div>

            {feelSummary.total > 0 && (
              <p className="mt-3 text-xs text-[hsl(var(--muted-foreground))]">
                {isZh
                  ? `本机对比：0° 水平 ${feelSummary.scientific.relieved}/${feelSummary.scientific.total} 次轻松 · 倾斜模式 ${feelSummary.classicTilt.relieved}/${feelSummary.classicTilt.total} 次轻松`
                  : `Local log: 0° Level ${feelSummary.scientific.relieved}/${feelSummary.scientific.total} relieved · Classic Tilt ${feelSummary.classicTilt.relieved}/${feelSummary.classicTilt.total} relieved`}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => startRoutine(0)} className="rounded-full px-6">
                {isZh ? '再来一轮' : 'Run Again'}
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
                {prefs.readingMode === 'scientific'
                  ? isZh
                    ? `试试 ${prefs.classicTiltDeg}° 倾斜对比`
                    : `Compare ${prefs.classicTiltDeg}° Tilt`
                  : isZh
                    ? '切回 0° 水平读'
                    : 'Switch to 0° Level'}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setBriefDrawerOpen(true)
                  resetToNeutral()
                }}
                className="rounded-full"
              >
                {isZh ? '浏览今日简报' : 'Read Briefs'}
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* UNIFIED CLEAN SETTINGS DIALOG */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent
          className="max-h-[86vh] max-w-md overflow-y-auto"
          closeLabel={isZh ? '关闭设置' : 'Close settings'}
        >
          <DialogHeader>
            <DialogTitle>{isZh ? '微休息参数设置' : 'Break Settings'}</DialogTitle>
            <DialogDescription>
              {isZh
                ? '偏好仅保存在本浏览器，随时可调整对比模式与屏幕校准。'
                : 'Saved locally in your browser. Adjust reading mode, display scale, and chimes.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 text-sm">
            {/* 1. Reading Mode Switch */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {isZh ? '阅读与对比模式' : 'Reading Mode'}
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[hsl(var(--surface-subtle))] p-1">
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
                  {isZh ? '科学默认 · 0° 水平' : 'Scientific · 0° Level'}
                </button>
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
                    ? `经典倾斜 · ${prefs.classicTiltDeg}°`
                    : `Classic Tilt · ${prefs.classicTiltDeg}°`}
                </button>
              </div>

              {prefs.readingMode === 'classic_tilt' && (
                <div className="space-y-2.5 rounded-xl border border-[hsl(var(--border))] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[hsl(var(--muted-foreground))]">
                      {isZh
                        ? '静态倾斜幅度（仅侧倾停稳期生效）'
                        : 'Static tilt (settled side-tilt only)'}
                    </span>
                    <span className="font-mono font-semibold text-[hsl(var(--primary))] tabular-nums">
                      {prefs.classicTiltDeg}°
                    </span>
                  </div>
                  <Slider
                    min={10}
                    max={20}
                    step={1}
                    aria-label={
                      isZh ? '经典倾斜角度 10 到 20 度' : 'Classic tilt angle 10 to 20 degrees'
                    }
                    value={[prefs.classicTiltDeg]}
                    onValueChange={([val]) => {
                      if (typeof val === 'number') updatePrefs({ classicTiltDeg: val })
                    }}
                  />
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[hsl(var(--muted-foreground))]">
                      {prefs.classicTiltDeg > 15
                        ? isZh
                          ? '超过 15° 眼动负担偏大'
                          : 'Above 15° adds eye load'
                        : isZh
                          ? '转场期始终隐藏正文'
                          : 'Text always hidden while moving'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        updatePrefs({ block3Exercise: 'lateral_flexion' })
                        setSettingsOpen(false)
                        jumpToPhase('block3')
                      }}
                      className="cursor-pointer text-xs font-semibold text-[hsl(var(--primary))] hover:underline"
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

            {/* 4. Audio Chimes & Desktop PiP Companion */}
            <div className="space-y-3 border-t border-[hsl(var(--border)/0.7)] pt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                    {isZh ? '轻柔 Web Audio 提示音' : 'Gentle Web Audio Chimes'}
                  </div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">
                    {isZh
                      ? '用于 20 秒离屏远眺起止，不必偷瞄屏幕'
                      : 'Signals 20s far gaze start & finish'}
                  </div>
                </div>
                <Switch
                  checked={prefs.soundEnabled}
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
                          'cursor-pointer rounded-md px-2 py-1 font-mono font-medium transition-colors',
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

            {/* Quiet Safety Footnote & Mobile Quick Links */}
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
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* EDITORIAL FULL BRIEF READER DIALOG */}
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
                <DialogDescription>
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
                <span>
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
            <p className="mb-4 rounded-xl bg-[hsl(var(--surface-subtle))] px-4 py-3 text-xs leading-relaxed text-[hsl(var(--foreground))]">
              {activeBrief.tip}
            </p>
          )}

          <ol className="divide-y divide-[hsl(var(--border)/0.75)]">
            {activeItems.map((item, idx) => {
              const safeHref = sanitizeExternalUrl(item.url)
              return (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-5 shrink-0 font-mono text-xs text-[hsl(var(--muted-foreground))]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <p className="leading-relaxed font-medium text-[hsl(var(--foreground))]">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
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
