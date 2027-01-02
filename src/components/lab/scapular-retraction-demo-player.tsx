import { useId } from 'react'
import { CheckCircle2, Wind, XCircle } from 'lucide-react'
import { MotionDemoPlayer } from '@/src/components/lab/motion-demo-player'
import { MOTION_DEMOS, computeMotionRatio } from '@/src/lib/motion-demos'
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

/**
 * Photorealistic posterior-view demonstration player for Scapular Retraction
 * (Stage 3 and swappable Stage 4), paired with a calibrated translucent
 * biomechanical HUD overlay and side-by-side correct vs. mistake references.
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
  const demo = MOTION_DEMOS.scapular
  const arrowId = `shn-sc-arrow-${useId().replace(/:/g, '')}`

  const squeezeRatio = computeMotionRatio(breathPhase, breathProgress, reducedMotion)
  const squeezed = squeezeRatio > 0.72

  // Calibrated pixel anchors in 480x270 studio coordinate space
  const spineX = Math.round(demo.anchors.axisX * demo.frameWidth) // 240
  const leftTipX = Math.round(190 + squeezeRatio * 20)
  const rightTipX = Math.round(290 - squeezeRatio * 20)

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

      {/* Thoracic Spine Center Axis */}
      <line
        x1={spineX}
        y1="130"
        x2={spineX}
        y2="258"
        stroke={squeezed ? '#1B6B50' : 'rgba(27, 107, 80, 0.48)'}
        strokeWidth={squeezed ? '2' : '1.4'}
        strokeDasharray="4 4"
      />

      {/* Subtle Central "Pencil" Target Bar between Shoulder Blades */}
      <rect
        x={spineX - 3}
        y="162"
        width="6"
        height="54"
        rx="3"
        fill="#1B6B50"
        opacity={0.18 + squeezeRatio * 0.62}
      />

      {/* Symmetrical Downward Shoulder-Drop Cues (Anti-Shrug) in clean backdrop above shoulders */}
      <g opacity={isExhale ? 0.94 : 0.45}>
        <line
          x1="158"
          y1="82"
          x2="158"
          y2="112"
          stroke="#1B6B50"
          strokeWidth="2.1"
          strokeLinecap="round"
          markerEnd={`url(#${arrowId})`}
        />
        <line
          x1="322"
          y1="82"
          x2="322"
          y2="112"
          stroke="#1B6B50"
          strokeWidth="2.1"
          strokeLinecap="round"
          markerEnd={`url(#${arrowId})`}
        />
        <g transform="translate(18, 86)">
          <rect
            x="0"
            y="0"
            width={isZh ? '88' : '96'}
            height="20"
            rx="10"
            fill="rgba(255,255,255,0.88)"
            stroke="rgba(27, 107, 80, 0.38)"
            strokeWidth="1"
          />
          <text
            x={isZh ? '44' : '48'}
            y="13.5"
            textAnchor="middle"
            fill="#1B6B50"
            fontSize="10.5"
            fontWeight="600"
          >
            {isZh ? '双肩远离耳朵' : 'Drop shoulders'}
          </text>
        </g>
      </g>

      {/* Symmetrical Inward + Slightly Downward Retraction Vectors */}
      <g opacity={isExhale ? 0.96 : 0.45}>
        <line
          x1="142"
          y1="176"
          x2={leftTipX}
          y2={182 + Math.round(squeezeRatio * 5)}
          stroke="#1B6B50"
          strokeWidth="2.6"
          strokeLinecap="round"
          markerEnd={`url(#${arrowId})`}
        />
        <line
          x1="338"
          y1="176"
          x2={rightTipX}
          y2={182 + Math.round(squeezeRatio * 5)}
          stroke="#1B6B50"
          strokeWidth="2.6"
          strokeLinecap="round"
          markerEnd={`url(#${arrowId})`}
        />
      </g>

      {/* Head Neutral Cue (clean right negative space) */}
      <g transform="translate(338, 36)">
        <rect
          x="0"
          y="0"
          width={isZh ? '88' : '84'}
          height="19"
          rx="9.5"
          fill="rgba(255,255,255,0.88)"
          stroke="rgba(15, 23, 42, 0.08)"
          strokeWidth="1"
        />
        <text
          x={isZh ? '44' : '42'}
          y="12.8"
          textAnchor="middle"
          fill="#334155"
          fontSize="10"
          fontWeight="600"
        >
          {isZh ? '头颈稳在正中' : 'Head neutral'}
        </text>
      </g>

      {/* Bottom Centered Pinch Cue Pill */}
      <g transform={`translate(${isZh ? 142 : 128}, 236)`}>
        <rect
          x="0"
          y="0"
          width={isZh ? '196' : '224'}
          height="22"
          rx="11"
          fill="rgba(255,255,255,0.9)"
          stroke={squeezed ? 'rgba(27, 107, 80, 0.52)' : 'rgba(15, 23, 42, 0.08)'}
          strokeWidth="1"
        />
        <text
          x={isZh ? '98' : '112'}
          y="14.5"
          textAnchor="middle"
          fill={squeezed ? '#1B6B50' : '#334155'}
          fontSize="10.5"
          fontWeight="600"
        >
          {isZh ? '向脊柱中线后下轻夹 · 如夹一支笔' : 'Squeeze blades back & down gently'}
        </text>
      </g>
    </svg>
  )

  const fallbackVisual = (
    <svg
      viewBox="0 0 480 270"
      className="block h-full w-full bg-[hsl(var(--surface-subtle))]"
      role="img"
      aria-label={isZh ? '肩胛骨后缩示意图' : 'Scapular retraction posture diagram'}
    >
      <line
        x1={spineX}
        y1="110"
        x2={spineX}
        y2="250"
        stroke="hsl(var(--primary) / 0.5)"
        strokeWidth="1.6"
        strokeDasharray="4 4"
      />
      <path
        d={`M ${168 + squeezeRatio * 18} 138 L ${206 + squeezeRatio * 18} 134 L ${198 + squeezeRatio * 18} 198 Z`}
        fill="hsl(var(--primary) / 0.18)"
        stroke="hsl(var(--primary))"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d={`M ${312 - squeezeRatio * 18} 138 L ${274 - squeezeRatio * 18} 134 L ${282 - squeezeRatio * 18} 198 Z`}
        fill="hsl(var(--primary) / 0.18)"
        stroke="hsl(var(--primary))"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  )

  return (
    <div data-testid="scapular-demo-player" className="flex flex-col gap-2.5 text-left">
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
            {isZh ? '肩胛骨后缩夹紧 · 真人跟练示范' : 'Scapular Retraction · Studio Form Guide'}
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

      {/* Photorealistic Breath-Synced Canvas Viewport + Form Comparison */}
      <MotionDemoPlayer
        demo={demo}
        breathPhase={breathPhase}
        breathProgress={breathProgress}
        reducedMotion={reducedMotion}
        ariaLabel={
          isZh
            ? '肩胛骨后缩夹紧真人背面跟练示范：保持头颈中立与双肩下沉，呼气时将双肘后拉并把左右肩胛骨向脊柱中线轻夹。'
            : 'Photorealistic back-view scapular retraction demonstration: keep head neutral and shoulders low while drawing elbows back and squeezing both shoulder blades toward the spine.'
        }
        viewBadge={isZh ? '背面示范 · 呼吸同步' : 'BACK VIEW · BREATH SYNC'}
        formCheckHeading={isZh ? '动作正误对照' : 'Form Check'}
        hudOverlay={hudOverlay}
        fallbackVisual={fallbackVisual}
        rightCheck={{
          badgeText: isZh ? '正确' : 'Right',
          title: isZh ? '向后下沉轻夹肩胛' : 'Squeeze Back & Down',
          cue: isZh ? '胸口自然展开' : 'Open chest',
          subCue: isZh ? '双肩远离耳朵' : 'Shoulders stay low',
          alt: isZh
            ? '正确示范：双肩下沉，肩胛骨向脊柱后下方轻夹'
            : 'Correct form: shoulders dropped low with shoulder blades drawn together',
        }}
        avoidCheck={{
          badgeText: isZh ? '误区' : 'Avoid',
          title: isZh ? '耸肩借力或探头' : 'Shrugging Toward Ears',
          cue: isZh ? '不要向上耸肩' : 'No shrugging up',
          subCue: isZh ? '别往前探下巴' : 'Keep head centered',
          alt: isZh
            ? '错误示范：双肩向上耸起靠近耳朵'
            : 'Common mistake: shoulders shrugged up toward ears',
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
