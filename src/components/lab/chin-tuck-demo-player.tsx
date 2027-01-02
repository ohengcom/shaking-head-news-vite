import { useId } from 'react'
import { CheckCircle2, Wind, XCircle } from 'lucide-react'
import { MotionDemoPlayer } from '@/src/components/lab/motion-demo-player'
import { MOTION_DEMOS, computeMotionRatio } from '@/src/lib/motion-demos'
import type { BreathPhase } from '@/src/lib/routine-engine'
import { cn } from '@/src/lib/utils'
import type { Language } from '@/src/types/brief'

interface ChinTuckDemoPlayerProps {
  breathPhase: BreathPhase
  breathProgress: number
  countdownSec: number
  repLabel: string
  language: Language
  reducedMotion?: boolean
}

/**
 * Photorealistic side-profile demonstration player for Stage 2 (Chin Tuck),
 * paired with a translucent biomechanical HUD overlay calibrated to the studio
 * frames and side-by-side correct vs. mistake reference cards.
 */
export function ChinTuckDemoPlayer({
  breathPhase,
  breathProgress,
  countdownSec,
  repLabel,
  language,
  reducedMotion = false,
}: ChinTuckDemoPlayerProps) {
  const isZh = language === 'zh'
  const isExhale = breathPhase === 'exhale'
  const demo = MOTION_DEMOS['chin-tuck']
  const arrowId = `shn-ct-arrow-${useId().replace(/:/g, '')}`

  const tuckRatio = computeMotionRatio(breathPhase, breathProgress, reducedMotion)
  const aligned = tuckRatio > 0.72

  // Calibrated pixel anchors in 480x270 studio coordinate space
  const plumbX = Math.round(demo.anchors.axisX * demo.frameWidth) // 284
  const eyeY = Math.round(demo.anchors.referenceY * demo.frameHeight) // 65
  const arrowEndX = Math.round(134 + tuckRatio * 24)

  const hudOverlay = (
    <svg viewBox="0 0 480 270" className="block h-full w-full" aria-hidden="true" focusable="false">
      <defs>
        <marker
          id={arrowId}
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

      {/* Vertical Ear-over-Shoulder Alignment Axis */}
      <line
        x1={plumbX}
        y1="14"
        x2={plumbX}
        y2="256"
        stroke={aligned ? '#1B6B50' : 'rgba(27, 107, 80, 0.48)'}
        strokeWidth={aligned ? '2' : '1.4'}
        strokeDasharray="4 4"
      />
      {/* Shoulder Acromion Anchor Dot */}
      <circle
        cx={plumbX}
        cy="196"
        r="4.5"
        fill="rgba(255,255,255,0.84)"
        stroke="#1B6B50"
        strokeWidth="1.8"
      />
      <g transform={`translate(${plumbX + 10}, 20)`}>
        <rect
          x="0"
          y="0"
          width={isZh ? '86' : '104'}
          height="20"
          rx="10"
          fill="rgba(255,255,255,0.88)"
          stroke={aligned ? 'rgba(27, 107, 80, 0.55)' : 'rgba(15, 23, 42, 0.1)'}
          strokeWidth="1"
        />
        <text
          x={isZh ? '43' : '52'}
          y="13.5"
          textAnchor="middle"
          fill={aligned ? '#1B6B50' : '#334155'}
          fontSize="10.5"
          fontWeight="600"
        >
          {isZh ? '耳肩垂直对齐' : 'Ear–Shoulder Axis'}
        </text>
      </g>

      {/* Horizontal Eye-Level Rail (kept strictly in left negative space, zero overlap with face) */}
      <line
        x1="16"
        y1={eyeY}
        x2="190"
        y2={eyeY}
        stroke="rgba(46, 86, 138, 0.72)"
        strokeWidth="1.5"
        strokeDasharray="3 4"
      />
      <g transform={`translate(16, ${eyeY - 24})`}>
        <rect
          x="0"
          y="0"
          width={isZh ? '74' : '68'}
          height="19"
          rx="9.5"
          fill="rgba(255,255,255,0.88)"
          stroke="rgba(15, 23, 42, 0.08)"
          strokeWidth="1"
        />
        <text
          x={isZh ? '37' : '34'}
          y="12.8"
          textAnchor="middle"
          fill="#2E568A"
          fontSize="10"
          fontWeight="600"
        >
          {isZh ? '视线平视' : 'Eyes level'}
        </text>
      </g>

      {/* Horizontal Retraction Glide Arrow at Chin Level */}
      <g opacity={isExhale ? 0.96 : 0.45}>
        <line
          x1="72"
          y1="120"
          x2={arrowEndX}
          y2="120"
          stroke="#1B6B50"
          strokeWidth="2.6"
          strokeLinecap="round"
          markerEnd={`url(#${arrowId})`}
        />
        <g transform="translate(22, 131)">
          <rect
            x="0"
            y="0"
            width={isZh ? '106' : '110'}
            height="20"
            rx="10"
            fill="rgba(255,255,255,0.9)"
            stroke="rgba(27, 107, 80, 0.38)"
            strokeWidth="1"
          />
          <text
            x={isZh ? '53' : '55'}
            y="13.5"
            textAnchor="middle"
            fill="#1B6B50"
            fontSize="10.5"
            fontWeight="600"
          >
            {isZh ? '水平轻收 1–2 cm' : 'Glide back 1–2 cm'}
          </text>
        </g>
      </g>

      {/* Stationary Shoulders Cue */}
      <g transform={`translate(${plumbX + 10}, 186)`}>
        <rect
          x="0"
          y="0"
          width={isZh ? '76' : '84'}
          height="19"
          rx="9.5"
          fill="rgba(255,255,255,0.88)"
          stroke="rgba(15, 23, 42, 0.08)"
          strokeWidth="1"
        />
        <text
          x={isZh ? '38' : '42'}
          y="12.8"
          textAnchor="middle"
          fill="#334155"
          fontSize="10"
          fontWeight="600"
        >
          {isZh ? '双肩下沉' : 'Shoulders still'}
        </text>
      </g>
    </svg>
  )

  const fallbackVisual = (
    <svg
      viewBox="0 0 480 270"
      className="block h-full w-full bg-[hsl(var(--surface-subtle))]"
      role="img"
      aria-label={isZh ? '下巴水平后缩示意图' : 'Chin tuck horizontal glide diagram'}
    >
      <line
        x1={plumbX}
        y1="20"
        x2={plumbX}
        y2="250"
        stroke="hsl(var(--primary) / 0.5)"
        strokeWidth="1.6"
        strokeDasharray="4 4"
      />
      <circle
        cx={Math.round(234 + tuckRatio * 24)}
        cy="110"
        r="34"
        fill="hsl(var(--card))"
        stroke="hsl(var(--primary))"
        strokeWidth="2.4"
      />
      <path
        d="M 218 242 C 228 196, 250 182, 284 182 C 316 182, 336 198, 346 242"
        fill="hsl(var(--muted))"
        stroke="hsl(var(--muted-foreground) / 0.45)"
        strokeWidth="2"
      />
    </svg>
  )

  return (
    <div data-testid="chin-tuck-demo-player" className="flex flex-col gap-2.5 text-left">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[hsl(var(--border)/0.65)] pb-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'h-2 w-2 rounded-full',
              isExhale ? 'bg-[hsl(var(--primary))]' : 'bg-[hsl(var(--muted-foreground)/0.55)]'
            )}
          />
          <span className="shn-trim-text font-semibold text-[hsl(var(--foreground))]">
            {isZh ? '下巴水平后缩 · 真人跟练示范' : 'Chin Tuck · Studio Form Guide'}
          </span>
          <span className="shn-num shn-trim-text rounded-md bg-[hsl(var(--surface-subtle))] px-1.5 py-0.5 text-[0.72rem] font-medium text-[hsl(var(--muted-foreground))]">
            {repLabel}
          </span>
        </div>

        <span
          className={cn(
            'shn-num inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
            isExhale
              ? 'bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))]'
              : 'bg-[hsl(var(--surface-subtle))] text-[hsl(var(--muted-foreground))]'
          )}
        >
          <Wind className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="shn-trim-text">
            {isExhale
              ? isZh
                ? `呼气 · 水平后收保持 ${countdownSec}s`
                : `Exhale · Glide back ${countdownSec}s`
              : isZh
                ? `吸气 · 轻柔回位 ${countdownSec}s`
                : `Inhale · Soften neutral ${countdownSec}s`}
          </span>
        </span>
      </div>

      {/* Photorealistic Breath-Synced Canvas Viewport + Form Comparison */}
      <MotionDemoPlayer
        demo={demo}
        breathPhase={breathPhase}
        breathProgress={breathProgress}
        reducedMotion={reducedMotion}
        ariaLabel={
          isZh
            ? '下巴水平后缩真人侧面跟练示范：保持视线水平，呼气时将下巴沿水平方向轻收，使耳垂与肩峰垂直对齐，切勿低头。'
            : 'Photorealistic side-profile chin tuck demonstration: keep eyes strictly level while gliding the chin horizontally back so the ear aligns above the shoulder without nodding down.'
        }
        viewBadge={isZh ? '侧面示范 · 呼吸同步' : 'SIDE VIEW · BREATH SYNC'}
        formCheckHeading={isZh ? '动作正误对照' : 'Form Check'}
        hudOverlay={hudOverlay}
        fallbackVisual={fallbackVisual}
        rightCheck={{
          badgeText: isZh ? '正确' : 'Right',
          title: isZh ? '水平轻收如推抽屉' : 'Level Horizontal Glide',
          cue: isZh ? '视线保持平视' : 'Eyes stay level',
          subCue: isZh ? '耳垂对齐肩峰' : 'Ear stacks over shoulder',
          alt: isZh
            ? '正确示范：眼睛平视前方，下巴水平后收'
            : 'Correct form: eyes level with chin retracted horizontally',
        }}
        avoidCheck={{
          badgeText: isZh ? '误区' : 'Avoid',
          title: isZh ? '低头看胸或弯颈' : 'Nodding Chin Down',
          cue: isZh ? '不要低头垂目' : 'Don’t drop chin',
          subCue: isZh ? '也不仰头耸肩' : 'No tilt up or shrug',
          alt: isZh
            ? '错误示范：低头看向胸口弯曲颈椎'
            : 'Common mistake: nodding chin down toward chest',
        }}
      />

      {/* Crisp Coaching Footnotes */}
      <div className="grid gap-2 text-xs sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-lg bg-[hsl(var(--primary)/0.06)] px-3 py-2 text-[hsl(var(--foreground)/0.9)]">
          <CheckCircle2
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[hsl(var(--primary))]"
            aria-hidden="true"
          />
          <span className="shn-reading-pretty leading-relaxed">
            {isZh
              ? '呼气时把下巴水平向后轻收 1–2 cm，让耳垂靠近肩峰垂直线。'
              : 'On exhale, glide your chin straight back 1–2 cm so your ear stacks over your shoulder.'}
          </span>
        </div>
        <div className="flex items-start gap-2 rounded-lg bg-[hsl(var(--surface-subtle)/0.75)] px-3 py-2 text-[hsl(var(--muted-foreground))]">
          <XCircle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[hsl(var(--destructive)/0.8)]"
            aria-hidden="true"
          />
          <span className="shn-reading-pretty leading-relaxed">
            {isZh
              ? '不要低头看胸口、不要仰头，保持轻柔无痛且绝不憋气。'
              : 'Never nod down, tilt up, or hold your breath—stay gentle and pain-free.'}
          </span>
        </div>
      </div>
    </div>
  )
}
