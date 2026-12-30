/**
 * Pure deterministic state machine & rotated bounding-box geometry engine
 * for Shaking Head News v2 (Desktop Neck Lab).
 *
 * Zero DOM dependencies — 100% unit-testable in Vitest.
 *
 * Hard Safety Invariant:
 * Whenever `subPhase` is `'cueing'` or `'centering'`, or during `'prep'`,
 * `'far_gaze'`, or `'complete'`, `showReadingText` is STRICTLY `false`.
 * Body news text is ONLY rendered once the head & card are completely settled.
 */

import type { BilingualText, ExerciseId } from '@/src/data/authority-exercises'

export type ReadingMode = 'scientific' | 'classic_tilt'
export type DisplayPreset = 'laptop' | 'desktop' | 'ultrawide'

export type RoutinePhaseId =
  'prep' | 'rotation' | 'chin_tuck' | 'scapular' | 'block3' | 'far_gaze' | 'complete'

export type RoutineSubPhase = 'cueing' | 'holding' | 'centering' | 'relax' | 'far_gaze' | 'complete'

export type CardAnchor = 'left' | 'right' | 'center' | 'lower_center'

export type BreathPhase = 'inhale' | 'exhale' | 'neutral'

export type PosturePose =
  | 'neutral'
  | 'turn_left'
  | 'turn_right'
  | 'chin_tuck'
  | 'scapular_squeeze'
  | 'tilt_left'
  | 'tilt_right'
  | 'shrug_up'
  | 'shrug_drop'
  | 'gentle_flexion'
  | 'far_gaze'

export interface RoutineBlockMeta {
  id: Exclude<RoutinePhaseId, 'complete'>
  index: number
  startSec: number
  durationSec: number
  shortLabel: BilingualText
  title: BilingualText
}

export const ROUTINE_BLOCKS: RoutineBlockMeta[] = [
  {
    id: 'prep',
    index: 0,
    startSec: 0,
    durationSec: 6,
    shortLabel: { zh: '准备', en: 'Prep' },
    title: { zh: '坐直沉肩 · 无痛原则', en: 'Settle In · Pain-Free Only' },
  },
  {
    id: 'rotation',
    index: 1,
    startSec: 6,
    durationSec: 68,
    shortLabel: { zh: '① 左右转头', en: '1. Turn' },
    title: { zh: '左右慢转头 + 停稳水平读', en: 'Gentle Neck Turns + Settled Reading' },
  },
  {
    id: 'chin_tuck',
    index: 2,
    startSec: 74,
    durationSec: 31,
    shortLabel: { zh: '② 收下巴示范', en: '2. Chin Tuck' },
    title: { zh: '下巴水平后缩（动作示范动画）', en: 'Chin Tuck (Guided Form Animation)' },
  },
  {
    id: 'scapular',
    index: 3,
    startSec: 105,
    durationSec: 31,
    shortLabel: { zh: '③ 肩胛示范', en: '3. Scapular' },
    title: {
      zh: '肩胛骨后缩夹紧（动作示范动画）',
      en: 'Scapular Retraction (Guided Form Animation)',
    },
  },
  {
    id: 'block3',
    index: 4,
    startSec: 136,
    durationSec: 34,
    shortLabel: { zh: '④ 侧倾 45°', en: '4. 45° Tilt' },
    title: {
      zh: '耳朵贴肩侧倾（卡片同步 45° 旋转）',
      en: 'Ear-to-Shoulder Side Tilt (45° Rotated Card)',
    },
  },
  {
    id: 'far_gaze',
    index: 5,
    startSec: 170,
    durationSec: 20,
    shortLabel: { zh: '⑤ 远眺护眼', en: '5. Far Gaze' },
    title: { zh: '20 秒真离屏远眺护眼', en: '20s Eyes-Off-Screen Far Gaze' },
  },
]

export const TOTAL_ROUTINE_SECONDS = ROUTINE_BLOCKS.reduce((sum, b) => sum + b.durationSec, 0) // 190s

export interface RoutineConfig {
  readingMode: ReadingMode
  classicTiltDeg: number // clamped 10..45
  displayPreset: DisplayPreset
  block3Exercise: ExerciseId // 'lateral_flexion' | 'shoulder_shrug_drop' | 'scapular_retraction' | 'gentle_flexion'
  reducedMotion: boolean
}

export const DEFAULT_ROUTINE_CONFIG: RoutineConfig = {
  readingMode: 'classic_tilt',
  classicTiltDeg: 45,
  displayPreset: 'desktop',
  block3Exercise: 'lateral_flexion',
  reducedMotion: false,
}

