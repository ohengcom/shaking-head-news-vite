import { describe, expect, it } from 'vitest'
import {
  AUTHORITY_EXERCISES,
  AVOID_MOVEMENTS,
  BIBLIOGRAPHY,
  DISCLAIMER,
  ERGONOMIC_CHECKLIST,
  RED_FLAGS,
  REPLACEABLE_BLOCK3_EXERCISES,
  SCIENCE_PRINCIPLES,
  SCREEN_TILT_EVIDENCE_NOTE,
  getAllBibliographyList,
  getSourcesByIds,
} from '@/src/data/authority-exercises'
import {
  DEFAULT_ROUTINE_CONFIG,
  TOTAL_ROUTINE_SECONDS,
  computeSafeCardGeometry,
  evaluateRoutineFrame,
  recommendDisplayPreset,
  type CardAnchor,
  type DisplayPreset,
  type ReadingMode,
} from '@/src/lib/routine-engine'

describe('authority-exercises bilingual & URL hygiene', () => {
  it('contains only verified HTTPS URLs with no duplicate bibliography URLs', () => {
    const entries = getAllBibliographyList()
    expect(entries.length).toBeGreaterThanOrEqual(18)

    const seenUrls = new Set<string>()
    for (const entry of entries) {
      expect(entry.url.startsWith('https://'), `Non-HTTPS URL in ${entry.id}: ${entry.url}`).toBe(
        true
      )
      expect(seenUrls.has(entry.url), `Duplicate bibliography URL: ${entry.url}`).toBe(false)
      seenUrls.add(entry.url)
      expect(entry.org.zh.trim().length).toBeGreaterThan(0)
      expect(entry.org.en.trim().length).toBeGreaterThan(0)
      expect(entry.title.trim().length).toBeGreaterThan(0)
    }
  })

  it('has complete bilingual copy and valid source references for all 7 exercises', () => {
    expect(AUTHORITY_EXERCISES).toHaveLength(7)

    for (const ex of AUTHORITY_EXERCISES) {
      expect(ex.name.zh.trim().length).toBeGreaterThan(0)
      expect(ex.name.en.trim().length).toBeGreaterThan(0)
      expect(ex.steps.zh.length).toBeGreaterThanOrEqual(2)
      expect(ex.steps.en.length).toBeGreaterThanOrEqual(2)
      expect(getSourcesByIds(ex.sourceIds).length).toBe(ex.sourceIds.length)
    }

    expect(AVOID_MOVEMENTS).toHaveLength(4)
    for (const item of AVOID_MOVEMENTS) {
      for (const sid of item.sourceIds) {
        expect(BIBLIOGRAPHY[sid]).toBeDefined()
      }
    }

    expect(RED_FLAGS.items.zh).toHaveLength(5)
    expect(RED_FLAGS.items.en).toHaveLength(5)
    expect(SCIENCE_PRINCIPLES).toHaveLength(4)
    expect(ERGONOMIC_CHECKLIST).toHaveLength(4)
    expect(DISCLAIMER.zh.length).toBeGreaterThan(10)
    expect(SCREEN_TILT_EVIDENCE_NOTE.en.length).toBeGreaterThan(10)
  })
})

