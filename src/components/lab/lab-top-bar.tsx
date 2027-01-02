import { memo } from 'react'
import { Link } from 'react-router-dom'
import {
  AudioLines,
  BookOpen,
  Languages,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Newspaper,
  PictureInPicture2,
  SlidersHorizontal,
  Sun,
} from 'lucide-react'
import type { ReadingMode, RoutineBlockMeta, RoutinePhaseId } from '@/src/lib/routine-engine'
import { cn } from '@/src/lib/utils'
import type { Language } from '@/src/types/brief'

interface LabTopBarProps {
  brandName: string
  navLabel: string
  navGuide: string
  navAbout: string
  switchLangLabel: string
  switchThemeLabel: string
  language: Language
  theme: 'light' | 'dark' | 'system'
  briefCount: number
  mainPhases: RoutineBlockMeta[]
  phaseFillPcts: number[]
  remainingClock: string | null
  companionActive: boolean
  companionClock: string
  voiceSupported: boolean
  voiceEnabled: boolean
  readingMode: ReadingMode
  classicTiltDeg: number
  isFullscreen: boolean
  onResetToNeutral: () => void
  onOpenBriefs: () => void
  onJumpToPhase: (phaseId: Exclude<RoutinePhaseId, 'complete'>) => void
  onOpenSettings: () => void
  onToggleVoice: () => void
  onToggleFullscreen: () => void
  onToggleLanguage: () => void
  onCycleTheme: () => void
}

/**
 * Memoized Zen Editorial top bar.
 * Receives integer-quantized progress percentages and formatted clock strings
 * so the 60fps routine clock never forces 60Hz header re-renders.
 */