export interface RoutineFrame {
  elapsedSec: number
  totalSec: number
  progressRatio: number // 0..1
  phase: RoutinePhaseId
  blockIndex: number // 0..5, or 6 for complete
  phaseElapsedSec: number
  phaseDurationSec: number
  subPhase: RoutineSubPhase
  exerciseId: ExerciseId
  /** HARD SAFETY INVARIANT: false during cueing, centering, prep, far_gaze, complete */
  showReadingText: boolean
  anchor: CardAnchor
  /** Signed rotation angle in degrees (strictly 0 when reducedMotion or scientific mode or moving) */
  cardTiltDeg: number
  /** Active direction cue for anchor arrow UI */
  directionCue: 'left' | 'right' | 'center' | 'down' | 'none'
  /** Remaining integer seconds in current hold/countdown */
  countdownSec: number
  /** Current round/rep label e.g. "1 / 4" */
  repLabel: string
  /** News item index to display when showReadingText is true */
  newsIndex: number
  /** Guided breathing phase */
  breathPhase: BreathPhase
  /** 0..1 progress within current breath/hold segment */
  breathProgress: number
  /** Which posture illustration pose to render */
  pose: PosturePose
  /** Concise live instruction cue shown in HUD / transition card */
  cueText: BilingualText
  /** Secondary posture reminder */
  subCueText: BilingualText
  /** Audio cue milestone token (changes only at discrete transitions for sound playback) */
  audioCueKey: string
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

export function recommendDisplayPreset(viewportWidth: number): DisplayPreset {
  if (viewportWidth < 1480) return 'laptop'
  if (viewportWidth > 2200) return 'ultrawide'
  return 'desktop'
}

export function getBlockStartSec(phase: Exclude<RoutinePhaseId, 'complete'>): number {
  const found = ROUTINE_BLOCKS.find((b) => b.id === phase)
  return found ? found.startSec : 0
}

export function sanitizeBlock3Exercise(id: ExerciseId): ExerciseId {
  if (
    id === 'lateral_flexion' ||
    id === 'shoulder_shrug_drop' ||
    id === 'scapular_retraction' ||
    id === 'gentle_flexion'
  ) {
    return id
  }
  return 'lateral_flexion'
}

/**
 * Compute the exact deterministic frame for a given elapsed time (seconds) and config.
 */
export function evaluateRoutineFrame(rawElapsedSec: number, config: RoutineConfig): RoutineFrame {
  const elapsedSec = clampNumber(rawElapsedSec, 0, TOTAL_ROUTINE_SECONDS)
  const safeTiltDeg = clampNumber(Math.round(config.classicTiltDeg), 10, 45)
  const block3Ex = sanitizeBlock3Exercise(config.block3Exercise)
  const progressRatio = clampNumber(elapsedSec / TOTAL_ROUTINE_SECONDS, 0, 1)

  if (elapsedSec >= TOTAL_ROUTINE_SECONDS) {
    return {
      elapsedSec: TOTAL_ROUTINE_SECONDS,
      totalSec: TOTAL_ROUTINE_SECONDS,
      progressRatio: 1,
      phase: 'complete',
      blockIndex: ROUTINE_BLOCKS.length,
      phaseElapsedSec: 0,
      phaseDurationSec: 0,
      subPhase: 'complete',
      exerciseId: 'far_gaze_blink',
      showReadingText: false,
      anchor: 'center',
      cardTiltDeg: 0,
      directionCue: 'none',
      countdownSec: 0,
      repLabel: '',
      newsIndex: 0,
      breathPhase: 'neutral',
      breathProgress: 1,
      pose: 'neutral',
      cueText: {
        zh: '这轮 3 分钟颈眼微休息已完成',
        en: '3-minute neck & eye break complete',
      },
      subCueText: {
        zh: '双肩自然放松，随时可以继续浏览今日完整简报',
        en: 'Shoulders soft and relaxed—explore the full brief whenever ready',
      },
      audioCueKey: 'complete',
    }
  }

  // Locate active block
  const block =
    ROUTINE_BLOCKS.find(
      (b) => elapsedSec >= b.startSec && elapsedSec < b.startSec + b.durationSec
    ) ?? ROUTINE_BLOCKS[0]

  const phaseElapsed = elapsedSec - block.startSec

  // 0. Prep (6s)
  if (block.id === 'prep') {
    const remain = Math.max(1, Math.ceil(block.durationSec - phaseElapsed))
    return {
      elapsedSec,
      totalSec: TOTAL_ROUTINE_SECONDS,
      progressRatio,
      phase: 'prep',
      blockIndex: block.index,
      phaseElapsedSec: phaseElapsed,
      phaseDurationSec: block.durationSec,
      subPhase: 'cueing',
      exerciseId: 'chin_tuck',
      showReadingText: false,
      anchor: 'center',
      cardTiltDeg: 0,
      directionCue: 'center',
      countdownSec: remain,
      repLabel: '',
      newsIndex: 0,
      breathPhase: 'inhale',
      breathProgress: phaseElapsed / block.durationSec,
      pose: 'neutral',
      cueText: {
        zh: '坐直，双肩自然下沉，放松下颌',
        en: 'Sit tall, drop your shoulders, soften your jaw',
      },
      subCueText: {
        zh: '全程零摄像头 · 缓慢无痛，随时可按 Esc 回正或跳过任意阶段',
        en: 'Zero camera · Move slowly and pain-free; press Esc anytime to level',
      },
      audioCueKey: 'prep',
    }
  }

  // 1. Neck Rotation (68s = 4 rounds x 17s: 4s cue + 10s settled reading + 3s center)
  if (block.id === 'rotation') {
    const roundDuration = 17
    const roundIdx = Math.min(3, Math.floor(phaseElapsed / roundDuration))
    const local = phaseElapsed - roundIdx * roundDuration
    const isLeft = roundIdx % 2 === 0
    const anchor: CardAnchor = isLeft ? 'left' : 'right'
    const isLaptop = config.displayPreset === 'laptop'

    if (local < 4) {
      const remain = Math.max(1, Math.ceil(4 - local))
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'rotation',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'cueing',
        exerciseId: 'neck_rotation',
        showReadingText: false,
        anchor,
        cardTiltDeg: 0,
        directionCue: isLeft ? 'left' : 'right',
        countdownSec: remain,
        repLabel: `${roundIdx + 1} / 4`,
        newsIndex: roundIdx,
        breathPhase: 'inhale',
        breathProgress: local / 4,
        pose: isLeft ? 'turn_left' : 'turn_right',
        cueText: isLeft
          ? {
              zh: isLaptop
                ? '双肩放松不动，顺着左侧简报慢慢向左看'
                : '双肩保持不动，顺着左侧阅读卡舒展颈右侧',
              en: isLaptop
                ? 'Relax shoulders and gaze gently toward the left card'
                : 'Keep shoulders still and gently turn toward the left card',
            }
          : {
              zh: isLaptop
                ? '双肩放松不动，顺着右侧简报慢慢向右看'
                : '双肩保持不动，顺着右侧阅读卡舒展颈左侧',
              en: isLaptop
                ? 'Relax shoulders and gaze gently toward the right card'
                : 'Keep shoulders still and gently turn toward the right card',
            },
        subCueText: {
          zh: '转场期间已隐藏正文，停稳后呈现清晰水平简报',
          en: 'Text stays hidden while moving; headline appears once settled',
        },
        audioCueKey: `rotation-${roundIdx}-cue`,
      }
    }

    if (local < 14) {
      const remain = Math.max(1, Math.ceil(14 - local))
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'rotation',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'holding',
        exerciseId: 'neck_rotation',
        showReadingText: true,
        anchor,
        cardTiltDeg: 0,
        directionCue: isLeft ? 'left' : 'right',
        countdownSec: remain,
        repLabel: `${roundIdx + 1} / 4`,
        newsIndex: roundIdx,
        breathPhase: 'exhale',
        breathProgress: (local - 4) / 10,
        pose: isLeft ? 'turn_left' : 'turn_right',
        cueText: {
          zh: '停稳保持，自由呼吸轻松读简报',
          en: 'Hold comfortably, breathe freely & read calmly',
        },
        subCueText: {
          zh: '感觉颈侧轻微牵拉即可，双肩保持下沉',
          en: 'Gentle stretch only—keep both shoulders relaxed and down',
        },
        audioCueKey: `rotation-${roundIdx}-hold`,
      }
    }

