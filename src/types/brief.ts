export type Language = 'zh' | 'en'

export type ThemePreference = 'light' | 'dark' | 'system'

export type BriefLanguage = 'zh' | 'en'

export type BriefProvider =
  '60s-worker' | 'jsdelivr' | 'github-raw' | 'bbc-rss' | 'npr-rss' | 'fallback'

export interface BriefItem {
  id: string
  title: string
  description?: string
  url?: string
  source: string
  publishedAt?: string
}

export interface BriefApiResponse {
  ok: true
  lang: BriefLanguage
  date: string
  dayOfWeek?: string
  lunarDate?: string
  tip?: string
  sourceName: string
  provider: BriefProvider
  fallbackUsed: boolean
  generatedAt: string
  items: BriefItem[]
}
