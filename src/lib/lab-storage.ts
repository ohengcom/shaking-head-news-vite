/**
 * Local-only preferences, non-anxiety Feel Check storage, and browser brief
 * caching for Cloudflare Desktop Neck Lab v2.
 *
 * Caching today's Chinese brief (per Shanghai calendar day / 6h) and English
 * brief (30 min) in browser localStorage cuts repeat reloads and multi-break
 * sessions to zero extra Worker invocations on Cloudflare Workers Free Plan.
 */

import type { ExerciseId } from '@/src/data/authority-exercises'
import {
  clampNumber,
  sanitizeBlock3Exercise,
  type DisplayPreset,
  type ReadingMode,
} from '@/src/lib/routine-engine'
import type { BriefApiResponse, BriefLanguage, Language } from '@/src/types/brief'

export const LAB_STORAGE_KEYS = {
  prefs: 'shn_cf_lab_prefs_v3',
  feelChecks: 'shn_cf_lab_feel_checks_v2',
  lang: 'shn_cf_lang_v2',
  langExplicit: 'shn_cf_lang_explicit_v2',
  briefPrefix: 'shn_cf_brief_cache_v2:',
} as const

export interface LabPrefs {
  readingMode: ReadingMode
  classicTiltDeg: number
  displayPreset: DisplayPreset | null
  soundEnabled: boolean
  voiceEnabled: boolean
  block3Exercise: ExerciseId
  breakIntervalMinutes: 25 | 30
}

export const DEFAULT_LAB_PREFS: LabPrefs = {
  readingMode: 'classic_tilt',
  classicTiltDeg: 45,
  displayPreset: null,
  soundEnabled: true,
  voiceEnabled: true,
  block3Exercise: 'lateral_flexion',
  breakIntervalMinutes: 30,
}

export type FeelRating = 'relieved' | 'neutral' | 'tight'

export interface FeelCheckEntry {
  timestamp: number
  mode: ReadingMode
  tiltDeg: number
  rating: FeelRating
}

export interface FeelCheckSummary {
  total: number
  scientific: { total: number; relieved: number; neutral: number; tight: number }
  classicTilt: { total: number; relieved: number; neutral: number; tight: number }
}

interface CachedBriefRecord {
  savedAt: number
  shanghaiDay: string
  payload: BriefApiResponse
}

const ZH_CLIENT_CACHE_TTL_MS = 6 * 60 * 60 * 1000 // 6h within same Shanghai day
const EN_CLIENT_CACHE_TTL_MS = 30 * 60 * 1000 // 30m

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function getShanghaiDayKey(nowMs = Date.now()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(nowMs))
  } catch {
    return new Date(nowMs).toISOString().slice(0, 10)
  }
}

export function loadLabPrefs(): LabPrefs {
  const storage = getStorage()
  if (!storage) return { ...DEFAULT_LAB_PREFS }
  try {
    const raw = storage.getItem(LAB_STORAGE_KEYS.prefs)
    if (!raw) return { ...DEFAULT_LAB_PREFS }
    const parsed = JSON.parse(raw) as Partial<LabPrefs>
    const readingMode: ReadingMode =
      parsed.readingMode === 'scientific' ? 'scientific' : 'classic_tilt'
    const displayPreset: DisplayPreset | null =
      parsed.displayPreset === 'laptop' ||
      parsed.displayPreset === 'desktop' ||
      parsed.displayPreset === 'ultrawide'
        ? parsed.displayPreset
        : null
    return {
      readingMode,
      classicTiltDeg: clampNumber(
        typeof parsed.classicTiltDeg === 'number'
          ? Math.round(parsed.classicTiltDeg)
          : DEFAULT_LAB_PREFS.classicTiltDeg,
        10,
        45
      ),
      displayPreset,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_LAB_PREFS.soundEnabled,
      voiceEnabled:
        typeof parsed.voiceEnabled === 'boolean'
          ? parsed.voiceEnabled
          : DEFAULT_LAB_PREFS.voiceEnabled,
      block3Exercise: parsed.block3Exercise
        ? sanitizeBlock3Exercise(parsed.block3Exercise)
        : DEFAULT_LAB_PREFS.block3Exercise,
      breakIntervalMinutes: parsed.breakIntervalMinutes === 25 ? 25 : 30,
    }
  } catch {
    return { ...DEFAULT_LAB_PREFS }
  }
}

