import { CheckCircle2, Wind, XCircle } from 'lucide-react'
import type { BreathPhase } from '@/src/lib/routine-engine'
import { cn } from '@/src/lib/utils'
import type { Language } from '@/src/types/brief'

interface ScapularRetractionDemoPlayerProps {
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
 * Interactive biomechanical posterior-view animation player for Scapular Retraction
 * (Stage 3 and swappable Stage 4).
 *
 * Synchronized frame-by-frame to the exhale-squeeze / inhale-release breathing cycle,
 * illustrating how both shoulder blades glide inward and downward toward the thoracic
 * spine while the head stays upright and shoulders stay dropped away from the ears.
 */
export function ScapularRetractionDemoPlayer({
  breathPhase,
  breathProgress,
  countdownSec,
  repLabel,
  language,
  reducedMotion = false,
}: ScapularRetractionDemoPlayerProps) {
  const isZh = language === 'zh'
  const isExhale = breathPhase === 'exhale'

  // Smooth 0..1 retraction ratio synchronized with the live exhale-hold / inhale-relax cycle:
  // - Exhale hold (5s/6s): glide inward & down during first 28%, then hold cleanly.
  // - Inhale relax (4s): release smoothly back to neutral over first 45%.
  let squeezeRatio: number
  if (reducedMotion) {
    squeezeRatio = isExhale ? 1 : 0
  } else if (isExhale) {
    squeezeRatio = easeInOutCubic(Math.min(1, breathProgress / 0.28))
  } else {
    squeezeRatio = 1 - easeInOutCubic(Math.min(1, breathProgress / 0.45))
  }

  // Symmetrical scapular retraction: glide inward 16 SVG units + downward 6.5 units
  const inwardX = squeezeRatio * 16
  const dropY = squeezeRatio * 6.5
  const squeezed = squeezeRatio > 0.72

  // Subtle shoulder drop contour shift so shoulders visibly sink away from ears (never shrug)
  const shoulderY = 114 + squeezeRatio * 5

  return (
    <div data-testid="scapular-demo-player" className="flex flex-col gap-3 text-left">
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
            {isZh ? '肩胛骨后缩夹紧 · 动作示范动画' : 'Scapular Retraction · Form Animation'}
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
                ? `呼气 · 向后下轻夹保持 ${countdownSec}s`
                : `Exhale · Squeeze back & down ${countdownSec}s`
              : isZh
                ? `吸气 · 轻柔松开肩背 ${countdownSec}s`
                : `Inhale · Soften shoulders ${countdownSec}s`}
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
              ? '肩胛骨后缩夹紧背面示范动画：保持头颈中立与双肩下沉，呼气时将左右肩胛骨向脊柱中线后下方轻夹。'
              : 'Back-view scapular retraction animation: keep head neutral and shoulders low while gliding both shoulder blades inward and downward toward the spine.'
          }
        >
          <defs>
            <linearGradient id="shn-scap-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--card))" stopOpacity="0.88" />
              <stop offset="100%" stopColor="hsl(var(--surface-subtle))" stopOpacity="0.95" />
            </linearGradient>
            <marker
              id="shn-scap-arrow"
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
              id="shn-scap-arrow-red"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="hsl(var(--destructive))" />
            </marker>
          </defs>

          <rect x="0" y="0" width="560" height="252" fill="url(#shn-scap-bg)" />

