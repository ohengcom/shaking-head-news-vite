import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import {
  computeMotionFrameIndex,
  getLoadedFilmstripImage,
  loadFilmstripImage,
  type MotionDemoSpec,
} from '@/src/lib/motion-demos'
import type { BreathPhase } from '@/src/lib/routine-engine'
import { cn } from '@/src/lib/utils'

interface FormCheckCardSpec {
  badgeText: string
  title: string
  cue: string
  subCue: string
  alt: string
}

interface MotionDemoPlayerProps {
  demo: MotionDemoSpec
  breathPhase: BreathPhase
  breathProgress: number
  reducedMotion?: boolean
  ariaLabel: string
  viewBadge: string
  formCheckHeading: string
  hudOverlay?: ReactNode
  fallbackVisual?: ReactNode
  rightCheck: FormCheckCardSpec
  avoidCheck: FormCheckCardSpec
}

/**
 * Unified breath-synchronized photorealistic filmstrip canvas player.
 *
 * Renders a 6x4 WebP sprite sheet compiled from studio video clips onto a
 * fixed-resolution <canvas>, scrubbing forward during exhale, locking on peak
 * during hold, and reversing smoothly during inhale with zero network seeks or
 * video decoder jitter. Gracefully falls back to vector visuals if assets fail.
 */
