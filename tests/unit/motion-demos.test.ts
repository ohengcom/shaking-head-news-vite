import { describe, expect, it } from 'vitest'
import { MOTION_DEMOS, computeMotionFrameIndex, computeMotionRatio } from '@/src/lib/motion-demos'

describe('motion-demos manifest & breath-sync frame mapping', () => {
  it('declares valid 6x4 WebP filmstrips and normalized HUD anchors for both exercises', () => {
    for (const demo of Object.values(MOTION_DEMOS)) {
      expect(demo.filmstripSrc).toMatch(/^\/media\/demos\/[a-z-]+-filmstrip-v\d+\.webp$/)
      expect(demo.posterSrc).toMatch(/^\/media\/demos\/[a-z-]+-poster-v\d+\.webp$/)
      expect(demo.rightThumbSrc).toMatch(/^\/media\/demos\/[a-z-]+-right-v\d+\.webp$/)
      expect(demo.avoidThumbSrc).toMatch(/^\/media\/demos\/[a-z-]+-avoid-v\d+\.webp$/)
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
    // Exhale glide (0..0.30) rises monotonically to frame 23
    const exhaleSamples = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.5, 0.85, 1].map((p) =>
      computeMotionFrameIndex('exhale', p, 24, false)
    )
    expect(exhaleSamples[0]).toBe(0)
    for (let i = 1; i < exhaleSamples.length; i += 1) {
      expect(exhaleSamples[i]).toBeGreaterThanOrEqual(exhaleSamples[i - 1])
    }
    // Peak hold lock for progress >= 0.30
    expect(computeMotionFrameIndex('exhale', 0.3, 24, false)).toBe(23)
    expect(computeMotionFrameIndex('exhale', 0.65, 24, false)).toBe(23)
    expect(computeMotionFrameIndex('exhale', 1.0, 24, false)).toBe(23)

    // Inhale release (0..0.45) decreases monotonically back to frame 0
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
  })
})
