import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BookOpen,
  Heart,
  Info,
  Languages,
  Menu,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { useAppPreferences } from '@/src/components/app-preferences-provider'
import { RuntimeRecovery } from '@/src/components/runtime-recovery'
import { useTheme } from '@/src/components/theme-provider'
import { Button } from '@/src/components/ui/button'
import { useI18n } from '@/src/lib/i18n'
import { cn } from '@/src/lib/utils'

const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '2027.1.3'

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.71.5.1.68-.22.68-.49v-1.9c-2.78.62-3.37-1.22-3.37-1.22-.45-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.86.09-.67.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.95c.85 0 1.7.12 2.5.35 1.9-1.33 2.74-1.05 2.74-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.95.68 1.91v2.8c0 .27.18.59.69.49A10.08 10.08 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z" />
    </svg>
  )
}

let cachedDisplayTransitionSupport: boolean | undefined

function supportsTopLayerExitAnimation(): boolean {
  if (typeof window === 'undefined' || !document.body) return false
  if (!window.CSS?.supports?.('overlay', 'auto')) return false
  if (cachedDisplayTransitionSupport !== undefined) return cachedDisplayTransitionSupport
  if (!window.CSS.supports('transition-behavior', 'allow-discrete')) {
    cachedDisplayTransitionSupport = false
    return false
  }
  const probe = document.createElement('div')
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;'
  document.body.appendChild(probe)
  void getComputedStyle(probe).display
  probe.style.display = 'none'
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block'
  probe.remove()
  return cachedDisplayTransitionSupport
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { t, language } = useI18n()
  const { setLanguage } = useAppPreferences()
  const { theme, setTheme } = useTheme()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const drawerRef = useRef<HTMLDialogElement | null>(null)
  const drawerSheetRef = useRef<HTMLElement | null>(null)
  const drawerId = useId()

  const openDrawer = useCallback(() => {
    const dialog = drawerRef.current
    if (!dialog || dialog.open) return
    dialog.removeAttribute('data-closing')
    dialog.showModal()
    setDrawerOpen(true)
  }, [])

  const closeDrawer = useCallback(async () => {
    const dialog = drawerRef.current
    if (!dialog || !dialog.open) return
    if (dialog.hasAttribute('data-closing')) return

    if (!supportsTopLayerExitAnimation()) {
      dialog.setAttribute('data-closing', '')
      const animations = dialog.getAnimations({ subtree: true })
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ])
      }
      if (!dialog.hasAttribute('data-closing')) return
      dialog.removeAttribute('data-closing')
    }

    if (dialog.open) {
      dialog.close()
    }
    setDrawerOpen(false)
  }, [])

  useEffect(() => {
    const dialog = drawerRef.current
    if (dialog?.open) {
      dialog.removeAttribute('data-closing')
      dialog.close()
      queueMicrotask(() => setDrawerOpen(false))
    }
  }, [pathname])

  const navItems = [
    { to: '/', label: t('navBreak'), icon: Sparkles },
    { to: '/guide', label: t('navGuide'), icon: BookOpen },
    { to: '/about', label: t('navAbout'), icon: Info },
  ]

  const cycleTheme = () => {
    const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
    setTheme(next)
  }

  const toggleLanguage = () => {
    setLanguage(language === 'zh' ? 'en' : 'zh')
  }

  const themeLabel =
    theme === 'dark' ? t('themeDark') : theme === 'light' ? t('themeLight') : t('themeSystem')

  // Homepage (`/`) is a pure 100dvh full-viewport Zen Editorial canvas with its own unified 48px bar.
  if (pathname === '/') {
    return (
      <>
        <RuntimeRecovery />
        <a
          href="#main-content"
          className="sr-only fixed top-3 left-3 z-[100] rounded-lg bg-[hsl(var(--primary))] px-3.5 py-2 text-sm font-medium text-[hsl(var(--primary-foreground))] focus:not-sr-only focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
        >
          {t('skipToContent')}
        </a>
        <div
          id="main-content"
          tabIndex={-1}
          className="h-dvh w-full overflow-hidden bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:outline-none"
        >
          {children}
        </div>
      </>
    )
  }

  return (
    <>
      <RuntimeRecovery />
      <div className="flex min-h-screen flex-col overflow-x-clip text-[hsl(var(--foreground))]">
        <a
          href="#main-content"
          className="sr-only fixed top-3 left-3 z-[100] rounded-xl bg-[hsl(var(--primary))] px-3.5 py-2 text-sm font-medium text-[hsl(var(--primary-foreground))] shadow-[var(--shadow-lg)] focus:not-sr-only focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
        >
          {t('skipToContent')}
        </a>

        {/* Compact Single-Row Soft-UI Glass Header */}
        <div className="sticky top-3 z-40 mx-auto w-full max-w-6xl px-3 sm:px-6">
          <header className="shn-glass-surface flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-[hsl(var(--border)/0.85)] bg-[hsl(var(--card)/0.88)] px-3.5 py-2 shadow-[var(--shadow-lg)] backdrop-blur-xl transition-[border-color,box-shadow,background-color] duration-200 sm:px-5">
            <div className="flex items-center gap-4 lg:gap-6">
              <Link
                to="/"
                className="group flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
              >
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-[hsl(var(--primary)/0.1)] shadow-[var(--shadow-sm)] ring-1 ring-[hsl(var(--primary)/0.2)] transition-shadow group-hover:shadow-[var(--shadow-md)]">
                  <img src="/icon.svg" alt="" aria-hidden="true" className="h-9 w-9" />
                </span>
                <div className="leading-snug">
                  <div className="text-[0.9375rem] font-semibold tracking-[-0.01em]">
                    {t('brandName')}
                  </div>
                  <div className="hidden text-xs font-normal text-[hsl(var(--muted-foreground))] sm:block">
                    {t('brandSub')}
                  </div>
                </div>
              </Link>

              <nav
                className="hidden items-center gap-1 rounded-xl bg-[hsl(var(--surface-subtle)/0.75)] p-1 md:flex"
                aria-label={t('navLabel')}
              >
                {navItems.map((item) => {
                  const Icon = item.icon
                  const active = pathname === item.to
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.8125rem] font-medium transition-[color,background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none',
                        active
                          ? 'bg-[hsl(var(--card))] font-semibold text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                          : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="shn-trim-text">{item.label}</span>
                    </Link>
                  )
                })}
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleLanguage}
                aria-label={t('switchLang')}
                title={language === 'zh' ? 'Switch to English' : '切换为中文'}
                className="min-h-9 gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
              >
                <Languages className="h-4 w-4" aria-hidden="true" />
                <span className="shn-trim-text">{language === 'zh' ? 'EN' : '中文'}</span>
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={cycleTheme}
                aria-label={`${t('switchTheme')} (${themeLabel})`}
                title={`${t('switchTheme')}: ${themeLabel}`}
                className="rounded-xl text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
              >
                {theme === 'dark' ? (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                ) : theme === 'light' ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Monitor className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>

              <a
                href="https://github.com/ohengcom/shaking-head-news-vite"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('footerGithub')}
                title="GitHub"
                className="hidden h-9 w-9 items-center justify-center rounded-xl text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none sm:inline-flex"
              >
                <GitHubIcon className="h-4 w-4" />
              </a>

              <div className="md:hidden">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={openDrawer}
                  aria-label={t('openMenu')}
                  aria-expanded={drawerOpen}
                  aria-controls={drawerId}
                  className="rounded-xl"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </header>
        </div>

        {/* Native Top-Layer Modal <dialog> Mobile Navigation Drawer */}
        <dialog
          id={drawerId}
          ref={drawerRef}
          aria-label={t('mobileNavLabel')}
          className="shn-mobile-drawer"
          onClose={() => setDrawerOpen(false)}
          onCancel={(event) => {
            if (event.cancelable) {
              event.preventDefault()
              void closeDrawer()
            }
          }}
          onClick={(event) => {
            if (drawerSheetRef.current && !drawerSheetRef.current.contains(event.target as Node)) {
              void closeDrawer()
            }
          }}
        >
          <nav
            ref={drawerSheetRef}
            aria-label={t('mobileNavLabel')}
            className="shn-drawer-sheet flex flex-col border-r border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 text-[hsl(var(--foreground))] shadow-[var(--shadow-lg)]"
          >
            <div className="mb-5 flex items-center justify-between border-b border-[hsl(var(--border))] pb-4">
              <div className="flex items-center gap-2.5">
                <img src="/icon.svg" alt="" aria-hidden="true" className="h-8 w-8 rounded-lg" />
                <div className="leading-tight">
                  <div className="text-sm font-bold">{t('brandName')}</div>
                  <div className="text-[11px] text-[hsl(var(--muted-foreground))]">
                    {t('brandSub')}
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void closeDrawer()}
                aria-label={t('closeMenu')}
                autoFocus
                className="rounded-xl"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>

            <ul className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = pathname === item.to
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={() => void closeDrawer()}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                        active
                          ? 'bg-[hsl(var(--primary)/0.12)] font-semibold text-[hsl(var(--primary))]'
                          : 'text-[hsl(var(--foreground))] hover:bg-[hsl(var(--accent))]'
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>

            <div className="mt-auto border-t border-[hsl(var(--border))] pt-4 text-xs text-[hsl(var(--muted-foreground))]">
              <p className="leading-relaxed">{t('nonMedicalNotice')}</p>
            </div>
          </nav>
        </dialog>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 pt-5 pb-12 focus:outline-none sm:px-6 sm:pt-6"
        >
          {children}
        </main>

        {/* Clean Dual-Column Soft-UI Footer (aligned with Google v2 — zero ICP, zero AdSense) */}
        <footer className="mt-auto border-t border-[hsl(var(--border)/0.85)] bg-[hsl(var(--card)/0.65)] backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-[hsl(var(--muted-foreground))] sm:flex-row sm:px-6">
            <div className="flex flex-col items-center gap-1 text-center sm:items-start sm:text-left">
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 font-medium text-[hsl(var(--foreground)/0.85)] sm:justify-start">
                <Heart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                <span>{t('footerMadeWith')}</span>
                <span aria-hidden="true">·</span>
                <span className="shn-num text-xs text-[hsl(var(--muted-foreground))]">
                  v{APP_VERSION}
                </span>
              </div>
              <p>{t('nonMedicalNotice')}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link to="/guide" className="transition-colors hover:text-[hsl(var(--primary))]">
                {t('navGuide')}
              </Link>
              <Link to="/about" className="transition-colors hover:text-[hsl(var(--primary))]">
                {t('navAbout')}
              </Link>
              <a
                href="https://github.com/ohengcom/shaking-head-news-vite"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[hsl(var(--primary))]"
              >
                <GitHubIcon className="h-3.5 w-3.5" />
                <span>{t('footerGithub')}</span>
              </a>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}
