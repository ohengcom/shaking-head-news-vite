import { memo } from 'react'
import {
  AudioLines,
  CameraOff,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { PostureFigureSvg } from '@/src/components/lab/posture-figure-svg'
import type { PosturePose, ReadingMode } from '@/src/lib/routine-engine'
import { cn } from '@/src/lib/utils'
import type { Language } from '@/src/types/brief'

interface LabFooterProps {
  showPlaybackControls: boolean
  isRunning: boolean
  pose: PosturePose
  countdownSec: number
  language: Language
  prefersReducedMotion: boolean
  voiceSupported: boolean
  voiceEnabled: boolean
  soundEnabled: boolean
  readingMode: ReadingMode
  classicTiltDeg: number
  appVersion: string
  onTogglePlayPause: () => void
  onSkipBlock: () => void
  onResetToNeutral: () => void
  onOpenPrivacy: () => void
  onToggleVoice: () => void
  onToggleSound: () => void
  onOpenSettings: () => void
}

/**
 * Memoized full-width editorial footer with playback controls & zero-camera shield.
 * Only re-renders when discrete integer countdown/pose/toggle props change.
 */
export const LabFooter = memo(function LabFooter({
  showPlaybackControls,
  isRunning,
  pose,
  countdownSec,
  language,
  prefersReducedMotion,
  voiceSupported,
  voiceEnabled,
  soundEnabled,
  readingMode,
  classicTiltDeg,
  appVersion,
  onTogglePlayPause,
  onSkipBlock,
  onResetToNeutral,
  onOpenPrivacy,
  onToggleVoice,
  onToggleSound,
  onOpenSettings,
}: LabFooterProps) {
  const isZh = language === 'zh'

  return (
    <footer
      data-testid="lab-footer"
      className="z-30 flex min-h-14 shrink-0 items-center border-t border-[hsl(var(--border)/0.75)] bg-[hsl(var(--card)/0.8)] px-4 py-2 backdrop-blur-md sm:px-6"
    >
      {showPlaybackControls ? (
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="hidden items-center justify-self-start sm:flex">
            <PostureFigureSvg
              pose={pose}
              language={language}
              reducedMotion={prefersReducedMotion}
            />
          </div>

          <div className="col-span-3 flex items-center justify-center gap-2 justify-self-center sm:col-span-1">
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={isRunning ? (isZh ? '暂停' : 'Pause') : isZh ? '继续' : 'Resume'}
              title={`${isRunning ? (isZh ? '暂停' : 'Pause') : isZh ? '继续' : 'Resume'} (Space)`}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-[var(--shadow-sm)] transition-colors hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))]"
            >
              {isRunning ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onSkipBlock}
              aria-label={isZh ? '跳过当前段' : 'Skip stage'}
              title={isZh ? '跳过当前段' : 'Skip stage'}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetToNeutral}
              title={isZh ? '立即回正 (Esc)' : 'Level immediately (Esc)'}
              className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
            >
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              <kbd className="shn-kbd shn-trim-text">Esc</kbd>
            </button>

            <span className="shn-num ml-1.5 text-xl font-semibold text-[hsl(var(--primary))]">
              {countdownSec}s
            </span>

            <span
              aria-hidden="true"
              className="mx-1.5 hidden h-4 w-px bg-[hsl(var(--border))] lg:inline-block"
            />

            <button
              type="button"
              data-testid="btn-privacy-shield"
              onClick={onOpenPrivacy}
              title={
                isZh
                  ? '全程零摄像头 · 浏览器已硬禁相机权限（点击核验）'
                  : 'Zero Camera · Blocked by Browser Policy (Verify)'
              }
              className="hidden min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[hsl(var(--primary)/0.35)] bg-[hsl(var(--primary)/0.09)] px-3 py-1 text-xs font-semibold text-[hsl(var(--primary))] transition-colors hover:bg-[hsl(var(--primary)/0.16)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none lg:inline-flex"
            >
              <CameraOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="shn-trim-text">{isZh ? '全程零摄像头' : 'Zero Camera'}</span>
            </button>
          </div>

          <div className="hidden items-center gap-1.5 justify-self-end text-[0.8125rem] text-[hsl(var(--muted-foreground))] sm:flex">
            {voiceSupported && (
              <button
                type="button"
                data-testid="btn-toggle-voice"
                aria-pressed={voiceEnabled}
                onClick={onToggleVoice}
                aria-label={
                  voiceEnabled
                    ? isZh
                      ? '关闭语音指引'
                      : 'Disable voice guidance'
                    : isZh
                      ? '开启语音指引'
                      : 'Enable voice guidance'
                }
                title={
                  voiceEnabled
                    ? isZh
                      ? '语音动作指引：已开启'
                      : 'Voice guidance: On'
                    : isZh
                      ? '语音动作指引：已关闭'
                      : 'Voice guidance: Off'
                }
                className={cn(
                  'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 font-medium transition-colors hover:bg-[hsl(var(--accent))]',
                  voiceEnabled
                    ? 'text-[hsl(var(--primary))]'
                    : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                )}
              >
                <AudioLines className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="shn-trim-text">
                  {voiceEnabled ? (isZh ? '语音' : 'Voice') : isZh ? '语音关' : 'Off'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={
                soundEnabled
                  ? isZh
                    ? '关闭提示音'
                    : 'Mute chimes'
                  : isZh
                    ? '开启提示音'
                    : 'Unmute chimes'
              }
              title={
                soundEnabled
                  ? isZh
                    ? '柔和提示音：已开启'
                    : 'Chimes: On'
                  : isZh
                    ? '柔和提示音：已关闭'
                    : 'Chimes: Off'
              }
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[hsl(var(--primary))]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="shn-num cursor-pointer rounded-md px-2 py-1 font-medium transition-colors hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
            >
              {readingMode === 'scientific'
                ? isZh
                  ? '0° 水平读'
                  : '0° Level'
                : isZh
                  ? `${classicTiltDeg}° 侧倾`
                  : `${classicTiltDeg}° Tilt`}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid w-full grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
          <span className="hidden max-w-full min-w-0 justify-self-start truncate text-[0.8125rem] text-[hsl(var(--muted-foreground))] md:block">
            {isZh
              ? '基于 Mayo Clinic · Cleveland Clinic · NHS · AOA 公开指南（非医疗建议）'
              : 'Grounded in Mayo Clinic · Cleveland Clinic · NHS · AOA (not medical advice)'}
          </span>

          <button
            type="button"
            data-testid="btn-privacy-shield"
            onClick={onOpenPrivacy}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 justify-self-center rounded-full border border-[hsl(var(--primary)/0.38)] bg-[hsl(var(--primary)/0.1)] px-4 py-1.5 text-[0.875rem] font-semibold tracking-[0.005em] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)] transition-colors hover:bg-[hsl(var(--primary)/0.16)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:outline-none"
          >
            <CameraOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="shn-trim-text">
              {isZh ? '全程零摄像头 · 浏览器已硬禁相机权限' : 'Zero Camera · Blocked by Browser'}
            </span>
            <span className="shn-trim-text hidden rounded-full bg-[hsl(var(--primary)/0.16)] px-2 py-0.5 text-[0.75rem] font-medium sm:inline">
              {isZh ? '点击核验' : 'Verify'}
            </span>
          </button>

          <span className="shn-num hidden justify-self-end text-[0.8125rem] font-medium text-[hsl(var(--muted-foreground))] md:block">
            v{appVersion}
          </span>
        </div>
      )}
    </footer>
  )
})
