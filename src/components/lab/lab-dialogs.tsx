import { Link } from 'react-router-dom'
import {
  AudioLines,
  CameraOff,
  ExternalLink,
  Laptop,
  Monitor,
  MonitorSmartphone,
  RefreshCw,
  Repeat2,
  ShieldCheck,
} from 'lucide-react'
import { DISCLAIMER, EXERCISE_BY_ID } from '@/src/data/authority-exercises'
import { Button } from '@/src/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog'
import { Slider } from '@/src/components/ui/slider'
import { Switch } from '@/src/components/ui/switch'
import type { LabPrefs } from '@/src/lib/lab-storage'
import type { DisplayPreset, RoutinePhaseId } from '@/src/lib/routine-engine'
import { soundCues } from '@/src/lib/sound-cues'
import { cn, sanitizeExternalUrl } from '@/src/lib/utils'
import { voiceGuidance } from '@/src/lib/voice-guidance'
import type { BriefApiResponse, BriefItem, Language } from '@/src/types/brief'

interface LabSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  language: Language
  navGuide: string
  navAbout: string
  prefs: LabPrefs
  effectivePreset: DisplayPreset
  voiceSupported: boolean
  pipSupported: boolean
  companionActive: boolean
  activeItemsCount: number
  onUpdatePrefs: (patch: Partial<LabPrefs>) => void
  onJumpToPhase: (phaseId: Exclude<RoutinePhaseId, 'complete'>) => void
  onReplaceBlock3: () => void
  onToggleVoice: (next: boolean) => void
  onToggleCompanion: () => void
  onOpenBriefs: () => void
  onOpenPrivacy: () => void
}

