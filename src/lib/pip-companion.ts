/**
 * Progressive-enhancement Document Picture-in-Picture (PiP) micro-break companion.
 *
 * Supported in Desktop Chrome / Edge 116+ and Firefox 151+ under HTTPS/localhost.
 * Always opt-in (strictly triggered by an explicit user click). Gracefully falls back
 * to subtle document.title countdown in unsupported browsers (e.g., Safari).
 *
 * Styled in Zen Editorial Paper / Ink tokens and constructed strictly via DOM APIs
 * (zero innerHTML for Trusted Types & strict CSP compatibility).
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
      height: 124,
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
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 10px;
      background: #f8f7f3;
      color: #24221e;
      user-select: none;
    }
    body.dark {
      background: #121519;
      color: #efede8;
    }
    .pill {
      width: 100%;
      border-radius: 16px;
      border: 1px solid rgba(130, 122, 106, 0.22);
      background: #fefdfa;
      padding: 11px 13px;
      box-shadow: 0 10px 24px -10px rgba(34, 30, 22, 0.14);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    body.dark .pill {
      background: #191d22;
      border-color: rgba(255, 255, 255, 0.1);
      box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.48);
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
      color: #1b6b50;
      letter-spacing: 0.015em;
    }
    body.dark .label { color: #52c19c; }
    .time {
      font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 20px;
      font-weight: 700;
    }
    .sub {
      font-size: 11.5px;
      color: #6b665d;
      line-height: 1.35;
    }
    body.dark .sub { color: #a8a49c; }
    .actions {
      display: flex;
      gap: 6px;
    }
    button {
      flex: 1;
      border: 0;
      border-radius: 999px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: opacity 0.15s ease;
    }
    button:hover { opacity: 0.9; }
    .btn-primary {
      background: #1b6b50;
      color: #fefdfa;
    }
    body.dark .btn-primary {
      background: #52c19c;
      color: #121519;
    }
    .btn-ghost {
      background: rgba(130, 122, 106, 0.14);
      color: inherit;
    }
  `
  doc.head.appendChild(style)

  const root = doc.createElement('div')
  root.className = 'pill'

  const row = doc.createElement('div')
  row.className = 'row'
  const labelEl = doc.createElement('span')
  labelEl.className = 'label'
  const timeEl = doc.createElement('span')
  timeEl.className = 'time'
  row.appendChild(labelEl)
  row.appendChild(timeEl)

  const subEl = doc.createElement('div')
  subEl.className = 'sub'

  const actions = doc.createElement('div')
  actions.className = 'actions'
  const startBtn = doc.createElement('button')
  startBtn.type = 'button'
  startBtn.className = 'btn-primary'
  const snoozeBtn = doc.createElement('button')
  snoozeBtn.type = 'button'
  snoozeBtn.className = 'btn-ghost'
  snoozeBtn.textContent = '+5m'
  actions.appendChild(startBtn)
  actions.appendChild(snoozeBtn)

  root.appendChild(row)
  root.appendChild(subEl)
  root.appendChild(actions)
  doc.body.appendChild(root)

  startBtn.addEventListener('click', () => {
    window.focus()
    callbacks.onStartBreak()
  })

  snoozeBtn.addEventListener('click', () => {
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
    labelEl.textContent =
      state.language === 'zh'
        ? state.isDue
          ? '微休息时间到'
          : '桌面颈眼微休息'
        : state.isDue
          ? 'Time for a break'
          : 'Desktop Neck Break'
    timeEl.textContent = formatMinSec(state.remainingSeconds)
    if (state.isDue) {
      subEl.textContent =
        state.language === 'zh'
          ? '给脖子放个 3 分钟小假吧'
          : 'Give your neck a calm 3-minute break.'
    } else if (state.isDueSoon) {
      subEl.textContent =
        state.language === 'zh' ? '即将到点 · 准备停下手头工作' : 'Almost due · finish your thought'
    } else {
      subEl.textContent =
        state.language === 'zh' ? '距下次 3 分钟微休息' : 'Until next 3-min micro-break'
    }
    startBtn.textContent = state.language === 'zh' ? '立即开始' : 'Start Now'
    snoozeBtn.textContent = state.language === 'zh' ? '+5 分钟' : '+5 min'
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
