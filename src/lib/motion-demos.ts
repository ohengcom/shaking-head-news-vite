import type { BreathPhase, RoutineFrame, RoutineSubPhase } from '@/src/lib/routine-engine'

export type MotionDemoId = 'chin-tuck' | 'scapular' | 'neck-rotation' | 'lateral-tilt'

export interface MotionDemoSpec {
  id: MotionDemoId
  version: string
  filmstripSrc: string
  posterSrc: string
  /** High-res peak posture still (Frame 23) for frozen holding companion or form check */
  peakSrc: string
  rightThumbSrc: string
  avoidThumbSrc?: string
  frameWidth: number
  frameHeight: number
  cols: number
  rows: number
  frameCount: number
  /** Normalized [0..1] anatomical anchor coordinates calibrated to the 480x270 studio frames */
  anchors: {
    axisX: number
    referenceY: number
  }
}

export const MOTION_DEMOS: Record<MotionDemoId, MotionDemoSpec> = {
  'neck-rotation': {
    id: 'neck-rotation',
    version: 'v1',
    filmstripSrc: '/media/demos/neck-rotation-filmstrip-v1.webp',
    posterSrc: '/media/demos/neck-rotation-poster-v1.webp',
    peakSrc: '/media/demos/neck-rotation-peak-v1.webp',
    rightThumbSrc: '/media/demos/neck-rotation-peak-v1.webp',
    frameWidth: 480,
    frameHeight: 270,
    cols: 6,
    rows: 4,
    frameCount: 24,
    anchors: {
      // Center vertical midline (x=240/480) & locked shoulder line (y=198/270)
      axisX: 0.5,
      referenceY: 0.733,
    },
  },
  'chin-tuck': {
    id: 'chin-tuck',
    version: 'v1',
    filmstripSrc: '/media/demos/chin-tuck-filmstrip-v1.webp',
    posterSrc: '/media/demos/chin-tuck-poster-v1.webp',
    peakSrc: '/media/demos/chin-tuck-right-v1.webp',
    rightThumbSrc: '/media/demos/chin-tuck-right-v1.webp',
    avoidThumbSrc: '/media/demos/chin-tuck-avoid-v1.webp',
    frameWidth: 480,
    frameHeight: 270,
    cols: 6,
    rows: 4,
    frameCount: 24,
    anchors: {
      // Ear-over-shoulder vertical plumb line (x=284/480) & horizontal eye rail (y=65/270)
      axisX: 0.592,
      referenceY: 0.241,
    },
  },
  scapular: {
    id: 'scapular',
    version: 'v1',
    filmstripSrc: '/media/demos/scapular-filmstrip-v1.webp',
    posterSrc: '/media/demos/scapular-poster-v1.webp',
    peakSrc: '/media/demos/scapular-right-v1.webp',
    rightThumbSrc: '/media/demos/scapular-right-v1.webp',
    avoidThumbSrc: '/media/demos/scapular-avoid-v1.webp',
    frameWidth: 480,
    frameHeight: 270,
    cols: 6,
    rows: 4,
    frameCount: 24,
    anchors: {
      // Thoracic spine midline (x=240/480) & relaxed shoulder drop line (y=139/270)
      axisX: 0.5,
      referenceY: 0.515,
    },
  },
  'lateral-tilt': {
    id: 'lateral-tilt',
    version: 'v1',
    filmstripSrc: '/media/demos/lateral-tilt-filmstrip-v1.webp',
    posterSrc: '/media/demos/lateral-tilt-poster-v1.webp',
    peakSrc: '/media/demos/lateral-tilt-peak-v1.webp',
    rightThumbSrc: '/media/demos/lateral-tilt-peak-v1.webp',
    frameWidth: 480,
    frameHeight: 270,
    cols: 6,
    rows: 4,
    frameCount: 24,
    anchors: {
      // Center vertical head-tilt axis (x=240/480) & relaxed shoulder level (y=192/270)
      axisX: 0.5,
      referenceY: 0.711,
    },
  },
}

const EXHALE_GLIDE_PORTION = 0.3
const INHALE_RELEASE_PORTION = 0.45
const TRANSITION_CUE_PORTION = 0.78
const TRANSITION_RETURN_PORTION = 0.82

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