export function LabSettingsDialog({
  open,
  onOpenChange,
  language,
  navGuide,
  navAbout,
  prefs,
  effectivePreset,
  voiceSupported,
  pipSupported,
  companionActive,
  activeItemsCount,
  onUpdatePrefs,
  onJumpToPhase,
  onReplaceBlock3,
  onToggleVoice,
  onToggleCompanion,
  onOpenBriefs,
  onOpenPrivacy,
}: LabSettingsDialogProps) {
  const isZh = language === 'zh'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[86vh] max-w-md overflow-y-auto"
        closeLabel={isZh ? '关闭设置' : 'Close settings'}
      >
        <DialogHeader>
          <DialogTitle>{isZh ? '微休息参数设置' : 'Break Settings'}</DialogTitle>
          <DialogDescription>
            {isZh
              ? '偏好仅保存在本浏览器，随时可调整侧倾角度、屏幕校准与语音。'
              : 'Saved locally in your browser. Adjust side-tilt angle, display scale, and voice.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          {/* 1. Reading Mode Switch */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
              {isZh ? '耳朵贴肩阅读卡片模式' : 'Side-Tilt Reading Card Mode'}
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[hsl(var(--surface-subtle))] p-1">
              <button
                type="button"
                data-testid="mode-classic-tilt"
                onClick={() => onUpdatePrefs({ readingMode: 'classic_tilt' })}
                className={cn(
                  'cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors',
                  prefs.readingMode === 'classic_tilt'
                    ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                    : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                )}
              >
                {isZh
                  ? `侧倾跟随 · ±${prefs.classicTiltDeg}°`
                  : `Side Tilt · ±${prefs.classicTiltDeg}°`}
              </button>
              <button
                type="button"
                data-testid="mode-scientific"
                onClick={() => onUpdatePrefs({ readingMode: 'scientific' })}
                className={cn(
                  'cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors',
                  prefs.readingMode === 'scientific'
                    ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                    : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                )}
              >
                {isZh ? '全程水平 · 0°' : 'Always Level · 0°'}
              </button>
            </div>

            {prefs.readingMode === 'classic_tilt' && (
              <div className="space-y-2.5 rounded-xl border border-[hsl(var(--border))] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[hsl(var(--muted-foreground))]">
                    {isZh
                      ? '耳朵贴肩旋转角度（左 - / 右 +）'
                      : 'Ear-to-shoulder tilt (Left - / Right +)'}
                  </span>
                  <span className="shn-num font-semibold text-[hsl(var(--primary))]">
                    ±{prefs.classicTiltDeg}°
                  </span>
                </div>
                <Slider
                  min={10}
                  max={45}
                  step={1}
                  aria-label={
                    isZh
                      ? '耳朵贴肩卡片旋转角度 10 到 45 度'
                      : 'Ear-to-shoulder card rotation angle 10 to 45 degrees'
                  }
                  value={[prefs.classicTiltDeg]}
                  onValueChange={([val]) => {
                    if (typeof val === 'number') onUpdatePrefs({ classicTiltDeg: val })
                  }}
                />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-[hsl(var(--muted-foreground))]">
                    {isZh
                      ? `停稳后同步旋转 ±${prefs.classicTiltDeg}°，转场自动隐藏正文`
                      : `Rotates ±${prefs.classicTiltDeg}° once settled; hidden while moving`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdatePrefs({ block3Exercise: 'lateral_flexion' })
                      onOpenChange(false)
                      onJumpToPhase('block3')
                    }}
                    className="shrink-0 cursor-pointer text-xs font-semibold text-[hsl(var(--primary))] hover:underline"
                  >
                    {isZh ? '直达侧倾体验 →' : 'Try Side Tilt →'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Display EOR Calibration */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
              {isZh ? '显示器尺寸校准（EOR 偏角）' : 'Monitor Calibration (EOR)'}
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[hsl(var(--surface-subtle))] p-1 text-xs">
              {(
                [
                  { id: 'laptop', icon: Laptop, zh: '13–16"', en: '13–16"' },
                  { id: 'desktop', icon: Monitor, zh: '22–27"', en: '22–27"' },
                  { id: 'ultrawide', icon: MonitorSmartphone, zh: '32"+', en: '32"+' },
                ] as const
              ).map((preset) => {
                const Icon = preset.icon
                const active = effectivePreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ displayPreset: preset.id })}
                    className={cn(
                      'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition-colors',
                      active
                        ? 'bg-[hsl(var(--card))] font-semibold text-[hsl(var(--foreground))] shadow-[var(--shadow-sm)]'
                        : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isZh ? preset.zh : preset.en}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 3. Swappable Block 3 Exercise */}
          <div className="flex items-center justify-between gap-3 border-t border-[hsl(var(--border)/0.7)] pt-4">
            <div>
              <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {isZh ? '第 4 段舒缓动作' : 'Stage 4 Release Drill'}
              </div>
              <div className="text-xs text-[hsl(var(--muted-foreground))]">
                {EXERCISE_BY_ID[prefs.block3Exercise].name[language]}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onReplaceBlock3}
              className="gap-1.5 rounded-lg text-xs"
            >
              <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isZh ? '换一个' : 'Swap'}</span>
            </Button>
          </div>

          {/* 4. Voice Guidance, Audio Chimes & Desktop PiP Companion */}
          <div className="space-y-3 border-t border-[hsl(var(--border)/0.7)] pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                  {isZh ? '语音动作指引（中/英双语）' : 'Spoken Voice Guidance (ZH/EN)'}
                </div>
                <div className="text-xs text-[hsl(var(--muted-foreground))]">
                  {voiceSupported
                    ? isZh
                      ? '温和播报慢转头、呼气保持与 20 秒远眺，无需紧盯屏幕'
                      : 'Calm spoken cues for turns, breathing & 20s far gaze'
                    : isZh
                      ? '当前浏览器暂不支持系统语音合成，将继续使用提示音'
                      : 'System speech synthesis unavailable in this browser'}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {voiceSupported && (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="btn-test-voice"
                    onClick={() => voiceGuidance.speakSample(language)}
                    className="rounded-lg px-2.5 text-xs"
                  >
                    <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="shn-trim-text">{isZh ? '试听' : 'Test'}</span>
                  </Button>
                )}
                <Switch
                  checked={prefs.voiceEnabled && voiceSupported}
                  disabled={!voiceSupported}
                  aria-label={isZh ? '开关语音动作指引' : 'Toggle spoken voice guidance'}
                  onCheckedChange={(checked) => onToggleVoice(checked)}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                  {isZh ? '轻柔 Web Audio 提示音' : 'Gentle Web Audio Chimes'}
                </div>
                <div className="text-xs text-[hsl(var(--muted-foreground))]">
                  {isZh
                    ? '用于阶段切换与 20 秒离屏远眺起止'
                    : 'Signals stage transitions & 20s far gaze'}
                </div>
              </div>
              <Switch
                checked={prefs.soundEnabled}
                aria-label={isZh ? '开关轻柔提示音' : 'Toggle gentle chimes'}
                onCheckedChange={(checked) => {
                  onUpdatePrefs({ soundEnabled: checked })
                  if (checked) {
                    soundCues.unlock()
                    soundCues.playStageCue()
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
                  {isZh
                    ? `桌面微休提醒小窗（每 ${prefs.breakIntervalMinutes} 分钟）`
                    : `Floating Break Timer (${prefs.breakIntervalMinutes} min)`}
                </div>
                <div className="text-xs text-[hsl(var(--muted-foreground))]">
                  {pipSupported
                    ? isZh
                      ? '弹出置顶小胶囊，到点一键唤回'
                      : 'Always-on-top Picture-in-Picture pill'
                    : isZh
                      ? '在浏览器标签页标题温和倒计时'
                      : 'Gentle countdown in browser tab title'}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg bg-[hsl(var(--surface-subtle))] p-0.5 text-[11px]">
                  {([25, 30] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onUpdatePrefs({ breakIntervalMinutes: mins })}
                      className={cn(
                        'shn-num cursor-pointer rounded-md px-2 py-1 font-medium transition-colors',
                        prefs.breakIntervalMinutes === mins
                          ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-[var(--shadow-sm)]'
                          : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                      )}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
                <Button
                  variant={companionActive ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={onToggleCompanion}
                  className="rounded-lg text-xs"
                >
                  {companionActive ? (isZh ? '关闭' : 'Stop') : isZh ? '开启' : 'Start'}
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-[hsl(var(--border)/0.7)] pt-3 text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[hsl(var(--foreground))] sm:hidden">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onOpenBriefs()
                }}
                className="cursor-pointer underline underline-offset-4"
              >
                {isZh ? `今日简报 (${activeItemsCount})` : `Briefs (${activeItemsCount})`}
              </button>
              <Link
                to="/guide"
                onClick={() => onOpenChange(false)}
                className="underline underline-offset-4"
              >
                {navGuide}
              </Link>
              <Link
                to="/about"
                onClick={() => onOpenChange(false)}
                className="underline underline-offset-4"
              >
                {navAbout}
              </Link>
            </div>
            <p>
              {DISCLAIMER[language]}{' '}
              <Link
                to="/guide#red-flags"
                onClick={() => onOpenChange(false)}
                className="font-medium text-[hsl(var(--primary))] underline underline-offset-2"
              >
                {isZh ? '查看红旗警示' : 'Red flags'}
              </Link>
              {' · '}
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onOpenPrivacy()
                }}
                className="cursor-pointer font-medium text-[hsl(var(--primary))] underline underline-offset-2"
              >
                {isZh ? '零摄像头隐私核验' : 'Zero-camera verification'}
              </button>
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface LabBriefReaderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  language: Language
  activeBrief: BriefApiResponse | null
  activeItems: BriefItem[]
  briefLoading: boolean
  briefNotice: string | null
  onRefreshBrief: () => void
}

export function LabBriefReaderDialog({
  open,
  onOpenChange,
  language,
  activeBrief,
  activeItems,
  briefLoading,
  briefNotice,
  onRefreshBrief,
}: LabBriefReaderDialogProps) {
  const isZh = language === 'zh'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] max-w-2xl overflow-y-auto"
        closeLabel={isZh ? '关闭简报列表' : 'Close briefs'}
      >
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-7">
            <div>
              <DialogTitle>
                {activeBrief?.sourceName || (isZh ? '每日 60s 简报' : 'BBC Top Stories')}
              </DialogTitle>
              <DialogDescription className="shn-num">
                {activeBrief?.date || ''}
                {activeBrief?.lunarDate
                  ? ` · ${activeBrief.dayOfWeek} · ${activeBrief.lunarDate}`
                  : ''}
              </DialogDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={briefLoading}
              onClick={onRefreshBrief}
              className="gap-1.5 rounded-lg text-xs"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', briefLoading && 'animate-spin')}
                aria-hidden="true"
              />
              <span className="shn-trim-text">
                {briefLoading ? (isZh ? '刷新中' : 'Loading') : isZh ? '刷新' : 'Refresh'}
              </span>
            </Button>
          </div>
        </DialogHeader>

        {briefNotice && (
          <p className="mb-3 rounded-lg bg-[hsl(var(--surface-subtle))] px-3 py-2 text-xs text-[hsl(var(--muted-foreground))]">
            {briefNotice}
          </p>
        )}

        {activeBrief?.tip && (
          <p className="shn-reading-pretty mb-4 rounded-xl border-l-2 border-[hsl(var(--primary)/0.65)] bg-[hsl(var(--surface-subtle)/0.7)] px-4 py-3 text-[0.8125rem] leading-[1.65] text-[hsl(var(--foreground))]">
            {activeBrief.tip}
          </p>
        )}

        <ol className="divide-y divide-[hsl(var(--border)/0.7)]">
          {activeItems.map((item, idx) => {
            const safeHref = sanitizeExternalUrl(item.url)
            return (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3.5 text-sm">
                <div className="flex items-start gap-3">
                  <span className="shn-num shn-trim-text mt-[0.2rem] inline-flex min-w-[1.6rem] shrink-0 items-center justify-center rounded-md bg-[hsl(var(--primary)/0.08)] px-1 py-0.5 text-xs font-medium text-[hsl(var(--primary))]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <p
                      className={cn(
                        'shn-reading-pretty text-[0.9375rem] leading-[1.7] font-normal text-[hsl(var(--foreground)/0.92)]',
                        isZh ? 'tracking-[0.006em]' : 'tracking-[-0.005em]'
                      )}
                    >
                      {item.title}
                    </p>
                    {item.description && (
                      <p className="shn-reading-pretty mt-1 text-[0.8125rem] leading-[1.6] text-[hsl(var(--muted-foreground))]">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
                {safeHref && (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </li>
            )
          })}
        </ol>
      </DialogContent>
    </Dialog>
  )
}

interface LabPrivacyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  language: Language
}

export function LabPrivacyDialog({ open, onOpenChange, language }: LabPrivacyDialogProps) {
  const isZh = language === 'zh'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="privacy-dialog"
        className="max-h-[86vh] max-w-lg overflow-y-auto"
        closeLabel={isZh ? '关闭隐私说明' : 'Close privacy guarantee'}
      >
        <DialogHeader>
          <div className="flex items-center gap-2 text-[hsl(var(--primary))]">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <DialogTitle>
              {isZh ? '隐私与零摄像头保障' : 'Zero-Camera Privacy Guarantee'}
            </DialogTitle>
          </div>
          <DialogDescription>
            {isZh
              ? '护颈放松绝不该让人觉得像“人脸活体检测”。本站从浏览器内核到交互文案均做了可自证的零摄像头防护。'
              : 'A neck break should never feel like a facial liveness check. This app enforces verifiable browser-level camera blocking.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5 text-sm leading-relaxed">
          <div className="rounded-xl border border-[hsl(var(--primary)/0.25)] bg-[hsl(var(--primary)/0.05)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[hsl(var(--primary))]">
              <CameraOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isZh
                  ? '1. 浏览器底层硬封禁（可打开 F12 Network 自证）'
                  : '1. Enforced by Browser HTTP Headers (Verifiable in DevTools)'}
              </span>
            </div>
            <p className="shn-reading-pretty mt-1.5 text-xs text-[hsl(var(--foreground)/0.88)]">
              {isZh
                ? '本站所有页面响应头均强制下发以下策略，浏览器内核会直接拦截任何相机、麦克风、录屏调用及第三方 iframe 嵌套：'
                : 'Every page sends strict HTTP security headers instructing your browser to deny camera, mic, screen-capture APIs and forbid iframe embedding:'}
            </p>
            <code className="shn-num mt-2 block overflow-x-auto rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2.5 py-2 text-[11px] text-[hsl(var(--foreground))]">
              Permissions-Policy: camera=(), microphone=(), geolocation=(), display-capture=()
              <br />
              Content-Security-Policy: default-src &apos;self&apos;; script-src &apos;self&apos;;
              frame-ancestors &apos;none&apos;
            </code>
          </div>

          <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5">
            <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
              {isZh
                ? '2. 零视觉采集、零账号登录、纯本地节奏控制'
                : '2. Zero Tracking SDKs, Zero Accounts, Local Only'}
            </div>
            <p className="shn-reading-pretty mt-1 text-xs text-[hsl(var(--muted-foreground))]">
              {isZh
                ? '代码完全不包含 getUserMedia、人脸识别或录屏逻辑；动作引导语音由你的系统本地合成。偏好设置与放松感受仅保存在本机浏览器，不上传任何服务器。'
                : 'No getUserMedia, face tracking, or recording code exists anywhere in this app. Voice cues run locally via your OS speech engine and preferences stay in localStorage.'}
            </p>
          </div>

          <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5">
            <div className="text-xs font-semibold text-[hsl(var(--foreground))]">
              {isZh
                ? '3. 固定透明的 5 步放松流程，全程由你掌控'
                : '3. Fixed, Transparent 5-Step Flow Under Your Control'}
            </div>
            <p className="shn-reading-pretty mt-1 text-xs text-[hsl(var(--muted-foreground))]">
              {isZh
                ? '区别于随机指令的活体校验，这里的 5 个动作公开固定（顶部进度条可随时预览和跳转）；全程采用真人棚拍示范动画与离线本地计时，随时可按 Space 暂停或 Esc 立即回正。'
                : 'Unlike randomized liveness prompts, all 5 steps are fixed and inspectable in the top bar, guided by pre-compiled studio animations and local timers with instant Space/Esc control.'}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
