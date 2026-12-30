import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { I18nProvider } from '@/src/lib/i18n'
import { detectInitialLanguage, saveExplicitLanguage } from '@/src/lib/lab-storage'
import type { Language } from '@/src/types/brief'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia(REDUCED_MOTION_QUERY)
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

interface AppPreferencesContextValue {
  language: Language
  setLanguage: (lang: Language) => void
  prefersReducedMotion: boolean
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null)

export function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(detectInitialLanguage)

  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  )

  const setLanguage = useCallback((next: Language) => {
    saveExplicitLanguage(next)
    setLanguageState(next)
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
  }, [language])

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      language,
      setLanguage,
      prefersReducedMotion,
    }),
    [language, setLanguage, prefersReducedMotion]
  )

  return (
    <AppPreferencesContext.Provider value={value}>
      <I18nProvider language={language}>{children}</I18nProvider>
    </AppPreferencesContext.Provider>
  )
}

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext)
  if (!ctx) {
    throw new Error('useAppPreferences must be used inside AppPreferencesProvider')
  }
  return ctx
}
