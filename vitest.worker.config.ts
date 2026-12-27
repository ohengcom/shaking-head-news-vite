import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// Keep the Vitest cache out of the OneDrive-synced workspace on Windows.
// Non-Windows environments (CI) use the default cache location.
const isWindows = process.platform === 'win32'

export default defineConfig({
  ...(isWindows ? { cacheDir: 'C:/temp/shaking-head-news-vite/vitest-worker-cache' } : {}),
  plugins: [
    cloudflareTest({
      main: './worker/index.ts',
      wrangler: {
        configPath: './wrangler.jsonc',
      },
      miniflare: {
        serviceBindings: {
          SIXTY_S_API: (request: Request) => {
            const { pathname } = new URL(request.url)

            if (pathname === '/v3/ai-news') {
              return Response.json({
                date: '2026-12-27',
                news: [
                  {
                    title: 'Sample AI Brief',
                    description: 'Deterministic AI news fixture for Worker tests',
                    url: 'https://example.com/ai-1',
                    source: 'AI-Bot',
                    date: '2026-12-27',
                  },
                ],
              })
            }

            if (pathname === '/v3/history') {
              return Response.json({
                date: '2026-12-27',
                month: '12',
                day: '27',
                items: [
                  {
                    title: 'Sample History Event',
                    year: '1999',
                    type: 'event',
                    description: 'Historical fixture',
                    url: 'https://example.com/history-1',
                  },
                ],
              })
            }

            return Response.json([
              {
                id: 'fixture-1',
                title: `Sample item for ${pathname}`,
                hot: '12.3w',
                url: `https://example.com${pathname}`,
              },
            ])
          },
        },
      },
    }),
  ],
  test: {
    include: ['tests/worker/**/*.{test,spec}.ts'],
    isolate: true,
    reporters: ['default'],
  },
  resolve: {
    alias: {
      '@': rootDir,
    },
  },
})
