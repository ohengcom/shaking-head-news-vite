import { useEffect, useSyncExternalStore } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRotationStore } from '@/lib/stores/rotation-store'
import { usePathname } from '@/lib/router'
import { useTranslations } from '@/lib/i18n'

const EXCLUDED_PATH_PATTERN = /(^|\/)(settings|rss)(\/|$)/
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const INTERACTIVE_SELECTOR =
  'a[href], button, input, textarea, select, summary, [role="button"], [role="link"], [role="switch"], [role="slider"], [role="tab"], [role="menuitem"], [role="combobox"], [role="checkbox"], [role="option"]'

function subscribeToReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {}
  }

  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY)
  mediaQuery.addEventListener('change', callback)
  return () => mediaQuery.removeEventListener('change', callback)
}

function getReducedMotionSnapshot() {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia(REDUCED_MOTION_QUERY).matches
    : false
}

const getServerReducedMotionSnapshot = () => false

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  if (target.isContentEditable) {
    return true
  }

  return target.closest(INTERACTIVE_SELECTOR) !== null
}

function isInsideDialog(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('[role="dialog"], dialog') !== null
}

export function RotationQuickBar() {
  const isPaused = useRotationStore((state) => state.isPaused)
  const togglePause = useRotationStore((state) => state.togglePause)
  const setAngle = useRotationStore((state) => state.setAngle)
  const pathname = usePathname()
  const t = useTranslations('rotation')
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot
  )

  const isExcluded = EXCLUDED_PATH_PATTERN.test(pathname || '') || prefersReducedMotion

  useEffect(() => {
    if (isExcluded) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || event.defaultPrevented) {
        return
      }

      if (isInteractiveTarget(event.target) || isInsideDialog(event.target)) {
        return
      }

      event.preventDefault()
      togglePause()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isExcluded, togglePause])

  if (isExcluded) {
    return null
  }

  return (
    <div
      className="bg-card/90 border-border fixed right-4 bottom-4 z-50 flex items-center gap-1 rounded-full border px-2 py-1 shadow-lg backdrop-blur"
      data-testid="rotation-quick-bar"
    >
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={togglePause}
        aria-label={isPaused ? t('resume') : t('pause')}
      >
        {isPaused ? (
          <Play className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Pause className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => setAngle(0)}
        aria-label={t('resetAngle')}
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span className="text-muted-foreground hidden pr-2 pl-1 text-xs sm:inline">
        {t('shortcutHint')}
      </span>
    </div>
  )
}
