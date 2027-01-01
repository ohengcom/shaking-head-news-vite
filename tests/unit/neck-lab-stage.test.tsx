import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppPreferencesProvider } from '@/src/components/app-preferences-provider'
import { ChinTuckDemoPlayer } from '@/src/components/lab/chin-tuck-demo-player'
import { NeckLabStage } from '@/src/components/lab/neck-lab-stage'
import { ScapularRetractionDemoPlayer } from '@/src/components/lab/scapular-retraction-demo-player'
import { ThemeProvider } from '@/src/components/theme-provider'
import { saveCachedBrief, saveExplicitLanguage } from '@/src/lib/lab-storage'

function renderStage() {
  saveExplicitLanguage('zh')
  saveCachedBrief('zh', {
    ok: true,
    lang: 'zh',
    date: '2026-12-30',
    sourceName: '每日 60s 简报',
    provider: '60s-worker',
    fallbackUsed: false,
    generatedAt: '2026-12-30T08:00:00.000Z',
    items: [
      { id: '1', title: '测试标题一', source: '每日 60s 简报' },
      { id: '2', title: '测试标题二', source: '每日 60s 简报' },
      { id: '3', title: '测试标题三', source: '每日 60s 简报' },
      { id: '4', title: '测试标题四', source: '每日 60s 简报' },
    ],
  })

  return render(
    <MemoryRouter>
      <ThemeProvider defaultTheme="light">
        <AppPreferencesProvider>
          <NeckLabStage />
        </AppPreferencesProvider>
      </ThemeProvider>
    </MemoryRouter>
  )
}

describe('NeckLabStage UI', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders idle editorial brief preview, zero-camera footer, and hides reading text upon starting prep', () => {
    renderStage()

    expect(screen.getByText('测试标题一')).toBeInTheDocument()
    expect(screen.getByTestId('lab-footer')).toBeInTheDocument()
    expect(screen.getByTestId('btn-privacy-shield')).toBeInTheDocument()

    const startBtn = screen.getByTestId('btn-start-routine')
    fireEvent.click(startBtn)

    const stageCard = screen.getByTestId('stage-news-card')
    expect(stageCard).toHaveAttribute('data-show-reading-text', 'false')
    expect(stageCard).toHaveAttribute('data-tilt-deg', '0')
  })

  it('opens settings dialog with ±45° side tilt default and opens zero-camera privacy dialog', () => {
    renderStage()

    fireEvent.click(screen.getByTestId('btn-open-settings'))
    const classicBtn = screen.getByTestId('mode-classic-tilt')
    expect(classicBtn.textContent).toContain('±45°')

    fireEvent.click(screen.getByTestId('mode-scientific'))
    fireEvent.click(classicBtn)
    expect(classicBtn.textContent).toContain('±45°')

    fireEvent.click(screen.getByTestId('btn-privacy-shield'))
    expect(screen.getByTestId('privacy-dialog')).toBeInTheDocument()
  })

  it('renders photorealistic breath-synced canvas demo players for Chin Tuck and Scapular Retraction', () => {
    const { rerender } = render(
      <ChinTuckDemoPlayer
        breathPhase="exhale"
        breathProgress={0.5}
        countdownSec={3}
        repLabel="1 / 3"
        language="zh"
      />
    )

    expect(screen.getByTestId('chin-tuck-demo-player')).toBeInTheDocument()
    expect(screen.getByTestId('motion-canvas-chin-tuck')).toHaveAttribute('data-frame-index', '23')
    expect(screen.getByAltText(/正确示范/)).toHaveAttribute(
      'src',
      '/media/demos/chin-tuck-right-v1.webp'
    )
    expect(screen.getByAltText(/错误示范/)).toHaveAttribute(
      'src',
      '/media/demos/chin-tuck-avoid-v1.webp'
    )

    rerender(
      <ChinTuckDemoPlayer
        breathPhase="inhale"
        breathProgress={0.8}
        countdownSec={1}
        repLabel="1 / 3"
        language="zh"
        reducedMotion
      />
    )
    expect(screen.getByTestId('motion-canvas-chin-tuck')).toHaveAttribute('data-frame-index', '0')

    render(
      <ScapularRetractionDemoPlayer
        breathPhase="exhale"
        breathProgress={0.6}
        countdownSec={2}
        repLabel="2 / 3"
        language="en"
      />
    )
    expect(screen.getByTestId('scapular-demo-player')).toBeInTheDocument()
    expect(screen.getByTestId('motion-canvas-scapular')).toHaveAttribute('data-frame-index', '23')
    expect(screen.getByAltText(/Correct form/)).toHaveAttribute(
      'src',
      '/media/demos/scapular-right-v1.webp'
    )
    expect(screen.getByAltText(/Common mistake/)).toHaveAttribute(
      'src',
      '/media/demos/scapular-avoid-v1.webp'
    )
  })
})