    const remain = Math.max(1, Math.ceil(17 - local))
    return {
      elapsedSec,
      totalSec: TOTAL_ROUTINE_SECONDS,
      progressRatio,
      phase: 'rotation',
      blockIndex: block.index,
      phaseElapsedSec: phaseElapsed,
      phaseDurationSec: block.durationSec,
      subPhase: 'centering',
      exerciseId: 'neck_rotation',
      showReadingText: false,
      anchor: 'center',
      cardTiltDeg: 0,
      directionCue: 'center',
      countdownSec: remain,
      repLabel: `${roundIdx + 1} / 4`,
      newsIndex: roundIdx,
      breathPhase: 'neutral',
      breathProgress: (local - 14) / 3,
      pose: 'neutral',
      cueText: {
        zh: '缓慢回正到中央，放松肩颈',
        en: 'Return slowly to center and soften your neck',
      },
      subCueText: {
        zh: roundIdx < 3 ? '准备转向另一侧阅读' : '下一步：下巴水平后缩（标准动作示范动画）',
        en:
          roundIdx < 3
            ? 'Switching to the opposite side next'
            : 'Next: Chin Tuck (guided animation)',
      },
      audioCueKey: `rotation-${roundIdx}-center`,
    }
  }

  // 2. Chin Tuck (31s = 4s setup cue + 3 reps x 9s [5s exhale hold + 4s inhale relax])
  if (block.id === 'chin_tuck') {
    if (phaseElapsed < 4) {
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'chin_tuck',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'cueing',
        exerciseId: 'chin_tuck',
        showReadingText: false,
        anchor: 'center',
        cardTiltDeg: 0,
        directionCue: 'center',
        countdownSec: Math.max(1, Math.ceil(4 - phaseElapsed)),
        repLabel: '1 / 3',
        newsIndex: 4,
        breathPhase: 'inhale',
        breathProgress: phaseElapsed / 4,
        pose: 'neutral',
        cueText: {
          zh: '下巴水平后缩 · 跟着示范动画做',
          en: 'Chin Tuck · follow the guided animation',
        },
        subCueText: {
          zh: '眼睛平视前方，像推抽屉一样水平轻收，切勿低头',
          en: 'Keep eyes level and glide horizontally—do not nod down',
        },
        audioCueKey: 'chin_tuck-intro',
      }
    }

    const repElapsed = phaseElapsed - 4
    const repDuration = 9
    const repIdx = Math.min(2, Math.floor(repElapsed / repDuration))
    const local = repElapsed - repIdx * repDuration
    const isHold = local < 5

    return {
      elapsedSec,
      totalSec: TOTAL_ROUTINE_SECONDS,
      progressRatio,
      phase: 'chin_tuck',
      blockIndex: block.index,
      phaseElapsedSec: phaseElapsed,
      phaseDurationSec: block.durationSec,
      subPhase: isHold ? 'holding' : 'relax',
      exerciseId: 'chin_tuck',
      showReadingText: true,
      anchor: 'center',
      cardTiltDeg: 0,
      directionCue: 'center',
      countdownSec: isHold ? Math.max(1, Math.ceil(5 - local)) : Math.max(1, Math.ceil(9 - local)),
      repLabel: `${repIdx + 1} / 3`,
      newsIndex: 4,
      breathPhase: isHold ? 'exhale' : 'inhale',
      breathProgress: isHold ? local / 5 : (local - 5) / 4,
      pose: isHold ? 'chin_tuck' : 'neutral',
      cueText: isHold
        ? {
            zh: '呼气 · 下巴水平向后轻收 5 秒（眼睛保持平视）',
            en: 'Exhale · glide chin straight back for 5s (keep eyes level)',
          }
        : {
            zh: '吸气 · 轻柔回到自然位，准备下一轮',
            en: 'Inhale · release softly back to neutral',
          },
      subCueText: {
        zh: '对照示范动画：耳垂向肩峰垂直线轻移，绝不低头或憋气',
        en: 'Match the animation: align ear over shoulder without nodding down',
      },
      audioCueKey: `chin_tuck-${repIdx}-${isHold ? 'hold' : 'relax'}`,
    }
  }

  // 3. Scapular Retraction (31s = 4s setup cue + 3 reps x 9s [5s exhale hold + 4s inhale relax])
  if (block.id === 'scapular') {
    if (phaseElapsed < 4) {
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'scapular',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'cueing',
        exerciseId: 'scapular_retraction',
        showReadingText: false,
        anchor: 'center',
        cardTiltDeg: 0,
        directionCue: 'center',
        countdownSec: Math.max(1, Math.ceil(4 - phaseElapsed)),
        repLabel: '1 / 3',
        newsIndex: 5,
        breathPhase: 'inhale',
        breathProgress: phaseElapsed / 4,
        pose: 'neutral',
        cueText: {
          zh: '肩胛骨后缩夹紧 · 跟着示范动画做',
          en: 'Scapular Retraction · follow the guided animation',
        },
        subCueText: {
          zh: '头部稳在正中，只用背部肩胛骨向后下轻夹',
          en: 'Keep head still and centered—move only the shoulder blades',
        },
        audioCueKey: 'scapular-intro',
      }
    }

    const repElapsed = phaseElapsed - 4
    const repDuration = 9
    const repIdx = Math.min(2, Math.floor(repElapsed / repDuration))
    const local = repElapsed - repIdx * repDuration
    const isHold = local < 5

    return {
      elapsedSec,
      totalSec: TOTAL_ROUTINE_SECONDS,
      progressRatio,
      phase: 'scapular',
      blockIndex: block.index,
      phaseElapsedSec: phaseElapsed,
      phaseDurationSec: block.durationSec,
      subPhase: isHold ? 'holding' : 'relax',
      exerciseId: 'scapular_retraction',
      showReadingText: true,
      anchor: 'center',
      cardTiltDeg: 0,
      directionCue: 'center',
      countdownSec: isHold ? Math.max(1, Math.ceil(5 - local)) : Math.max(1, Math.ceil(9 - local)),
      repLabel: `${repIdx + 1} / 3`,
      newsIndex: 5,
      breathPhase: isHold ? 'exhale' : 'inhale',
      breathProgress: isHold ? local / 5 : (local - 5) / 4,
      pose: isHold ? 'scapular_squeeze' : 'neutral',
      cueText: isHold
        ? {
            zh: '呼气 · 双肩向后下方沉降并轻夹肩胛骨 5 秒',
            en: 'Exhale · draw shoulder blades back & down, hold 5s',
          }
        : {
            zh: '吸气 · 自然松开肩背，感受胸口舒展',
            en: 'Inhale · soften shoulder blades back to neutral',
          },
      subCueText: {
        zh: '对照示范动画：像在肩胛间轻轻夹住一支笔 · 切勿耸肩',
        en: 'Match the animation: pinch gently between blades—no shrugging',
      },
      audioCueKey: `scapular-${repIdx}-${isHold ? 'hold' : 'relax'}`,
    }
  }

  // 4. Block 3 (34s — Default lateral_flexion with ±45° rotated reading card, swappable)
  if (block.id === 'block3') {
    if (block3Ex === 'shoulder_shrug_drop') {
      if (phaseElapsed < 4) {
        return {
          elapsedSec,
          totalSec: TOTAL_ROUTINE_SECONDS,
          progressRatio,
          phase: 'block3',
          blockIndex: block.index,
          phaseElapsedSec: phaseElapsed,
          phaseDurationSec: block.durationSec,
          subPhase: 'cueing',
          exerciseId: 'shoulder_shrug_drop',
          showReadingText: false,
          anchor: 'lower_center',
          cardTiltDeg: 0,
          directionCue: 'center',
          countdownSec: Math.max(1, Math.ceil(4 - phaseElapsed)),
          repLabel: '1 / 5',
          newsIndex: 6,
          breathPhase: 'inhale',
          breathProgress: phaseElapsed / 4,
          pose: 'neutral',
          cueText: {
            zh: '已切换：耸肩—后沉放松（5 轮轻柔循环）',
            en: 'Swapped: Shoulder Shrug & Drop (5 calm cycles)',
          },
          subCueText: {
            zh: '吸气轻提双肩，呼气彻底向后下压沉',
            en: 'Inhale to lift gently; exhale to drop shoulders all the way down',
          },
          audioCueKey: 'block3-shrug-intro',
        }
      }
      const repElapsed = phaseElapsed - 4
      const repDuration = 6
      const repIdx = Math.min(4, Math.floor(repElapsed / repDuration))
      const local = repElapsed - repIdx * repDuration
      const isUp = local < 2.5
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'block3',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: isUp ? 'relax' : 'holding',
        exerciseId: 'shoulder_shrug_drop',
        showReadingText: true,
        anchor: 'lower_center',
        cardTiltDeg: 0,
        directionCue: 'center',
        countdownSec: isUp
          ? Math.max(1, Math.ceil(2.5 - local))
          : Math.max(1, Math.ceil(6 - local)),
        repLabel: `${repIdx + 1} / 5`,
        newsIndex: 6 + (repIdx % 2),
        breathPhase: isUp ? 'inhale' : 'exhale',
        breathProgress: isUp ? local / 2.5 : (local - 2.5) / 3.5,
        pose: isUp ? 'shrug_up' : 'shrug_drop',
        cueText: isUp
          ? {
              zh: '吸气 · 双肩轻柔向上耸起靠近耳朵',
              en: 'Inhale · gently lift shoulders toward your ears',
            }
          : {
              zh: '长呼气 · 双肩向后、向下彻底沉松并阅读',
              en: 'Slow exhale · roll and drop shoulders down while reading',
            },
        subCueText: {
          zh: '把紧绷感随着呼气一起放下',
          en: 'Let shoulder tension melt away on the exhale',
        },
        audioCueKey: `block3-shrug-${repIdx}-${isUp ? 'up' : 'drop'}`,
      }
    }

    if (block3Ex === 'scapular_retraction') {
      if (phaseElapsed < 4) {
        return {
          elapsedSec,
          totalSec: TOTAL_ROUTINE_SECONDS,
          progressRatio,
          phase: 'block3',
          blockIndex: block.index,
          phaseElapsedSec: phaseElapsed,
          phaseDurationSec: block.durationSec,
          subPhase: 'cueing',
          exerciseId: 'scapular_retraction',
          showReadingText: false,
          anchor: 'center',
          cardTiltDeg: 0,
          directionCue: 'center',
          countdownSec: Math.max(1, Math.ceil(4 - phaseElapsed)),
          repLabel: '1 / 3',
          newsIndex: 6,
          breathPhase: 'inhale',
          breathProgress: phaseElapsed / 4,
          pose: 'neutral',
          cueText: {
            zh: '已切换：加练一组肩胛骨后缩',
            en: 'Swapped: Extra Scapular Retraction Set',
          },
          subCueText: {
            zh: '颈部中立平视，继续稳定上背姿势',
            en: 'Neck neutral and level—build calm upper-back endurance',
          },
          audioCueKey: 'block3-scap-intro',
        }
      }
      const repElapsed = phaseElapsed - 4
      const repDuration = 10
      const repIdx = Math.min(2, Math.floor(repElapsed / repDuration))
      const local = repElapsed - repIdx * repDuration
      const isHold = local < 6
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'block3',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: isHold ? 'holding' : 'relax',
        exerciseId: 'scapular_retraction',
        showReadingText: true,
        anchor: 'center',
        cardTiltDeg: 0,
        directionCue: 'center',
        countdownSec: isHold
          ? Math.max(1, Math.ceil(6 - local))
          : Math.max(1, Math.ceil(10 - local)),
        repLabel: `${repIdx + 1} / 3`,
        newsIndex: 6 + (repIdx % 2),
        breathPhase: isHold ? 'exhale' : 'inhale',
        breathProgress: isHold ? local / 6 : (local - 6) / 4,
        pose: isHold ? 'scapular_squeeze' : 'neutral',
        cueText: isHold
          ? {
              zh: '呼气 · 肩胛骨轻向后下方夹紧 6 秒',
              en: 'Exhale · squeeze shoulder blades back & down for 6s',
            }
          : {
              zh: '吸气 · 放松回位',
              en: 'Inhale · release softly',
            },
        subCueText: {
          zh: '保持颈部轻松不动，不憋气',
          en: 'Keep neck relaxed and breathe freely',
        },
        audioCueKey: `block3-scap-${repIdx}-${isHold ? 'hold' : 'relax'}`,
      }
    }

    if (block3Ex === 'gentle_flexion') {
      const roundDuration = 17
      const roundIdx = Math.min(1, Math.floor(phaseElapsed / roundDuration))
      const local = phaseElapsed - roundIdx * roundDuration

      if (local < 4) {
        return {
          elapsedSec,
          totalSec: TOTAL_ROUTINE_SECONDS,
          progressRatio,
          phase: 'block3',
          blockIndex: block.index,
          phaseElapsedSec: phaseElapsed,
          phaseDurationSec: block.durationSec,
          subPhase: 'cueing',
          exerciseId: 'gentle_flexion',
          showReadingText: false,
          anchor: 'lower_center',
          cardTiltDeg: 0,
          directionCue: 'down',
          countdownSec: Math.max(1, Math.ceil(4 - local)),
          repLabel: `${roundIdx + 1} / 2`,
          newsIndex: 6 + roundIdx,
          breathPhase: 'inhale',
          breathProgress: local / 4,
          pose: 'gentle_flexion',
          cueText: {
            zh: '双肩挺直不动，顺着下方卡片舒展后颈',
            en: 'Keep shoulders tall and gently stretch the back of your neck',
          },
          subCueText: {
            zh: '仅到后颈有轻微舒适拉长感即可，切勿大力低头',
            en: 'Stop at a mild posterior stretch—never force deep flexion',
          },
          audioCueKey: `block3-flex-${roundIdx}-cue`,
        }
      }

      if (local < 14) {
        return {
          elapsedSec,
          totalSec: TOTAL_ROUTINE_SECONDS,
          progressRatio,
          phase: 'block3',
          blockIndex: block.index,
          phaseElapsedSec: phaseElapsed,
          phaseDurationSec: block.durationSec,
          subPhase: 'holding',
          exerciseId: 'gentle_flexion',
          showReadingText: true,
          anchor: 'lower_center',
          cardTiltDeg: 0,
          directionCue: 'down',
          countdownSec: Math.max(1, Math.ceil(14 - local)),
          repLabel: `${roundIdx + 1} / 2`,
          newsIndex: 6 + roundIdx,
          breathPhase: 'exhale',
          breathProgress: (local - 4) / 10,
          pose: 'gentle_flexion',
          cueText: {
            zh: '温和保持后颈舒展，自由呼吸读下方短讯',
            en: 'Hold gentle posterior stretch and read below calmly',
          },
          subCueText: {
            zh: '如有头晕或麻木立即按 Esc 抬头回正',
            en: 'Press Esc to lift upright immediately if dizzy',
          },
          audioCueKey: `block3-flex-${roundIdx}-hold`,
        }
      }

      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'block3',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'centering',
        exerciseId: 'gentle_flexion',
        showReadingText: false,
        anchor: 'center',
        cardTiltDeg: 0,
        directionCue: 'center',
        countdownSec: Math.max(1, Math.ceil(17 - local)),
        repLabel: `${roundIdx + 1} / 2`,
        newsIndex: 6 + roundIdx,
        breathPhase: 'neutral',
        breathProgress: (local - 14) / 3,
        pose: 'neutral',
        cueText: {
          zh: '缓慢抬头回到平视位置',
          en: 'Lift head smoothly back to eye level',
        },
        subCueText: {
          zh: roundIdx === 0 ? '放松片刻后再做一轮' : '下一步：20 秒离屏远眺护眼',
          en:
            roundIdx === 0
              ? 'Pause briefly before second round'
              : 'Next: 20s eyes-off-screen far gaze',
        },
        audioCueKey: `block3-flex-${roundIdx}-center`,
      }
    }

    // Default Block 3: Lateral Flexion (Ear-to-Shoulder, 2 rounds x 17s: 4s cue + 10s tilted reading + 3s center)
    const roundDuration = 17
    const roundIdx = Math.min(1, Math.floor(phaseElapsed / roundDuration))
    const local = phaseElapsed - roundIdx * roundDuration
    const isLeft = roundIdx === 0
    const useTilt = config.readingMode === 'classic_tilt' && !config.reducedMotion
    const holdTiltDeg = useTilt ? (isLeft ? -safeTiltDeg : safeTiltDeg) : 0

    if (local < 4) {
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'block3',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'cueing',
        exerciseId: 'lateral_flexion',
        showReadingText: false,
        anchor: 'center',
        cardTiltDeg: 0,
        directionCue: isLeft ? 'left' : 'right',
        countdownSec: Math.max(1, Math.ceil(4 - local)),
        repLabel: `${roundIdx + 1} / 2`,
        newsIndex: 6 + roundIdx,
        breathPhase: 'inhale',
        breathProgress: local / 4,
        pose: isLeft ? 'tilt_left' : 'tilt_right',
        cueText: isLeft
          ? {
              zh: '左耳轻轻靠向左肩 · 右肩保持下沉',
              en: 'Lower your left ear gently toward your left shoulder',
            }
          : {
              zh: '右耳轻轻靠向右肩 · 左肩保持下沉',
              en: 'Lower your right ear gently toward your right shoulder',
            },
        subCueText: {
          zh: useTilt
            ? `停稳后阅读卡片将同步向${isLeft ? '左' : '右'}旋转 ${safeTiltDeg}°（移动中不显示正文）`
            : '0° 水平模式：停稳后在正前方呈现水平静止简报',
          en: useTilt
            ? `Reading card rotates ${isLeft ? '-' : '+'}${safeTiltDeg}° once settled (hidden while moving)`
            : '0° Level mode: horizontal headline appears once still',
        },
        audioCueKey: `block3-lat-${roundIdx}-cue`,
      }
    }

    if (local < 14) {
      return {
        elapsedSec,
        totalSec: TOTAL_ROUTINE_SECONDS,
        progressRatio,
        phase: 'block3',
        blockIndex: block.index,
        phaseElapsedSec: phaseElapsed,
        phaseDurationSec: block.durationSec,
        subPhase: 'holding',
        exerciseId: 'lateral_flexion',
        showReadingText: true,
        anchor: 'center',
        cardTiltDeg: holdTiltDeg,
        directionCue: isLeft ? 'left' : 'right',
        countdownSec: Math.max(1, Math.ceil(14 - local)),
        repLabel: `${roundIdx + 1} / 2`,
        newsIndex: 6 + roundIdx,
        breathPhase: 'exhale',
        breathProgress: (local - 4) / 10,
        pose: isLeft ? 'tilt_left' : 'tilt_right',
        cueText: useTilt
          ? {
              zh: `停稳侧倾（卡片同步 ${isLeft ? '-' : '+'}${safeTiltDeg}°）· 双肩放松下沉`,
              en: `Hold side stretch (card tilted ${isLeft ? '-' : '+'}${safeTiltDeg}°) · drop shoulders`,
            }
          : {
              zh: '停稳保持 · 放松肩膀，自由呼吸读完这条简报',
              en: 'Hold comfortably · drop shoulders & read calmly',
            },
        subCueText: {
          zh: '面朝正前方、下巴不前探 · 轻牵拉即可，痛则减小幅度',
          en: 'Face forward, chin tucked—mild stretch only, never pain',
        },
        audioCueKey: `block3-lat-${roundIdx}-hold`,
      }
    }

    return {
      elapsedSec,
      totalSec: TOTAL_ROUTINE_SECONDS,
      progressRatio,
      phase: 'block3',
      blockIndex: block.index,
      phaseElapsedSec: phaseElapsed,
      phaseDurationSec: block.durationSec,
      subPhase: 'centering',
      exerciseId: 'lateral_flexion',
      showReadingText: false,
      anchor: 'center',
      cardTiltDeg: 0,
      directionCue: 'center',
      countdownSec: Math.max(1, Math.ceil(17 - local)),
      repLabel: `${roundIdx + 1} / 2`,
      newsIndex: 6 + roundIdx,
      breathPhase: 'neutral',
      breathProgress: (local - 14) / 3,
      pose: 'neutral',
      cueText: {
        zh: '缓慢回正头部，舒展双肩',
        en: 'Return head smoothly upright and soften shoulders',
      },
      subCueText: {
        zh: roundIdx === 0 ? '准备换右侧轻倾' : '最后一步：20 秒离屏远眺护眼',
        en:
          roundIdx === 0
            ? 'Switching to the right side next'
            : 'Final step: 20s eyes-off-screen far gaze',
      },
      audioCueKey: `block3-lat-${roundIdx}-center`,
    }
  }

  // 5. Far Gaze (20s — strictly text-free eyes-off-screen relaxation)
  const remain = Math.max(1, Math.ceil(block.durationSec - phaseElapsed))
  const midChime = phaseElapsed >= 10
  return {
    elapsedSec,
    totalSec: TOTAL_ROUTINE_SECONDS,
    progressRatio,
    phase: 'far_gaze',
    blockIndex: block.index,
    phaseElapsedSec: phaseElapsed,
    phaseDurationSec: block.durationSec,
    subPhase: 'far_gaze',
    exerciseId: 'far_gaze_blink',
    showReadingText: false,
    anchor: 'center',
    cardTiltDeg: 0,
    directionCue: 'none',
    countdownSec: remain,
    repLabel: '20s',
    newsIndex: 0,
    breathPhase: midChime ? 'exhale' : 'inhale',
    breathProgress: phaseElapsed / block.durationSec,
    pose: 'far_gaze',
    cueText: {
      zh: '视线离开屏幕，望向 6 米外远景，让双眼休息',
      en: 'Look 6 meters (20 ft) away from the screen to rest your eyes',
    },
    subCueText: {
      zh: '不必盯着倒计时——语音与轻柔提示音会在结束时提醒你',
      en: 'No need to watch the timer—voice & a gentle chime will cue you when done',
    },
    audioCueKey: midChime ? 'far_gaze-mid' : 'far_gaze-start',
  }
}

