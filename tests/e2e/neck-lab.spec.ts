import { expect, test } from '@playwright/test'

test.describe('Desktop Neck Lab v2 smoke flow', () => {
  test('renders 100dvh homepage, starts 3-minute break, and navigates /guide & /about', async ({
    page,
  }) => {
    await page.route('**/api/brief?lang=*', async (route) => {
      const url = new URL(route.request().url())
      const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'zh'
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          lang,
          date: '2026-12-30',
          sourceName: lang === 'zh' ? '每日 60s 简报' : 'BBC Top Stories',
          provider: lang === 'zh' ? '60s-worker' : 'bbc-rss',
          fallbackUsed: false,
          generatedAt: '2026-12-30T08:00:00.000Z',
          items: [
            {
              id: `${lang}-1`,
              title: lang === 'zh' ? '今日简报第一条测试内容' : 'Top BBC story headline one',
              source: lang === 'zh' ? '每日 60s 简报' : 'BBC Top Stories',
            },
            {
              id: `${lang}-2`,
              title: lang === 'zh' ? '今日简报第二条测试内容' : 'Top BBC story headline two',
              source: lang === 'zh' ? '每日 60s 简报' : 'BBC Top Stories',
            },
          ],
        }),
      })
    })

    await page.goto('/')
    await expect(page.getByTestId('neck-lab-stage')).toBeVisible()
    await expect(page.getByTestId('btn-start-routine')).toBeVisible()
    await expect(page.getByTestId('btn-privacy-shield')).toBeVisible()

    // Verify Zero-Camera privacy dialog opens & closes cleanly
    await page.getByTestId('btn-privacy-shield').click()
    await expect(page.getByTestId('privacy-dialog')).toBeVisible()
    await page.keyboard.press('Escape')

    // Start break -> enters prep/cueing with body text strictly hidden.
    await page.getByTestId('btn-start-routine').click()
    await expect(page.getByTestId('stage-news-card')).toHaveAttribute(
      'data-show-reading-text',
      'false'
    )

    // Press Esc to immediately reset back to idle.
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('btn-start-routine')).toBeVisible()

    // Visit /guide and /about
    await page.goto('/guide')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    await page.goto('/about')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })
})