export function MotionDemoPlayer({
  demo,
  breathPhase,
  breathProgress,
  reducedMotion = false,
  ariaLabel,
  viewBadge,
  formCheckHeading,
  hudOverlay,
  fallbackVisual,
  rightCheck,
  avoidCheck,
}: MotionDemoPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(getLoadedFilmstripImage(demo.id))
  const lastDrawnFrameRef = useRef<number>(-1)

  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'fallback'>(() =>
    imageRef.current ? 'ready' : 'loading'
  )
  const [rightThumbFailed, setRightThumbFailed] = useState(false)
  const [avoidThumbFailed, setAvoidThumbFailed] = useState(false)

  const frameIndex = computeMotionFrameIndex(
    breathPhase,
    breathProgress,
    demo.frameCount,
    reducedMotion
  )
  const isExhale = breathPhase === 'exhale'

  // Load filmstrip sheet lazily when mounted (usually already warm from preloadMotionDemos)
  useEffect(() => {
    let cancelled = false
    const cached = getLoadedFilmstripImage(demo.id)
    if (cached) {
      imageRef.current = cached
      lastDrawnFrameRef.current = -1
      setLoadState('ready')
      return
    }

    setLoadState('loading')
    loadFilmstripImage(demo.id)
      .then((img) => {
        if (cancelled) return
        imageRef.current = img
        lastDrawnFrameRef.current = -1
        setLoadState('ready')
      })
      .catch(() => {
        if (cancelled) return
        imageRef.current = null
        setLoadState('fallback')
      })

    return () => {
      cancelled = true
    }
  }, [demo.id])

  // Blit the active 480x270 tile from the 6x4 filmstrip onto the canvas only when frameIndex changes
  useEffect(() => {
    if (loadState !== 'ready') return
    const img = imageRef.current
    const canvas = canvasRef.current
    if (!img || !canvas) return
    if (lastDrawnFrameRef.current === frameIndex) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const col = frameIndex % demo.cols
    const row = Math.floor(frameIndex / demo.cols)
    const sx = col * demo.frameWidth
    const sy = row * demo.frameHeight

    ctx.clearRect(0, 0, demo.frameWidth, demo.frameHeight)
    ctx.drawImage(
      img,
      sx,
      sy,
      demo.frameWidth,
      demo.frameHeight,
      0,
      0,
      demo.frameWidth,
      demo.frameHeight
    )
    lastDrawnFrameRef.current = frameIndex
  }, [demo.id, loadState, frameIndex, demo.cols, demo.frameWidth, demo.frameHeight])

  const progressPct = Math.round(Math.min(1, Math.max(0, breathProgress)) * 100)

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2.65fr)_minmax(172px,1fr)] sm:items-start">
      {/* LEFT: Photorealistic Studio Viewport + Translucent Biomechanical HUD */}
      <div
        data-testid={`motion-viewport-${demo.id}`}
        data-demo-status={loadState}
        data-frame-index={String(frameIndex)}
        className="relative flex flex-col overflow-hidden rounded-xl border border-[hsl(var(--border)/0.85)] bg-[#ECECE8] dark:bg-[#232524]"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          {loadState === 'fallback' && fallbackVisual ? (
            <div className="h-full w-full">{fallbackVisual}</div>
          ) : (
            <>
              {/* Instant lightweight poster underneath prevents any blank flash before filmstrip decode */}
              <img
                src={demo.posterSrc}
                alt=""
                aria-hidden="true"
                decoding="async"
                className={cn(
                  'pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200 dark:brightness-[0.9] dark:contrast-[1.04]',
                  loadState === 'ready' ? 'opacity-0' : 'opacity-100'
                )}
              />
              <canvas
                ref={canvasRef}
                data-testid={`motion-canvas-${demo.id}`}
                data-frame-index={String(frameIndex)}
                width={demo.frameWidth}
                height={demo.frameHeight}
                role="img"
                aria-label={ariaLabel}
                className={cn(
                  'block h-full w-full object-cover dark:brightness-[0.9] dark:contrast-[1.04]',
                  loadState === 'ready' ? 'opacity-100' : 'opacity-0'
                )}
              />
              {/* Translucent Biomechanical HUD Overlay */}
              {hudOverlay && (
                <div className="pointer-events-none absolute inset-0 z-10">{hudOverlay}</div>
              )}
            </>
          )}

          {/* Subtle Apple Fitness+ style top-left studio badge */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-black/8 bg-white/80 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-[0.01em] text-neutral-800 shadow-[0_1px_4px_rgba(0,0,0,0.06)] backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/75 dark:text-neutral-100">
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isExhale ? 'bg-[hsl(var(--primary))]' : 'bg-neutral-400'
              )}
            />
            <span className="shn-trim-text">{viewBadge}</span>
          </div>
        </div>

        {/* Synchronized Breath Progress Bar flush at bottom edge */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-[hsl(var(--border)/0.65)] dark:bg-neutral-800"
        >
          <div
            className={cn(
              'h-full transition-[width] duration-100 ease-linear',
              isExhale ? 'bg-[hsl(var(--primary))]' : 'bg-[hsl(var(--muted-foreground)/0.55)]'
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* RIGHT: Photorealistic Form Check (Right vs Avoid) */}
      <div className="flex flex-col gap-2">
        <span className="sr-only">{formCheckHeading}</span>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
          {/* ✓ Correct Form Thumbnail Card */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-[hsl(var(--primary)/0.34)] bg-[hsl(var(--primary)/0.05)]">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ECECE8] dark:bg-[#232524]">
              {!rightThumbFailed ? (
                <img
                  src={demo.rightThumbSrc}
                  alt={rightCheck.alt}
                  loading="lazy"
                  decoding="async"
                  onError={() => setRightThumbFailed(true)}
                  className="h-full w-full object-cover dark:brightness-[0.9] dark:contrast-[1.04]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[hsl(var(--primary))]">
                  <Check className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-[hsl(var(--primary))] px-2 py-0.5 text-[10px] font-semibold text-[hsl(var(--primary-foreground))] shadow-sm">
                <Check className="h-2.5 w-2.5 stroke-[2.6]" aria-hidden="true" />
                <span className="shn-trim-text">{rightCheck.badgeText}</span>
              </span>
            </div>
            <div className="px-2.5 py-1.5">
              <div className="shn-trim-text truncate text-[11px] font-semibold text-[hsl(var(--primary))]">
                {rightCheck.title}
              </div>
              <div className="mt-0.5 truncate text-[10px] leading-snug text-[hsl(var(--muted-foreground))]">
                {rightCheck.cue} · {rightCheck.subCue}
              </div>
            </div>
          </div>

          {/* ✗ Avoid Mistake Thumbnail Card */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-[hsl(var(--destructive)/0.3)] bg-[hsl(var(--destructive)/0.045)]">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ECECE8] dark:bg-[#232524]">
              {!avoidThumbFailed ? (
                <img
                  src={demo.avoidThumbSrc}
                  alt={avoidCheck.alt}
                  loading="lazy"
                  decoding="async"
                  onError={() => setAvoidThumbFailed(true)}
                  className="h-full w-full object-cover dark:brightness-[0.9] dark:contrast-[1.04]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[hsl(var(--destructive))]">
                  <X className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-[hsl(var(--destructive))] px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                <X className="h-2.5 w-2.5 stroke-[2.6]" aria-hidden="true" />
                <span className="shn-trim-text">{avoidCheck.badgeText}</span>
              </span>
            </div>
            <div className="px-2.5 py-1.5">
              <div className="shn-trim-text truncate text-[11px] font-semibold text-[hsl(var(--destructive))]">
                {avoidCheck.title}
              </div>
              <div className="mt-0.5 truncate text-[10px] leading-snug text-[hsl(var(--muted-foreground))]">
                {avoidCheck.cue} · {avoidCheck.subCue}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