export interface SafeCardGeometry {
  cardWidth: number
  maxCardHeight: number
  offsetX: number // px relative to stage center (for CSS translate3d)
  offsetY: number // px relative to stage center (for CSS translate3d)
  rotatedWidth: number
  rotatedHeight: number
  bounds: {
    left: number
    right: number
    top: number
    bottom: number
  }
  padding: {
    top: number
    bottom: number
    side: number
  }
}

/**
 * Compute zero-clipping card geometry & compositor transform offsets using the
 * exact rotated bounding-box envelope:
 *   W_rot = W * cos(theta) + H * sin(theta)
 *   H_rot = W * sin(theta) + H * cos(theta)
 *
 * Guarantees the rotated card bounding box stays strictly inside the stage's
 * HUD-cleared safe viewport across 1280x720..3440x1440 and 0..45 deg tilt.
 */
export function computeSafeCardGeometry(params: {
  stageWidth: number
  stageHeight: number
  displayPreset: DisplayPreset
  anchor: CardAnchor
  tiltDeg: number
  estimatedCardHeight?: number
}): SafeCardGeometry {
  const stageW = Math.max(360, params.stageWidth)
  const stageH = Math.max(360, params.stageHeight)

  const topPad = 60
  const bottomPad = 44
  const sidePad = Math.max(24, Math.round(stageW * 0.03))

  // OSHA clamp: cap active horizontal span on ultrawide monitors (< 35 deg turn)
  const rawInnerW = Math.max(260, stageW - sidePad * 2)
  const activeSpanW =
    params.displayPreset === 'ultrawide'
      ? Math.min(rawInnerW, 1160)
      : params.displayPreset === 'desktop'
        ? Math.min(rawInnerW, 1220)
        : rawInnerW

  const availH = Math.max(180, stageH - topPad - bottomPad)
  const theta = (clampNumber(Math.abs(params.tiltDeg), 0, 45) * Math.PI) / 180
  const cosT = Math.cos(theta)
  const sinT = Math.sin(theta)

  const isSideAnchor = params.anchor === 'left' || params.anchor === 'right'
  const idealWidth = isSideAnchor
    ? Math.min(Math.round(activeSpanW * 0.46), 560)
    : Math.min(Math.round(activeSpanW * 0.62), 680)

  // Generous reading height derived from available stage height (no shrunk DOM measurement feedback loop)
  let safeHeight: number
  let safeWidth = Math.max(260, idealWidth)

  // Enforce rotated vertical bounding box: W*sin(t) + H*cos(t) <= availH
  // and rotated horizontal bounding box: W*cos(t) + H*sin(t) <= activeSpanW
  if (sinT > 1e-4) {
    // At steep angles (up to 45 deg), divide the rotated budget proportionally (~60% width / ~40% height)
    // so the card stays comfortably wide AND tall without hitting either viewport edge.
    const minCardW = 240
    const maxHForMinW = Math.max(120, Math.floor((availH - minCardW * sinT) / cosT))
    const targetHShare = Math.abs(params.tiltDeg) >= 30 ? 0.43 : 0.56
    const targetTiltedH = Math.min(Math.floor((availH * targetHShare) / cosT), 380)
    const requestedH = params.estimatedCardHeight
      ? Math.min(Math.max(params.estimatedCardHeight, targetTiltedH), maxHForMinW)
      : targetTiltedH
    safeHeight = clampNumber(requestedH, 120, maxHForMinW)
    const maxWByHeight = Math.floor((availH - safeHeight * cosT) / sinT)
    const maxWByWidth = Math.floor((activeSpanW - safeHeight * sinT) / cosT)
    safeWidth = clampNumber(Math.min(safeWidth, maxWByHeight, maxWByWidth), 220, activeSpanW)
  } else {
    safeWidth = Math.min(safeWidth, activeSpanW)
    safeHeight = clampNumber(
      params.estimatedCardHeight
        ? Math.max(params.estimatedCardHeight, Math.round(availH * 0.86))
        : Math.round(availH * 0.86),
      180,
      Math.min(availH, 540)
    )
  }

  // Final proportional shrink safety pass if rounding nudged a pixel over
  let rotatedWidth = safeWidth * cosT + safeHeight * sinT
  let rotatedHeight = safeWidth * sinT + safeHeight * cosT
  if (rotatedHeight > availH || rotatedWidth > activeSpanW) {
    const scale = Math.min(availH / rotatedHeight, activeSpanW / rotatedWidth, 1) * 0.995
    safeWidth = Math.floor(safeWidth * scale)
    safeHeight = Math.floor(safeHeight * scale)
    rotatedWidth = safeWidth * cosT + safeHeight * sinT
    rotatedHeight = safeWidth * sinT + safeHeight * cosT
  }

  const minCenterY = topPad + rotatedHeight / 2
  const maxCenterY = stageH - bottomPad - rotatedHeight / 2
  const midY = (minCenterY + maxCenterY) / 2
  const desiredY =
    params.anchor === 'lower_center'
      ? midY + Math.min(24, Math.max(0, (maxCenterY - minCenterY) * 0.35))
      : midY
  const centerY = clampNumber(desiredY, minCenterY, maxCenterY)

  const spanLeft = (stageW - activeSpanW) / 2
  const spanRight = stageW - spanLeft
  const minCenterX = spanLeft + rotatedWidth / 2
  const maxCenterX = spanRight - rotatedWidth / 2

  let desiredX = stageW / 2
  if (params.anchor === 'left') desiredX = minCenterX
  else if (params.anchor === 'right') desiredX = maxCenterX
  const centerX = clampNumber(desiredX, minCenterX, maxCenterX)

  const rawOffsetX = centerX - stageW / 2
  const rawOffsetY = centerY - stageH / 2
  const offsetX = rawOffsetX === 0 ? 0 : Math.sign(rawOffsetX) * Math.floor(Math.abs(rawOffsetX))
  const offsetY = rawOffsetY === 0 ? 0 : Math.sign(rawOffsetY) * Math.floor(Math.abs(rawOffsetY))

  // Compute exact post-rounding bounds
  const actualCenterX = stageW / 2 + offsetX
  const actualCenterY = stageH / 2 + offsetY

  return {
    cardWidth: safeWidth,
    maxCardHeight: safeHeight,
    offsetX,
    offsetY,
    rotatedWidth,
    rotatedHeight,
    bounds: {
      left: actualCenterX - rotatedWidth / 2,
      right: actualCenterX + rotatedWidth / 2,
      top: actualCenterY - rotatedHeight / 2,
      bottom: actualCenterY + rotatedHeight / 2,
    },
    padding: {
      top: topPad,
      bottom: bottomPad,
      side: sidePad,
    },
  }
}