function easeInOutCubic(t: number): number {
  const x = clampUnit(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

/**
 * Compute normalized 0..1 posture displacement ratio locked deterministically
 * to the live exhale-hold / inhale-relax breathing timeline (Stage 2 & Stage 3).
 */
export function computeMotionRatio(
  breathPhase: BreathPhase,
  breathProgress: number,
  reducedMotion = false
): number {
  const progress = clampUnit(breathProgress)

  if (reducedMotion) {
    return breathPhase === 'exhale' ? 1 : 0
  }

  if (breathPhase === 'exhale') {
    return easeInOutCubic(Math.min(1, progress / EXHALE_GLIDE_PORTION))
  }

  if (breathPhase === 'inhale') {
    return 1 - easeInOutCubic(Math.min(1, progress / INHALE_RELEASE_PORTION))
  }

  return 0
}

/**
 * Map the current breathing phase & progress to an exact integer filmstrip frame index
 * strictly clamped to [0, frameCount - 1].
 */
export function computeMotionFrameIndex(
  breathPhase: BreathPhase,
  breathProgress: number,
  frameCount: number,
  reducedMotion = false
): number {
  const safeCount = Math.max(1, Math.floor(Number.isFinite(frameCount) ? frameCount : 1))
  const maxIndex = safeCount - 1
  if (maxIndex === 0) return 0

  const ratio = computeMotionRatio(breathPhase, breathProgress, reducedMotion)
  return Math.min(maxIndex, Math.max(0, Math.round(ratio * maxIndex)))
}

/**
 * Compute normalized 0..1 displacement ratio for transition-guided stretches
 * (Stage 1 Neck Rotation & Stage 4 Lateral Flexion):
 * - `cueing` (4s): smoothly guides user from upright (0) into peak stretch (1).
 * - `holding` (10s): strictly frozen at peak (1) so zero motion distracts while reading.
 * - `centering` (3s): smoothly scrubs in reverse (1 -> 0) guiding head gently back upright.
 */
export function computeTransitionMotionRatio(
  subPhase: RoutineSubPhase,
  progress: number,
  reducedMotion = false
): number {
  const clamped = clampUnit(progress)

  if (reducedMotion) {
    return subPhase === 'cueing' || subPhase === 'holding' ? 1 : 0
  }

  if (subPhase === 'cueing') {
    return easeInOutCubic(Math.min(1, clamped / TRANSITION_CUE_PORTION))
  }

  if (subPhase === 'holding') {
    return 1
  }

  if (subPhase === 'centering') {
    return 1 - easeInOutCubic(Math.min(1, clamped / TRANSITION_RETURN_PORTION))
  }

  return 0
}

export function computeTransitionFrameIndex(
  subPhase: RoutineSubPhase,
  progress: number,
  frameCount: number,
  reducedMotion = false
): number {
  const safeCount = Math.max(1, Math.floor(Number.isFinite(frameCount) ? frameCount : 1))
  const maxIndex = safeCount - 1
  if (maxIndex === 0) return 0

  const ratio = computeTransitionMotionRatio(subPhase, progress, reducedMotion)
  return Math.min(maxIndex, Math.max(0, Math.round(ratio * maxIndex)))
}

/**
 * Resolve active screen side ('left' | 'right') for symmetrical front-view stretches
 * including during the 3s `centering` return so the instructor unwinds smoothly from
 * the exact side she was holding (even though `directionCue` switches to `'center'`).
 */
export function resolveTransitionSide(
  frame: Pick<RoutineFrame, 'directionCue' | 'newsIndex'>
): 'left' | 'right' {
  if (frame.directionCue === 'left') return 'left'
  if (frame.directionCue === 'right') return 'right'
  return frame.newsIndex % 2 === 0 ? 'left' : 'right'
}

type FilmstripStatus = 'ready' | 'error'

interface FilmstripEntry {
  image: HTMLImageElement
  status: FilmstripStatus | 'loading'
  promise: Promise<HTMLImageElement>
}

const filmstripCache = new Map<MotionDemoId, FilmstripEntry>()
const preloadedStaticUrls = new Set<string>()

function warmImageUrl(url: string): void {
  if (typeof Image === 'undefined' || preloadedStaticUrls.has(url)) return
  preloadedStaticUrls.add(url)
  const img = new Image()
  img.decoding = 'async'
  img.src = url
}

/**
 * Load (or return cached) decoded filmstrip sprite sheet for canvas scrubbing.
 */
export function loadFilmstripImage(id: MotionDemoId): Promise<HTMLImageElement> {
  const existing = filmstripCache.get(id)
  if (existing) {
    return existing.promise
  }

  if (typeof Image === 'undefined') {
    return Promise.reject(new Error('Image API unavailable in current environment'))
  }

  const spec = MOTION_DEMOS[id]
  const img = new Image()
  img.decoding = 'async'

  const entry: FilmstripEntry = {
    image: img,
    status: 'loading',
    promise: Promise.resolve(img),
  }

  entry.promise = new Promise<HTMLImageElement>((resolve, reject) => {
    img.onload = () => {
      entry.status = 'ready'
      resolve(img)
    }
    img.onerror = () => {
      entry.status = 'error'
      filmstripCache.delete(id)
      reject(new Error(`Failed to load motion filmstrip: ${spec.filmstripSrc}`))
    }
    img.src = spec.filmstripSrc
    if (img.complete && img.naturalWidth > 0) {
      entry.status = 'ready'
      resolve(img)
    }
  })

  filmstripCache.set(id, entry)
  return entry.promise
}

export function getLoadedFilmstripImage(id: MotionDemoId): HTMLImageElement | null {
  const entry = filmstripCache.get(id)
  if (entry && entry.status === 'ready' && entry.image.naturalWidth > 0) {
    return entry.image
  }
  return null
}

let restPreloadScheduled = false

function warmDemoSpec(id: MotionDemoId): Promise<unknown> {
  const spec = MOTION_DEMOS[id]
  warmImageUrl(spec.posterSrc)
  warmImageUrl(spec.peakSrc)
  if (spec.rightThumbSrc !== spec.peakSrc) warmImageUrl(spec.rightThumbSrc)
  if (spec.avoidThumbSrc) warmImageUrl(spec.avoidThumbSrc)
  return loadFilmstripImage(spec.id).catch(() => {
    // Graceful fallback inside canvas players handles offline/network failures cleanly.
  })
}

/**
 * Lazily warm photorealistic demo assets once a routine starts (never on idle /).
 * Prioritizes Stage 1 (`neck-rotation`) first so it never competes for bandwidth,
 * then warms Stages 2-4 cleanly once Stage 1 is ready or after a short idle delay.
 */
export function preloadMotionDemos(): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return

  const stage1Promise = warmDemoSpec('neck-rotation')
  if (restPreloadScheduled) return
  restPreloadScheduled = true

  let warmedRest = false
  const warmRemaining = () => {
    if (warmedRest) return
    warmedRest = true
    const remaining: MotionDemoId[] = ['chin-tuck', 'scapular', 'lateral-tilt']
    for (const id of remaining) {
      void warmDemoSpec(id)
    }
  }

  void stage1Promise.finally(warmRemaining)
  window.setTimeout(warmRemaining, 450)
}