export function saveLabPrefs(prefs: LabPrefs): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(LAB_STORAGE_KEYS.prefs, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function loadFeelChecks(): FeelCheckEntry[] {
  const storage = getStorage()
  if (!storage) return []
  try {
    const raw = storage.getItem(LAB_STORAGE_KEYS.feelChecks)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is FeelCheckEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.timestamp === 'number' &&
        (item.mode === 'scientific' || item.mode === 'classic_tilt') &&
        typeof item.tiltDeg === 'number' &&
        (item.rating === 'relieved' || item.rating === 'neutral' || item.rating === 'tight')
    )
  } catch {
    return []
  }
}

export function appendFeelCheck(
  entry: Omit<FeelCheckEntry, 'timestamp'> & { timestamp?: number }
): FeelCheckEntry[] {
  const current = loadFeelChecks()
  const stamped: FeelCheckEntry = {
    timestamp: entry.timestamp ?? Date.now(),
    mode: entry.mode,
    tiltDeg: entry.tiltDeg,
    rating: entry.rating,
  }
  const next = [...current, stamped].slice(-40)
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(LAB_STORAGE_KEYS.feelChecks, JSON.stringify(next))
    } catch {
      // Ignore quota errors.
    }
  }
  return next
}

export function summarizeFeelChecks(entries: FeelCheckEntry[]): FeelCheckSummary {
  const summary: FeelCheckSummary = {
    total: entries.length,
    scientific: { total: 0, relieved: 0, neutral: 0, tight: 0 },
    classicTilt: { total: 0, relieved: 0, neutral: 0, tight: 0 },
  }

  for (const item of entries) {
    const bucket = item.mode === 'classic_tilt' ? summary.classicTilt : summary.scientific
    bucket.total += 1
    bucket[item.rating] += 1
  }

  return summary
}

export function detectInitialLanguage(): Language {
  const storage = getStorage()
  if (storage) {
    try {
      const saved = storage.getItem(LAB_STORAGE_KEYS.lang)
      if (saved === 'zh' || saved === 'en') {
        return saved
      }
      // Migrate legacy v1 app-locale key if present
      const legacy = storage.getItem('app-locale')
      if (legacy === 'zh' || legacy === 'en') {
        return legacy
      }
    } catch {
      // Ignore storage access errors.
    }
  }

  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
  }
  return 'zh'
}

export function saveExplicitLanguage(lang: Language): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(LAB_STORAGE_KEYS.lang, lang)
    storage.setItem(LAB_STORAGE_KEYS.langExplicit, '1')
  } catch {
    // Ignore storage quota errors.
  }
}

export function loadCachedBrief(lang: BriefLanguage, nowMs = Date.now()): BriefApiResponse | null {
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(`${LAB_STORAGE_KEYS.briefPrefix}${lang}`)
    if (!raw) return null
    const record = JSON.parse(raw) as Partial<CachedBriefRecord>
    if (
      typeof record.savedAt !== 'number' ||
      !record.payload ||
      record.payload.ok !== true ||
      !Array.isArray(record.payload.items) ||
      record.payload.items.length === 0
    ) {
      return null
    }

    const ttlMs = lang === 'zh' ? ZH_CLIENT_CACHE_TTL_MS : EN_CLIENT_CACHE_TTL_MS
    const ageMs = nowMs - record.savedAt
    if (ageMs < 0 || ageMs >= ttlMs) {
      return null
    }

    // For Chinese daily 60s brief, also invalidate cleanly across Shanghai midnight.
    if (lang === 'zh' && record.shanghaiDay && record.shanghaiDay !== getShanghaiDayKey(nowMs)) {
      return null
    }

    return record.payload
  } catch {
    return null
  }
}

export function saveCachedBrief(
  lang: BriefLanguage,
  payload: BriefApiResponse,
  nowMs = Date.now()
): void {
  if (!payload.ok || payload.items.length === 0 || payload.provider === 'fallback') return
  const storage = getStorage()
  if (!storage) return
  try {
    const record: CachedBriefRecord = {
      savedAt: nowMs,
      shanghaiDay: getShanghaiDayKey(nowMs),
      payload,
    }
    storage.setItem(`${LAB_STORAGE_KEYS.briefPrefix}${lang}`, JSON.stringify(record))
  } catch {
    // Ignore quota errors cleanly.
  }
}
