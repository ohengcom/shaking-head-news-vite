import type { BreathPhase } from '@/src/lib/routine-engine'

export type MotionDemoId = 'chin-tuck' | 'scapular'

export interface MotionDemoSpec {
  id: MotionDemoId
  version: string
  filmstripSrc: string
  posterSrc: string
  rightThumbSrc: string
  avoidThumbSrc: string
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
  'chin-tuck': {
    id: 'chin-tuck',
    version: 'v1',
    filmstripSrc: '/media/demos/chin-tuck-filmstrip-v1.webp',
    posterSrc: '/media/demos/chin-tuck-poster-v1.webp',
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
}

const EXHALE_GLIDE_PORTION = 0.3
const INHALE_RELEASE_PORTION = 0.45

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
 * to the live exhale-hold / inhale-relax breathing timeline.
 *
 * - Exhale: glides cleanly from neutral (0) to peak form (1) over the first 30%
 *   (~1.5s), then locks steadily at peak (1) during the isometric hold.
 * - Inhale: scrubs smoothly in reverse (1 -> 0) over the first 45% (~1.8s),
 *   then rests calmly at neutral (0).
 * - Reduced motion: snaps directly between neutral (0) and peak (1) with zero scrubbing.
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

/**
 * Lazily warm all photorealistic demo assets once a routine starts (never on idle /).
 * Keeps initial landing payload untouched while ensuring instant zero-flash playback
 * by the time Stage 2 (Chin Tuck) or Stage 3 (Scapular Retraction) begins.
 */
export function preloadMotionDemos(): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return

  for (const spec of Object.values(MOTION_DEMOS)) {
    warmImageUrl(spec.posterSrc)
    warmImageUrl(spec.rightThumbSrc)
    warmImageUrl(spec.avoidThumbSrc)
    void loadFilmstripImage(spec.id).catch(() => {
      // Graceful fallback inside MotionDemoPlayer handles offline/network failures cleanly.
    })
  }
}
