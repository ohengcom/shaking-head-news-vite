/**
 * Progressive-enhancement Document Picture-in-Picture (PiP) micro-break companion.
 *
 * Supported in Desktop Chrome / Edge 116+ and Firefox 151+ under HTTPS/localhost.
 * Always opt-in (strictly triggered by an explicit user click). Gracefully falls back
 * to subtle document.title countdown in unsupported browsers (e.g., Safari).
 */

import type { Language } from '@/src/types/brief'

interface DocumentPictureInPictureApi {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>
  window: Window | null
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPictureApi
  }
}

export function isDocumentPipSupported(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.documentPictureInPicture?.requestWindow)
}

export interface PipCompanionState {
  remainingSeconds: number
  language: Language
  isDark: boolean
  isDueSoon: boolean
  isDue: boolean
}

export interface PipCompanionHandle {
  update: (state: PipCompanionState) => void
  close: () => void
  isOpen: () => boolean
}

function formatMinSec(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(clamped / 60)
  const s = clamped % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export async function openPipCompanion(
  initialState: PipCompanionState,
  callbacks: {
    onStartBreak: () => void
    onSnooze5Min: () => void
    onClose: () => void
  }
): Promise<PipCompanionHandle | null> {
  if (!isDocumentPipSupported() || !window.documentPictureInPicture) {
    return null
  }

  let pipWin: Window
  try {
    pipWin = await window.documentPictureInPicture.requestWindow({
      width: 288,
      height: 122,
    })
  } catch {
    return null
  }

  const doc = pipWin.document
  doc.title =
    initialState.language === 'zh' ? '摇头新闻 · 桌面微休小窗' : 'Shaking Head News · Break Timer'

  const style = doc.createElement('style')
  style.textContent = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 10px;
      background: #f5f9fc;
      color: #0f172a;
      user-select: none;
    }
    body.dark {
      background: #0b1220;
      color: #f1f5f9;
    }
    .pill {
      width: 100%;
      border-radius: 16px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(255, 255, 255, 0.94);
      padding: 11px 13px;
      box-shadow: 0 10px 24px -10px rgba(15, 23, 42, 0.18);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    body.dark .pill {
      background: rgba(17, 26, 44, 0.94);
      border-color: rgba(148, 163, 184, 0.22);
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .label {
      font-size: 11px;
      font-weight: 700;
      color: #0d9488;
      letter-spacing: 0.02em;
    }
    body.dark .label { color: #34d399; }
    .time {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 20px;
      font-weight: 800;
    }
    .sub {
      font-size: 11.5px;
      color: #475569;
      line-height: 1.3;
    }
    body.dark .sub { color: #94a3b8; }
    .actions {
      display: flex;
      gap: 6px;
    }
    button {
      flex: 1;
      border: 0;
      border-radius: 10px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: opacity 0.15s ease;
    }
    button:hover { opacity: 0.9; }
    .btn-primary {
      background: #0c7c59;
      color: #ffffff;
    }
    body.dark .btn-primary {
      background: #1fc790;
      color: #07121e;
    }
    .btn-ghost {
      background: rgba(148, 163, 184, 0.16);
      color: inherit;
    }
  `
  doc.head.appendChild(style)

  const root = doc.createElement('div')
  root.className = 'pill'
  root.innerHTML = `
    <div class="row">
      <span class="label" id="pip-label"></span>
      <span class="time" id="pip-time"></span>
    </div>
    <div class="sub" id="pip-sub"></div>
    <div class="actions">
      <button type="button" class="btn-primary" id="pip-start"></button>
      <button type="button" class="btn-ghost" id="pip-snooze">+5m</button>
    </div>
  `
  doc.body.appendChild(root)

  const labelEl = doc.getElementById('pip-label')
  const timeEl = doc.getElementById('pip-time')
  const subEl = doc.getElementById('pip-sub')
  const startBtn = doc.getElementById('pip-start')
  const snoozeBtn = doc.getElementById('pip-snooze')

  startBtn?.addEventListener('click', () => {
    window.focus()
    callbacks.onStartBreak()
  })

  snoozeBtn?.addEventListener('click', () => {
    callbacks.onSnooze5Min()
  })

  let closed = false
  const handlePageHide = () => {
    if (closed) return
    closed = true
    callbacks.onClose()
  }
  pipWin.addEventListener('pagehide', handlePageHide)

  const update = (state: PipCompanionState) => {
    if (closed || pipWin.closed) return
    doc.body.classList.toggle('dark', state.isDark)
    if (labelEl) {
      labelEl.textContent =
        state.language === 'zh'
          ? state.isDue
            ? '微休息时间到'
            : '桌面颈眼微休息'
          : state.isDue
            ? 'Time for a break'
            : 'Desktop Neck Break'
    }
    if (timeEl) {
      timeEl.textContent = formatMinSec(state.remainingSeconds)
    }
    if (subEl) {
      if (state.isDue) {
        subEl.textContent =
          state.language === 'zh'
            ? '给脖子放个 3 分钟小假吧'
            : 'Give your neck a calm 3-minute break.'
      } else if (state.isDueSoon) {
        subEl.textContent =
          state.language === 'zh'
            ? '即将到点 · 准备停下手头工作'
            : 'Almost due · finish your thought'
      } else {
        subEl.textContent =
          state.language === 'zh' ? '距下次 3 分钟微休息' : 'Until next 3-min micro-break'
      }
    }
    if (startBtn) {
      startBtn.textContent = state.language === 'zh' ? '立即开始' : 'Start Now'
    }
    if (snoozeBtn) {
      snoozeBtn.textContent = state.language === 'zh' ? '+5 分钟' : '+5 min'
    }
  }

  update(initialState)

  return {
    update,
    close: () => {
      if (closed) return
      closed = true
      pipWin.removeEventListener('pagehide', handlePageHide)
      try {
        pipWin.close()
      } catch {
        // Ignore already-closed window.
      }
    },
    isOpen: () => !closed && !pipWin.closed,
  }
}