describe('routine-engine safety invariants', () => {
  const modes: ReadingMode[] = ['scientific', 'classic_tilt']
  const reducedOptions = [false, true]

  it('strictly hides reading text during all cueing/centering/prep/far_gaze/complete frames', () => {
    for (const readingMode of modes) {
      for (const reducedMotion of reducedOptions) {
        for (const block3Exercise of REPLACEABLE_BLOCK3_EXERCISES) {
          const config = {
            ...DEFAULT_ROUTINE_CONFIG,
            readingMode,
            classicTiltDeg: 18,
            block3Exercise,
            reducedMotion,
          }

          let sawHolding = false
          let sawFarGaze = false

          for (let t = 0; t <= TOTAL_ROUTINE_SECONDS; t += 0.5) {
            const frame = evaluateRoutineFrame(t, config)

            if (
              frame.subPhase === 'cueing' ||
              frame.subPhase === 'centering' ||
              frame.phase === 'prep' ||
              frame.phase === 'far_gaze' ||
              frame.phase === 'complete'
            ) {
              expect(frame.showReadingText).toBe(false)
              expect(frame.cardTiltDeg).toBe(0)
            }

            if (readingMode === 'scientific' || reducedMotion) {
              expect(frame.cardTiltDeg).toBe(0)
            }

            if (frame.subPhase === 'holding') sawHolding = true
            if (frame.phase === 'far_gaze') sawFarGaze = true
          }

          expect(sawHolding).toBe(true)
          expect(sawFarGaze).toBe(true)
        }
      }
    }
  })

  it('applies exact signed static ±45° default tilt only during settled lateral_flexion hold in classic_tilt mode', () => {
    expect(DEFAULT_ROUTINE_CONFIG.readingMode).toBe('classic_tilt')
    expect(DEFAULT_ROUTINE_CONFIG.classicTiltDeg).toBe(45)

    const config = {
      ...DEFAULT_ROUTINE_CONFIG,
      block3Exercise: 'lateral_flexion' as const,
      reducedMotion: false,
    }

    // Block 3 starts at 136s:
    // Left round: 136..140 cueing (0 deg, hidden), 140..150 hold (-45 deg, shown), 150..153 centering (0 deg, hidden)
    // Right round: 153..157 cueing (0 deg, hidden), 157..167 hold (+45 deg, shown), 167..170 centering (0 deg, hidden)
    const cueLeft = evaluateRoutineFrame(138, config)
    expect(cueLeft.showReadingText).toBe(false)
    expect(cueLeft.cardTiltDeg).toBe(0)

    const holdLeft = evaluateRoutineFrame(144, config)
    expect(holdLeft.showReadingText).toBe(true)
    expect(holdLeft.cardTiltDeg).toBe(-45)

    const centerLeft = evaluateRoutineFrame(151.5, config)
    expect(centerLeft.showReadingText).toBe(false)
    expect(centerLeft.cardTiltDeg).toBe(0)

    const cueRight = evaluateRoutineFrame(155, config)
    expect(cueRight.showReadingText).toBe(false)
    expect(cueRight.cardTiltDeg).toBe(0)

    const holdRight = evaluateRoutineFrame(161, config)
    expect(holdRight.showReadingText).toBe(true)
    expect(holdRight.cardTiltDeg).toBe(45)

    const centerRight = evaluateRoutineFrame(168.5, config)
    expect(centerRight.showReadingText).toBe(false)
    expect(centerRight.cardTiltDeg).toBe(0)
  })

  it('uses contiguous newsIndex progression (0..7) across all stages without skipping indices', () => {
    for (const block3Exercise of REPLACEABLE_BLOCK3_EXERCISES) {
      const config = { ...DEFAULT_ROUTINE_CONFIG, block3Exercise }
      const seenIndices = new Set<number>()
      for (let t = 0; t <= TOTAL_ROUTINE_SECONDS; t += 1) {
        const frame = evaluateRoutineFrame(t, config)
        if (frame.showReadingText) {
          seenIndices.add(frame.newsIndex)
        }
      }
      expect(Array.from(seenIndices).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    }
  })

  it('recommends sensible display presets across desktop screen widths', () => {
    expect(recommendDisplayPreset(1280)).toBe('laptop')
    expect(recommendDisplayPreset(1440)).toBe('laptop')
    expect(recommendDisplayPreset(1920)).toBe('desktop')
    expect(recommendDisplayPreset(2560)).toBe('ultrawide')
    expect(recommendDisplayPreset(3440)).toBe('ultrawide')
  })
})

describe('computeSafeCardGeometry zero-clip rotated bounding box', () => {
  const stageViewports = [
    { name: '1280x720 laptop stage', w: 1120, h: 480 },
    { name: '1440x900 laptop stage', w: 1180, h: 540 },
    { name: '1920x1080 desktop stage', w: 1220, h: 580 },
    { name: '2560x1080 ultrawide stage', w: 1240, h: 560 },
    { name: '3440x1440 ultrawide stage', w: 1240, h: 640 },
  ]
  const presets: DisplayPreset[] = ['laptop', 'desktop', 'ultrawide']
  const anchors: CardAnchor[] = ['left', 'right', 'center', 'lower_center']
  const angles = [0, 10, 15, 20, 30, 45]

  it('never clips card bounding box outside safe stage margins across all resolutions and 0-45 deg tilt', () => {
    for (const vp of stageViewports) {
      for (const displayPreset of presets) {
        for (const anchor of anchors) {
          for (const tiltDeg of angles) {
            const geom = computeSafeCardGeometry({
              stageWidth: vp.w,
              stageHeight: vp.h,
              displayPreset,
              anchor,
              tiltDeg,
              estimatedCardHeight: 220,
            })

            expect(geom.bounds.left).toBeGreaterThanOrEqual(geom.padding.side - 1)
            expect(geom.bounds.right).toBeLessThanOrEqual(vp.w - geom.padding.side + 1)
            expect(geom.bounds.top).toBeGreaterThanOrEqual(geom.padding.top - 1)
            expect(geom.bounds.bottom).toBeLessThanOrEqual(vp.h - geom.padding.bottom + 1)
            expect(geom.cardWidth).toBeGreaterThanOrEqual(220)
            expect(geom.maxCardHeight).toBeGreaterThanOrEqual(115)
          }
        }
      }
    }
  })

  it('positions left and right anchors symmetrically', () => {
    const leftGeom = computeSafeCardGeometry({
      stageWidth: 1200,
      stageHeight: 560,
      displayPreset: 'desktop',
      anchor: 'left',
      tiltDeg: 0,
    })
    const rightGeom = computeSafeCardGeometry({
      stageWidth: 1200,
      stageHeight: 560,
      displayPreset: 'desktop',
      anchor: 'right',
      tiltDeg: 0,
    })

    expect(leftGeom.offsetX).toBeLessThan(-200)
    expect(rightGeom.offsetX).toBeGreaterThan(200)
    expect(leftGeom.offsetX).toBe(-rightGeom.offsetX)
  })
})
