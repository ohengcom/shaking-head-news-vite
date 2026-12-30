import type { PosturePose } from '@/src/lib/routine-engine'
import type { Language } from '@/src/types/brief'
import { cn } from '@/src/lib/utils'

interface PostureFigureSvgProps {
  pose: PosturePose
  language: Language
  reducedMotion?: boolean
  className?: string
}

const POSE_CAPTIONS: Record<PosturePose, { zh: string; en: string; view: 'side' | 'front' }> = {
  neutral: { zh: '双肩下沉 · 颈部中立', en: 'Shoulders down · Neutral', view: 'front' },
  turn_left: { zh: '鼻尖慢向左 · 双肩不动', en: 'Nose left · Shoulders still', view: 'front' },
  turn_right: { zh: '鼻尖慢向右 · 双肩不动', en: 'Nose right · Shoulders still', view: 'front' },
  chin_tuck: { zh: '下巴水平后移 · 不低头', en: 'Glide straight back · No nod', view: 'side' },
  scapular_squeeze: { zh: '肩胛向后下轻夹', en: 'Blades back & down', view: 'front' },
  tilt_left: { zh: '左耳找左肩 · 勿耸肩', en: 'Left ear down · Shoulders low', view: 'front' },
  tilt_right: { zh: '右耳找右肩 · 勿耸肩', en: 'Right ear down · Shoulders low', view: 'front' },
  shrug_up: { zh: '吸气轻提双肩', en: 'Inhale · Gentle lift', view: 'front' },
  shrug_drop: { zh: '呼气沉降双肩', en: 'Exhale · Drop shoulders', view: 'front' },
  gentle_flexion: { zh: '轻柔微低头 · 勿硬扳', en: 'Gentle nod · Mild stretch', view: 'side' },
  far_gaze: { zh: '望向 6 米外 · 自然眨眼', en: 'Look 6m away · Blink', view: 'front' },
}

export function PostureFigureSvg({
  pose,
  language,
  reducedMotion = false,
  className,
}: PostureFigureSvgProps) {
  const meta = POSE_CAPTIONS[pose]
  const isSide = meta.view === 'side'
  const animClass = reducedMotion ? '' : 'transition-transform duration-500 ease-out'

  const sideHeadTransform =
    pose === 'chin_tuck'
      ? 'translate(9px, 0px)'
      : pose === 'gentle_flexion'
        ? 'translate(-2px, 3px) rotate(-14deg)'
        : 'translate(0px, 0px)'

  const frontHeadTransform =
    pose === 'tilt_left'
      ? 'rotate(-16deg)'
      : pose === 'tilt_right'
        ? 'rotate(16deg)'
        : pose === 'turn_left'
          ? 'translate(-4px, 0px)'
          : pose === 'turn_right'
            ? 'translate(4px, 0px)'
            : 'translate(0px, 0px)'

  const frontNoseOffsetX = pose === 'turn_left' ? -8 : pose === 'turn_right' ? 8 : 0
  const shoulderTransform =
    pose === 'shrug_up'
      ? 'translate(0px, -5px)'
      : pose === 'shrug_drop'
        ? 'translate(0px, 3px)'
        : 'translate(0px, 0px)'

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      {isSide ? (
        <svg
          viewBox="0 0 116 78"
          className="h-10 w-14 shrink-0"
          role="img"
          aria-label={meta[language]}
        >
          <line
            x1="72"
            y1="8"
            x2="72"
            y2="72"
            stroke="hsl(var(--primary) / 0.32)"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <path
            d="M46 72 Q72 56 96 72"
            fill="none"
            stroke="hsl(var(--muted-foreground) / 0.55)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <g
            style={{ transform: sideHeadTransform, transformOrigin: '66px 56px' }}
            className={animClass}
          >
            <line
              x1="66"
              y1="56"
              x2="64"
              y2="42"
              stroke="hsl(var(--primary))"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle
              cx="60"
              cy="28"
              r="14"
              fill="hsl(var(--primary) / 0.08)"
              stroke="hsl(var(--primary))"
              strokeWidth="2"
            />
            <path
              d="M46 28 L41 31 L46 33"
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="65" cy="30" r="2.2" fill="hsl(var(--primary))" />
          </g>
          {pose === 'chin_tuck' && (
            <g stroke="hsl(var(--primary))" strokeWidth="1.8" strokeLinecap="round" fill="none">
              <line x1="16" y1="30" x2="34" y2="30" />
              <polyline points="29,26 34,30 29,34" />
            </g>
          )}
        </svg>
      ) : (
        <svg
          viewBox="0 0 116 78"
          className="h-10 w-14 shrink-0"
          role="img"
          aria-label={meta[language]}
        >
          <line
            x1="16"
            y1="62"
            x2="100"
            y2="62"
            stroke="hsl(var(--primary) / 0.28)"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <g style={{ transform: shoulderTransform }} className={animClass}>
            <path
              d="M24 72 Q58 53 92 72"
              fill="none"
              stroke="hsl(var(--muted-foreground) / 0.58)"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </g>
          {pose === 'scapular_squeeze' && (
            <g stroke="hsl(var(--primary))" strokeWidth="1.8" strokeLinecap="round" fill="none">
              <line x1="22" y1="64" x2="40" y2="64" />
              <polyline points="36,60 40,64 36,68" />
              <line x1="94" y1="64" x2="76" y2="64" />
              <polyline points="80,60 76,64 80,68" />
            </g>
          )}
          <g
            style={{ transform: frontHeadTransform, transformOrigin: '58px 54px' }}
            className={animClass}
          >
            <line
              x1="58"
              y1="56"
              x2="58"
              y2="42"
              stroke="hsl(var(--primary))"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle
              cx="58"
              cy="28"
              r="14"
              fill="hsl(var(--primary) / 0.08)"
              stroke="hsl(var(--primary))"
              strokeWidth="2"
            />
            <circle cx={58 + frontNoseOffsetX} cy="29" r="2.3" fill="hsl(var(--primary))" />
          </g>
          {(pose === 'turn_left' || pose === 'tilt_left') && (
            <g stroke="hsl(var(--primary))" strokeWidth="1.8" strokeLinecap="round" fill="none">
              <line x1="34" y1="28" x2="18" y2="28" />
              <polyline points="23,24 18,28 23,32" />
            </g>
          )}
          {(pose === 'turn_right' || pose === 'tilt_right') && (
            <g stroke="hsl(var(--primary))" strokeWidth="1.8" strokeLinecap="round" fill="none">
              <line x1="82" y1="28" x2="98" y2="28" />
              <polyline points="93,24 98,28 93,32" />
            </g>
          )}
        </svg>
      )}

      <span className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
        {meta[language]}
      </span>
    </div>
  )
}