export const LabTopBar = memo(function LabTopBar({
  brandName,
  navLabel,
  navGuide,
  navAbout,
  switchLangLabel,
  switchThemeLabel,
  language,
  theme,
  briefCount,
  mainPhases,
  phaseFillPcts,
  remainingClock,
  companionActive,
  companionClock,
  voiceSupported,
  voiceEnabled,
  readingMode,
  classicTiltDeg,
  isFullscreen,
  onResetToNeutral,
  onOpenBriefs,
  onJumpToPhase,
  onOpenSettings,
  onToggleVoice,
  onToggleFullscreen,
  onToggleLanguage,
  onCycleTheme,
}: LabTopBarProps) {
  const isZh = language === 'zh'

  return (
    <header className="z-30 flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-[hsl(var(--border)/0.75)] bg-[hsl(var(--card)/0.72)] px-4 py-1.5 backdrop-blur-md sm:px-6">
      <div className="flex shrink-0 items-center gap-3 lg:gap-4">
        <button
          type="button"
          onClick={onResetToNeutral}
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg py-0.5 text-left whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
        >
          <img
            src="/icon.svg"
            alt=""
            aria-hidden="true"
            className="h-6 w-6 shrink-0 rounded-md shadow-[var(--shadow-sm)]"
          />
          <span className="shn-trim-text text-[0.9375rem] font-semibold tracking-[-0.01em] whitespace-nowrap">
            {brandName}
          </span>
        </button>

        <span
          className="hidden h-3.5 w-px shrink-0 bg-[hsl(var(--border))] sm:inline-block"
          aria-hidden="true"
        />

        <nav
          className="hidden shrink-0 items-center gap-3 text-[0.8125rem] font-medium whitespace-nowrap text-[hsl(var(--muted-foreground))] sm:flex lg:gap-4"
          aria-label={navLabel}
        >
          <button
            type="button"
            onClick={onOpenBriefs}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md py-1 whitespace-nowrap transition-colors hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <Newspaper className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shn-trim-text">{isZh ? '今日简报' : 'Briefs'}</span>
            <span className="shn-num shn-trim-text rounded-full bg-[hsl(var(--primary)/0.1)] px-1.5 py-0.5 text-[0.6875rem] font-semibold text-[hsl(var(--primary))]">
              {briefCount}
            </span>
          </button>
          <Link
            to="/guide"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md py-1 whitespace-nowrap transition-colors hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shn-trim-text">{navGuide}</span>
          </Link>
          <Link
            to="/about"
            className="inline-flex shrink-0 items-center rounded-md py-1 whitespace-nowrap transition-colors hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <span className="shn-trim-text">{navAbout}</span>
          </Link>
        </nav>
      </div>

      {/* Center: Hairline 5-Segment Interactive Stepper */}
      <div
        className="hidden items-center gap-1 md:flex lg:gap-1.5"
        role="group"
        aria-label={isZh ? '微休息阶段进度' : 'Micro-break stages'}
      >
        {mainPhases.map((block, idx) => (
          <button
            key={block.id}
            type="button"
            onClick={() => onJumpToPhase(block.id)}
            title={block.title[language]}
            aria-label={block.title[language]}
            className="group flex cursor-pointer flex-col items-center gap-1 px-0.5 py-1.5 focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none lg:px-1"
          >
            <span className="block h-[3.5px] w-7 overflow-hidden rounded-full bg-[hsl(var(--border))] transition-colors group-hover:bg-[hsl(var(--muted-foreground)/0.45)] lg:w-10">
              <span
                className="block h-full bg-[hsl(var(--primary))] transition-[width] duration-200 ease-linear"
                style={{ width: `${phaseFillPcts[idx] ?? 0}%` }}
              />
            </span>
          </button>
        ))}
        {remainingClock && (
          <span className="shn-num shn-trim-text ml-2 text-xs font-medium whitespace-nowrap text-[hsl(var(--muted-foreground))]">
            {remainingClock}
          </span>
        )}
      </div>

      {/* Right: Quiet Utility Controls */}
      <div className="flex shrink-0 items-center gap-1">
        {companionActive && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="shn-num mr-1 hidden min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[hsl(var(--primary))] transition-colors hover:bg-[hsl(var(--accent))] sm:inline-flex"
            title={isZh ? '距下次微休提醒' : 'Until next break reminder'}
          >
            <PictureInPicture2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shn-trim-text">{companionClock}</span>
          </button>
        )}

        {voiceSupported && (
          <button
            type="button"
            data-testid="btn-toggle-voice-header"
            aria-pressed={voiceEnabled}
            onClick={onToggleVoice}
            aria-label={
              voiceEnabled
                ? isZh
                  ? '关闭语音动作指引'
                  : 'Disable voice guidance'
                : isZh
                  ? '开启语音动作指引'
                  : 'Enable voice guidance'
            }
            title={
              voiceEnabled
                ? isZh
                  ? '语音动作指引：已开启（点击关闭）'
                  : 'Voice guidance: On (click to mute)'
                : isZh
                  ? '语音动作指引：已关闭（点击开启）'
                  : 'Voice guidance: Off (click to enable)'
            }
            className={cn(
              'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[0.8125rem] font-medium transition-colors hover:bg-[hsl(var(--accent))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none',
              voiceEnabled
                ? 'text-[hsl(var(--primary))]'
                : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
            )}
          >
            <AudioLines className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shn-trim-text hidden lg:inline">
              {voiceEnabled ? (isZh ? '语音' : 'Voice') : isZh ? '静音' : 'Muted'}
            </span>
          </button>
        )}

        <button
          type="button"
          data-testid="btn-open-settings"
          onClick={onOpenSettings}
          aria-label={isZh ? '微休息参数设置' : 'Break settings'}
          title={isZh ? '模式、倾角、屏幕校准与语音设置' : 'Mode, tilt, monitor & voice settings'}
          className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="shn-num shn-trim-text hidden lg:inline">
            {readingMode === 'scientific' ? (isZh ? '0° 水平' : '0° Level') : `${classicTiltDeg}°`}
          </span>
        </button>

        <button
          type="button"
          data-testid="btn-fullscreen"
          onClick={onToggleFullscreen}
          aria-label={
            isFullscreen
              ? isZh
                ? '退出全屏'
                : 'Exit fullscreen'
              : isZh
                ? '全屏专注模式'
                : 'Fullscreen mode'
          }
          title={
            isFullscreen
              ? isZh
                ? '退出全屏 (F)'
                : 'Exit fullscreen (F)'
              : isZh
                ? '全屏沉浸 (F)'
                : 'Fullscreen (F)'
          }
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          aria-label={switchLangLabel}
          title={isZh ? 'Switch to English' : '切换为中文'}
          className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
        >
          <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="shn-trim-text">{isZh ? 'EN' : '中文'}</span>
        </button>

        <button
          type="button"
          onClick={onCycleTheme}
          aria-label={switchThemeLabel}
          title={switchThemeLabel}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
        >
          {theme === 'dark' ? (
            <Moon className="h-4 w-4" aria-hidden="true" />
          ) : theme === 'light' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Monitor className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  )
})
