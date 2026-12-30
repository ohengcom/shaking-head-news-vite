import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LAB_PREFS,
  appendFeelCheck,
  loadCachedBrief,
  loadFeelChecks,
  loadLabPrefs,
  saveCachedBrief,
  saveLabPrefs,
  summarizeFeelChecks,
} from '@/src/lib/lab-storage'
import type { BriefApiResponse } from '@/src/types/brief'

function sampleBrief(lang: 'zh' | 'en'): BriefApiResponse {
  return {
    ok: true,
    lang,
    date: '2026-12-30',
    sourceName: lang === 'zh' ? '每日 60s 简报' : 'BBC Top Stories',
    provider: lang === 'zh' ? '60s-worker' : 'bbc-rss',
    fallbackUsed: false,
    generatedAt: '2026-12-30T08:00:00.000Z',
    items: [
      {
        id: `${lang}-1`,
        title: lang === 'zh' ? '测试中文简报条目' : 'Test English headline',
        source: lang === 'zh' ? '每日 60s 简报' : 'BBC Top Stories',
      },
    ],
  }
}

describe('lab-storage preferences, feel checks, and client brief cache', () => {
  it('clamps and persists lab preferences safely', () => {
    expect(loadLabPrefs()).toEqual(DEFAULT_LAB_PREFS)

    saveLabPrefs({
      readingMode: 'classic_tilt',
      classicTiltDeg: 99,
      displayPreset: 'ultrawide',
      soundEnabled: false,
      voiceEnabled: false,
      block3Exercise: 'shoulder_shrug_drop',
      breakIntervalMinutes: 25,
    })

    const loaded = loadLabPrefs()
    expect(loaded.readingMode).toBe('classic_tilt')
    expect(loaded.classicTiltDeg).toBe(45)
    expect(loaded.displayPreset).toBe('ultrawide')
    expect(loaded.soundEnabled).toBe(false)
    expect(loaded.voiceEnabled).toBe(false)
    expect(loaded.block3Exercise).toBe('shoulder_shrug_drop')
    expect(loaded.breakIntervalMinutes).toBe(25)
  })

  it('caps feel check logs at 40 entries and summarizes by reading mode', () => {
    for (let i = 0; i < 45; i += 1) {
      appendFeelCheck({
        mode: i % 2 === 0 ? 'scientific' : 'classic_tilt',
        tiltDeg: i % 2 === 0 ? 0 : 15,
        rating: i % 3 === 0 ? 'relieved' : 'neutral',
        timestamp: 1_700_000_000_000 + i * 1000,
      })
    }

    const entries = loadFeelChecks()
    expect(entries).toHaveLength(40)
    const summary = summarizeFeelChecks(entries)
    expect(summary.total).toBe(40)
    expect(summary.scientific.total).toBe(20)
    expect(summary.classicTilt.total).toBe(20)
  })

  it('caches zh brief within the same Shanghai day and invalidates across Shanghai midnight', () => {
    const beforeMidnight = Date.parse('2026-12-30T15:30:00.000Z') // 23:30 Shanghai
    const afterMidnight = Date.parse('2026-12-30T16:10:00.000Z') // 00:10 next Shanghai day

    saveCachedBrief('zh', sampleBrief('zh'), beforeMidnight)
    expect(loadCachedBrief('zh', beforeMidnight + 5 * 60 * 1000)?.items[0]?.title).toBe(
      '测试中文简报条目'
    )
    expect(loadCachedBrief('zh', afterMidnight)).toBeNull()
  })

  it('caches en brief for 30 minutes and expires afterward', () => {
    const t0 = Date.parse('2026-12-30T08:00:00.000Z')
    saveCachedBrief('en', sampleBrief('en'), t0)

    expect(loadCachedBrief('en', t0 + 20 * 60 * 1000)?.items[0]?.title).toBe(
      'Test English headline'
    )
    expect(loadCachedBrief('en', t0 + 31 * 60 * 1000)).toBeNull()
  })
})