          {/* Subtle divider between main back-view animation & form comparison */}
          <line
            x1="364"
            y1="16"
            x2="364"
            y2="226"
            stroke="hsl(var(--border))"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* LEFT PANEL: Posterior upper-back biomechanical animation (center x = 182) */}
          <text x="20" y="26" fill="hsl(var(--muted-foreground))" fontSize="11" fontWeight="600">
            {isZh ? '背面实时示范 · 跟随呼吸节奏' : 'BACK VIEW · LIVE BREATH SYNC'}
          </text>

          {/* Fixed Upright Head & Neck (Posterior View — strictly still) */}
          <ellipse
            cx="182"
            cy="60"
            rx="21"
            ry="24"
            fill="hsl(var(--card))"
            stroke="hsl(var(--muted-foreground) / 0.5)"
            strokeWidth="1.8"
          />
          <path
            d="M 169 81 L 168 103 L 196 103 L 195 81"
            fill="hsl(var(--card))"
            stroke="hsl(var(--muted-foreground) / 0.45)"
            strokeWidth="1.6"
          />
          <text x="212" y="61" fill="hsl(var(--muted-foreground))" fontSize="10">
            {isZh ? '头颈中立不动' : 'Head neutral'}
          </text>

          {/* Upper Back, Shoulders & Arms Silhouette (shoulders drop softly on exhale) */}
          <path
            d={`M 168 102 C 146 103, 118 ${shoulderY - 2}, 96 ${shoulderY + 8} C 84 ${shoulderY + 15}, 80 144, 82 224 L 112 224 L 115 162 L 122 224 L 242 224 L 249 162 L 252 224 L 282 224 C 284 144, 280 ${shoulderY + 15}, 268 ${shoulderY + 8} C 246 ${shoulderY - 2}, 218 103, 196 102 Z`}
            fill="hsl(var(--muted) / 0.52)"
            stroke="hsl(var(--muted-foreground) / 0.45)"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Thoracic Spine Center Axis */}
          <line
            x1="182"
            y1="104"
            x2="182"
            y2="220"
            stroke={squeezed ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.35)'}
            strokeWidth={squeezed ? '2' : '1.4'}
            strokeDasharray="4 4"
          />

          {/* Central "Pencil" Target Cue between Shoulder Blades */}
          <rect
            x="179"
            y="136"
            width="6"
            height="56"
            rx="3"
            fill="hsl(var(--primary))"
            opacity={0.18 + squeezeRatio * 0.72}
          />

          {/* Ghost Resting Scapulae Outlines (Neutral Position) */}
          <g opacity={0.28 + squeezeRatio * 0.24}>
            <path
              d="M 118 131 L 154 128 L 146 190 Z"
              fill="none"
              stroke="hsl(var(--muted-foreground))"
              strokeWidth="1.3"
              strokeDasharray="3 3"
              strokeLinejoin="round"
            />
            <path
              d="M 246 131 L 210 128 L 218 190 Z"
              fill="none"
              stroke="hsl(var(--muted-foreground))"
              strokeWidth="1.3"
              strokeDasharray="3 3"
              strokeLinejoin="round"
            />
          </g>

          {/* Animated Left Scapula (glides inward +x and downward +y) */}
          <g transform={`translate(${inwardX.toFixed(2)}, ${dropY.toFixed(2)})`}>
            <path
              d="M 118 131 L 154 128 L 146 190 Z"
              fill={squeezed ? 'hsl(var(--primary) / 0.22)' : 'hsl(var(--card))'}
              stroke="hsl(var(--primary))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Scapular spine ridge detail */}
            <line
              x1="122"
              y1="143"
              x2="151"
              y2="147"
              stroke="hsl(var(--primary) / 0.55)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>

          {/* Animated Right Scapula (glides inward -x and downward +y) */}
          <g transform={`translate(${(-inwardX).toFixed(2)}, ${dropY.toFixed(2)})`}>
            <path
              d="M 246 131 L 210 128 L 218 190 Z"
              fill={squeezed ? 'hsl(var(--primary) / 0.22)' : 'hsl(var(--card))'}
              stroke="hsl(var(--primary))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Scapular spine ridge detail */}
            <line
              x1="242"
              y1="143"
              x2="213"
              y2="147"
              stroke="hsl(var(--primary) / 0.55)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>

          {/* Downward Shoulder-Drop Cues (Never Shrug) */}
          <g opacity={isExhale ? 0.9 : 0.35}>
            <line
              x1="108"
              y1="88"
              x2="108"
              y2="105"
              stroke="hsl(var(--primary))"
              strokeWidth="1.8"
              strokeLinecap="round"
              markerEnd="url(#shn-scap-arrow)"
            />
            <line
              x1="256"
              y1="88"
              x2="256"
              y2="105"
              stroke="hsl(var(--primary))"
              strokeWidth="1.8"
              strokeLinecap="round"
              markerEnd="url(#shn-scap-arrow)"
            />
            <text x="64" y="83" fill="hsl(var(--primary))" fontSize="10" fontWeight="600">
              {isZh ? '双肩下沉' : 'Drop shoulders'}
            </text>
          </g>

          {/* Symmetrical Inward + Downward Retraction Arrows */}
          <g opacity={isExhale ? 1 : 0.35}>
            <line
              x1="88"
              y1="154"
              x2={132 + inwardX * 0.55}
              y2={164 + dropY * 0.4}
              stroke="hsl(var(--primary))"
              strokeWidth="2.4"
              strokeLinecap="round"
              markerEnd="url(#shn-scap-arrow)"
            />
            <line
              x1="276"
              y1="154"
              x2={232 - inwardX * 0.55}
              y2={164 + dropY * 0.4}
              stroke="hsl(var(--primary))"
              strokeWidth="2.4"
              strokeLinecap="round"
              markerEnd="url(#shn-scap-arrow)"
            />
          </g>

          {/* Bottom Centered Biomechanical Cue */}
          <text
            x="182"
            y="238"
            textAnchor="middle"
            fill={squeezed ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'}
            fontSize="10.5"
            fontWeight="600"
          >
            {isZh
              ? '向脊柱中线后下方轻夹 · 像轻轻夹住一支笔'
              : 'Glide blades back & down · gently pinch an imaginary pencil'}
          </text>

          {/* RIGHT PANEL: Instant Correct vs. Mistake Form Reference */}
          <text x="382" y="26" fill="hsl(var(--muted-foreground))" fontSize="11" fontWeight="600">
            {isZh ? '动作正误对照' : 'FORM CHECK'}
          </text>

          {/* Mini Box 1: Correct Back & Down */}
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
            {isZh ? '✓ 正确：向后下沉轻夹' : '✓ Right: Back & Down'}
          </text>
          {/* Mini twin blades pulling inward */}
          <path
            d="M 399 74 L 411 73 L 408 96 Z"
            fill="hsl(var(--primary) / 0.2)"
            stroke="hsl(var(--primary))"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M 439 74 L 427 73 L 430 96 Z"
            fill="hsl(var(--primary) / 0.2)"
            stroke="hsl(var(--primary))"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <line
            x1="391"
            y1="84"
            x2="404"
            y2="87"
            stroke="hsl(var(--primary))"
            strokeWidth="1.6"
            markerEnd="url(#shn-scap-arrow)"
          />
          <line
            x1="447"
            y1="84"
            x2="434"
            y2="87"
            stroke="hsl(var(--primary))"
            strokeWidth="1.6"
            markerEnd="url(#shn-scap-arrow)"
          />
          <text x="454" y="82" fill="hsl(var(--foreground))" fontSize="10">
            {isZh ? '胸口自然展开' : 'Open chest'}
          </text>
          <text x="454" y="97" fill="hsl(var(--muted-foreground))" fontSize="9.5">
            {isZh ? '双肩远离耳朵' : 'Shoulders low'}
          </text>

          {/* Mini Box 2: Common Mistake (Shrugging Up) */}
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
            {isZh ? '✗ 误区：耸肩或探头' : '✗ Avoid: Shrugging'}
          </text>
          {/* Mini shrugged shoulders icon */}
          <circle
            cx="419"
            cy="176"
            r="8"
            fill="hsl(var(--card))"
            stroke="hsl(var(--destructive) / 0.7)"
            strokeWidth="1.5"
          />
          <path
            d="M 398 194 Q 406 178 413 184 M 440 194 Q 432 178 425 184"
            fill="none"
            stroke="hsl(var(--destructive) / 0.75)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="399"
            y1="186"
            x2="399"
            y2="171"
            stroke="hsl(var(--destructive))"
            strokeWidth="1.5"
            markerEnd="url(#shn-scap-arrow-red)"
          />
          <line
            x1="439"
            y1="186"
            x2="439"
            y2="171"
            stroke="hsl(var(--destructive))"
            strokeWidth="1.5"
            markerEnd="url(#shn-scap-arrow-red)"
          />
          <text x="454" y="179" fill="hsl(var(--foreground))" fontSize="10">
            {isZh ? '不要耸肩借力' : 'No shrugging'}
          </text>
          <text x="454" y="194" fill="hsl(var(--muted-foreground))" fontSize="9.5">
            {isZh ? '别往前探下巴' : 'Don’t poke chin'}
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
              ? '呼气时双肩向后下方沉降，让左右肩胛骨轻柔向脊柱中线靠拢。'
              : 'On exhale, drop shoulders back and down, drawing both shoulder blades toward your spine.'}
          </span>
        </div>
        <div className="flex items-start gap-2 rounded-lg bg-[hsl(var(--surface-subtle)/0.75)] px-3 py-2 text-[hsl(var(--muted-foreground))]">
          <XCircle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[hsl(var(--destructive)/0.8)]"
            aria-hidden="true"
          />
          <span className="shn-reading-pretty leading-relaxed">
            {isZh
              ? '头部保持平视中立，切勿向上耸肩、过度挺腰或憋气发力。'
              : 'Keep your head level and centered—avoid shrugging up, arching your lower back, or holding breath.'}
          </span>
        </div>
      </div>
    </div>
  )
}
