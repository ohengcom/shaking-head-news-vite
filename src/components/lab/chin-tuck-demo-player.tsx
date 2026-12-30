import { CheckCircle2, Wind, XCircle } from 'lucide-react'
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

function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

/**
 * Interactive biomechanical side-profile animation player for Stage 2 (Chin Tuck).
 *
 * Synchronized frame-by-frame to the live exhale-hold / inhale-relax timeline so
 * users can mirror the exact horizontal retraction path (ear aligning over shoulder
 * while eyes stay strictly level, never nodding down).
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

  // Compute smooth 0..1 retraction ratio synchronized with the live breathing cycle:
  // - Exhale hold (5s): smoothly glide back during first 28% (~1.4s), hold aligned cleanly.
  // - Inhale relax (4s): smoothly glide forward back to neutral over first 45% (~1.8s).
  let tuckRatio: number
  if (reducedMotion) {
    tuckRatio = isExhale ? 1 : 0
  } else if (isExhale) {
    tuckRatio = easeInOutCubic(Math.min(1, breathProgress / 0.28))
  } else {
    tuckRatio = 1 - easeInOutCubic(Math.min(1, breathProgress / 0.45))
  }

  // Head faces LEFT (x=140 is nose tip, x=232 is ear-over-shoulder target axis).
  // Retracting horizontally moves head +22 SVG units rightward (+x) onto the plumb line,
  // with a subtle -2.5px occipital lengthening lift and ZERO pitch rotation (eyes strictly level).
  const glideX = tuckRatio * 22
  const liftY = -tuckRatio * 2.5
  const aligned = tuckRatio > 0.72

  // Cervical spine control point straightens cleanly from slight forward curve toward vertical axis
  const spineTopX = 211 + glideX
  const spineTopY = 128 + liftY
  const spineMidX = 221 + glideX * 0.55

  return (
    <div data-testid="chin-tuck-demo-player" className="flex flex-col gap-3 text-left">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[hsl(var(--border)/0.65)] pb-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'h-2 w-2 rounded-full',
              isExhale ? 'bg-[hsl(var(--primary))]' : 'bg-[hsl(var(--muted-foreground)/0.55)]'
            )}
          />
          <span className="shn-trim-text font-semibold text-[hsl(var(--foreground))]">
            {isZh ? '下巴水平后缩 · 动作示范动画' : 'Chin Tuck · Form Animation'}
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

      {/* Animated Demonstration Viewport */}
      <div className="relative overflow-hidden rounded-xl border border-[hsl(var(--border)/0.85)] bg-[hsl(var(--surface-subtle)/0.55)]">
        <svg
          viewBox="0 0 560 252"
          className="block h-auto w-full"
          role="img"
          aria-label={
            isZh
              ? '下巴水平后缩侧面示范动画：保持眼睛平视，下巴沿水平方向向后轻收，使耳垂与肩峰垂直对齐，避免低头。'
              : 'Side-profile chin tuck animation: keep eyes strictly level while gliding the chin horizontally back so the ear aligns above the shoulder without nodding down.'
          }
        >
          <defs>
            <linearGradient id="shn-demo-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--card))" stopOpacity="0.88" />
              <stop offset="100%" stopColor="hsl(var(--surface-subtle))" stopOpacity="0.95" />
            </linearGradient>
            <marker
              id="shn-arrow-emerald"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="hsl(var(--primary))" />
            </marker>
            <marker
              id="shn-arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="hsl(var(--muted-foreground))" />
            </marker>
          </defs>

          <rect x="0" y="0" width="560" height="252" fill="url(#shn-demo-bg)" />

          {/* Subtle divider between main side animation & form comparison */}
          <line
            x1="364"
            y1="16"
            x2="364"
            y2="226"
            stroke="hsl(var(--border))"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* LEFT PANEL: Main synchronized side-profile biomechanical animation */}
          <text x="20" y="26" fill="hsl(var(--muted-foreground))" fontSize="11" fontWeight="600">
            {isZh ? '侧面实时示范 · 跟随呼吸节奏' : 'SIDE VIEW · LIVE BREATH SYNC'}
          </text>

          {/* Vertical Ear-over-Shoulder Target Plumb Line */}
          <line
            x1="232"
            y1="36"
            x2="232"
            y2="224"
            stroke={aligned ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.36)'}
            strokeWidth={aligned ? '1.8' : '1.25'}
            strokeDasharray="4 4"
          />
          <text
            x="240"
            y="48"
            fill={aligned ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'}
            fontSize="10.5"
            fontWeight={aligned ? '600' : '500'}
          >
            {isZh ? '耳肩垂直对齐线' : 'Ear–Shoulder Axis'}
          </text>

          {/* Horizontal Eye-Level Rail (proves eyes never tilt down) */}
          <line
            x1="26"
            y1={96 + liftY}
            x2="288"
            y2={96 + liftY}
            stroke="hsl(var(--secondary) / 0.42)"
            strokeWidth="1.2"
            strokeDasharray="3 4"
          />
          <text x="26" y={89 + liftY} fill="hsl(var(--secondary))" fontSize="10.5" fontWeight="500">
            {isZh ? '视线保持水平' : 'Eyes level'}
          </text>

          {/* Fixed Relaxed Shoulders & Upper Torso Silhouette */}
          <path
            d="M 166 232 C 174 198, 198 184, 232 182 C 266 184, 290 199, 298 232"
            fill="hsl(var(--muted) / 0.65)"
            stroke="hsl(var(--muted-foreground) / 0.45)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Shoulder Acromion Anchor Dot */}
          <circle
            cx="232"
            cy="196"
            r="4"
            fill="hsl(var(--primary) / 0.22)"
            stroke="hsl(var(--primary))"
            strokeWidth="1.6"
          />
          <text x="242" y="200" fill="hsl(var(--muted-foreground))" fontSize="10">
            {isZh ? '双肩下沉不动' : 'Shoulders still'}
          </text>

          {/* Faint Ghost Outline at Forward-Head Start Position (dx=0) */}
          <g opacity={0.28 + tuckRatio * 0.2}>
            <path
              d="M 185 138 C 168 138, 160 128, 162 117 L 154 111 L 160 100 C 159 74, 178 55, 204 56 C 228 57, 244 76, 242 103 C 240 122, 228 135, 214 140"
              fill="none"
              stroke="hsl(var(--muted-foreground))"
              strokeWidth="1.4"
              strokeDasharray="3 3"
            />
          </g>

          {/* Cervical Spine Curve (smoothly elongating into alignment) */}
          <path
            d={`M 232 192 Q ${spineMidX} 160 ${spineTopX} ${spineTopY}`}
            fill="none"
            stroke={aligned ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.6)'}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d={`M 232 192 Q ${spineMidX} 160 ${spineTopX} ${spineTopY}`}
            fill="none"
            stroke="hsl(var(--card))"
            strokeWidth="1.6"
            strokeDasharray="2 7"
            strokeLinecap="round"
          />

          {/* Smoothly Gliding Side-Profile Head (strictly horizontal glide, ZERO downward tilt) */}
          <g transform={`translate(${glideX.toFixed(2)}, ${liftY.toFixed(2)})`}>
            {/* Neck front/back contour */}
            <path
              d="M 189 136 L 194 176 L 226 176 L 222 134"
              fill="hsl(var(--card))"
              stroke="hsl(var(--primary) / 0.35)"
              strokeWidth="1.5"
            />

            {/* Head Side-Profile Silhouette facing left */}
            <path
              d="M 186 138 C 169 138, 161 129, 162 118 L 153 111 L 160 100 C 159 74, 178 55, 204 56 C 228 57, 244 76, 242 103 C 240 122, 227 135, 212 139 Z"
              fill="hsl(var(--card))"
              stroke="hsl(var(--primary))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Eye (gazing straight horizontally left) */}
            <circle cx="171" cy="96" r="2.6" fill="hsl(var(--foreground))" />
            <line
              x1="158"
              y1="96"
              x2="132"
              y2="96"
              stroke="hsl(var(--secondary))"
              strokeWidth="1.5"
              markerEnd="url(#shn-arrow-muted)"
              opacity="0.7"
            />

            {/* Ear canal marker — lands directly on x=232 plumb line when glideX=22 */}
            <circle
              cx="210"
              cy="106"
              r="5.5"
              fill={aligned ? 'hsl(var(--primary) / 0.22)' : 'hsl(var(--surface-subtle))'}
              stroke="hsl(var(--primary))"
              strokeWidth="1.8"
            />
            <circle cx="210" cy="106" r="2" fill="hsl(var(--primary))" />

            {/* Subtle Chin Point Highlight */}
            <circle
              cx="168"
              cy="133"
              r="3"
              fill="hsl(var(--primary))"
              opacity={0.4 + tuckRatio * 0.6}
            />
          </g>

          {/* Horizontal Retraction Arrow at Chin Level */}
          <g opacity={isExhale ? 1 : 0.35}>
            <line
              x1="102"
              y1="133"
              x2={148 + glideX * 0.65}
              y2="133"
              stroke="hsl(var(--primary))"
              strokeWidth="2.4"
              strokeLinecap="round"
              markerEnd="url(#shn-arrow-emerald)"
            />
            <text x="76" y="153" fill="hsl(var(--primary))" fontSize="11" fontWeight="600">
              {isZh ? '水平轻收 1–2 cm' : 'Glide back 1–2 cm'}
            </text>
          </g>

          {/* Subtle Crown / Occiput Lengthening Cue */}
          <g opacity={aligned ? 0.95 : 0.25}>
            <line
              x1={212 + glideX}
              y1="50"
              x2={212 + glideX}
              y2="34"
              stroke="hsl(var(--primary))"
              strokeWidth="1.8"
              strokeLinecap="round"
              markerEnd="url(#shn-arrow-emerald)"
            />
            <text x={222 + glideX} y="33" fill="hsl(var(--primary))" fontSize="10" fontWeight="600">
              {isZh ? '后颈向上轻拉长' : 'Lengthen crown'}
            </text>
          </g>

          {/* RIGHT PANEL: Instant Correct vs. Mistake Form Reference */}
          <text x="382" y="26" fill="hsl(var(--muted-foreground))" fontSize="11" fontWeight="600">
            {isZh ? '动作正误对照' : 'FORM CHECK'}
          </text>

          {/* Mini Box 1: Correct Horizontal Glide */}
          <rect
            x="380"
            y="38"
            width="162"
            height="84"
            rx="10"
            fill="hsl(var(--primary) / 0.06)"
            stroke="hsl(var(--primary) / 0.35)"
            strokeWidth="1.2"
          />
          <text x="392" y="56" fill="hsl(var(--primary))" fontSize="11" fontWeight="600">
            {isZh ? '✓ 正确：水平后收' : '✓ Right: Level Glide'}
          </text>
          <circle
            cx="430"
            cy="84"
            r="11"
            fill="hsl(var(--card))"
            stroke="hsl(var(--primary))"
            strokeWidth="1.6"
          />
          <line
            x1="396"
            y1="84"
            x2="414"
            y2="84"
            stroke="hsl(var(--primary))"
            strokeWidth="1.8"
            markerEnd="url(#shn-arrow-emerald)"
          />
          <line
            x1="406"
            y1="78"
            x2="454"
            y2="78"
            stroke="hsl(var(--secondary) / 0.5)"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <text x="452" y="83" fill="hsl(var(--foreground))" fontSize="10">
            {isZh ? '像推抽屉' : 'Like a drawer'}
          </text>
          <text x="452" y="98" fill="hsl(var(--muted-foreground))" fontSize="9.5">
            {isZh ? '眼睛平视前方' : 'Eyes stay level'}
          </text>

          {/* Mini Box 2: Common Mistake (Nodding Down) */}
          <rect
            x="380"
            y="134"
            width="162"
            height="84"
            rx="10"
            fill="hsl(var(--destructive) / 0.045)"
            stroke="hsl(var(--destructive) / 0.28)"
            strokeWidth="1.2"
          />
          <text x="392" y="152" fill="hsl(var(--destructive))" fontSize="11" fontWeight="600">
            {isZh ? '✗ 误区：低头看胸' : '✗ Avoid: Nodding Down'}
          </text>
          <g transform="translate(430, 182) rotate(-26)">
            <circle
              cx="0"
              cy="0"
              r="11"
              fill="hsl(var(--card))"
              stroke="hsl(var(--destructive) / 0.7)"
              strokeWidth="1.6"
            />
            <line
              x1="-11"
              y1="-2"
              x2="-22"
              y2="-2"
              stroke="hsl(var(--destructive) / 0.7)"
              strokeWidth="1.4"
            />
          </g>
          <text x="452" y="179" fill="hsl(var(--foreground))" fontSize="10">
            {isZh ? '不要低头弯颈' : 'Don’t drop chin'}
          </text>
          <text x="452" y="194" fill="hsl(var(--muted-foreground))" fontSize="9.5">
            {isZh ? '也不仰头或耸肩' : 'No tilt up / shrug'}
          </text>

          {/* Bottom Video-Style Synchronized Timeline Bar */}
          <rect x="0" y="246" width="560" height="6" fill="hsl(var(--border) / 0.55)" />
          <rect
            x="0"
            y="246"
            width={Math.round(Math.min(1, Math.max(0, breathProgress)) * 560)}
            height="6"
            fill={isExhale ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground) / 0.55)'}
          />
        </svg>
      </div>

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
