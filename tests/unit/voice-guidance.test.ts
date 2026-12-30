import { describe, expect, it } from 'vitest'
import { REPLACEABLE_BLOCK3_EXERCISES } from '@/src/data/authority-exercises'
import { DEFAULT_LAB_PREFS } from '@/src/lib/lab-storage'
import {
  DEFAULT_ROUTINE_CONFIG,
  TOTAL_ROUTINE_SECONDS,
  evaluateRoutineFrame,
} from '@/src/lib/routine-engine'
import {
  estimateSpeechDurationSec,
  getVoiceCueText,
  pickBestVoice,
  type VoiceLike,
} from '@/src/lib/voice-guidance'

const INTENTIONAL_QUIET_KEYS = new Set([
  'rotation-1-hold',
  'rotation-2-hold',
  'rotation-3-hold',
  'block3-lat-1-hold',
  'block3-flex-1-hold',
])

describe('voice-guidance bilingual scripts & voice ranking', () => {
  it('enables voice guidance and 45° side tilt by default in lab preferences', () => {
    expect(DEFAULT_LAB_PREFS.voiceEnabled).toBe(true)
    expect(DEFAULT_LAB_PREFS.readingMode).toBe('classic_tilt')
    expect(DEFAULT_LAB_PREFS.classicTiltDeg).toBe(45)
  })

  it('covers every discrete audioCueKey and fits each spoken script inside its slot duration', () => {
    const step = 0.25
    const slotDurationByKey = new Map<string, number>()

    for (const block3Exercise of REPLACEABLE_BLOCK3_EXERCISES) {
      const config = {
        ...DEFAULT_ROUTINE_CONFIG,
        block3Exercise,
      }
      const perDrillCounts = new Map<string, number>()
      for (let t = 0; t < TOTAL_ROUTINE_SECONDS; t += step) {
        const frame = evaluateRoutineFrame(t + step / 2, config)
        perDrillCounts.set(frame.audioCueKey, (perDrillCounts.get(frame.audioCueKey) ?? 0) + step)
      }
      for (const [key, dur] of perDrillCounts.entries()) {
        const prev = slotDurationByKey.get(key)
        slotDurationByKey.set(key, prev === undefined ? dur : Math.min(prev, dur))
      }
      const endFrame = evaluateRoutineFrame(TOTAL_ROUTINE_SECONDS, config)
      if (!slotDurationByKey.has(endFrame.audioCueKey)) {
        slotDurationByKey.set(endFrame.audioCueKey, Infinity)
      }
    }

    expect(slotDurationByKey.size).toBeGreaterThanOrEqual(40)

    for (const [key, slotSec] of slotDurationByKey.entries()) {
      const zh = getVoiceCueText(key, 'zh')
      const en = getVoiceCueText(key, 'en')

      if (INTENTIONAL_QUIET_KEYS.has(key)) {
        expect(zh, `Expected ${key} (zh) to stay quiet for reading`).toBeNull()
        expect(en, `Expected ${key} (en) to stay quiet for reading`).toBeNull()
      } else {
        expect(zh, `Missing zh voice script for ${key}`).toBeTruthy()
        expect(en, `Missing en voice script for ${key}`).toBeTruthy()
        expect((zh ?? '').length).toBeLessThanOrEqual(45)
        expect((en ?? '').length).toBeLessThanOrEqual(110)

        if (Number.isFinite(slotSec)) {
          const zhEst = estimateSpeechDurationSec(zh ?? '', 'zh')
          const enEst = estimateSpeechDurationSec(en ?? '', 'en')
          expect(
            zhEst,
            `ZH cue "${key}" ("${zh}") estimated ${zhEst}s exceeds slot ${slotSec}s`
          ).toBeLessThanOrEqual(slotSec)
          expect(
            enEst,
            `EN cue "${key}" ("${en}") estimated ${enEst}s exceeds slot ${slotSec}s`
          ).toBeLessThanOrEqual(slotSec)
        }
      }
    }
  })

  it('prefers natural / neural voices matching the active language locale', () => {
    const mockVoices: VoiceLike[] = [
      { name: 'Microsoft Huihui Desktop', lang: 'zh-CN', localService: true },
      { name: 'Microsoft Xiaoxiao Online (Natural)', lang: 'zh-CN', localService: false },
      { name: 'Microsoft Yaoyao', lang: 'zh-HK', localService: true },
      { name: 'Microsoft David', lang: 'en-US', localService: true },
      { name: 'Microsoft Aria Online (Natural)', lang: 'en-US', localService: false },
      { name: 'Google UK English Female', lang: 'en-GB', localService: false },
    ]

    expect(pickBestVoice(mockVoices, 'zh')?.name).toBe('Microsoft Xiaoxiao Online (Natural)')
    expect(pickBestVoice(mockVoices, 'en')?.name).toBe('Microsoft Aria Online (Natural)')
    expect(pickBestVoice([{ name: 'French Voice', lang: 'fr-FR' }], 'zh')).toBeNull()
    expect(pickBestVoice([], 'en')).toBeNull()
  })
})
