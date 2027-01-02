import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import {
  MOTION_DEMOS,
  computeTransitionFrameIndex,
  computeTransitionMotionRatio,
  getLoadedFilmstripImage,
  loadFilmstripImage,
  type MotionDemoId,
} from '@/src/lib/motion-demos'
import type { RoutineSubPhase } from '@/src/lib/routine-engine'
import { cn } from '@/src/lib/utils'
import type { Language } from '@/src/types/brief'

export type TransitionDemoKind = 'neck-rotation' | 'lateral-tilt'

interface TransitionMotionDemoProps {
  kind: TransitionDemoKind
  side: 'left' | 'right'
  subPhase: RoutineSubPhase
  progress: number
  countdownSec: number
  cueText: string
  subCueText: string
  language: Language
  reducedMotion?: boolean
}

interface AsyncLoadResult {
  id: MotionDemoId
  status: 'ready' | 'fallback'
  image: HTMLImageElement | null
}

/**
 * Full-width photorealistic studio transition demo rendered inside Stage 1
 * (Neck Rotation) and Stage 4 (Lateral Flexion) during the 4s cueing and 3s
 * centering phases while news text is hidden.
 */
export function TransitionMotionDemo({
  kind,
  side,
  subPhase,
  progress,
  countdownSec,
  cueText,
  subCueText,
  language,
  reducedMotion = false,
}: TransitionMotionDemoProps) {
  const isZh = language === 'zh'
  const demo = MOTION_DEMOS[kind]
  const mirror = side === 'right'
  const isReturning = subPhase === 'centering'
  const markerUid = useId().replace(/:/g, '')
  const rotMarkerId = `shn-tr-rot-arrow-${markerUid}`
  const tiltMarkerId = `shn-tr-tilt-arrow-${markerUid}`

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const lastDrawnKeyRef = useRef<string>('')
  const [asyncResult, setAsyncResult] = useState<AsyncLoadResult | null>(null)

  const cachedImage = getLoadedFilmstripImage(demo.id)
  const activeImage = cachedImage ?? (asyncResult?.id === demo.id ? asyncResult.image : null)
  const loadState: 'loading' | 'ready' | 'fallback' = cachedImage
    ? 'ready'
    : asyncResult?.id === demo.id
      ? asyncResult.status
      : 'loading'

  const ratio = computeTransitionMotionRatio(subPhase, progress, reducedMotion)
  const frameIndex = computeTransitionFrameIndex(subPhase, progress, demo.frameCount, reducedMotion)

  useEffect(() => {
    if (getLoadedFilmstripImage(demo.id)) return
    let cancelled = false

    loadFilmstripImage(demo.id)
      .then((img) => {
        if (cancelled) return
        setAsyncResult({ id: demo.id, status: 'ready', image: img })
      })
      .catch(() => {
        if (cancelled) return
        setAsyncResult({ id: demo.id, status: 'fallback', image: null })
      })

    return () => {
      cancelled = true
    }
  }, [demo.id])

  useEffect(() => {
    if (loadState !== 'ready' || !activeImage) return
    const canvas = canvasRef.current
    if (!canvas) return

    const drawKey = `${demo.id}-${frameIndex}-${mirror ? 'R' : 'L'}`
    if (lastDrawnKeyRef.current === drawKey) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const col = frameIndex % demo.cols
    const row = Math.floor(frameIndex / demo.cols)
    const sx = col * demo.frameWidth
    const sy = row * demo.frameHeight

    ctx.save()
    ctx.clearRect(0, 0, demo.frameWidth, demo.frameHeight)
    if (mirror) {
      ctx.translate(demo.frameWidth, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(
      activeImage,
      sx,
      sy,
      demo.frameWidth,
      demo.frameHeight,
      0,
      0,
      demo.frameWidth,
      demo.frameHeight
    )
    ctx.restore()
    lastDrawnKeyRef.current = drawKey
  }, [
    demo.id,
    demo.cols,
    demo.frameWidth,
    demo.frameHeight,
    loadState,
    activeImage,
    frameIndex,
    mirror,
  ])

  const progressPct = Math.round(Math.min(1, Math.max(0, progress)) * 100)

  const viewBadge =
    kind === 'neck-rotation'
      ? isReturning
        ? isZh
          ? '正面示范 · 缓慢回正'
          : 'FRONT VIEW · RETURN CENTER'
        : side === 'left'
          ? isZh
            ? '正面示范 · 向左慢转'
            : 'FRONT VIEW · TURN LEFT'
          : isZh
            ? '正面示范 · 向右慢转'
            : 'FRONT VIEW · TURN RIGHT'
      : isReturning
        ? isZh
          ? '正面示范 · 缓慢回正'
          : 'FRONT VIEW · RETURN UPRIGHT'
        : side === 'left'
          ? isZh
            ? '正面示范 · 左耳轻倾'
            : 'FRONT VIEW · TILT LEFT'
          : isZh
            ? '正面示范 · 右耳轻倾'
            : 'FRONT VIEW · TILT RIGHT'

  const ariaLabel =
    kind === 'neck-rotation'
      ? isZh
        ? `水平慢转头真人正面示范：保持双肩稳定不动，跟随节奏缓慢${isReturning ? '回正到中央' : side === 'left' ? '向左转头' : '向右转头'}。`
        : `Photorealistic front-view neck rotation guide: keep both shoulders still while gently ${isReturning ? 'returning to center' : side === 'left' ? 'turning left' : 'turning right'}.`
      : isZh
        ? `耳朵贴肩侧倾真人正面示范：面朝正前不转头、对侧肩保持下沉，缓慢${isReturning ? '回正头部' : side === 'left' ? '将左耳靠向左肩' : '将右耳靠向右肩'}。`
        : `Photorealistic front-view lateral head tilt guide: face strictly forward with opposite shoulder low while gently ${isReturning ? 'lifting upright' : side === 'left' ? 'lowering left ear toward left shoulder' : 'lowering right ear toward right shoulder'}.`

  // Directional SVG HUD coordinates (text stays upright & readable regardless of canvas mirror)
  const renderHudOverlay = () => {
    if (kind === 'neck-rotation') {
      const shoulderY = Math.round(demo.anchors.referenceY * demo.frameHeight) // 198
      const pointingLeft = (!isReturning && side === 'left') || (isReturning && side === 'right')
      const arrowY = 104
      const arrowX1 = side === 'left' ? (isReturning ? 96 : 156) : isReturning ? 384 : 324
      const arrowX2 =
        side === 'left'
          ? isReturning
            ? 156
            : Math.round(108 - ratio * 16)
          : isReturning
            ? 324
            : Math.round(372 + ratio * 16)
      const labelX = side === 'left' ? 24 : isZh ? 356 : 348

      return (
        <svg
          viewBox="0 0 480 270"
          className="block h-full w-full"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <marker
              id={rotMarkerId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1B6B50" />
            </marker>
          </defs>

          {/* Horizontal Locked-Shoulders Axis */}
          <line
            x1="124"
            y1={shoulderY}
            x2="356"
            y2={shoulderY}
            stroke="rgba(27, 107, 80, 0.5)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <circle
            cx="154"
            cy={shoulderY}
            r="3.8"
            fill="rgba(255,255,255,0.86)"
            stroke="#1B6B50"
            strokeWidth="1.6"
          />
          <circle
            cx="326"
            cy={shoulderY}
            r="3.8"
            fill="rgba(255,255,255,0.86)"
            stroke="#1B6B50"
            strokeWidth="1.6"
          />

          {/* Horizontal Turn / Return Arrow in clean side negative space */}
          <line
            x1={arrowX1}
            y1={arrowY}
            x2={arrowX2}
            y2={arrowY}
            stroke="#1B6B50"
            strokeWidth="2.6"
            strokeLinecap="round"
            markerEnd={`url(#${rotMarkerId})`}
          />
          <g transform={`translate(${labelX}, ${arrowY + 14})`}>
            <rect
              x="0"
              y="0"
              width={isZh ? '100' : '108'}
              height="20"
              rx="10"
              fill="rgba(255,255,255,0.88)"
              stroke="rgba(27, 107, 80, 0.36)"
              strokeWidth="1"
            />
            <text
              x={isZh ? '50' : '54'}
              y="13.5"
              textAnchor="middle"
              fill="#1B6B50"
              fontSize="10.5"
              fontWeight="600"
            >
              {isReturning
                ? isZh
                  ? '缓慢回正中央'
                  : 'Return to center'
                : pointingLeft
                  ? isZh
                    ? '鼻尖向左慢转'
                    : 'Turn nose left'
                  : isZh
                    ? '鼻尖向右慢转'
                    : 'Turn nose right'}
            </text>
          </g>

          {/* Bottom-center Locked Shoulders Pill */}
          <g transform={`translate(${isZh ? 164 : 156}, 236)`}>
            <rect
              x="0"
              y="0"
              width={isZh ? '152' : '168'}
              height="21"
              rx="10.5"
              fill="rgba(255,255,255,0.88)"
              stroke="rgba(15, 23, 42, 0.09)"
              strokeWidth="1"
            />
            <text
              x={isZh ? '76' : '84'}
              y="14"
              textAnchor="middle"
              fill="#334155"
              fontSize="10.5"
              fontWeight="600"
            >
              {isZh ? '下巴水平 · 双肩保持不动' : 'Chin level · Shoulders still'}
            </text>
          </g>
        </svg>
      )
    }

    // Lateral Tilt HUD: center vertical reference, curved tilt arc & opposite shoulder drop arrow
    const oppX = side === 'left' ? 332 : 148
    const oppLabelX = side === 'left' ? (isZh ? 350 : 344) : isZh ? 24 : 20
    const arcPath =
      side === 'left'
        ? isReturning
          ? 'M 152 84 A 88 88 0 0 1 206 42'
          : 'M 206 42 A 88 88 0 0 0 152 84'
        : isReturning
          ? 'M 328 84 A 88 88 0 0 0 274 42'
          : 'M 274 42 A 88 88 0 0 1 328 84'

    return (
      <svg
        viewBox="0 0 480 270"
        className="block h-full w-full"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <marker
            id={tiltMarkerId}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1B6B50" />
          </marker>
        </defs>

        {/* Subtle Vertical Reference Axis */}
        <line
          x1="240"
          y1="14"
          x2="240"
          y2="128"
          stroke="rgba(46, 86, 138, 0.42)"
          strokeWidth="1.4"
          strokeDasharray="3 4"
        />

        {/* Curved Ear-to-Shoulder Motion Arc */}
        <path
          d={arcPath}
          fill="none"
          stroke="#1B6B50"
          strokeWidth="2.4"
          strokeLinecap="round"
          markerEnd={`url(#${tiltMarkerId})`}
        />

        {/* Opposite Shoulder Downward Anti-Shrug Cue */}
        <g opacity={isReturning ? 0.5 : 0.94}>
          <line
            x1={oppX}
            y1="126"
            x2={oppX}
            y2="162"
            stroke="#1B6B50"
            strokeWidth="2.2"
            strokeLinecap="round"
            markerEnd={`url(#${tiltMarkerId})`}
          />
          <g transform={`translate(${oppLabelX}, 134)`}>
            <rect
              x="0"
              y="0"
              width={isZh ? '88' : '106'}
              height="20"
              rx="10"
              fill="rgba(255,255,255,0.88)"
              stroke="rgba(27, 107, 80, 0.36)"
              strokeWidth="1"
            />
            <text
              x={isZh ? '44' : '53'}
              y="13.5"
              textAnchor="middle"
              fill="#1B6B50"
              fontSize="10"
              fontWeight="600"
            >
              {isZh ? '对侧肩下沉' : 'Keep shoulder low'}
            </text>
          </g>
        </g>

        {/* Bottom-center Face-Forward Cue Pill */}
        <g transform={`translate(${isZh ? 156 : 144}, 236)`}>
          <rect
            x="0"
            y="0"
            width={isZh ? '168' : '192'}
            height="21"
            rx="10.5"
            fill="rgba(255,255,255,0.88)"
            stroke="rgba(15, 23, 42, 0.09)"
            strokeWidth="1"
          />
          <text
            x={isZh ? '84' : '96'}
            y="14"
            textAnchor="middle"
            fill="#334155"
            fontSize="10.5"
            fontWeight="600"
          >
            {isZh ? '面朝正前不转头 · 轻柔无痛' : 'Face forward · No head turning'}
          </text>
        </g>
      </svg>
    )
  }

  return (
    <div data-testid={`transition-demo-${kind}`} className="flex flex-col gap-3 text-left">
      {/* Photorealistic 16:9 Studio Transition Viewport */}
      <div
        data-testid={`motion-viewport-${demo.id}`}
        data-demo-status={loadState}
        data-frame-index={String(frameIndex)}
        data-mirror={String(mirror)}
        className="relative flex flex-col overflow-hidden rounded-xl border border-[hsl(var(--border)/0.85)] bg-[#ECECE8] dark:bg-[#232524]"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          {loadState === 'fallback' ? (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[hsl(var(--surface-subtle))] text-[hsl(var(--primary))]">
              {isReturning ? (
                <RotateCcw className="h-8 w-8" aria-hidden="true" />
              ) : side === 'left' ? (
                <ArrowLeft className="h-8 w-8" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-8 w-8" aria-hidden="true" />
              )}
            </div>
          ) : (
            <>
              <img
                src={isReturning ? demo.peakSrc : demo.posterSrc}
                alt=""
                aria-hidden="true"
                decoding="async"
                className={cn(
                  'pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200 dark:brightness-[0.9] dark:contrast-[1.04]',
                  mirror && '-scale-x-100',
                  loadState === 'ready' ? 'opacity-0' : 'opacity-100'
                )}
              />
              <canvas
                ref={canvasRef}
                data-testid={`motion-canvas-${demo.id}`}
                data-frame-index={String(frameIndex)}
                data-mirror={String(mirror)}
                width={demo.frameWidth}
                height={demo.frameHeight}
                role="img"
                aria-label={ariaLabel}
                className={cn(
                  'block h-full w-full object-cover dark:brightness-[0.9] dark:contrast-[1.04]',
                  loadState === 'ready' ? 'opacity-100' : 'opacity-0'
                )}
              />
              <div className="pointer-events-none absolute inset-0 z-10">{renderHudOverlay()}</div>
            </>
          )}

          {/* Top-left frosted studio badge */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-black/8 bg-white/82 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-[0.01em] text-neutral-800 shadow-[0_1px_4px_rgba(0,0,0,0.06)] backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/75 dark:text-neutral-100">
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isReturning ? 'bg-neutral-400' : 'bg-[hsl(var(--primary))]'
              )}
            />
            <span className="shn-trim-text">{viewBadge}</span>
          </div>
        </div>

        {/* Synchronized Transition Progress Bar */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-[hsl(var(--border)/0.65)] dark:bg-neutral-800"
        >
          <div
            className={cn(
              'h-full transition-[width] duration-100 ease-linear',
              isReturning ? 'bg-[hsl(var(--muted-foreground)/0.6)]' : 'bg-[hsl(var(--primary))]'
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Compact Coaching Strip + Countdown */}
      <div className="flex items-center justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <p className="shn-heading-balance text-[0.9375rem] font-semibold text-[hsl(var(--foreground))]">
            {cueText}
          </p>
          <p className="shn-reading-pretty mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
            {subCueText}
          </p>
        </div>
        <span className="shn-num inline-flex shrink-0 items-center justify-center rounded-full bg-[hsl(var(--primary)/0.12)] px-3 py-1 text-sm font-semibold text-[hsl(var(--primary))]">
          {countdownSec}s
        </span>
      </div>
    </div>
  )
}

interface SettledPostureCompanionProps {
  kind: TransitionDemoKind
  side: 'left' | 'right'
  language: Language
  className?: string
}

/**
 * Calm, strictly static (zero-motion) photorealistic peak-posture reference card
 * shown gently beside the settled reading card during the 10s holding phase so
 * users can verify posture at a glance without peripheral motion distraction.
 */
export function SettledPostureCompanion({
  kind,
  side,
  language,
  className,
}: SettledPostureCompanionProps) {
  const isZh = language === 'zh'
  const demo = MOTION_DEMOS[kind]
  const mirror = side === 'right'
  const [imgError, setImgError] = useState(false)

  const badgeText = isZh ? '停稳保持姿势' : 'HOLD POSTURE'
  const caption =
    kind === 'neck-rotation'
      ? side === 'left'
        ? isZh
          ? '保持左转 · 双肩下沉不动'
          : 'Hold left turn · Shoulders still'
        : isZh
          ? '保持右转 · 双肩下沉不动'
          : 'Hold right turn · Shoulders still'
      : side === 'left'
        ? isZh
          ? '左耳靠左肩 · 右肩放松下沉'
          : 'Left ear low · Drop right shoulder'
        : isZh
          ? '右耳靠右肩 · 左肩放松下沉'
          : 'Right ear low · Drop left shoulder'

  if (imgError) return null

  return (
    <div
      data-testid={`settled-companion-${kind}`}
      data-side={side}
      className={cn(
        'pointer-events-none flex flex-col overflow-hidden rounded-2xl border border-[hsl(var(--border)/0.8)] bg-[hsl(var(--card)/0.9)] shadow-[var(--shadow-sm)] backdrop-blur-sm',
        className
      )}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ECECE8] dark:bg-[#232524]">
        <img
          src={demo.peakSrc}
          alt={caption}
          decoding="async"
          onError={() => setImgError(true)}
          className={cn(
            'h-full w-full object-cover dark:brightness-[0.9] dark:contrast-[1.04]',
            mirror && '-scale-x-100'
          )}
        />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-black/8 bg-white/84 px-2 py-0.5 text-[10px] font-semibold text-neutral-800 backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/75 dark:text-neutral-100">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))]" />
          <span className="shn-trim-text">{badgeText}</span>
        </span>
      </div>
      <div className="px-3 py-2 text-center text-[11px] font-medium text-[hsl(var(--muted-foreground))]">
        <span className="shn-trim-text">{caption}</span>
      </div>
    </div>
  )
}
