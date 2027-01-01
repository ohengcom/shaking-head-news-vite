import { describe, expect, it } from 'vitest'
import {
  MOTION_DEMOS,
  computeMotionFrameIndex,
  computeMotionRatio,
  computeTransitionFrameIndex,
  computeTransitionMotionRatio,
  resolveTransitionSide,
} from '@/src/lib/motion-demos'

describe('motion-demos manifest & breath-sync frame mapping', () => {
  it('declares valid 6x4 WebP filmstrips and normalized HUD anchors for all 4 studio exercises', () => {
    expect(Object.keys(MOTION_DEMOS).sort()).toEqual([
      'chin-tuck',
      'lateral-tilt',
      'neck-rotation',
      'scapular',
    ])

    for (const demo of Object.values(MOTION_DEMOS)) {
      expect(demo.filmstripSrc).toMatch(/^\/media\/demos\/[a-z-]+-filmstrip-v\d+\.webp$/)
      expect(demo.posterSrc).toMatch(/^\/media\/demos\/[a-z-]+-poster-v\d+\.webp$/)
      expect(demo.peakSrc).toMatch(/^\/media\/demos\/[a-z-]+-(right|peak)-v\d+\.webp$/)
      expect(demo.rightThumbSrc).toMatch(/^\/media\/demos\/[a-z-]+-(right|peak)-v\d+\.webp$/)
      if (demo.avoidThumbSrc) {
        expect(demo.avoidThumbSrc).toMatch(/^\/media\/demos\/[a-z-]+-avoid-v\d+\.webp$/)
      }
      expect(demo.cols * demo.rows).toBe(demo.frameCount)
      expect(demo.frameWidth).toBe(480)
      expect(demo.frameHeight).toBe(270)
      expect(demo.anchors.axisX).toBeGreaterThanOrEqual(0)
      expect(demo.anchors.axisX).toBeLessThanOrEqual(1)
      expect(demo.anchors.referenceY).toBeGreaterThanOrEqual(0)
      expect(demo.anchors.referenceY).toBeLessThanOrEqual(1)
    }
  })

  it('scrubs monotonically forward on exhale, locks at peak hold, and reverses smoothly on inhale', () => {
    const exhaleSamples = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.5, 0.85, 1].map((p) =>
      computeMotionFrameIndex('exhale', p, 24, false)
    )
    expect(exhaleSamples[0]).toBe(0)
    for (let i = 1; i < exhaleSamples.length; i += 1) {
      expect(exhaleSamples[i]).toBeGreaterThanOrEqual(exhaleSamples[i - 1])
    }
    expect(computeMotionFrameIndex('exhale', 0.3, 24, false)).toBe(23)
    expect(computeMotionFrameIndex('exhale', 0.65, 24, false)).toBe(23)
    expect(computeMotionFrameIndex('exhale', 1.0, 24, false)).toBe(23)

    const inhaleSamples = [0, 0.1, 0.2, 0.3, 0.4, 0.45, 0.75, 1].map((p) =>
      computeMotionFrameIndex('inhale', p, 24, false)
    )
    expect(inhaleSamples[0]).toBe(23)
    for (let i = 1; i < inhaleSamples.length; i += 1) {
      expect(inhaleSamples[i]).toBeLessThanOrEqual(inhaleSamples[i - 1])
    }
    expect(computeMotionFrameIndex('inhale', 0.45, 24, false)).toBe(0)
    expect(computeMotionFrameIndex('inhale', 1.0, 24, false)).toBe(0)
  })

  it('maps transition cueing (0->23), holding (locked 23), and centering (23->0) deterministically', () => {
    const cueSamples = [0, 0.2, 0.4, 0.6, 0.78, 1].map((p) =>
      computeTransitionFrameIndex('cueing', p, 24, false)
    )
    expect(cueSamples[0]).toBe(0)
    expect(cueSamples[cueSamples.length - 1]).toBe(23)
    for (let i = 1; i < cueSamples.length; i += 1) {
      expect(cueSamples[i]).toBeGreaterThanOrEqual(cueSamples[i - 1])
    }

    // Holding stays strictly frozen on peak frame 23
    for (const p of [0, 0.33, 0.77, 1]) {
      expect(computeTransitionFrameIndex('holding', p, 24, false)).toBe(23)
    }

    // Centering unwinds monotonically from 23 -> 0
    const returnSamples = [0, 0.2, 0.4, 0.6, 0.82, 1].map((p) =>
      computeTransitionFrameIndex('centering', p, 24, false)
    )
    expect(returnSamples[0]).toBe(23)
    expect(returnSamples[returnSamples.length - 1]).toBe(0)
    for (let i = 1; i < returnSamples.length; i += 1) {
      expect(returnSamples[i]).toBeLessThanOrEqual(returnSamples[i - 1])
    }

    // Reduced motion strictly snaps between 23 and 0
    expect(computeTransitionMotionRatio('cueing', 0.1, true)).toBe(1)
    expect(computeTransitionMotionRatio('holding', 0.5, true)).toBe(1)
    expect(computeTransitionMotionRatio('centering', 0.1, true)).toBe(0)
  })

  it('resolves left/right transition side consistently including during centering unwind', () => {
    expect(resolveTransitionSide({ directionCue: 'left', newsIndex: 0 })).toBe('left')
    expect(resolveTransitionSide({ directionCue: 'right', newsIndex: 1 })).toBe('right')
    expect(resolveTransitionSide({ directionCue: 'center', newsIndex: 0 })).toBe('left')
    expect(resolveTransitionSide({ directionCue: 'center', newsIndex: 1 })).toBe('right')
    expect(resolveTransitionSide({ directionCue: 'center', newsIndex: 6 })).toBe('left')
    expect(resolveTransitionSide({ directionCue: 'center', newsIndex: 7 })).toBe('right')
  })

  it('snaps strictly between start (0) and peak (23) under prefers-reduced-motion', () => {
    for (const p of [0, 0.12, 0.5, 0.99]) {
      expect(computeMotionFrameIndex('exhale', p, 24, true)).toBe(23)
      expect(computeMotionFrameIndex('inhale', p, 24, true)).toBe(0)
      expect(computeMotionFrameIndex('neutral', p, 24, true)).toBe(0)
    }
  })

  it('clamps non-finite and out-of-range inputs safely within [0, frameCount - 1]', () => {
    expect(computeMotionRatio('exhale', Number.NaN, false)).toBe(0)
    expect(computeMotionRatio('exhale', -5, false)).toBe(0)
    expect(computeMotionRatio('exhale', 99, false)).toBe(1)
    expect(computeMotionFrameIndex('exhale', Number.POSITIVE_INFINITY, 24, false)).toBe(0)
    expect(computeMotionFrameIndex('inhale', -2, 24, false)).toBe(23)
    expect(computeMotionFrameIndex('exhale', 0.5, 1, false)).toBe(0)
    expect(computeTransitionFrameIndex('cueing', Number.NaN, 24, false)).toBe(0)
  })
})
